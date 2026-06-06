import { Router } from 'express'
import { queryAll, queryOne, runQuery } from '../db/database.js'
import { requireRoles } from '../middleware/auth.js'

const router = Router()

router.get('/', (req, res) => {
  const { status } = req.query
  let sql = 'SELECT * FROM gifts WHERE 1=1'
  const params = []
  if (status) { sql += ' AND status = ?'; params.push(status) }
  sql += ' ORDER BY points_cost ASC'
  res.json(queryAll(sql, params))
})

router.get('/:id', (req, res) => {
  const gift = queryOne('SELECT * FROM gifts WHERE id = ?', [req.params.id])
  if (!gift) return res.status(404).json({ error: '礼品不存在' })
  res.json(gift)
})

router.post('/', requireRoles('admin'), (req, res) => {
  const data = req.body
  const result = runQuery(`
    INSERT INTO gifts (name, description, image, points_cost, stock, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `, [
    data.name, data.description || null, data.image || null,
    data.points_cost, data.stock || 0, data.status || 'active'
  ])
  res.status(201).json({ id: result.lastInsertRowid })
})

router.put('/:id', requireRoles('admin'), (req, res) => {
  const data = req.body
  runQuery(`
    UPDATE gifts SET
      name = COALESCE(?, name),
      description = COALESCE(?, description),
      image = COALESCE(?, image),
      points_cost = COALESCE(?, points_cost),
      stock = COALESCE(?, stock),
      status = COALESCE(?, status)
    WHERE id = ?
  `, [
    data.name ?? null, data.description ?? null, data.image ?? null,
    data.points_cost ?? null, data.stock ?? null, data.status ?? null,
    req.params.id
  ])
  res.json({ success: true })
})

router.post('/:id/redeem', (req, res) => {
  const { elderly_id } = req.body
  const gift = queryOne('SELECT * FROM gifts WHERE id = ?', [req.params.id])
  if (!gift) return res.status(404).json({ error: '礼品不存在' })
  if (gift.stock <= 0) return res.status(400).json({ error: '库存不足' })

  const elderly = queryOne('SELECT points FROM elderly WHERE id = ?', [elderly_id])
  if (!elderly) return res.status(404).json({ error: '老人不存在' })
  if (elderly.points < gift.points_cost) return res.status(400).json({ error: '积分不足' })

  runQuery('UPDATE elderly SET points = points - ? WHERE id = ?', [gift.points_cost, elderly_id])
  runQuery('UPDATE gifts SET stock = stock - 1 WHERE id = ?', [req.params.id])
  runQuery('INSERT INTO gift_redemptions (gift_id, elderly_id, points_used, status) VALUES (?, ?, ?, ?)',
    [req.params.id, elderly_id, gift.points_cost, 'completed'])

  res.json({ success: true, remaining_points: elderly.points - gift.points_cost })
})

router.delete('/:id', requireRoles('admin'), (req, res) => {
  runQuery('DELETE FROM gifts WHERE id = ?', [req.params.id])
  res.json({ success: true })
})

router.get('/redemptions/list', requireRoles('admin', 'supervisor'), (req, res) => {
  const data = queryAll(`
    SELECT r.*, g.name as gift_name, e.name as elderly_name
    FROM gift_redemptions r
    LEFT JOIN gifts g ON r.gift_id = g.id
    LEFT JOIN elderly e ON r.elderly_id = e.id
    ORDER BY r.redeemed_at DESC
  `)
  res.json(data)
})

export default router
