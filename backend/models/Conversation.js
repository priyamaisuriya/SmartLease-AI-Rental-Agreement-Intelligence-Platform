const mongoose = require('mongoose');

const ConversationSchema = new mongoose.Schema(
    {
        participants: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'User',
                required: true,
            },
        ],
        property: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Property',
            default: null,
        },
        rental: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Rental',
            default: null,
        },
        lastMessage: {
            type: String,
            default: '',
            trim: true,
        },
        lastMessageSender: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null,
        },
        lastMessageAt: {
            type: Date,
            default: Date.now,
        },
        unreadCounts: {
            type: Map,
            of: Number,
            default: {},
        },
    },
    {
        timestamps: true,
    }
);

ConversationSchema.index({ participants: 1 });
ConversationSchema.index({ lastMessageAt: -1 });
ConversationSchema.index({ property: 1 });

module.exports = mongoose.model('Conversation', ConversationSchema);
