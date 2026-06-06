import { Router } from 'express'
import { queryAll, queryOne, runQuery } from '../db/database.js'
import { requireRoles } from '../middleware/auth.js'
import config from '../config.js'

const router = Router()

router.get('/', (req, res) => {
  const { status, elderly_id, type } = req.query
  let sql = `
    SELECT p.*, e.name as elderly_name, e.building, e.room, o.service_type
    FROM payments p
    LEFT JOIN elderly e ON p.elderly_id = e.id
    LEFT JOIN service_orders o ON p.order_id = o.id
    WHERE 1=1
  `
  const params = []

  if (status) { sql += ' AND p.status = ?'; params.push(status) }
  if (elderly_id) { sql += ' AND p.elderly_id = ?'; params.push(elderly_id) }
  if (type) { sql += ' AND p.type = ?'; params.push(type) }

  if (req.user.role === 'family') {
    sql += ' AND e.family_user_id = ?'
    params.push(req.user.id)
  }

  sql += ' ORDER BY p.created_at DESC'
  const list = queryAll(sql, params)
  res.json(list)
})

router.get('/:id', (req, res) => {
  const payment = queryOne(`
    SELECT p.*, e.name as elderly_name, o.service_type
    FROM payments p
    LEFT JOIN elderly e ON p.elderly_id = e.id
    LEFT JOIN service_orders o ON p.order_id = o.id
    WHERE p.id = ?
  `, [req.params.id])
  if (!payment) return res.status(404).json({ error: '账单不存在' })
  res.json(payment)
})

router.post('/', requireRoles('admin', 'supervisor'), (req, res) => {
  const data = req.body
  const result = runQuery(`
    INSERT INTO payments (elderly_id, order_id, amount, type, description, status, due_date)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `, [
    data.elderly_id, data.order_id || null, data.amount, data.type || 'service',
    data.description || null, data.status || 'unpaid',
    data.due_date || new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 19)
  ])
  res.status(201).json({ id: result.lastInsertRowid })
})

router.post('/:id/pay', (req, res) => {
  const payment = queryOne('SELECT * FROM payments WHERE id = ?', [req.params.id])
  if (!payment) return res.status(404).json({ error: '账单不存在' })
  if (payment.status === 'paid') return res.status(400).json({ error: '账单已支付' })

  const { pay_method, transaction_id } = req.body

  runQuery('UPDATE payments SET status = ?, paid_at = CURRENT_TIMESTAMP WHERE id = ?',
    ['paid', req.params.id])

  const unpaid = queryOne('SELECT COUNT(*) as cnt FROM payments WHERE elderly_id = ? AND status = ?', [payment.elderly_id, 'unpaid'])
  if (unpaid?.cnt === 0) {
    const suspended = queryOne("SELECT COUNT(*) as cnt FROM payments WHERE elderly_id = ? AND suspended = 1", [payment.elderly_id])
    if (suspended?.cnt > 0) {
      runQuery("UPDATE payments SET suspended = 0 WHERE elderly_id = ? AND status = ?", [payment.elderly_id, 'paid'])
    }
  }

  if (global.io) {
    global.io.emit('payment:completed', { id: req.params.id, amount: payment.amount })
  }

  res.json({
    success: true,
    transaction_id: transaction_id || `MOCK_${Date.now()}`,
    pay_method: pay_method || 'wechat',
    paid_at: new Date().toISOString()
  })
})

router.post('/:id/remind', requireRoles('admin', 'supervisor'), (req, res) => {
  const payment = queryOne('SELECT * FROM payments WHERE id = ?', [req.params.id])
  if (!payment) return res.status(404).json({ error: '账单不存在' })

  runQuery(`
    INSERT INTO notifications (user_id, type, title, message, target_id)
    SELECT family_user_id, 'payment', '费用催缴通知', ?, ?
    FROM elderly WHERE id = ? AND family_user_id IS NOT NULL
  `, [`您有一笔 ¥${payment.amount} 的账单即将逾期，请尽快缴费`, req.params.id, payment.elderly_id])

  res.json({ success: true, message: '催缴通知已发送' })
})

router.put('/:id', requireRoles('admin', 'supervisor'), (req, res) => {
  const data = req.body
  runQuery(`
    UPDATE payments SET
      amount = COALESCE(?, amount),
      description = COALESCE(?, description),
      due_date = COALESCE(?, due_date)
    WHERE id = ?
  `, [data.amount ?? null, data.description ?? null, data.due_date ?? null, req.params.id])
  res.json({ success: true })
})

router.delete('/:id', requireRoles('admin'), (req, res) => {
  runQuery('DELETE FROM payments WHERE id = ?', [req.params.id])
  res.json({ success: true })
})

export default router
