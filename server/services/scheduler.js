import cron from 'node-cron'
import dayjs from 'dayjs'
import { queryAll, runQuery, queryOne } from '../db/database.js'
import config from '../config.js'

export const initScheduledTasks = () => {
  console.log('⏰ 定时任务已初始化')

  cron.schedule('0 * * * *', () => {
    console.log('[定时任务] 检查紧急呼叫超时...')
    checkEmergencyEscalation()
  })

  cron.schedule('0 0 1 * *', () => {
    console.log('[定时任务] 检查欠费并暂停服务...')
    checkOverduePayments()
  })

  cron.schedule('*/5 * * * *', () => {
    checkEmergencyEscalation()
  })

  console.log('✅ 定时任务已启动: 紧急呼叫检查(每5分钟)、欠费检查(每月1号)')
}

const checkEmergencyEscalation = () => {
  const pendingCalls = queryAll(`
    SELECT * FROM emergency_calls
    WHERE status = 'pending' AND escalated = 0
    AND created_at <= datetime('now', '-${config.EMERGENCY_ESCALATION_SECONDS} seconds')
  `)

  pendingCalls.forEach(call => {
    runQuery('UPDATE emergency_calls SET escalated = 1, escalated_at = CURRENT_TIMESTAMP WHERE id = ?', [call.id])

    const supervisors = queryAll("SELECT id FROM users WHERE role = 'supervisor'")
    supervisors.forEach(s => {
      runQuery(
        `INSERT INTO notifications (user_id, type, title, message, target_id) VALUES (?, ?, ?, ?, ?)`,
        [s.id, 'emergency', '紧急呼叫升级通知', `紧急呼叫 #${call.id} 超时未响应，请立即处理`, call.id]
      )
    })

    if (global.io) {
      global.io.emit('emergency:escalated', {
        id: call.id,
        elderly_id: call.elderly_id,
        message: '紧急呼叫超时未响应，已升级通知片区主管'
      })
    }
  })

  if (pendingCalls.length > 0) {
    console.log(`⚠️ 已升级 ${pendingCalls.length} 条超时紧急呼叫`)
  }
}

const checkOverduePayments = () => {
  const overdueDays = config.OVERDUE_SUSPEND_DAYS

  const unpaidPayments = queryAll(`
    SELECT p.*, e.family_user_id
    FROM payments p
    LEFT JOIN elderly e ON p.elderly_id = e.id
    WHERE p.status = 'unpaid'
    AND p.due_date <= date('now', '-${overdueDays} days')
    AND p.suspended = 0
  `)

  unpaidPayments.forEach(payment => {
    runQuery('UPDATE payments SET suspended = 1 WHERE id = ?', [payment.id])

    if (payment.family_user_id) {
      runQuery(
        `INSERT INTO notifications (user_id, type, title, message, target_id) VALUES (?, ?, ?, ?, ?)`,
        [payment.family_user_id, 'payment', '服务暂停通知',
          `账单 #${payment.id} 已逾期超过${overdueDays}天，相关服务已暂停，请尽快缴费`, payment.id]
      )
    }

    if (global.io) {
      global.io.emit('payment:suspended', {
        id: payment.id,
        elderly_id: payment.elderly_id,
        amount: payment.amount,
        message: `账单逾期超过${overdueDays}天，服务已暂停`
      })
    }
  })

  if (unpaidPayments.length > 0) {
    console.log(`🔴 已暂停 ${unpaidPayments.length} 笔逾期账单服务`)
  }
}
