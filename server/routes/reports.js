import { Router } from 'express'
import { queryAll, queryOne } from '../db/database.js'
import { requireRoles } from '../middleware/auth.js'

const router = Router()

const toCSV = (headers, rows) => {
  const csv = [
    headers.join(','),
    ...rows.map(r => headers.map(h => {
      const val = String(r[h] ?? '')
      return val.includes(',') || val.includes('"') || val.includes('\n')
        ? `"${val.replace(/"/g, '""')}"` : val
    }).join(','))
  ].join('\n')
  return '\uFEFF' + csv
}

router.get('/overview', (req, res) => {
  const { start_date, end_date, area } = req.query

  const totalElderly = queryOne('SELECT COUNT(*) as cnt FROM elderly WHERE status = ?', ['active']).cnt
  const totalCaregivers = queryOne('SELECT COUNT(*) as cnt FROM caregivers').cnt
  const onDutyCaregivers = queryOne("SELECT COUNT(*) as cnt FROM caregivers WHERE status IN ('on_duty', 'busy')").cnt

  let orderSql = 'SELECT COUNT(*) as cnt FROM service_orders WHERE 1=1'
  const orderParams = []
  if (start_date) { orderSql += ' AND created_at >= ?'; orderParams.push(start_date) }
  if (end_date) { orderSql += ' AND created_at <= ?'; orderParams.push(end_date) }
  const totalOrders = queryOne(orderSql, orderParams).cnt

  const completedOrdersRow = queryOne(orderSql.replace('COUNT(*) as cnt', "COUNT(CASE WHEN status = 'completed' THEN 1 END) as completedCnt"), orderParams)
  const completedOrders = completedOrdersRow ? (completedOrdersRow.completedCnt || 0) : 0

  let paySql = 'SELECT SUM(amount) as total FROM payments WHERE status = ?'
  const payParams = ['paid']
  if (start_date) { paySql += ' AND paid_at >= ?'; payParams.push(start_date) }
  if (end_date) { paySql += ' AND paid_at <= ?'; payParams.push(end_date) }
  const totalRevenue = queryOne(paySql, payParams).total || 0

  const pendingAlerts = queryOne("SELECT COUNT(*) as cnt FROM health_alerts WHERE status = 'pending'").cnt

  res.json({
    total_elderly: totalElderly,
    total_caregivers: totalCaregivers,
    caregiver_attendance_rate: totalCaregivers > 0 ? Math.round(onDutyCaregivers / totalCaregivers * 100) / 100 : 0,
    total_orders: totalOrders,
    completed_orders: completedOrders || 0,
    completion_rate: totalOrders > 0 ? Math.round((completedOrders || 0) / totalOrders * 10000) / 100 : 0,
    total_revenue: totalRevenue,
    pending_health_alerts: pendingAlerts
  })
})

router.get('/building-health', (req, res) => {
  const data = queryAll(`
    SELECT
      e.building,
      COUNT(DISTINCT e.id) as total_elderly,
      COUNT(DISTINCT CASE WHEN hd.is_abnormal = 1 THEN e.id END) as abnormal_count
    FROM elderly e
    LEFT JOIN health_data hd ON hd.id IN (
      SELECT id FROM health_data WHERE elderly_id = e.id ORDER BY created_at DESC LIMIT 1
    )
    WHERE e.status = 'active' AND e.building IS NOT NULL
    GROUP BY e.building
    ORDER BY e.building
  `)
  res.json(data)
})

router.get('/service-type-stats', (req, res) => {
  const { start_date, end_date } = req.query
  let sql = `
    SELECT service_type, COUNT(*) as count, SUM(cost) as revenue
    FROM service_orders WHERE status = 'completed'
  `
  const params = []
  if (start_date) { sql += ' AND created_at >= ?'; params.push(start_date) }
  if (end_date) { sql += ' AND created_at <= ?'; params.push(end_date) }
  sql += ' GROUP BY service_type'
  res.json(queryAll(sql, params))
})

