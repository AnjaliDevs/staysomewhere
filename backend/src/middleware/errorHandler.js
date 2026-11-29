import mongoose from 'mongoose'

function errorHandler(error, _request, response, _next) {
  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    return response.status(400).json({ error: error.message })
  }
  if (error.type === 'entity.parse.failed') {
    return response.status(400).json({ error: 'Request body contains invalid JSON.' })
  }
  console.error(error)
  response.status(500).json({ error: 'An unexpected server error occurred.' })
}

export default errorHandler
