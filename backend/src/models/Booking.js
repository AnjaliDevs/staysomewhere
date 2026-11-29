import mongoose from 'mongoose'

const bookingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
    },
    roomName: {
      type: String,
      required: true,
      trim: true,
    },
    guestName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    checkIn: {
      type: Date,
      required: true,
    },
    checkOut: {
      type: Date,
      required: true,
    },
    guests: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isInteger,
    },
    nights: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isInteger,
    },
    pricePerNight: {
      type: Number,
      required: true,
      min: 0.01,
    },
    total: {
      type: Number,
      required: true,
      min: 0.01,
    },
    status: {
      type: String,
      enum: ['confirmed', 'pending', 'cancelled'],
      default: 'confirmed',
    },
  },
  { timestamps: true, versionKey: false },
)

bookingSchema.pre('validate', function validateBookingDates() {
  if (this.checkIn && this.checkOut && this.checkOut <= this.checkIn) {
    this.invalidate('checkOut', 'Check-out must be after check-in.')
  }
})

bookingSchema.index({ room: 1, status: 1, checkIn: 1, checkOut: 1 })

const Booking = mongoose.models.Booking || mongoose.model('Booking', bookingSchema)

export default Booking
