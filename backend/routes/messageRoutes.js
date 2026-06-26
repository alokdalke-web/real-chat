import express from 'express';
import {
    sendMessage,
    getMessages,
    editMessage,
    deleteMessage,
    undoMessage,
    reactToMessage,
    markMessagesAsRead,
} from '../controllers/messageController.js';
import { protectRoute } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/:id', protectRoute, getMessages);
router.post('/mark-read', protectRoute, markMessagesAsRead);
router.post('/send/:id', protectRoute, sendMessage);
router.patch('/edit/:id', protectRoute, editMessage);
router.delete('/:id', protectRoute, deleteMessage);
router.post('/:id/undo', protectRoute, undoMessage);
router.post('/:id/reaction', protectRoute, reactToMessage);

export default router;
