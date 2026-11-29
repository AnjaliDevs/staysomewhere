import jwt from 'jsonwebtoken'
import { adminCookieName, verifyAdminToken } from '../config/auth.js'

export function requireAdmin(request, response, next) {
  const token = request.cookies?.[adminCookieName]
  if (!token) {
    return response.status(401).json({ error: 'Admin sign-in required.' })
  }

  const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  if (!configuredEmail) {
    return response.status(500).json({ error: 'Admin credentials are not configured on the server.' })
  }

  try {
    const payload = verifyAdminToken(token)
    if (
      typeof payload === 'string' ||
      payload.role !== 'admin' ||
      payload.email !== configuredEmail
    ) {
      return response.status(401).json({ error: 'Invalid admin session. Please sign in again.' })
    }

    request.admin = { email: configuredEmail }
    return next()
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return response.status(401).json({ error: 'Invalid admin session. Please sign in again.' })
    }
    return next(error)
  }
}
