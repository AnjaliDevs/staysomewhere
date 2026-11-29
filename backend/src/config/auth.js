import jwt from 'jsonwebtoken'

export const authCookieName = 'stay_somewhere_session'
export const adminCookieName = 'stay_somewhere_admin_session'
export const authTokenLifetimeSeconds = 7 * 24 * 60 * 60

export function getAuthSecret() {
  const secret = process.env.JWT_SECRET
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error('JWT_SECRET must be set to a random value of at least 32 bytes.')
  }
  return secret
}

export function createAuthToken(userId) {
  return jwt.sign({ sub: String(userId) }, getAuthSecret(), {
    algorithm: 'HS256',
    expiresIn: authTokenLifetimeSeconds,
  })
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getAuthSecret(), { algorithms: ['HS256'] })
}

export function createAdminToken(email) {
  return jwt.sign({ role: 'admin', email: String(email).toLowerCase() }, getAuthSecret(), {
    algorithm: 'HS256',
    expiresIn: authTokenLifetimeSeconds,
  })
}

export function verifyAdminToken(token) {
  return jwt.verify(token, getAuthSecret(), { algorithms: ['HS256'] })
}

export function authCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/',
    maxAge: authTokenLifetimeSeconds * 1000,
  }
}
