import mongoose from 'mongoose'
import Booking from '../models/Booking.js'
import Room from '../models/Room.js'
import { parseDate, isValidStay } from '../utils/dateUtils.js'
import { serializeRoom } from '../utils/serializers.js'

export async function getAvailableRooms(request, response) {
  const { location, guests, checkIn, checkOut, type, sort, minPrice, maxPrice, minRating, amenity } = request.query
  const filter = { status: 'active' }

  if (typeof location === 'string' && location.trim()) {
    filter.location = { $regex: escapeRegex(location.trim()), $options: 'i' }
  }

  if (typeof type === 'string' && type.trim() && type.trim().toLowerCase() !== 'all') {
    filter.type = { $regex: `^${escapeRegex(type.trim())}$`, $options: 'i' }
  }

  if (minPrice !== undefined && minPrice !== '') {
    const minVal = Number(minPrice)
    if (Number.isFinite(minVal) && minVal >= 0) {
      filter.price = { ...filter.price, $gte: minVal }
    }
  }

  if (maxPrice !== undefined && maxPrice !== '') {
    const maxVal = Number(maxPrice)
    if (Number.isFinite(maxVal) && maxVal > 0) {
      filter.price = { ...filter.price, $lte: maxVal }
    }
  }

  if (minRating !== undefined && minRating !== '') {
    const ratingVal = Number(minRating)
    if (Number.isFinite(ratingVal) && ratingVal > 0) {
      filter.rating = { $gte: ratingVal }
    }
  }

  if (typeof amenity === 'string' && amenity.trim()) {
    const list = amenity.split(',').map((item) => item.trim()).filter(Boolean)
    if (list.length > 0) {
      filter.amenities = { $all: list }
    }
  }

  if (guests !== undefined) {
    const guestCount = Number(guests)
    if (!Number.isInteger(guestCount) || guestCount < 1) {
      return response.status(400).json({ error: 'Guests must be a positive whole number.' })
    }
    filter.capacity = { $gte: guestCount }
  }

  const hasDates = checkIn !== undefined || checkOut !== undefined
  if (hasDates && !isValidStay(checkIn, checkOut)) {
    return response.status(400).json({ error: 'Enter valid future check-in and check-out dates.' })
  }

  const sortOptions = {
    price_asc: { price: 1, createdAt: -1 },
    price_desc: { price: -1, createdAt: -1 },
    rating_desc: { rating: -1, ratingCount: -1, createdAt: -1 },
    newest: { createdAt: -1 },
  }
  const sortQuery = sortOptions[sort] ?? sortOptions.newest

  const rooms = await Room.find(filter).sort(sortQuery).lean()
  let availableRooms = rooms
  if (hasDates && rooms.length > 0) {
    const start = parseDate(checkIn)
    const end = parseDate(checkOut)
    const bookedRoomIds = await Booking.distinct('room', {
      room: { $in: rooms.map((room) => room._id) },
      status: { $ne: 'cancelled' },
      checkIn: { $lt: end },
      checkOut: { $gt: start },
    })
    const bookedIds = new Set(bookedRoomIds.map(String))
    availableRooms = rooms.filter((room) => !bookedIds.has(String(room._id)))
  }

  response.json(availableRooms.map(serializeRoom))
}

export async function getAllRooms(_request, response) {
  const rooms = await Room.find().sort({ createdAt: -1 }).lean()
  response.json(rooms.map(serializeRoom))
}

export async function createRoom(request, response) {
  const { name, location, type, price, capacity, beds, image, description, amenities } = request.body ?? {}
  const roomPrice = Number(price)
  const roomCapacity = Number(capacity)

  if (![name, location, type, beds, image, description].every((value) => typeof value === 'string' && value.trim())) {
    return response.status(400).json({ error: 'Complete all room fields before saving.' })
  }
  if (!Number.isFinite(roomPrice) || roomPrice <= 0 || !Number.isInteger(roomCapacity) || roomCapacity < 1) {
    return response.status(400).json({ error: 'Price and guest capacity must be positive values.' })
  }
  if (amenities !== undefined && (!Array.isArray(amenities) || amenities.some((item) => typeof item !== 'string'))) {
    return response.status(400).json({ error: 'Amenities must be a list of text values.' })
  }

  const normalizedAmenities = Array.isArray(amenities)
    ? amenities.map((item) => item.trim()).filter(Boolean)
    : undefined

  const room = await Room.create({
    name: name.trim(),
    location: location.trim(),
    type: type.trim(),
    price: roomPrice,
    capacity: roomCapacity,
    beds: beds.trim(),
    image: image.trim(),
    description: description.trim(),
    amenities: normalizedAmenities,
  })
  response.status(201).json(serializeRoom(room))
}

export async function updateRoom(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ error: 'Invalid room ID.' })
  }

  const { name, location, type, price, capacity, beds, image, description, amenities, status } = request.body ?? {}
  const updates = {}

  if (status !== undefined) {
    if (!['active', 'inactive'].includes(status)) {
      return response.status(400).json({ error: 'Room status must be active or inactive.' })
    }
    updates.status = status
  }

  if (price !== undefined) {
    const roomPrice = Number(price)
    if (!Number.isFinite(roomPrice) || roomPrice <= 0) {
      return response.status(400).json({ error: 'Room price must be greater than zero.' })
    }
    updates.price = roomPrice
  }

  if (capacity !== undefined) {
    const roomCapacity = Number(capacity)
    if (!Number.isInteger(roomCapacity) || roomCapacity < 1) {
      return response.status(400).json({ error: 'Guest capacity must be a positive whole number.' })
    }
    updates.capacity = roomCapacity
  }

  for (const [key, value] of Object.entries({ name, location, type, beds, image, description })) {
    if (value !== undefined) {
      if (typeof value !== 'string' || !value.trim()) {
        return response.status(400).json({ error: `Enter a valid ${key}.` })
      }
      updates[key] = value.trim()
    }
  }

  if (amenities !== undefined) {
    if (!Array.isArray(amenities) || amenities.some((item) => typeof item !== 'string')) {
      return response.status(400).json({ error: 'Amenities must be a list of text values.' })
    }
    updates.amenities = amenities.map((item) => item.trim()).filter(Boolean)
  }

  const room = await Room.findByIdAndUpdate(request.params.id, updates, {
    new: true,
    runValidators: true,
  }).lean()
  if (!room) return response.status(404).json({ error: 'Room not found.' })
  response.json(serializeRoom(room))
}

export async function deleteRoom(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ error: 'Invalid room ID.' })
  }

  const room = await Room.findByIdAndDelete(request.params.id).lean()
  if (!room) return response.status(404).json({ error: 'Room not found.' })
  response.json(serializeRoom(room))
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
