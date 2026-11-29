import { Router } from 'express'
import { getAllRooms } from '../controllers/roomController.js'
import { requireAdmin } from '../middleware/authenticateAdmin.js'

const router = Router()

router.get('/', requireAdmin, getAllRooms)

export default router
