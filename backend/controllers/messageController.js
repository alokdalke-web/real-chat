import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import { getReceiverSocketId, io } from '../sockets/socket.js';

const getConversationOrCreate = async (senderId, receiverId) => {
  let conversation = await Conversation.findOne({
    participants: { $all: [senderId, receiverId] },
  });
  if (!conversation) {
    conversation = await Conversation.create({
      participants: [senderId, receiverId],
      unreadCounts: {},
    });
  }
  return conversation;
};

export const sendMessage = async (req, res) => {
  try {
    const { messageText, attachment } = req.body;
    const { id: receiverId } = req.params;
    const senderId = req.user._id;

    if (!messageText && !attachment) {
      return res.status(400).json({ message: 'Message text or attachment is required' });
    }

    if (attachment) {
      const MAX_SIZE = 25 * 1024 * 1024;
      if (attachment.size > MAX_SIZE) {
        return res.status(400).json({ message: 'File too large. Maximum size is 25MB.' });
      }
    }

    const conversation = await getConversationOrCreate(senderId, receiverId);

    const newMessage = new Message({
      senderId,
      receiverId,
      conversationId: conversation._id,
      messageText: messageText || '',
      attachment: attachment || undefined,
      status: 'sent',
      edited: false,
      deleted: false,
      reactions: [],
    });

    conversation.lastMessage = newMessage._id;
    conversation.unreadCounts.set(
      receiverId.toString(),
      (conversation.unreadCounts.get(receiverId.toString()) || 0) + 1
    );
    conversation.unreadCounts.set(senderId.toString(), 0);

    await Promise.all([conversation.save(), newMessage.save()]);

    const payload = await Message.findById(newMessage._id).lean();
    const receiverSocketId = getReceiverSocketId(receiverId);

    if (receiverSocketId) {
      await Message.findByIdAndUpdate(newMessage._id, {
        status: 'delivered',
        deliveredAt: Date.now(),
      });
      payload.status = 'delivered';
      payload.deliveredAt = new Date();

      io.to(receiverSocketId).emit('newMessage', payload);
      io.to(receiverSocketId).emit('chatNotification', {
        conversationId: conversation._id,
        senderId,
        message: messageText || `📎 ${attachment?.fileName || 'File'}`,
        type: 'message',
      });
    }

    res.status(201).json(payload);
  } catch (error) {
    console.error(`sendMessage Error: ${error.message}`);
    res.status(500).json({ message: 'Server Error' });
  }
};

export const getMessages = async (req, res) => {
  try {
    const { id: userToChatId } = req.params;
    const authUserId = req.user._id;

    const conversation = await Conversation.findOne({
      participants: { $all: [authUserId, userToChatId] },
    });

    if (!conversation) return res.status(200).json([]);

    const messages = await Message.find({ conversationId: conversation._id })
      .sort({ createdAt: 1 })
      .lean();

    const unreadMessages = messages.filter(
      (m) => m.receiverId.toString() === authUserId.toString() && !m.readAt
    );

    if (unreadMessages.length > 0) {
      const unreadIds = unreadMessages.map((m) => m._id);
      await Message.updateMany({ _id: { $in: unreadIds } }, { status: 'read', readAt: Date.now() });
      conversation.unreadCounts.set(authUserId.toString(), 0);
      await conversation.save();

      const senderSocketId = getReceiverSocketId(userToChatId);
      if (senderSocketId) {
        io.to(senderSocketId).emit('messageRead', {
          conversationId: conversation._id,
          messageIds: unreadIds,
          readerId: authUserId,
        });
      }
    }

    res.status(200).json(messages);
  } catch (error) {
    console.error(`getMessages Error: ${error.message}`);
    res.status(500).json({ message: 'Server Error' });
  }
};

export const markMessagesAsRead = async (req, res) => {
  try {
    const { messageIds } = req.body;
    const authUserId = req.user._id;

    if (!messageIds || messageIds.length === 0) {
      return res.status(400).json({ message: 'Message IDs required' });
    }

    const messages = await Message.find({ _id: { $in: messageIds }, receiverId: authUserId });
    
    if (messages.length === 0) return res.status(200).json({ success: true });

    const conversationId = messages[0].conversationId;
    const senderId = messages[0].senderId;

    await Message.updateMany({ _id: { $in: messageIds } }, { status: 'read', readAt: Date.now() });

    const conversation = await Conversation.findById(conversationId);
    if (conversation) {
      conversation.unreadCounts.set(authUserId.toString(), 0);
      await conversation.save();
    }

    const senderSocketId = getReceiverSocketId(senderId);
    if (senderSocketId) {
      io.to(senderSocketId).emit('messageRead', {
        conversationId,
        messageIds,
        readerId: authUserId,
      });
    }

    res.status(200).json({ success: true });
  } catch (error) {
    console.error(`markMessagesAsRead Error: ${error.message}`);
    res.status(500).json({ message: 'Server Error' });
  }
};

