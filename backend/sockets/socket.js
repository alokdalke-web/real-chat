import { Server } from 'socket.io';
import http from 'http';
import express from 'express';
import Message from '../models/Message.js';          // needed for read-receipt DB update
import Conversation from '../models/Conversation.js'; // needed for unreadCounts reset

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: ['http://localhost:5173'],
    methods: ['GET', 'POST'],
  },
  // Enable ping/pong heartbeat at the engine.io level
  pingInterval: 25_000,
  pingTimeout: 20_000,
});

// ── In-memory maps ────────────────────────────────────────────────────────────
//
// userSocketMap  : userId → Set<socketId>   (multi-tab support)
// typingMap      : `${senderId}:${receiverId}` → true    (who is typing to whom)

const userSocketMap = {};   // { [userId]: Set<socketId> }
const typingMap = {};       // { [`${from}:${to}`]: boolean }

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Returns ALL socket-ids belonging to a user (multi-tab). */
export const getReceiverSocketIds = (userId) => {
  return userSocketMap[userId] ? [...userSocketMap[userId]] : [];
};

/** Backwards-compat helper – returns first socket-id (used by call signalling). */
export const getReceiverSocketId = (userId) => {
  const ids = getReceiverSocketIds(userId);
  return ids.length ? ids[0] : null;
};

/** Emit an event to ALL sockets of a given user (multi-tab delivery). */
const emitToUser = (userId, event, payload) => {
  const socketIds = getReceiverSocketIds(userId);
  socketIds.forEach((sid) => io.to(sid).emit(event, payload));
};

/** Broadcast updated online-user list to every connected client. */
const broadcastOnlineUsers = () => {
  io.emit('getOnlineUsers', Object.keys(userSocketMap));
};

// ── Connection handler ────────────────────────────────────────────────────────

