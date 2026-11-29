import mongoose from 'mongoose'
import Booking from '../models/Booking.js'
import User from '../models/User.js'

function serializeAdminUser(user, stats) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    status: user.status || 'active',
    createdAt: user.createdAt,
    bookingsCount: stats?.bookingsCount ?? 0,
    totalSpent: stats?.totalSpent ?? 0,
  }
}

export async function getAdminUsers(_request, response) {
  const [users, bookingStats] = await Promise.all([
    User.find().sort({ createdAt: -1 }).lean(),
    Booking.aggregate([
      {
        $group: {
          _id: '$email',
          bookingsCount: { $sum: 1 },
          totalSpent: {
            $sum: {
              $cond: [{ $ne: ['$status', 'cancelled'] }, '$total', 0],
            },
          },
        },
      },
    ]),
  ])

  const statsByEmail = new Map(bookingStats.map((entry) => [entry._id, entry]))
  response.json(users.map((user) => serializeAdminUser(user, statsByEmail.get(user.email))))
}

export async function updateAdminUser(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ error: 'Invalid user ID.' })
  }

  const { status } = request.body ?? {}
  if (!['active', 'suspended'].includes(status)) {
    return response.status(400).json({ error: 'User status must be active or suspended.' })
  }

  const user = await User.findByIdAndUpdate(
    request.params.id,
    { status },
    { new: true, runValidators: true },
  ).lean()
  if (!user) return response.status(404).json({ error: 'User not found.' })

  const bookingStats = await Booking.aggregate([
    { $match: { email: user.email } },
    {
      $group: {
        _id: '$email',
        bookingsCount: { $sum: 1 },
        totalSpent: {
          $sum: {
            $cond: [{ $ne: ['$status', 'cancelled'] }, '$total', 0],
          },
        },
      },
    },
  ])

  response.json(serializeAdminUser(user, bookingStats[0]))
}

export async function deleteAdminUser(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ error: 'Invalid user ID.' })
  }

  const user = await User.findByIdAndDelete(request.params.id).lean()
  if (!user) return response.status(404).json({ error: 'User not found.' })
  response.json({ id: String(user._id), deleted: true })
}
