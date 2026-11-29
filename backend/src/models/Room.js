import mongoose from 'mongoose'

const roomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    location: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    type: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    price: {
      type: Number,
      required: true,
      min: 0.01,
    },
    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: null,
    },
    ratingCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
      max: 50,
      validate: Number.isInteger,
    },
    beds: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    image: {
      type: String,
      required: true,
      trim: true,
      match: /^https?:\/\/\S+$/i,
    },
    amenities: {
      type: [String],
      default: [],
      validate: (amenities) => amenities.every((amenity) => amenity.trim().length > 0),
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
  },
  { timestamps: true, versionKey: false },
)

roomSchema.index({ status: 1, capacity: 1 })

const Room = mongoose.models.Room || mongoose.model('Room', roomSchema)

export default Room
