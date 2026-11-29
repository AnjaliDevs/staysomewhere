export function serializeRoom(room) {
  const plainRoom = typeof room.toObject === 'function' ? room.toObject() : room
  const { _id, ...fields } = plainRoom
  return { ...fields, id: String(_id) }
}

export function serializeBooking(booking) {
  const plainBooking = typeof booking.toObject === 'function' ? booking.toObject() : booking
  const { _id, room, ...fields } = plainBooking
  return {
    ...fields,
    id: String(_id),
    roomId: String(room),
    checkIn: plainBooking.checkIn.toISOString().slice(0, 10),
    checkOut: plainBooking.checkOut.toISOString().slice(0, 10),
  }
}
