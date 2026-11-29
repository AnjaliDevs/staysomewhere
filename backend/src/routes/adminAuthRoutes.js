import { Router } from 'express'
import { adminSignIn, adminSignOut, getCurrentAdmin } from '../controllers/adminAuthController.js'
import { requireAdmin } from '../middleware/authenticateAdmin.js'

const router = Router()

router.post('/signin', adminSignIn)
router.get('/me', requireAdmin, getCurrentAdmin)
router.post('/signout', adminSignOut)

export default router
