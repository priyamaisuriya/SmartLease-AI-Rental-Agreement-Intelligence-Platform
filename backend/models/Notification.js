const mongoose = require('mongoose');

const NotificationSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        title: {
            type: String,
            required: true,
            trim: true,
        },
        message: {
            type: String,
            required: true,
        },
        type: {
            type: String,
            enum: ['rental_request', 'rental_update', 'agreement_update', 'payment_update', 'ai_analysis', 'system', 'reminder', 'chat_message'],
            default: 'system',
        },
        isRead: {
            type: Boolean,
            default: false,
        },
        link: {
            type: String,
        },
        relatedEntityModel: {
            type: String,
            enum: ['Rental', 'Agreement', 'Payment', 'Property', 'RentReminder', 'Conversation', 'ChatMessage', 'User', 'Feedback'],
        },
        relatedEntityId: {
            type: mongoose.Schema.Types.ObjectId,
        },
        sentBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null,
        },
        broadcastId: {
            type: String,
            index: true,
        },
        audience: {
            type: String,
            enum: ['all', 'tenant', 'landlord', 'admin', 'selected', 'direct'],
            default: 'direct',
        },
    },
    {
        timestamps: true,
    }
);

NotificationSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', NotificationSchema);
