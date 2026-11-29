import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import { authCookieName, authCookieOptions, createAuthToken } from '../config/auth.js'

const minimumPasswordLength = 8
const maximumPasswordBytes = 72

function serializeUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
  }
}

function setUserSession(response, user, status = 200) {
  response.cookie(authCookieName, createAuthToken(user._id), authCookieOptions())
  return response.status(status).json({ user: serializeUser(user) })
}

function validEmail(email) {
  return typeof email === 'string' &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

function validPassword(password) {
  return typeof password === 'string' &&
    password.length >= minimumPasswordLength &&
    Buffer.byteLength(password, 'utf8') <= maximumPasswordBytes
}

export async function signUp(request, response) {
  const { name, email, password } = request.body ?? {}
  const normalizedName = typeof name === 'string' ? name.trim() : ''
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''

  if (normalizedName.length < 2 || normalizedName.length > 100) {
    return response.status(400).json({ error: 'Enter a name between 2 and 100 characters.' })
  }
  if (!validEmail(normalizedEmail)) {
    return response.status(400).json({ error: 'Enter a valid email address.' })
  }
  if (!validPassword(password)) {
    return response.status(400).json({ error: 'Password must be at least 8 characters and no more than 72 bytes.' })
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12)
    const user = await User.create({ name: normalizedName, email: normalizedEmail, passwordHash })
    return setUserSession(response, user, 201)
  } catch (error) {
    if (error.code === 11000) {
      return response.status(409).json({ error: 'An account with that email already exists.' })
    }
    throw error
  }
}

export async function signIn(request, response) {
  const { email, password } = request.body ?? {}
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
  if (!validEmail(normalizedEmail) || !validPassword(password)) {
    return response.status(400).json({ error: 'Enter a valid email address and password.' })
  }

  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash')
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return response.status(401).json({ error: 'Email or password is incorrect.' })
  }
  if (user.status === 'suspended') {
    return response.status(403).json({ error: 'Your account has been suspended. Please contact support.' })
  }

  return setUserSession(response, user)
}

export function getCurrentUser(request, response) {
  return response.json({ user: serializeUser(request.user) })
}

export async function updateProfile(request, response) {
  const { name } = request.body ?? {}
  const normalizedName = typeof name === 'string' ? name.trim() : ''
  if (normalizedName.length < 2 || normalizedName.length > 100) {
    return response.status(400).json({ error: 'Enter a name between 2 and 100 characters.' })
  }

  request.user.name = normalizedName
  await request.user.save()
  return response.json({ user: serializeUser(request.user) })
}

export function signOut(_request, response) {
  const { maxAge: _maxAge, ...clearOptions } = authCookieOptions()
  response.clearCookie(authCookieName, clearOptions)
  return response.json({ signedOut: true })
}
