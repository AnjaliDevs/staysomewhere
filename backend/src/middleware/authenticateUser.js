import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { authCookieName, verifyAuthToken } from '../config/auth.js'

export async function requireUser(request, response, next) {
  const token = request.cookies?.[authCookieName]
  if (!token) {
    return response.status(401).json({ error: 'Please sign in to continue.' })
  }

  try {
    const payload = verifyAuthToken(token)
    if (typeof payload === 'string' || typeof payload.sub !== 'string') {
      return response.status(401).json({ error: 'Your session is invalid. Please sign in again.' })
    }

    const user = await User.findById(payload.sub)
    if (!user) {
      return response.status(401).json({ error: 'Your session has expired. Please sign in again.' })
    }
    if (user.status === 'suspended') {
      return response.status(403).json({ error: 'Your account has been suspended.' })
    }
    request.user = user
    return next()
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return response.status(401).json({ error: 'Your session is invalid. Please sign in again.' })
    }
    return next(error)
  }
}

export async function optionalUser(request, response, next) {
  if (!request.cookies?.[authCookieName]) return next()
  return requireUser(request, response, next)
}
