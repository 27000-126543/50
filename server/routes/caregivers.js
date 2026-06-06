import { Router } from 'express'
import { queryAll, queryOne, runQuery } from '../db/database.js'
import { requireRoles } from '../middleware/auth.js'

const router = Router()

router.get('/', (req, res) => {
  const { name, status, skill, area } = req.query
  let sql = `
    SELECT c.*, u.username, u.role as user_role
    FROM caregivers c
    LEFT JOIN users u ON c.user_id = u.id
    WHERE 1=1
  `
  const params = []

  if (name) { sql += ' AND c.name LIKE ?'; params.push(`%${name}%`) }
  if (status) { sql += ' AND c.status = ?'; params.push(status) }
  if (area) { sql += ' AND c.area = ?'; params.push(area) }

  sql += ' ORDER BY c.rating DESC'
  let list = queryAll(sql, params).map(c => ({
    ...c,
    skills: c.skills ? JSON.parse(c.skills) : []
  }))

  if (skill) {
    list = list.filter(c => c.skills.includes(skill))
  }

  res.json(list)
})

router.get('/:id', (req, res) => {
  const caregiver = queryOne(`
    SELECT c.*, u.username, u.role as user_role
    FROM caregivers c
    LEFT JOIN users u ON c.user_id = u.id
    WHERE c.id = ?
  `, [req.params.id])
  if (!caregiver) return res.status(404).json({ error: '护工不存在' })
  res.json({ ...caregiver, skills: caregiver.skills ? JSON.parse(caregiver.skills) : [] })
})

router.post('/', requireRoles('admin', 'supervisor'), (req, res) => {
  const data = req.body
  const result = runQuery(`
    INSERT INTO caregivers (user_id, name, gender, age, phone, skills, status, latitude, longitude, area)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    data.user_id || null, data.name, data.gender || null, data.age || null, data.phone || null,
    JSON.stringify(data.skills || []), data.status || 'idle',
    data.latitude || null, data.longitude || null, data.area || null
  ])
  res.status(201).json({ id: result.lastInsertRowid })
})

router.put('/:id', requireRoles('admin', 'supervisor'), (req, res) => {
  const data = req.body
  runQuery(`
    UPDATE caregivers SET
      name = COALESCE(?, name),
      gender = COALESCE(?, gender),
      age = COALESCE(?, age),
      phone = COALESCE(?, phone),
      skills = COALESCE(?, skills),
      status = COALESCE(?, status),
      latitude = COALESCE(?, latitude),
      longitude = COALESCE(?, longitude),
      area = COALESCE(?, area)
    WHERE id = ?
  `, [
    data.name ?? null, data.gender ?? null, data.age ?? null, data.phone ?? null,
    data.skills ? JSON.stringify(data.skills) : null,
    data.status ?? null, data.latitude ?? null, data.longitude ?? null,
    data.area ?? null, req.params.id
  ])
  res.json({ success: true })
})

router.delete('/:id', requireRoles('admin'), (req, res) => {
  runQuery('DELETE FROM caregivers WHERE id = ?', [req.params.id])
  res.json({ success: true })
})

router.put('/:id/location', (req, res) => {
  const { latitude, longitude } = req.body
  runQuery('UPDATE caregivers SET latitude = ?, longitude = ? WHERE id = ?', [latitude, longitude, req.params.id])
  res.json({ success: true })
})

export default router
