import jwt from 'jsonwebtoken'
import config from '../config.js'

export const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization']
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7) : null

  if (!token) {
    return res.status(401).json({ error: '未提供认证令牌' })
  }

  try {
    const user = jwt.verify(token, config.JWT_SECRET)
    req.user = user
    next()
  } catch (err) {
    return res.status(403).json({ error: '令牌无效或已过期' })
  }
}

export const requireRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: '未认证' })
    }
    if (req.user.role === 'admin') return next()
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: '权限不足' })
    }
    next()
  }
}
