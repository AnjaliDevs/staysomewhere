import { Router } from 'express'
import { createRoom, deleteRoom, getAvailableRooms, updateRoom } from '../controllers/roomController.js'
import { requireAdmin } from '../middleware/authenticateAdmin.js'

const router = Router()

router.get('/', getAvailableRooms)
router.post('/', requireAdmin, createRoom)
router.patch('/:id', requireAdmin, updateRoom)
router.delete('/:id', requireAdmin, deleteRoom)

export default router
