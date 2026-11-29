import mongoose from 'mongoose'
import Booking from '../models/Booking.js'
import Room from '../models/Room.js'
import { isValidStay, nightsBetween, parseDate } from '../utils/dateUtils.js'
import { isRoomAvailable } from '../utils/roomAvailability.js'
import { serializeBooking } from '../utils/serializers.js'

const bookingStatuses = ['confirmed', 'pending', 'cancelled']

export async function getBookings(_request, response) {
  const bookings = await Booking.find().sort({ createdAt: -1 }).lean()
  response.json(bookings.map(serializeBooking))
}

export async function getMyBookings(request, response) {
  const bookings = await Booking.find({
    $or: [
      { user: request.user._id },
      { email: request.user.email },
    ],
  })
    .sort({ createdAt: -1 })
    .lean()
  response.json(bookings.map(serializeBooking))
}

export async function cancelMyBooking(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ error: 'Invalid booking ID.' })
  }

  const booking = await Booking.findById(request.params.id)
  if (!booking) {
    return response.status(404).json({ error: 'Booking not found.' })
  }

  const ownsBooking =
    (booking.user && booking.user.equals(request.user._id)) ||
    booking.email === request.user.email
  if (!ownsBooking) {
    return response.status(403).json({ error: 'You can only manage your own reservations.' })
  }

  if (booking.status === 'cancelled') {
    return response.json(serializeBooking(booking))
  }

  booking.status = 'cancelled'
  await booking.save()
  response.json(serializeBooking(booking))
}

export async function createBooking(request, response) {
  const { roomId, guestName, email, checkIn, checkOut, guests } = request.body ?? {}
  const guestCount = Number(guests)

  if (typeof roomId !== 'string' || !mongoose.isValidObjectId(roomId)) {
    return response.status(400).json({ error: 'Choose a valid room.' })
  }
  const room = await Room.findOne({ _id: roomId, status: 'active' })
  if (!room) {
    return response.status(404).json({ error: 'That room is no longer available.' })
  }
  if (typeof guestName !== 'string' || !guestName.trim()) {
    return response.status(400).json({ error: 'Please enter the guest name.' })
  }
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return response.status(400).json({ error: 'Please enter a valid email address.' })
  }
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > room.capacity) {
    return response.status(400).json({ error: `Guests must be between 1 and ${room.capacity}.` })
  }
  if (!isValidStay(checkIn, checkOut)) {
    return response.status(400).json({ error: 'Check-out must be after check-in, and dates must be valid future dates.' })
  }

  const start = parseDate(checkIn)
  const end = parseDate(checkOut)
  if (!(await isRoomAvailable(room._id, start, end))) {
    return response.status(409).json({ error: 'This room is already booked for those dates.' })
  }

  const nights = nightsBetween(start, end)
  const booking = await Booking.create({
    user: request.user._id,
    room: room._id,
    roomName: room.name,
    guestName: guestName.trim(),
    email: email.trim().toLowerCase(),
    checkIn: start,
    checkOut: end,
    guests: guestCount,
    nights,
    pricePerNight: room.price,
    total: nights * room.price,
    status: 'confirmed',
  })

  response.status(201).json(serializeBooking(booking))
}

export async function updateBookingStatus(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ error: 'Invalid booking ID.' })
  }

  const booking = await Booking.findById(request.params.id)
  if (!booking) return response.status(404).json({ error: 'Booking not found.' })

  const { status } = request.body ?? {}
  if (!bookingStatuses.includes(status)) {
    return response.status(400).json({ error: 'Choose a valid booking status.' })
  }
  if (
    status !== 'cancelled' &&
    !(await isRoomAvailable(booking.room, booking.checkIn, booking.checkOut, booking._id))
  ) {
    return response.status(409).json({ error: 'The room is no longer available for these dates.' })
  }

  booking.status = status
  await booking.save()
  response.json(serializeBooking(booking))
}
