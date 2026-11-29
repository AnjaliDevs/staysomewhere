import { Router } from 'express'
import { deleteAdminUser, getAdminUsers, updateAdminUser } from '../controllers/adminUserController.js'
import { requireAdmin } from '../middleware/authenticateAdmin.js'

const router = Router()

router.use(requireAdmin)
router.get('/', getAdminUsers)
router.patch('/:id', updateAdminUser)
router.delete('/:id', deleteAdminUser)

export default router
