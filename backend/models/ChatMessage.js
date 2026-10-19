const mongoose = require('mongoose');

const ChatMessageSchema = new mongoose.Schema(
    {
        conversation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Conversation',
            required: true,
            index: true,
        },
        sender: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        recipient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        text: {
            type: String,
            required: [true, 'Message text is required'],
            trim: true,
            maxlength: [3000, 'Message cannot exceed 3000 characters'],
        },
        read: {
            type: Boolean,
            default: false,
        },
        readAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

ChatMessageSchema.index({ conversation: 1, createdAt: 1 });
ChatMessageSchema.index({ recipient: 1, read: 1 });

module.exports = mongoose.model('ChatMessage', ChatMessageSchema);
