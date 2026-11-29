import { Router } from 'express'
import { cancelMyBooking, createBooking, getBookings, getMyBookings } from '../controllers/bookingController.js'
import { requireAdmin } from '../middleware/authenticateAdmin.js'
import { requireUser } from '../middleware/authenticateUser.js'

const router = Router()

router.get('/', requireAdmin, getBookings)
router.get('/mine', requireUser, getMyBookings)
router.patch('/mine/:id/cancel', requireUser, cancelMyBooking)
router.post('/', requireUser, createBooking)

export default router
