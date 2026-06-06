import { queryAll, runQuery, queryOne } from '../db/database.js'
import config from '../config.js'

export const initHealthSimulator = () => {
  console.log('💓 健康数据模拟已启动 (每8秒推送一次)')

  setInterval(() => {
    simulateHealthDataPush()
  }, 8000)
}

const randomInRange = (min, max, decimals = 0) => {
  const val = Math.random() * (max - min) + min
  return decimals > 0 ? Math.round(val * Math.pow(10, decimals)) / Math.pow(10, decimals) : Math.round(val)
}

const simulateHealthDataPush = () => {
  const elderlyList = queryAll("SELECT id FROM elderly WHERE status = 'active'")
  if (elderlyList.length === 0) return

  const target = elderlyList[Math.floor(Math.random() * elderlyList.length)]

  const abnormalChance = Math.random() < 0.12

  let heartRate, systolic, diastolic, bloodOxygen, temperature

  if (abnormalChance) {
    const abnormalType = Math.floor(Math.random() * 4)
    heartRate = abnormalType === 0 ? randomInRange(40, 55) : randomInRange(65, 95)
    systolic = abnormalType === 1 ? randomInRange(150, 180) : randomInRange(100, 135)
    diastolic = abnormalType === 1 ? randomInRange(95, 110) : randomInRange(65, 85)
    bloodOxygen = abnormalType === 2 ? randomInRange(85, 93) : randomInRange(96, 99)
    temperature = abnormalType === 3 ? randomInRange(37.6, 39.0, 1) : randomInRange(36.2, 37.2, 1)
  } else {
    heartRate = randomInRange(65, 90)
    systolic = randomInRange(100, 138)
    diastolic = randomInRange(65, 88)
    bloodOxygen = randomInRange(96, 99)
    temperature = randomInRange(36.2, 37.2, 1)
  }

  const abnormalTypes = []
  const t = config.HEALTH_THRESHOLDS

  if (heartRate < t.HEART_RATE.min || heartRate > t.HEART_RATE.max) abnormalTypes.push('heart_rate')
  if (systolic < t.BLOOD_PRESSURE_SYSTOLIC.min || systolic > t.BLOOD_PRESSURE_SYSTOLIC.max) abnormalTypes.push('systolic')
  if (diastolic < t.BLOOD_PRESSURE_DIASTOLIC.min || diastolic > t.BLOOD_PRESSURE_DIASTOLIC.max) abnormalTypes.push('diastolic')
  if (bloodOxygen < t.BLOOD_OXYGEN.min) abnormalTypes.push('blood_oxygen')
  if (temperature < t.TEMPERATURE.min || temperature > t.TEMPERATURE.max) abnormalTypes.push('temperature')

  const isAbnormal = abnormalTypes.length > 0

  const result = runQuery(`
    INSERT INTO health_data (elderly_id, heart_rate, systolic, diastolic, blood_oxygen, temperature, is_abnormal, abnormal_types)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `, [target.id, heartRate, systolic, diastolic, bloodOxygen, temperature, isAbnormal ? 1 : 0, JSON.stringify(abnormalTypes)])

  const data = {
    id: result.lastInsertRowid,
    elderly_id: target.id,
    heart_rate: heartRate,
    systolic,
    diastolic,
    blood_oxygen: bloodOxygen,
    temperature,
    is_abnormal: isAbnormal,
    created_at: new Date().toISOString()
  }

  if (global.io) {
    global.io.emit('health:data', data)
  }

  if (isAbnormal) {
    const alertMessages = {
      heart_rate: (v) => `心率异常：${v} 次/分钟`,
      systolic: (v) => `收缩压异常：${v} mmHg`,
      diastolic: (v) => `舒张压异常：${v} mmHg`,
      blood_oxygen: (v) => `血氧异常：${v}%`,
      temperature: (v) => `体温异常：${v}°C`
    }

    abnormalTypes.forEach(type => {
      const valueMap = {
        heart_rate: heartRate,
        systolic,
        diastolic,
        blood_oxygen: bloodOxygen,
        temperature
      }
      const value = valueMap[type]

      const alertResult = runQuery(`
        INSERT INTO health_alerts (elderly_id, alert_type, message, metric, value, threshold, status)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [
        target.id, type, alertMessages[type](value), type, value,
        JSON.stringify(config.HEALTH_THRESHOLDS[type.toUpperCase()] || {}),
        'pending'
      ])

      const elderly = queryOne('SELECT name, building, room, family_user_id FROM elderly WHERE id = ?', [target.id])

      if (elderly?.family_user_id) {
        runQuery(
          `INSERT INTO notifications (user_id, type, title, message, target_id) VALUES (?, ?, ?, ?, ?)`,
          [elderly.family_user_id, 'health', '健康预警通知',
            `${elderly.name}(${elderly.building}${elderly.room}) ${alertMessages[type](value)}`, alertResult.lastInsertRowid]
        )
      }

      if (global.io) {
        global.io.emit('health:alert', {
          id: alertResult.lastInsertRowid,
          elderly_id: target.id,
          elderly_name: elderly?.name,
          building: elderly?.building,
          room: elderly?.room,
          type,
          message: alertMessages[type](value),
          value,
          created_at: new Date().toISOString()
        })
      }
    })
  }
}
