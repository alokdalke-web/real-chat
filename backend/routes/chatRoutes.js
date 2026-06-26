import express from 'express';
import {
    getConversations,
    togglePinConversation,
    toggleArchiveConversation,
} from '../controllers/conversationController.js';
import { protectRoute } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', protectRoute, getConversations);
router.patch('/:id/pin', protectRoute, togglePinConversation);
router.patch('/:id/archive', protectRoute, toggleArchiveConversation);

export default router;
