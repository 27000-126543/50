import { Router } from 'express'
import { queryAll, queryOne, runQuery } from '../db/database.js'
import config from '../config.js'

const router = Router()

const checkAbnormal = (data) => {
  const types = []
  const t = config.HEALTH_THRESHOLDS

  if (data.heart_rate && (data.heart_rate < t.HEART_RATE.min || data.heart_rate > t.HEART_RATE.max)) {
    types.push('heart_rate')
  }
  if (data.systolic && (data.systolic < t.BLOOD_PRESSURE_SYSTOLIC.min || data.systolic > t.BLOOD_PRESSURE_SYSTOLIC.max)) {
    types.push('systolic')
  }
  if (data.diastolic && (data.diastolic < t.BLOOD_PRESSURE_DIASTOLIC.min || data.diastolic > t.BLOOD_PRESSURE_DIASTOLIC.max)) {
    types.push('diastolic')
  }
  if (data.blood_oxygen && data.blood_oxygen < t.BLOOD_OXYGEN.min) {
    types.push('blood_oxygen')
  }
  if (data.temperature && (data.temperature < t.TEMPERATURE.min || data.temperature > t.TEMPERATURE.max)) {
    types.push('temperature')
  }

  return types
}

const alertMessages = {
  heart_rate: (v) => `心率异常：${v} 次/分钟`,
  systolic: (v) => `收缩压异常：${v} mmHg`,
  diastolic: (v) => `舒张压异常：${v} mmHg`,
  blood_oxygen: (v) => `血氧异常：${v}%`,
  temperature: (v) => `体温异常：${v}°C`
}

router.get('/data', (req, res) => {
  const { elderly_id, start_date, end_date, limit } = req.query
  let sql = 'SELECT * FROM health_data WHERE 1=1'
  const params = []

  if (elderly_id) { sql += ' AND elderly_id = ?'; params.push(elderly_id) }
  if (start_date) { sql += ' AND created_at >= ?'; params.push(start_date) }
  if (end_date) { sql += ' AND created_at <= ?'; params.push(end_date) }

  sql += ' ORDER BY created_at DESC'
  if (limit) { sql += ' LIMIT ?'; params.push(parseInt(limit)) }

  const data = queryAll(sql, params)
  res.json(data)
})

router.get('/latest/:elderlyId', (req, res) => {
  const data = queryOne('SELECT * FROM health_data WHERE elderly_id = ? ORDER BY created_at DESC LIMIT 1', [req.params.elderlyId])
  res.json(data || null)
})

router.get('/alerts', (req, res) => {
  const { status, elderly_id, limit } = req.query
  let sql = `
    SELECT a.*, e.name as elderly_name, e.building, e.room
    FROM health_alerts a
    LEFT JOIN elderly e ON a.elderly_id = e.id
    WHERE 1=1
  `
  const params = []

  if (status) { sql += ' AND a.status = ?'; params.push(status) }
  if (elderly_id) { sql += ' AND a.elderly_id = ?'; params.push(elderly_id) }

  if (req.user.role === 'family') {
    sql += ' AND e.family_user_id = ?'
    params.push(req.user.id)
  }

  sql += ' ORDER BY a.created_at DESC'
  if (limit) { sql += ' LIMIT ?'; params.push(parseInt(limit)) }

  const alerts = queryAll(sql, params)
  res.json(alerts)
})

router.post('/data', (req, res) => {
  const { elderly_id, heart_rate, systolic, diastolic, blood_oxygen, temperature } = req.body

  if (!elderly_id) {
    return res.status(400).json({ error: '缺少elderly_id' })
  }

  const abnormalTypes = checkAbnormal({ heart_rate, systolic, diastolic, blood_oxygen, temperature })
  const isAbnormal = abnormalTypes.length > 0

  const result = runQuery(`
    INSERT INTO health_data (elderly_id, heart_rate, systolic, diastolic, blood_oxygen, temperature, is_abnormal, abnormal_types)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    elderly_id, heart_rate || null, systolic || null, diastolic || null,
    blood_oxygen || null, temperature || null, isAbnormal ? 1 : 0,
    JSON.stringify(abnormalTypes)
  ])

  if (isAbnormal && global.io) {
    abnormalTypes.forEach(type => {
      const value = type === 'heart_rate' ? heart_rate :
                    type === 'systolic' ? systolic :
                    type === 'diastolic' ? diastolic :
                    type === 'blood_oxygen' ? blood_oxygen : temperature

      const alertResult = runQuery(`
        INSERT INTO health_alerts (elderly_id, alert_type, message, metric, value, threshold, status)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [
        elderly_id, type, alertMessages[type](value), type, value,
        JSON.stringify(config.HEALTH_THRESHOLDS[type.toUpperCase()] || {}),
        'pending'
      ])

      global.io.emit('health:alert', {
        id: alertResult.lastInsertRowid,
        elderly_id,
        type,
        message: alertMessages[type](value),
        value,
        created_at: new Date().toISOString()
      })
    })
  }

  if (global.io) {
    global.io.emit('health:data', {
      id: result.lastInsertRowid,
      elderly_id,
      heart_rate,
      systolic,
      diastolic,
      blood_oxygen,
      temperature,
      is_abnormal: isAbnormal,
      created_at: new Date().toISOString()
    })
  }

  res.status(201).json({ id: result.lastInsertRowid, is_abnormal: isAbnormal, abnormal_types: abnormalTypes })
})

router.post('/alerts/:id/handle', (req, res) => {
  runQuery('UPDATE health_alerts SET status = ?, handled_by = ?, handled_at = CURRENT_TIMESTAMP WHERE id = ?',
    ['handled', req.user.id, req.params.id])
  res.json({ success: true })
})

export default router
