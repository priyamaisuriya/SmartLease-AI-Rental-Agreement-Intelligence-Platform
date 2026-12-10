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
            default: '',
            trim: true,
            maxlength: [3000, 'Message cannot exceed 3000 characters'],
        },
        attachment: {
            url: {
                type: String,
                default: null,
            },
            originalName: {
                type: String,
                default: null,
            },
            mimeType: {
                type: String,
                default: null,
            },
            size: {
                type: Number,
                default: null,
            },
            kind: {
                type: String,
                enum: ['image', 'file'],
                default: undefined,
            },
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

ChatMessageSchema.pre('validate', function () {
    const hasText = typeof this.text === 'string' && this.text.trim().length > 0;
    const hasAttachment = Boolean(this.attachment && this.attachment.url);

    if (!hasText && !hasAttachment) {
        this.invalidate('text', 'Message text or attachment is required');
    }
});

ChatMessageSchema.index({ conversation: 1, createdAt: 1 });
ChatMessageSchema.index({ recipient: 1, read: 1 });

module.exports = mongoose.model('ChatMessage', ChatMessageSchema);
