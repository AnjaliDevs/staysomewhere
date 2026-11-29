import mongoose from 'mongoose'

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI
  if (!uri?.trim()) {
    throw new Error('MONGODB_URI is not configured in the backend .env file.')
  }

  await mongoose.connect(uri)
}