io.on('connection', (socket) => {
  console.log(`[Socket] Connected: ${socket.id}`);

  const userId = socket.handshake.query.userId;

  // Register socket under the user (supports multiple tabs)
  if (userId && userId !== 'undefined') {
    if (!userSocketMap[userId]) userSocketMap[userId] = new Set();
    userSocketMap[userId].add(socket.id);
    broadcastOnlineUsers();
  }

  // ── Heartbeat / presence ──────────────────────────────────────────────────
  socket.on('ping', () => socket.emit('pong'));

  // ── Typing indicators ─────────────────────────────────────────────────────
  //
  // Client emits:   socket.emit('typing',     { to: receiverId })
  // Client emits:   socket.emit('stopTyping', { to: receiverId })

  socket.on('typing', ({ to }) => {
    if (!userId || !to) return;
    const key = `${userId}:${to}`;
    if (typingMap[key]) return; // already flagged – avoid spam
    typingMap[key] = true;
    emitToUser(to, 'userTyping', { from: userId });
  });

  socket.on('stopTyping', ({ to }) => {
    if (!userId || !to) return;
    const key = `${userId}:${to}`;
    delete typingMap[key];
    emitToUser(to, 'userStoppedTyping', { from: userId });
  });

  // ── Recording indicators ──────────────────────────────────────────────────

  socket.on('recordingAudio', ({ to }) => {
    if (!userId || !to) return;
    const key = `audio_${userId}:${to}`;
    if (typingMap[key]) return; // avoid spam
    typingMap[key] = true;
    emitToUser(to, 'userRecordingAudio', { from: userId });
  });

  socket.on('stopRecordingAudio', ({ to }) => {
    if (!userId || !to) return;
    const key = `audio_${userId}:${to}`;
    delete typingMap[key];
    emitToUser(to, 'userStoppedRecordingAudio', { from: userId });
  });

  // ── Read receipts ─────────────────────────────────────────────────────────
  //
  // Client emits:  socket.emit('markRead', { conversationId, senderId })
  // This marks all unread messages in that conversation as 'read' and notifies
  // the original sender so they can update their bubble checkmarks.

  socket.on('markRead', async ({ conversationId, senderId }) => {
    if (!userId || !conversationId || !senderId) return;
    try {
      // Find all unread messages sent by `senderId` in this conversation
      const unreadMessages = await Message.find({
        conversationId,
        senderId,
        receiverId: userId,
        status: { $ne: 'read' },
        deleted: false,
      }).select('_id');

      if (!unreadMessages.length) return;

      const messageIds = unreadMessages.map((m) => m._id);
      const now = new Date();

      await Message.updateMany(
        { _id: { $in: messageIds } },
        { $set: { status: 'read', readAt: now } }
      );

      // Reset unread count for this user in the conversation
      await Conversation.findByIdAndUpdate(conversationId, {
        $set: { [`unreadCounts.${userId}`]: 0 },
      });

      // Notify the sender that their messages were read
      const payload = { messageIds: messageIds.map(String), readBy: userId, readAt: now };
      emitToUser(senderId, 'messageRead', payload);

      // Also echo to all tabs of the current reader so their own view is in sync
      emitToUser(userId, 'messageRead', payload);
    } catch (err) {
      console.error('[Socket] markRead error:', err);
    }
  });

  // ── Delivered receipt (auto on connection) ────────────────────────────────
  //
  // When a user reconnects, any messages addressed to them that are still
  // in 'sent' state get promoted to 'delivered' and senders are notified.

  socket.on('checkDelivered', async () => {
    if (!userId) return;
    try {
      const undelivered = await Message.find({
        receiverId: userId,
        status: 'sent',
        deleted: false,
      }).select('_id senderId conversationId');

      if (!undelivered.length) return;

      const now = new Date();
      const messageIds = undelivered.map((m) => m._id);

      await Message.updateMany(
        { _id: { $in: messageIds } },
        { $set: { status: 'delivered', deliveredAt: now } }
      );

      // Group by senderId so we batch-notify each sender
      const bySender = {};
      undelivered.forEach((m) => {
        const sid = String(m.senderId);
        if (!bySender[sid]) bySender[sid] = [];
        bySender[sid].push(String(m._id));
      });

      Object.entries(bySender).forEach(([senderId, ids]) => {
        const payload = { messageIds: ids, deliveredTo: userId, deliveredAt: now };
        emitToUser(senderId, 'messageDelivered', payload);
        // Sync all tabs of receiver too
        emitToUser(userId, 'messageDelivered', payload);
      });
    } catch (err) {
      console.error('[Socket] checkDelivered error:', err);
    }
  });

  // ── Call signalling (unchanged from original) ─────────────────────────────

  socket.on('callUser', ({ userToCall, signalData, fromUser, callType }) => {
    console.log(`[Socket] callUser: from ${fromUser._id} to ${userToCall}, type: ${callType}`);
    const receiverSocketId = getReceiverSocketId(userToCall);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('incomingCall', { signal: signalData, fromUser, callType });
    }
  });

  socket.on('answerCall', ({ to, signalData }) => {
    const receiverSocketId = getReceiverSocketId(to);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('callAccepted', { signal: signalData });
    }
  });

  socket.on('iceCandidate', ({ to, candidate }) => {
    const receiverSocketId = getReceiverSocketId(to);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('iceCandidate', { candidate });
    }
  });

  socket.on('endCall', ({ to }) => {
    const receiverSocketId = getReceiverSocketId(to);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('callEnded');
    }
  });

  socket.on('callLog', ({ to, callType, duration, initiatedBy }) => {
    const receiverSocketId = getReceiverSocketId(to);
    const logPayload = {
      callType,
      duration,
      initiatedBy,
      from: userId,
      timestamp: new Date().toISOString(),
    };
    if (receiverSocketId) io.to(receiverSocketId).emit('incomingCallLog', logPayload);
    io.to(socket.id).emit('incomingCallLog', logPayload);
  });

  // ── Disconnect ────────────────────────────────────────────────────────────

  socket.on('disconnect', () => {
    console.log(`[Socket] Disconnected: ${socket.id}`);
    if (userId && userSocketMap[userId]) {
      userSocketMap[userId].delete(socket.id);
      if (userSocketMap[userId].size === 0) {
        // Last tab closed – clean up typing state for this user
        delete userSocketMap[userId];
        Object.keys(typingMap).forEach((key) => {
          if (key.startsWith(`${userId}:`)) delete typingMap[key];
        });
      }
    }
    broadcastOnlineUsers();
  });
});

export { app, io, server };