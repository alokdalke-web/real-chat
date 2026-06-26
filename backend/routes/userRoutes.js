import express from 'express';
import { getUsers, updateProfile } from '../controllers/userController.js';
import { protectRoute } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', protectRoute, getUsers);
router.patch('/profile', protectRoute, updateProfile);

export default router;