router.get('/monthly-trend', (req, res) => {
  const data = queryAll(`
    SELECT
      strftime('%Y-%m', created_at) as month,
      COUNT(*) as order_count,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_count
    FROM service_orders
    WHERE created_at >= date('now', '-6 months')
    GROUP BY strftime('%Y-%m', created_at)
    ORDER BY month
  `)
  res.json(data)
})

router.get('/caregiver-rating', (req, res) => {
  const data = queryAll(`
    SELECT c.name, c.rating, c.rating_count, c.area
    FROM caregivers c
    WHERE c.rating_count > 0
    ORDER BY c.rating DESC
    LIMIT 10
  `)
  res.json(data)
})

router.get('/export/monthly', requireRoles('admin', 'supervisor'), (req, res) => {
  const { month } = req.query || {}
  const monthFilter = month || new Date().toISOString().slice(0, 7)

  const overview = queryOne(`
    SELECT
      (SELECT COUNT(*) FROM elderly WHERE status = 'active') as total_elderly,
      (SELECT COUNT(*) FROM caregivers) as total_caregivers,
      (SELECT COUNT(*) FROM service_orders WHERE strftime('%Y-%m', created_at) = ?) as total_orders,
      (SELECT COUNT(*) FROM service_orders WHERE status = 'completed' AND strftime('%Y-%m', created_at) = ?) as completed_orders,
      (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE status = 'paid' AND strftime('%Y-%m', paid_at) = ?) as total_revenue,
      (SELECT COUNT(*) FROM health_alerts WHERE strftime('%Y-%m', created_at) = ?) as health_alerts
  `, [monthFilter, monthFilter, monthFilter, monthFilter])

  const headers = ['指标', '数值']
  const rows = [
    { '指标': '统计月份', '数值': monthFilter },
    { '指标': '活跃老人数', '数值': overview.total_elderly },
    { '指标': '护工总数', '数值': overview.total_caregivers },
    { '指标': '工单总数', '数值': overview.total_orders },
    { '指标': '已完成工单数', '数值': overview.completed_orders },
    { '指标': '总营收(元)', '数值': overview.total_revenue },
    { '指标': '健康预警数', '数值': overview.health_alerts }
  ]

  const csv = toCSV(headers, rows)
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="monthly-report-${monthFilter}.csv"`)
  res.send(csv)
})

router.get('/export/orders', requireRoles('admin', 'supervisor'), (req, res) => {
  const { start_date, end_date, status, service_type } = req.query
  let sql = `
    SELECT
      o.id as 工单号,
      e.name as 老人姓名,
      e.building as 楼栋,
      e.room as 房间,
      o.service_type as 服务类型,
      o.status as 状态,
      c.name as 负责护工,
      o.scheduled_time as 预约时间,
      o.completed_at as 完成时间,
      o.cost as 费用,
      o.rating as 评分,
      o.feedback as 评价,
      o.created_at as 创建时间
    FROM service_orders o
    LEFT JOIN elderly e ON o.elderly_id = e.id
    LEFT JOIN caregivers c ON o.caregiver_id = c.id
    WHERE 1=1
  `
  const params = []
  if (start_date) { sql += ' AND o.created_at >= ?'; params.push(start_date) }
  if (end_date) { sql += ' AND o.created_at <= ?'; params.push(end_date) }
  if (status) { sql += ' AND o.status = ?'; params.push(status) }
  if (service_type) { sql += ' AND o.service_type = ?'; params.push(service_type) }
  sql += ' ORDER BY o.created_at DESC'

  const rows = queryAll(sql, params)
  const headers = ['工单号', '老人姓名', '楼栋', '房间', '服务类型', '状态', '负责护工', '预约时间', '完成时间', '费用', '评分', '评价', '创建时间']
  const csv = toCSV(headers, rows)

  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="orders-${Date.now()}.csv"`)
  res.send(csv)
})

export default router
