import express from 'express'
import cors from 'cors'
import http from 'http'
import { Server } from 'socket.io'
import path from 'path'
import { fileURLToPath } from 'url'

import authRoutes from './routes/auth.js'
import elderlyRoutes from './routes/elderly.js'
import caregiverRoutes from './routes/caregivers.js'
import orderRoutes from './routes/orders.js'
import healthRoutes from './routes/health.js'
import emergencyRoutes from './routes/emergency.js'
import activityRoutes from './routes/activities.js'
import paymentRoutes from './routes/payments.js'
import reportRoutes from './routes/reports.js'
import giftRoutes from './routes/gifts.js'

import { authenticateToken } from './middleware/auth.js'
import { initScheduledTasks } from './services/scheduler.js'
import { initHealthSimulator } from './services/healthSimulator.js'
import { initDB } from './db/database.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const startServer = async () => {
  await initDB()

  const app = express()
  const server = http.createServer(app)

  const io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST']
    }
  })

  app.use(cors())
  app.use(express.json())
  app.use(express.urlencoded({ extended: true }))

  app.use('/api/auth', authRoutes)
  app.use('/api/elderly', authenticateToken, elderlyRoutes)
  app.use('/api/caregivers', authenticateToken, caregiverRoutes)
  app.use('/api/orders', authenticateToken, orderRoutes)
  app.use('/api/health', authenticateToken, healthRoutes)
  app.use('/api/emergency', authenticateToken, emergencyRoutes)
  app.use('/api/activities', authenticateToken, activityRoutes)
  app.use('/api/payments', authenticateToken, paymentRoutes)
  app.use('/api/reports', authenticateToken, reportRoutes)
  app.use('/api/gifts', authenticateToken, giftRoutes)

  app.get('/api/health-check', (req, res) => {
    res.json({ status: 'ok', message: '智慧养老平台后端服务运行正常' })
  })

  io.on('connection', (socket) => {
    console.log('客户端已连接:', socket.id)

    socket.on('join-room', (room) => {
      socket.join(room)
      console.log(`Socket ${socket.id} 加入房间: ${room}`)
    })

    socket.on('disconnect', () => {
      console.log('客户端已断开:', socket.id)
    })
  })

  global.io = io

  initScheduledTasks()
  initHealthSimulator()

  const PORT = process.env.PORT || 3002
  server.listen(PORT, () => {
    console.log(`🚀 智慧养老平台后端服务已启动`)
    console.log(`📍 HTTP API: http://localhost:${PORT}`)
    console.log(`🔌 WebSocket: ws://localhost:${PORT}`)
    console.log(`📊 健康检查: http://localhost:${PORT}/api/health-check`)
  })
}

startServer().catch(err => {
  console.error('服务启动失败:', err)
  process.exit(1)
})
