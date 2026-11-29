import crypto from 'node:crypto'
import { adminCookieName, authCookieOptions, createAdminToken } from '../config/auth.js'

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a), 'utf8')
  const bufB = Buffer.from(String(b), 'utf8')
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

export function adminSignIn(request, response) {
  const configuredEmail = process.env.ADMIN_EMAIL?.trim()
  const configuredPassword = process.env.ADMIN_PASSWORD

  if (!configuredEmail || !configuredPassword) {
    return response.status(500).json({ error: 'ADMIN_EMAIL and ADMIN_PASSWORD must be configured in backend .env.' })
  }

  const { email, password } = request.body ?? {}
  const normalizedInputEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
  const inputPassword = typeof password === 'string' ? password : ''

  const emailMatches = safeEqual(normalizedInputEmail, configuredEmail.toLowerCase())
  const passwordMatches = safeEqual(inputPassword, configuredPassword)

  if (!emailMatches || !passwordMatches) {
    return response.status(401).json({ error: 'Invalid admin email or password.' })
  }

  response.cookie(adminCookieName, createAdminToken(configuredEmail), authCookieOptions())
  return response.json({ admin: { email: configuredEmail } })
}

export function getCurrentAdmin(request, response) {
  return response.json({ admin: request.admin })
}

export function adminSignOut(_request, response) {
  const { maxAge: _maxAge, ...clearOptions } = authCookieOptions()
  response.clearCookie(adminCookieName, clearOptions)
  return response.json({ signedOut: true })
}
