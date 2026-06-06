import { Router } from 'express'
import { queryAll, queryOne, runQuery } from '../db/database.js'
import { requireRoles } from '../middleware/auth.js'

const router = Router()

const calculateHealthScore = (age, medicalHistory, activityLevel) => {
  let score = 100
  if (age >= 85) score -= 25
  else if (age >= 80) score -= 15
  else if (age >= 75) score -= 10
  else if (age >= 70) score -= 5

  const mh = typeof medicalHistory === 'string' ? JSON.parse(medicalHistory || '[]') : (medicalHistory || [])
  score -= mh.length * 8

  if (activityLevel === 'low') score -= 10
  else if (activityLevel === 'high') score += 5

  return Math.max(0, Math.min(100, score))
}

const getCareLevel = (score) => {
  if (score >= 85) return 'independent'
  if (score >= 65) return 'semi_care'
  if (score >= 40) return 'full_care'
  return 'special_care'
}

const getRecommendedPackages = (careLevel) => {
  const packages = {
    independent: ['助餐'],
    semi_care: ['助餐', '助医'],
    full_care: ['助餐', '助浴', '助医', '助洁'],
    special_care: ['助餐', '助浴', '助医', '助洁', '康复']
  }
  return packages[careLevel] || ['助餐']
}

router.get('/', (req, res) => {
  const { name, building, care_level, status } = req.query
  let sql = 'SELECT * FROM elderly WHERE 1=1'
  const params = []

  if (name) { sql += ' AND name LIKE ?'; params.push(`%${name}%`) }
  if (building) { sql += ' AND building = ?'; params.push(building) }
  if (care_level) { sql += ' AND care_level = ?'; params.push(care_level) }
  if (status) { sql += ' AND status = ?'; params.push(status) }

  if (req.user.role === 'family') {
    sql += ' AND family_user_id = ?'
    params.push(req.user.id)
  }

  sql += ' ORDER BY created_at DESC'
  const list = queryAll(sql, params).map(e => ({
    ...e,
    medical_history: e.medical_history ? JSON.parse(e.medical_history) : [],
    allergies: e.allergies ? JSON.parse(e.allergies) : [],
    service_packages: e.service_packages ? JSON.parse(e.service_packages) : [],
    interests: e.interests ? JSON.parse(e.interests) : []
  }))
  res.json(list)
})

router.get('/:id', (req, res) => {
  const elderly = queryOne('SELECT * FROM elderly WHERE id = ?', [req.params.id])
  if (!elderly) {
    return res.status(404).json({ error: '老人不存在' })
  }

  if (req.user.role === 'family' && elderly.family_user_id !== req.user.id) {
    return res.status(403).json({ error: '无权访问该老人信息' })
  }

  res.json({
    ...elderly,
    medical_history: elderly.medical_history ? JSON.parse(elderly.medical_history) : [],
    allergies: elderly.allergies ? JSON.parse(elderly.allergies) : [],
    service_packages: elderly.service_packages ? JSON.parse(elderly.service_packages) : [],
    interests: elderly.interests ? JSON.parse(elderly.interests) : []
  })
})

router.post('/', requireRoles('admin', 'supervisor', 'social_worker'), (req, res) => {
  const data = req.body
  const healthScore = data.health_score || calculateHealthScore(data.age || 70, data.medical_history, data.activity_level || 'medium')
  const careLevel = data.care_level || getCareLevel(healthScore)
  const servicePackages = data.service_packages || getRecommendedPackages(careLevel)

  const result = runQuery(`
    INSERT INTO elderly (name, gender, age, id_card, phone, building, room, address, latitude, longitude,
      medical_history, allergies, emergency_contact_name, emergency_contact_phone, emergency_contact_relation,
      health_score, care_level, activity_level, service_packages, interests, points, family_user_id, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    data.name, data.gender || null, data.age || null, data.id_card || null, data.phone || null,
    data.building || null, data.room || null, data.address || null, data.latitude || null, data.longitude || null,
    JSON.stringify(data.medical_history || []), JSON.stringify(data.allergies || []),
    data.emergency_contact_name || null, data.emergency_contact_phone || null, data.emergency_contact_relation || null,
    healthScore, careLevel, data.activity_level || 'medium', JSON.stringify(servicePackages),
    JSON.stringify(data.interests || []), data.points || 0, data.family_user_id || null, data.status || 'active'
  ])

  res.status(201).json({
    id: result.lastInsertRowid,
    health_score: healthScore,
    care_level: careLevel,
    service_packages: servicePackages
  })
})

router.put('/:id', requireRoles('admin', 'supervisor'), (req, res) => {
  const data = req.body
  const existing = queryOne('SELECT * FROM elderly WHERE id = ?', [req.params.id])
  if (!existing) return res.status(404).json({ error: '老人不存在' })

  runQuery(`
    UPDATE elderly SET
      name = COALESCE(?, name),
      gender = COALESCE(?, gender),
      age = COALESCE(?, age),
      phone = COALESCE(?, phone),
      building = COALESCE(?, building),
      room = COALESCE(?, room),
      address = COALESCE(?, address),
      latitude = COALESCE(?, latitude),
      longitude = COALESCE(?, longitude),
      medical_history = COALESCE(?, medical_history),
      allergies = COALESCE(?, allergies),
      emergency_contact_name = COALESCE(?, emergency_contact_name),
      emergency_contact_phone = COALESCE(?, emergency_contact_phone),
      care_level = COALESCE(?, care_level),
      service_packages = COALESCE(?, service_packages),
      interests = COALESCE(?, interests),
      points = COALESCE(?, points),
      status = COALESCE(?, status)
    WHERE id = ?
  `, [
    data.name ?? null, data.gender ?? null, data.age ?? null, data.phone ?? null,
    data.building ?? null, data.room ?? null, data.address ?? null,
    data.latitude ?? null, data.longitude ?? null,
    data.medical_history ? JSON.stringify(data.medical_history) : null,
    data.allergies ? JSON.stringify(data.allergies) : null,
    data.emergency_contact_name ?? null, data.emergency_contact_phone ?? null,
    data.care_level ?? null,
    data.service_packages ? JSON.stringify(data.service_packages) : null,
    data.interests ? JSON.stringify(data.interests) : null,
    data.points ?? null, data.status ?? null,
    req.params.id
  ])

  res.json({ success: true })
})

router.delete('/:id', requireRoles('admin'), (req, res) => {
  runQuery('DELETE FROM elderly WHERE id = ?', [req.params.id])
  res.json({ success: true })
})

router.post('/:id/evaluate', (req, res) => {
  const { age, medical_history, activity_level } = req.body
  const score = calculateHealthScore(age || 70, medical_history, activity_level || 'medium')
  const careLevel = getCareLevel(score)
  const packages = getRecommendedPackages(careLevel)
  res.json({ health_score: score, care_level: careLevel, service_packages: packages })
})

export default router
