import mongoose from 'mongoose'

export function getHealth(_request, response) {
  const isConnected = mongoose.connection.readyState === 1
  response.status(isConnected ? 200 : 503).json({
    status: isConnected ? 'ok' : 'degraded',
    database: isConnected ? 'connected' : 'disconnected',
  })
}
