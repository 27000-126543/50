import { Router } from 'express'
import { queryAll, queryOne, runQuery } from '../db/database.js'
import { requireRoles } from '../middleware/auth.js'

const router = Router()

router.get('/', (req, res) => {
  const { type, status, title } = req.query
  let sql = 'SELECT a.*, u.name as creator_name FROM activities a LEFT JOIN users u ON a.created_by = u.id WHERE 1=1'
  const params = []

  if (type) { sql += ' AND a.type = ?'; params.push(type) }
  if (status) { sql += ' AND a.status = ?'; params.push(status) }
  if (title) { sql += ' AND a.title LIKE ?'; params.push(`%${title}%`) }

  sql += ' ORDER BY a.start_time DESC'
  const list = queryAll(sql, params).map(a => ({
    ...a,
    interest_tags: a.interest_tags ? JSON.parse(a.interest_tags) : []
  }))
  res.json(list)
})

router.get('/:id', (req, res) => {
  const activity = queryOne(`
    SELECT a.*, u.name as creator_name
    FROM activities a LEFT JOIN users u ON a.created_by = u.id WHERE a.id = ?
  `, [req.params.id])
  if (!activity) return res.status(404).json({ error: '活动不存在' })

  const signups = queryAll(`
    SELECT s.*, e.name as elderly_name
    FROM activity_signups s LEFT JOIN elderly e ON s.elderly_id = e.id
    WHERE s.activity_id = ?
  `, [req.params.id])

  res.json({
    ...activity,
    interest_tags: activity.interest_tags ? JSON.parse(activity.interest_tags) : [],
    signups
  })
})

router.post('/', requireRoles('admin', 'supervisor', 'social_worker'), (req, res) => {
  const data = req.body
  const result = runQuery(`
    INSERT INTO activities (title, type, description, location, start_time, end_time, max_participants, points_reward, interest_tags, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    data.title, data.type, data.description || null, data.location || null,
    data.start_time || null, data.end_time || null,
    data.max_participants || 50, data.points_reward || 10,
    JSON.stringify(data.interest_tags || []), req.user.id
  ])
  res.status(201).json({ id: result.lastInsertRowid })
})

router.put('/:id', requireRoles('admin', 'supervisor', 'social_worker'), (req, res) => {
  const data = req.body
  runQuery(`
    UPDATE activities SET
      title = COALESCE(?, title),
      type = COALESCE(?, type),
      description = COALESCE(?, description),
      location = COALESCE(?, location),
      start_time = COALESCE(?, start_time),
      end_time = COALESCE(?, end_time),
      max_participants = COALESCE(?, max_participants),
      points_reward = COALESCE(?, points_reward),
      interest_tags = COALESCE(?, interest_tags),
      status = COALESCE(?, status)
    WHERE id = ?
  `, [
    data.title ?? null, data.type ?? null, data.description ?? null,
    data.location ?? null, data.start_time ?? null, data.end_time ?? null,
    data.max_participants ?? null, data.points_reward ?? null,
    data.interest_tags ? JSON.stringify(data.interest_tags) : null,
    data.status ?? null, req.params.id
  ])
  res.json({ success: true })
})

router.post('/:id/signup', (req, res) => {
  const { elderly_id } = req.body
  const existing = queryOne('SELECT * FROM activity_signups WHERE activity_id = ? AND elderly_id = ?', [req.params.id, elderly_id])
  if (existing) return res.status(400).json({ error: '已报名该活动' })

  runQuery('INSERT INTO activity_signups (activity_id, elderly_id) VALUES (?, ?)', [req.params.id, elderly_id])
  res.json({ success: true })
})

router.post('/:id/cancel', (req, res) => {
  const { elderly_id } = req.body
  runQuery('DELETE FROM activity_signups WHERE activity_id = ? AND elderly_id = ?', [req.params.id, elderly_id])
  res.json({ success: true })
})

router.post('/:id/checkin', requireRoles('admin', 'supervisor', 'social_worker'), (req, res) => {
  const { elderly_id } = req.body
  const signup = queryOne('SELECT * FROM activity_signups WHERE activity_id = ? AND elderly_id = ?', [req.params.id, elderly_id])
  if (!signup) return res.status(404).json({ error: '未找到报名记录' })
  if (signup.checked_in) return res.status(400).json({ error: '已签到' })

  runQuery('UPDATE activity_signups SET checked_in = 1, checked_in_at = CURRENT_TIMESTAMP WHERE id = ?', [signup.id])

  const activity = queryOne('SELECT points_reward FROM activities WHERE id = ?', [req.params.id])
  if (activity?.points_reward) {
    runQuery('UPDATE elderly SET points = points + ? WHERE id = ?', [activity.points_reward, elderly_id])
  }

  res.json({ success: true, points_awarded: activity?.points_reward || 0 })
})

router.get('/recommend/:elderlyId', (req, res) => {
  const elderly = queryOne('SELECT interests FROM elderly WHERE id = ?', [req.params.elderlyId])
  const interests = elderly?.interests ? JSON.parse(elderly.interests) : []

  let sql = 'SELECT * FROM activities WHERE status = ?'
  const params = ['active']

  if (interests.length > 0) {
    const conditions = interests.map(() => 'interest_tags LIKE ?').join(' OR ')
    sql += ` AND (${conditions})`
    interests.forEach(tag => params.push(`%${tag}%`))
  }

  sql += ' ORDER BY start_time ASC LIMIT 10'
  const activities = queryAll(sql, params).map(a => ({
    ...a,
    interest_tags: a.interest_tags ? JSON.parse(a.interest_tags) : []
  }))
  res.json(activities)
})

router.delete('/:id', requireRoles('admin'), (req, res) => {
  runQuery('DELETE FROM activity_signups WHERE activity_id = ?', [req.params.id])
  runQuery('DELETE FROM activities WHERE id = ?', [req.params.id])
  res.json({ success: true })
})

export default router
