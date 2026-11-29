import 'dotenv/config'
import { once } from 'node:events'
import express from 'express'
import cookieParser from 'cookie-parser'
import mongoose from 'mongoose'
import authRoutes from './routes/authRoutes.js'
import adminAuthRoutes from './routes/adminAuthRoutes.js'
import adminRoomRoutes from './routes/adminRoomRoutes.js'
import adminUserRoutes from './routes/adminUserRoutes.js'
import bookingRoutes from './routes/bookingRoutes.js'
import healthRoutes from './routes/healthRoutes.js'
import roomRoutes from './routes/roomRoutes.js'
import errorHandler from './middleware/errorHandler.js'
import notFoundHandler from './middleware/notFoundHandler.js'
import { getAuthSecret } from './config/auth.js'
import { connectDatabase } from './config/database.js'

const app = express()

app.use((request, response, next) => {
  const allowedOrigins = new Set(
    (process.env.CORS_ORIGINS || '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  )
  if (process.env.NODE_ENV !== 'production') {
    allowedOrigins.add('http://localhost:5173')
    allowedOrigins.add('http://localhost:5174')
  }

  const origin = request.headers.origin
  if (origin && allowedOrigins.has(origin)) {
    response.setHeader('Access-Control-Allow-Origin', origin)
    response.setHeader('Access-Control-Allow-Credentials', 'true')
    response.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,POST,PATCH,DELETE,OPTIONS')
    response.setHeader('Access-Control-Allow-Headers', 'Accept,Content-Type')
    response.vary('Origin')
  }

  if (request.method === 'OPTIONS') return response.sendStatus(204)
  next()
})
app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())
app.use('/api/health', healthRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/admin/auth', adminAuthRoutes)
app.use('/api/admin/rooms', adminRoomRoutes)
app.use('/api/admin/users', adminUserRoutes)
app.use('/api/rooms', roomRoutes)
app.use('/api/bookings', bookingRoutes)
app.use(notFoundHandler)
app.use(errorHandler)

const port = Number(process.env.PORT) || 4000
let startupPhase = 'authentication configuration'

async function startServer() {
  console.info('[startup] Starting Hotel booking API.')
  startupPhase = 'authentication configuration'
  console.info('[startup] Validating authentication configuration.')
  getAuthSecret()

  startupPhase = 'database connection'
  console.info('[startup] Connecting to MongoDB.')
  await connectDatabase()
  console.info('[startup] MongoDB connected.')

  startupPhase = 'HTTP listener'
  const server = app.listen(port)
  await once(server, 'listening')
  console.info(`[startup] Hotel booking API listening on http://localhost:${port}.`)
}

startServer().catch(async (error) => {
  if (startupPhase === 'authentication configuration') {
    console.error(`[startup] Failed during ${startupPhase}. Set JWT_SECRET to a random value of at least 32 bytes.`)
  } else if (startupPhase === 'database connection') {
    console.error(`[startup] Failed during ${startupPhase} (${error.name}). Check MONGODB_URI and database network access.`)
  } else if (error.code === 'EADDRINUSE') {
    console.error(`[startup] Failed during ${startupPhase}: port ${port} is already in use.`)
  } else {
    console.error(`[startup] Failed during ${startupPhase} (${error.name}). Check the server configuration.`)
  }

  try {
    await mongoose.disconnect()
  } catch (disconnectError) {
    console.error(`[startup] Failed to close the MongoDB connection (${disconnectError.name}).`)
  }

  process.exitCode = 1
})
