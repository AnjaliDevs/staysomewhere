import Booking from '../models/Booking.js'

export async function isRoomAvailable(roomId, checkIn, checkOut, excludeBookingId) {
  const filter = {
    room: roomId,
    status: { $ne: 'cancelled' },
    checkIn: { $lt: checkOut },
    checkOut: { $gt: checkIn },
  }
  if (excludeBookingId) filter._id = { $ne: excludeBookingId }
  return !(await Booking.exists(filter))
}
