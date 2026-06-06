import { Router } from 'express'
import { queryAll, queryOne, runQuery } from '../db/database.js'
import { requireRoles } from '../middleware/auth.js'
import config from '../config.js'

const router = Router()

const haversineDistance = (lat1, lon1, lat2, lon2) => {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 9999
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

router.get('/', (req, res) => {
  const { status, elderly_id } = req.query
  let sql = `
    SELECT ec.*, e.name as elderly_name, e.phone as elderly_phone, e.building, e.room,
           c.name as caregiver_name
    FROM emergency_calls ec
    LEFT JOIN elderly e ON ec.elderly_id = e.id
    LEFT JOIN caregivers c ON ec.caregiver_id = c.id
    WHERE 1=1
  `
  const params = []

  if (status) { sql += ' AND ec.status = ?'; params.push(status) }
  if (elderly_id) { sql += ' AND ec.elderly_id = ?'; params.push(elderly_id) }

  if (req.user.role === 'family') {
    sql += ' AND e.family_user_id = ?'
    params.push(req.user.id)
  }

  sql += ' ORDER BY ec.created_at DESC'
  const calls = queryAll(sql, params)
  res.json(calls)
})

router.get('/:id', (req, res) => {
  const call = queryOne(`
    SELECT ec.*, e.name as elderly_name, e.phone as elderly_phone, e.building, e.room,
           c.name as caregiver_name
    FROM emergency_calls ec
    LEFT JOIN elderly e ON ec.elderly_id = e.id
    LEFT JOIN caregivers c ON ec.caregiver_id = c.id
    WHERE ec.id = ?
  `, [req.params.id])
  if (!call) return res.status(404).json({ error: '紧急呼叫不存在' })
  res.json(call)
})

router.get('/:id/nearby-caregivers', (req, res) => {
  const call = queryOne('SELECT * FROM emergency_calls WHERE id = ?', [req.params.id])
  if (!call) return res.status(404).json({ error: '紧急呼叫不存在' })

  const caregivers = queryAll("SELECT * FROM caregivers WHERE status IN ('idle', 'on_duty')").map(c => ({
    ...c,
    skills: c.skills ? JSON.parse(c.skills) : [],
    distance: haversineDistance(call.latitude, call.longitude, c.latitude, c.longitude)
  }))

  caregivers.sort((a, b) => a.distance - b.distance)
  res.json(caregivers.slice(0, 10))
})

router.post('/', (req, res) => {
  const { elderly_id, latitude, longitude, notes } = req.body

  if (!elderly_id) {
    return res.status(400).json({ error: '缺少elderly_id' })
  }

  let lat = latitude, lon = longitude
  if (!lat || !lon) {
    const elderly = queryOne('SELECT latitude, longitude FROM elderly WHERE id = ?', [elderly_id])
    lat = elderly?.latitude
    lon = elderly?.longitude
  }

  const result = runQuery(`
    INSERT INTO emergency_calls (elderly_id, latitude, longitude, status, notes)
    VALUES (?, ?, ?, ?, ?)
  `, [elderly_id, lat || null, lon || null, 'pending', notes || null])

  const callId = result.lastInsertRowid

  setTimeout(() => {
    const current = queryOne('SELECT * FROM emergency_calls WHERE id = ?', [callId])
    if (current && current.status === 'pending' && !current.escalated) {
      runQuery('UPDATE emergency_calls SET escalated = 1, escalated_at = CURRENT_TIMESTAMP WHERE id = ?', [callId])
      if (global.io) {
        global.io.emit('emergency:escalated', { id: callId, elderly_id, message: '紧急呼叫超时未响应，已升级通知片区主管' })
      }
    }
  }, config.EMERGENCY_ESCALATION_SECONDS * 1000)

  if (global.io) {
    global.io.emit('emergency:created', {
      id: callId,
      elderly_id,
      latitude: lat,
      longitude: lon,
      created_at: new Date().toISOString()
    })
  }

  res.status(201).json({ id: callId, escalation_seconds: config.EMERGENCY_ESCALATION_SECONDS })
})

router.post('/:id/assign', requireRoles('admin', 'supervisor'), (req, res) => {
  const { caregiver_id } = req.body
  runQuery('UPDATE emergency_calls SET caregiver_id = ?, status = ? WHERE id = ?',
    [caregiver_id, 'dispatched', req.params.id])
  runQuery('UPDATE caregivers SET status = ? WHERE id = ?', ['busy', caregiver_id])

  if (global.io) {
    global.io.emit('emergency:assigned', { id: req.params.id, caregiver_id })
  }

  res.json({ success: true })
})

router.post('/:id/handle', (req, res) => {
  const call = queryOne('SELECT * FROM emergency_calls WHERE id = ?', [req.params.id])
  runQuery('UPDATE emergency_calls SET status = ?, handled_at = CURRENT_TIMESTAMP, handled_by = ? WHERE id = ?',
    ['handled', req.user.id, req.params.id])

  if (call?.caregiver_id) {
    runQuery("UPDATE caregivers SET status = 'idle' WHERE id = ?", [call.caregiver_id])
  }

  res.json({ success: true })
})

router.delete('/:id', requireRoles('admin'), (req, res) => {
  runQuery('DELETE FROM emergency_calls WHERE id = ?', [req.params.id])
  res.json({ success: true })
})

export default router
