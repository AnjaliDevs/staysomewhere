import { Router } from 'express'
import { getCurrentUser, signIn, signOut, signUp, updateProfile } from '../controllers/authController.js'
import { requireUser } from '../middleware/authenticateUser.js'

const router = Router()

router.post('/signup', signUp)
router.post('/signin', signIn)
router.get('/me', requireUser, getCurrentUser)
router.patch('/me', requireUser, updateProfile)
router.post('/signout', signOut)

export default router
