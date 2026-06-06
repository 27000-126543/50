import { Router } from 'express'
import { queryAll, queryOne, runQuery } from '../db/database.js'
import { requireRoles } from '../middleware/auth.js'

const router = Router()

const haversineDistance = (lat1, lon1, lat2, lon2) => {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 9999
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

const serviceTypeMap = {
  meal: '助餐', bathing: '助浴', medical: '助医', cleaning: '助洁', rehab: '康复'
}

router.get('/recommend-caregivers/:orderId', (req, res) => {
  const order = queryOne('SELECT * FROM service_orders WHERE id = ?', [req.params.orderId])
  if (!order) return res.status(404).json({ error: '工单不存在' })

  const elderly = queryOne('SELECT * FROM elderly WHERE id = ?', [order.elderly_id])
  const requiredSkill = serviceTypeMap[order.service_type] || order.service_type

  const caregivers = queryAll(`
    SELECT * FROM caregivers WHERE status IN ('idle', 'on_duty')
  `).map(c => ({
    ...c,
    skills: c.skills ? JSON.parse(c.skills) : [],
    distance: haversineDistance(elderly?.latitude, elderly?.longitude, c.latitude, c.longitude)
  }))

  const scored = caregivers.map(c => {
    let score = 0
    if (c.skills.includes(requiredSkill)) score += 50
    score += c.rating * 5
    if (c.status === 'idle') score += 10
    score += Math.max(0, 20 - c.distance * 2)
    return { ...c, match_score: Math.round(score) }
  })

  scored.sort((a, b) => b.match_score - a.match_score)
  res.json(scored)
})

router.get('/', (req, res) => {
  const { status, elderly_id, caregiver_id, service_type } = req.query
  let sql = 'SELECT o.*, e.name as elderly_name, c.name as caregiver_name FROM service_orders o LEFT JOIN elderly e ON o.elderly_id = e.id LEFT JOIN caregivers c ON o.caregiver_id = c.id WHERE 1=1'
  const params = []

  if (status) { sql += ' AND o.status = ?'; params.push(status) }
  if (elderly_id) { sql += ' AND o.elderly_id = ?'; params.push(elderly_id) }
  if (caregiver_id) { sql += ' AND o.caregiver_id = ?'; params.push(caregiver_id) }
  if (service_type) { sql += ' AND o.service_type = ?'; params.push(service_type) }

  if (req.user.role === 'family') {
    sql += ' AND e.family_user_id = ?'
    params.push(req.user.id)
  } else if (req.user.role === 'caregiver') {
    sql += ' AND (o.caregiver_id IS NULL OR o.caregiver_id IN (SELECT id FROM caregivers WHERE user_id = ?))'
    params.push(req.user.id)
  } else if (req.user.role === 'supervisor') {
    sql += ' AND c.area = ?'
    params.push(req.user.area)
  }

  sql += ' ORDER BY o.created_at DESC'
  const list = queryAll(sql, params)
  res.json(list)
})

router.get('/:id', (req, res) => {
  const order = queryOne(`
    SELECT o.*, e.name as elderly_name, e.phone as elderly_phone, e.building, e.room,
           c.name as caregiver_name, c.phone as caregiver_phone
    FROM service_orders o
    LEFT JOIN elderly e ON o.elderly_id = e.id
    LEFT JOIN caregivers c ON o.caregiver_id = c.id
    WHERE o.id = ?
  `, [req.params.id])
  if (!order) return res.status(404).json({ error: '工单不存在' })
  res.json(order)
})

router.post('/', (req, res) => {
  const data = req.body
  const result = runQuery(`
    INSERT INTO service_orders (elderly_id, service_type, description, scheduled_time, cost, created_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `, [
    data.elderly_id, data.service_type, data.description || null,
    data.scheduled_time || null, data.cost || 0, req.user.id
  ])

  if (global.io) {
    global.io.emit('order:created', { id: result.lastInsertRowid, ...data })
  }

  res.status(201).json({ id: result.lastInsertRowid })
})

router.post('/:id/assign', requireRoles('admin', 'supervisor'), (req, res) => {
  const { caregiver_id } = req.body
  runQuery('UPDATE service_orders SET caregiver_id = ?, status = ?, assigned_at = CURRENT_TIMESTAMP WHERE id = ?', [caregiver_id, 'assigned', req.params.id])

  if (global.io) {
    global.io.emit('order:assigned', { order_id: req.params.id, caregiver_id })
  }

  res.json({ success: true })
})

router.post('/:id/auto-assign', requireRoles('admin', 'supervisor'), (req, res) => {
  const order = queryOne('SELECT * FROM service_orders WHERE id = ?', [req.params.id])
  if (!order) return res.status(404).json({ error: '工单不存在' })

  const elderly = queryOne('SELECT * FROM elderly WHERE id = ?', [order.elderly_id])
  const requiredSkill = serviceTypeMap[order.service_type]

  const caregivers = queryAll("SELECT * FROM caregivers WHERE status IN ('idle', 'on_duty')").map(c => ({
    ...c,
    skills: c.skills ? JSON.parse(c.skills) : [],
    distance: haversineDistance(elderly?.latitude, elderly?.longitude, c.latitude, c.longitude)
  }))

  const scored = caregivers.map(c => {
    let score = 0
    if (c.skills.includes(requiredSkill)) score += 50
    score += c.rating * 5
    if (c.status === 'idle') score += 10
    score += Math.max(0, 20 - c.distance * 2)
    return { ...c, score }
  })

  scored.sort((a, b) => b.score - a.score)
  const best = scored[0]

  if (best) {
    runQuery('UPDATE service_orders SET caregiver_id = ?, status = ?, assigned_at = CURRENT_TIMESTAMP WHERE id = ?', [best.id, 'assigned', req.params.id])
    runQuery('UPDATE caregivers SET status = ? WHERE id = ?', ['busy', best.id])
    res.json({ success: true, caregiver: best, score: best.score })
  } else {
    res.status(400).json({ error: '没有可用的护工' })
  }
})

router.post('/:id/start', (req, res) => {
  runQuery("UPDATE service_orders SET status = 'in_progress', started_at = CURRENT_TIMESTAMP WHERE id = ?", [req.params.id])
  res.json({ success: true })
})

router.post('/:id/complete', (req, res) => {
  const { rating, feedback } = req.body
  const order = queryOne('SELECT * FROM service_orders WHERE id = ?', [req.params.id])

  runQuery(
    "UPDATE service_orders SET status = 'completed', completed_at = CURRENT_TIMESTAMP, rating = ?, feedback = ? WHERE id = ?",
    [rating || null, feedback || null, req.params.id]
  )

  if (order?.caregiver_id && rating) {
    const caregiver = queryOne('SELECT * FROM caregivers WHERE id = ?', [order.caregiver_id])
    if (caregiver) {
      const newCount = caregiver.rating_count + 1
      const newRating = ((caregiver.rating * caregiver.rating_count) + rating) / newCount
      runQuery('UPDATE caregivers SET rating = ?, rating_count = ?, status = ? WHERE id = ?',
        [Math.round(newRating * 10) / 10, newCount, 'idle', order.caregiver_id])
    }
  } else if (order?.caregiver_id) {
    runQuery("UPDATE caregivers SET status = 'idle' WHERE id = ?", [order.caregiver_id])
  }

  if (order?.cost > 0) {
    const dueDate = new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 19)
    runQuery('INSERT INTO payments (elderly_id, order_id, amount, type, description, status, due_date) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [order.elderly_id, order.id, order.cost, 'service', `工单#${order.id}服务费`, 'unpaid', dueDate])
  }

  if (global.io) {
    global.io.emit('order:completed', { id: req.params.id, rating })
  }

  res.json({ success: true })
})

router.put('/:id', (req, res) => {
  const data = req.body
  runQuery(`
    UPDATE service_orders SET
      description = COALESCE(?, description),
      scheduled_time = COALESCE(?, scheduled_time),
      cost = COALESCE(?, cost)
    WHERE id = ?
  `, [data.description ?? null, data.scheduled_time ?? null, data.cost ?? null, req.params.id])
  res.json({ success: true })
})

router.delete('/:id', requireRoles('admin'), (req, res) => {
  runQuery('DELETE FROM service_orders WHERE id = ?', [req.params.id])
  res.json({ success: true })
})

export default router
