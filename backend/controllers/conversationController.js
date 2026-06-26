import Conversation from '../models/Conversation.js';
import User from '../models/User.js';

export const getConversations = async (req, res) => {
    try {
        const userId = req.user._id;

        const conversations = await Conversation.find({
            participants: userId,
        })
            .populate({
                path: 'lastMessage',
                populate: [
                    { path: 'senderId', select: 'username profilePic' },
                    { path: 'receiverId', select: 'username profilePic' },
                ],
            })
            .sort({ updatedAt: -1 })
            .lean();

        const formatted = await Promise.all(
            conversations.map(async (conversation) => {
                const currentUserId = userId.toString();
                const otherParticipant = conversation.participants.find(
                    (participant) => participant.toString() !== currentUserId
                );
                const otherUser = otherParticipant
                    ? await User.findById(otherParticipant).select('username profilePic email')
                    : null;

                return {
                    ...conversation,
                    otherUser,
                    isPinned: conversation.pinnedBy.some(
                        (item) => item.toString() === currentUserId
                    ),
                    isArchived: conversation.archivedBy.some(
                        (item) => item.toString() === currentUserId
                    ),
                    unreadCount: conversation.unreadCounts?.[currentUserId] || 0,
                };
            })
        );

        res.json(formatted);
    } catch (error) {
        console.error(`getConversations Error: ${error.message}`);
        res.status(500).json({ message: 'Server Error' });
    }
};

export const togglePinConversation = async (req, res) => {
    try {
        const userId = req.user._id;
        const { id } = req.params;

        const conversation = await Conversation.findById(id);
        if (!conversation) {
            return res.status(404).json({ message: 'Conversation not found' });
        }

        if (!conversation.participants.includes(userId)) {
            return res.status(403).json({ message: 'Access denied' });
        }

        const pinnedIndex = conversation.pinnedBy.findIndex(
            (item) => item.toString() === userId.toString()
        );

        if (pinnedIndex >= 0) {
            conversation.pinnedBy.splice(pinnedIndex, 1);
        } else {
            conversation.pinnedBy.push(userId);
        }

        await conversation.save();

        res.json({
            conversationId: conversation._id,
            isPinned: pinnedIndex < 0,
        });
    } catch (error) {
        console.error(`togglePinConversation Error: ${error.message}`);
        res.status(500).json({ message: 'Server Error' });
    }
};

export const toggleArchiveConversation = async (req, res) => {
    try {
        const userId = req.user._id;
        const { id } = req.params;

        const conversation = await Conversation.findById(id);
        if (!conversation) {
            return res.status(404).json({ message: 'Conversation not found' });
        }

        if (!conversation.participants.includes(userId)) {
            return res.status(403).json({ message: 'Access denied' });
        }

        const archivedIndex = conversation.archivedBy.findIndex(
            (item) => item.toString() === userId.toString()
        );

        if (archivedIndex >= 0) {
            conversation.archivedBy.splice(archivedIndex, 1);
        } else {
            conversation.archivedBy.push(userId);
        }

        await conversation.save();

        res.json({
            conversationId: conversation._id,
            isArchived: archivedIndex < 0,
        });
    } catch (error) {
        console.error(`toggleArchiveConversation Error: ${error.message}`);
        res.status(500).json({ message: 'Server Error' });
    }
};
