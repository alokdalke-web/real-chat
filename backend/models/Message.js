import mongoose from 'mongoose';

const reactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reaction: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const attachmentSchema = new mongoose.Schema(
  {
    fileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },  // bytes
    url: { type: String, required: true },   // base64 data URL
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    receiverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true },
    messageText: { type: String, trim: true, default: '' },
    attachment: { type: attachmentSchema, default: undefined },
    status: { type: String, enum: ['sent', 'delivered', 'read'], default: 'sent' },
    edited: { type: Boolean, default: false },
    editedAt: { type: Date },
    deleted: { type: Boolean, default: false },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    deletedAt: { type: Date },
    deliveredAt: { type: Date },
    readAt: { type: Date },
    reactions: [reactionSchema],
  },
  { timestamps: true }
);

const Message = mongoose.model('Message', messageSchema);
export default Message;