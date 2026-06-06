import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { queryOne } from '../db/database.js'
import config from '../config.js'
import { authenticateToken } from '../middleware/auth.js'

const router = Router()

router.post('/login', (req, res) => {
  const { username, password } = req.body

  if (!username || !password) {
    return res.status(400).json({ error: '用户名和密码不能为空' })
  }

  const user = queryOne('SELECT * FROM users WHERE username = ?', [username])
  if (!user) {
    return res.status(401).json({ error: '用户名或密码错误' })
  }

  const isValid = bcrypt.compareSync(password, user.password)
  if (!isValid) {
    return res.status(401).json({ error: '用户名或密码错误' })
  }

  const token = jwt.sign(
    { id: user.id, username: user.username, role: user.role, name: user.name, area: user.area },
    config.JWT_SECRET,
    { expiresIn: config.JWT_EXPIRES_IN }
  )

  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      phone: user.phone,
      area: user.area
    }
  })
})

router.get('/me', authenticateToken, (req, res) => {
  const user = queryOne('SELECT id, username, name, role, phone, area, created_at FROM users WHERE id = ?', [req.user.id])
  if (!user) {
    return res.status(404).json({ error: '用户不存在' })
  }
  res.json(user)
})

router.post('/verify-token', authenticateToken, (req, res) => {
  const user = queryOne('SELECT id, username, name, role, phone, area FROM users WHERE id = ?', [req.user.id])
  res.json({ valid: true, user })
})

export default router