export const editMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { messageText } = req.body;
    const authUserId = req.user._id;

    if (!messageText) return res.status(400).json({ message: 'New message content is required' });

    const message = await Message.findById(id);
    if (!message) return res.status(404).json({ message: 'Message not found' });
    if (message.senderId.toString() !== authUserId.toString())
      return res.status(403).json({ message: 'You can only edit your own messages' });
    if (message.deleted) return res.status(400).json({ message: 'Cannot edit deleted messages' });

    message.messageText = messageText;
    message.edited = true;
    message.editedAt = Date.now();
    await message.save();

    const receiverSocketId = getReceiverSocketId(message.receiverId);
    if (receiverSocketId) io.to(receiverSocketId).emit('messageUpdated', message);

    res.status(200).json(message);
  } catch (error) {
    console.error(`editMessage Error: ${error.message}`);
    res.status(500).json({ message: 'Server Error' });
  }
};

export const deleteMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const authUserId = req.user._id;

    const message = await Message.findById(id);
    if (!message) return res.status(404).json({ message: 'Message not found' });
    if (message.senderId.toString() !== authUserId.toString())
      return res.status(403).json({ message: 'You can only delete your own messages' });

    message.deleted = true;
    message.deletedBy = authUserId;
    message.deletedAt = Date.now();
    await message.save();

    const receiverSocketId = getReceiverSocketId(message.receiverId);
    if (receiverSocketId)
      io.to(receiverSocketId).emit('messageDeleted', {
        messageId: message._id,
        conversationId: message.conversationId,
      });

    res.status(200).json(message);
  } catch (error) {
    console.error(`deleteMessage Error: ${error.message}`);
    res.status(500).json({ message: 'Server Error' });
  }
};

export const undoMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const authUserId = req.user._id;

    const message = await Message.findById(id);
    if (!message) return res.status(404).json({ message: 'Message not found' });
    if (message.senderId.toString() !== authUserId.toString())
      return res.status(403).json({ message: 'You can only undo your own messages' });
    if (!message.deleted || !message.deletedAt)
      return res.status(400).json({ message: 'Message is not deleted' });

    const undoWindowMs = 2 * 60 * 1000;
    if (Date.now() - new Date(message.deletedAt).getTime() > undoWindowMs)
      return res.status(400).json({ message: 'Undo window has expired' });

    message.deleted = false;
    message.deletedBy = null;
    message.deletedAt = null;
    await message.save();

    const receiverSocketId = getReceiverSocketId(message.receiverId);
    if (receiverSocketId) io.to(receiverSocketId).emit('messageUpdated', message);

    res.status(200).json(message);
  } catch (error) {
    console.error(`undoMessage Error: ${error.message}`);
    res.status(500).json({ message: 'Server Error' });
  }
};

export const reactToMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { reaction } = req.body;
    const authUserId = req.user._id;

    if (!reaction) return res.status(400).json({ message: 'Reaction is required' });

    const message = await Message.findById(id);
    if (!message) return res.status(404).json({ message: 'Message not found' });

    const existingReaction = message.reactions.find(
      (item) => item.userId.toString() === authUserId.toString()
    );

    if (existingReaction) {
      if (existingReaction.reaction === reaction) {
        message.reactions = message.reactions.filter(
          (item) => item.userId.toString() !== authUserId.toString()
        );
      } else {
        existingReaction.reaction = reaction;
      }
    } else {
      message.reactions.push({ userId: authUserId, reaction });
    }

    await message.save();

    const receiverSocketId = getReceiverSocketId(message.receiverId);
    if (receiverSocketId)
      io.to(receiverSocketId).emit('messageReaction', {
        messageId: message._id,
        reactions: message.reactions,
      });

    res.status(200).json({ messageId: message._id, reactions: message.reactions });
  } catch (error) {
    console.error(`reactToMessage Error: ${error.message}`);
    res.status(500).json({ message: 'Server Error' });
  }
};