const crypto = require('crypto');
const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { createActivityLog } = require('../services/activityLogService');
const { isEmailConfigured, sendSystemNotificationEmail } = require('../services/emailService');

const ALLOWED_AUDIENCES = ['all', 'tenant', 'landlord', 'admin', 'selected'];
const ALLOWED_ADMIN_TYPES = ['system', 'reminder', 'agreement_update', 'payment_update', 'rental_update'];

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Get all notifications for the logged-in user
const getMyNotifications = async (req, res) => {
    try {
        const notifications = await Notification.find({ user: req.user.id })
            .sort({ createdAt: -1 })
            .limit(50); // Get recent 50
            
        res.status(200).json({ notifications });
    } catch (error) {
        console.error('Error fetching notifications:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Mark a single notification as read
const markAsRead = async (req, res) => {
    try {
        const { id } = req.params;
        const notification = await Notification.findOneAndUpdate(
            { _id: id, user: req.user.id },
            { isRead: true },
            { new: true }
        );
        
        if (!notification) {
            return res.status(404).json({ message: 'Notification not found' });
        }
        
        res.status(200).json({ notification });
    } catch (error) {
        console.error('Error marking notification read:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Mark all notifications as read
const markAllAsRead = async (req, res) => {
    try {
        await Notification.updateMany(
            { user: req.user.id, isRead: false },
            { isRead: true }
        );
        
        res.status(200).json({ message: 'All notifications marked as read' });
    } catch (error) {
        console.error('Error marking all notifications read:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Delete a single notification
const deleteNotification = async (req, res) => {
    try {
        const deleted = await Notification.findOneAndDelete({
            _id: req.params.id,
            user: req.user.id
        });

        if (!deleted) {
            return res.status(404).json({ message: 'Notification not found' });
        }

        res.status(200).json({ message: 'Notification deleted' });
    } catch (error) {
        console.error('Error deleting notification:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Delete all of the user's notifications
const clearAllNotifications = async (req, res) => {
    try {
        await Notification.deleteMany({ user: req.user.id });
        res.status(200).json({ message: 'All notifications cleared' });
    } catch (error) {
        console.error('Error clearing notifications:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// ============================================================
// ADMIN NOTIFICATION MANAGEMENT
// ============================================================

// Summary counts for admin notifications dashboard
const getAdminNotificationSummary = async (req, res) => {
    try {
        const [
            myUnreadCount,
            totalNotifications,
            unreadNotifications,
            broadcastIds,
            totalActive,
            tenants,
            landlords,
            admins
        ] = await Promise.all([
            Notification.countDocuments({ user: req.user.id, isRead: false }),
            Notification.countDocuments(),
            Notification.countDocuments({ isRead: false }),
            Notification.distinct('broadcastId', { broadcastId: { $nin: [null, ''] } }),
            User.countDocuments({ isActive: true }),
            User.countDocuments({ role: 'tenant', isActive: true }),
            User.countDocuments({ role: 'landlord', isActive: true }),
            User.countDocuments({ role: 'admin', isActive: true })
        ]);

        return res.status(200).json({
            myUnreadCount,
            totalNotifications,
            unreadNotifications,
            broadcastCount: broadcastIds.length,
            emailConfigured: isEmailConfigured(),
            userStats: {
                totalActive,
                tenants,
                landlords,
                admins
            }
        });
    } catch (error) {
        console.error('Error loading notification summary:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// Broadcast or send targeted notifications to users
const sendAdminNotification = async (req, res) => {
    try {
        const {
            audience = 'all',
            userIds = [],
            includeInactive = false,
            copyToSelf = false,
            title,
            message,
            type = 'system',
            link = '',
            sendEmail = false
        } = req.body || {};

        if (!ALLOWED_AUDIENCES.includes(audience)) {
            return res.status(400).json({ message: 'Invalid target audience' });
        }

        if (!ALLOWED_ADMIN_TYPES.includes(type)) {
            return res.status(400).json({ message: 'Invalid notification type' });
        }

        const cleanTitle = typeof title === 'string' ? title.trim() : '';
        const cleanMessage = typeof message === 'string' ? message.trim() : '';
        const cleanLink = typeof link === 'string' ? link.trim() : '';

        if (!cleanTitle || cleanTitle.length > 140) {
            return res.status(400).json({ message: 'Title is required (max 140 characters)' });
        }

        if (!cleanMessage || cleanMessage.length > 2000) {
            return res.status(400).json({ message: 'Message is required (max 2000 characters)' });
        }

        if (cleanLink && !cleanLink.startsWith('/')) {
            return res.status(400).json({ message: 'Optional action link must start with "/"' });
        }

        const userFilter = {};
        if (!includeInactive) {
            userFilter.isActive = true;
        }

        if (audience === 'tenant' || audience === 'landlord' || audience === 'admin') {
            userFilter.role = audience;
        } else if (audience === 'selected') {
            if (!Array.isArray(userIds) || userIds.length === 0) {
                return res.status(400).json({ message: 'Select at least one user to notify' });
            }
            const validIds = userIds.filter((id) => mongoose.Types.ObjectId.isValid(id));
            if (validIds.length === 0) {
                return res.status(400).json({ message: 'No valid user IDs provided' });
            }
            userFilter._id = { $in: validIds };
        }

        const recipients = await User.find(userFilter)
            .select('_id name email role notificationPreferences')
            .lean();

        if (copyToSelf && !recipients.some((r) => String(r._id) === String(req.user.id))) {
            const selfUser = await User.findById(req.user.id)
                .select('_id name email role notificationPreferences')
                .lean();
            if (selfUser) {
                recipients.push(selfUser);
            }
        }

        if (recipients.length === 0) {
            return res.status(400).json({ message: 'No matching users found for the selected audience' });
        }

        const broadcastId = crypto.randomUUID();
        const docs = recipients.map((recipient) => ({
            user: recipient._id,
            title: cleanTitle,
            message: cleanMessage,
            type,
            link: cleanLink || undefined,
            sentBy: req.user.id,
            broadcastId,
            audience,
            isRead: false
        }));

        await Notification.insertMany(docs);

        let emailSentCount = 0;
        let emailFailedCount = 0;
        let emailQueuedCount = 0;
        let emailSkippedPreferenceCount = 0;
        const emailErrors = [];

        if (sendEmail) {
            const emailTargets = recipients.filter(
                (r) => r.email && r.notificationPreferences?.emailNotifications !== false
            );
            emailSkippedPreferenceCount = recipients.length - emailTargets.length;

            if (!isEmailConfigured()) {
                emailFailedCount = emailTargets.length;
                if (emailTargets.length > 0) {
                    emailErrors.push('EMAIL_USER / EMAIL_PASS not configured on server');
                }
            } else if (emailTargets.length > 0 && emailTargets.length <= 20) {
                const results = await Promise.allSettled(
                    emailTargets.map((recipient) =>
                        sendSystemNotificationEmail(recipient.email, {
                            name: recipient.name || 'User',
                            title: cleanTitle,
                            message: cleanMessage,
                            type,
                            link: cleanLink
                        })
                    )
                );
                results.forEach((result) => {
                    if (result.status === 'fulfilled') {
                        emailSentCount += 1;
                    } else {
                        emailFailedCount += 1;
                        const errMsg = result.reason?.message || 'SMTP delivery failed';
                        console.error('Notification email error:', errMsg);
                        if (!emailErrors.includes(errMsg)) {
                            emailErrors.push(errMsg);
                        }
                    }
                });
            } else if (emailTargets.length > 20) {
                emailQueuedCount = emailTargets.length;
                setImmediate(async () => {
                    for (const recipient of emailTargets) {
                        try {
                            await sendSystemNotificationEmail(recipient.email, {
                                name: recipient.name || 'User',
                                title: cleanTitle,
                                message: cleanMessage,
                                type,
                                link: cleanLink
                            });
                        } catch (emailErr) {
                            console.error(`Failed notification email to ${recipient.email}:`, emailErr.message);
                        }
                    }
                });
            }
        }

        await createActivityLog({
            userId: req.user.id,
            action: 'NOTIFICATION_SENT',
            module: 'notifications',
            description: `Sent "${cleanTitle}" (${audience}) to ${recipients.length} user(s)`,
            targetType: 'Notification',
            metadata: {
                broadcastId,
                audience,
                type,
                recipientCount: recipients.length,
                emailSentCount,
                emailFailedCount,
                emailQueuedCount,
                emailSkippedPreferenceCount
            },
            req,
            status: 'success'
        });

        return res.status(201).json({
            message: `Notification sent to ${recipients.length} user${recipients.length === 1 ? '' : 's'}`,
            broadcastId,
            audience,
            recipientCount: recipients.length,
            emailSentCount,
            emailFailedCount,
            emailQueuedCount,
            emailSkippedPreferenceCount,
            emailErrors: emailErrors.slice(0, 3)
        });
    } catch (error) {
        console.error('Error sending admin notification:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// Grouped list of platform announcements/broadcasts sent by admins
const getAdminBroadcasts = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
        const skip = (page - 1) * limit;

        const match = { broadcastId: { $nin: [null, ''] } };
        if (req.query.audience && ALLOWED_AUDIENCES.includes(req.query.audience)) {
            match.audience = req.query.audience;
        }
        if (req.query.type && ALLOWED_ADMIN_TYPES.includes(req.query.type)) {
            match.type = req.query.type;
        }
        if (req.query.search && req.query.search.trim()) {
            const re = new RegExp(escapeRegex(req.query.search.trim()), 'i');
            match.$or = [{ title: re }, { message: re }];
        }

        const [rows, totalGroups] = await Promise.all([
            Notification.aggregate([
                { $match: match },
                { $sort: { createdAt: -1 } },
                {
                    $group: {
                        _id: '$broadcastId',
                        title: { $first: '$title' },
                        message: { $first: '$message' },
                        type: { $first: '$type' },
                        audience: { $first: '$audience' },
                        link: { $first: '$link' },
                        sentBy: { $first: '$sentBy' },
                        createdAt: { $first: '$createdAt' },
                        recipientCount: { $sum: 1 },
                        readCount: {
                            $sum: { $cond: [{ $eq: ['$isRead', true] }, 1, 0] }
                        }
                    }
                },
                { $sort: { createdAt: -1 } },
                { $skip: skip },
                { $limit: limit },
                {
                    $lookup: {
                        from: 'users',
                        localField: 'sentBy',
                        foreignField: '_id',
                        as: 'senderDoc'
                    }
                },
                {
                    $addFields: {
                        sender: { $arrayElemAt: ['$senderDoc', 0] }
                    }
                },
                {
                    $project: {
                        _id: 0,
                        broadcastId: '$_id',
                        title: 1,
                        message: 1,
                        type: 1,
                        audience: 1,
                        link: 1,
                        createdAt: 1,
                        recipientCount: 1,
                        readCount: 1,
                        unreadCount: { $subtract: ['$recipientCount', '$readCount'] },
                        sentBy: {
                            _id: '$sender._id',
                            name: '$sender.name',
                            email: '$sender.email'
                        }
                    }
                }
            ]),
            Notification.distinct('broadcastId', match).then((ids) => ids.length)
        ]);

        return res.status(200).json({
            broadcasts: rows,
            pagination: {
                page,
                limit,
                total: totalGroups,
                totalPages: Math.max(Math.ceil(totalGroups / limit), 1)
            }
        });
    } catch (error) {
        console.error('Error fetching admin broadcasts:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// Recipients list for a specific broadcast (linked to users)
const getBroadcastRecipients = async (req, res) => {
    try {
        const { broadcastId } = req.params;
        if (!broadcastId) {
            return res.status(400).json({ message: 'Broadcast ID is required' });
        }

        const notifications = await Notification.find({ broadcastId })
            .populate('user', 'name email role isActive')
            .sort({ isRead: 1, updatedAt: -1 })
            .lean();

        return res.status(200).json({ recipients: notifications });
    } catch (error) {
        console.error('Error fetching broadcast recipients:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// Revoke/delete a broadcast across all recipients
const revokeAdminBroadcast = async (req, res) => {
    try {
        const { broadcastId } = req.params;
        if (!broadcastId) {
            return res.status(400).json({ message: 'Broadcast ID is required' });
        }

        const result = await Notification.deleteMany({ broadcastId });
        if (result.deletedCount === 0) {
            return res.status(404).json({ message: 'Broadcast not found' });
        }

        await createActivityLog({
            userId: req.user.id,
            action: 'NOTIFICATION_REVOKED',
            module: 'notifications',
            description: `Revoked broadcast ${broadcastId} (${result.deletedCount} notifications removed)`,
            targetType: 'Notification',
            metadata: { broadcastId, deletedCount: result.deletedCount },
            req,
            status: 'success'
        });

        return res.status(200).json({
            message: `Removed ${result.deletedCount} notification(s)`,
            deletedCount: result.deletedCount
        });
    } catch (error) {
        console.error('Error revoking broadcast:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// Paginated platform-wide feed of notifications linked to users
const getAdminNotificationFeed = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 25, 1), 100);
        const skip = (page - 1) * limit;

        const filter = {};

        if (req.query.type) {
            filter.type = req.query.type;
        }
        if (req.query.status === 'read') {
            filter.isRead = true;
        } else if (req.query.status === 'unread') {
            filter.isRead = false;
        }
        if (req.query.userId && mongoose.Types.ObjectId.isValid(req.query.userId)) {
            filter.user = req.query.userId;
        }

        if (req.query.role && ['tenant', 'landlord', 'admin'].includes(req.query.role)) {
            const roleUsers = await User.find({ role: req.query.role }).select('_id').lean();
            const roleUserIds = roleUsers.map((u) => u._id);
            if (filter.user) {
                if (!roleUserIds.some((id) => String(id) === String(filter.user))) {
                    return res.status(200).json({
                        notifications: [],
                        pagination: { page, limit, total: 0, totalPages: 1 }
                    });
                }
            } else {
                filter.user = { $in: roleUserIds };
            }
        }

        if (req.query.search && req.query.search.trim()) {
            const re = new RegExp(escapeRegex(req.query.search.trim()), 'i');
            const matchingUsers = await User.find({
                $or: [{ name: re }, { email: re }]
            }).select('_id').lean();
            const matchingUserIds = matchingUsers.map((u) => u._id);

            filter.$or = [
                { title: re },
                { message: re },
                ...(matchingUserIds.length > 0 ? [{ user: { $in: matchingUserIds } }] : [])
            ];
        }

        const [notifications, total] = await Promise.all([
            Notification.find(filter)
                .populate('user', 'name email role isActive')
                .populate('sentBy', 'name email')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            Notification.countDocuments(filter)
        ]);

        return res.status(200).json({
            notifications,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(Math.ceil(total / limit), 1)
            }
        });
    } catch (error) {
        console.error('Error loading admin notification feed:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// Delete any user's notification (admin moderation/cleanup)
const deleteAnyNotification = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid notification ID' });
        }

        const deleted = await Notification.findByIdAndDelete(id);
        if (!deleted) {
            return res.status(404).json({ message: 'Notification not found' });
        }

        return res.status(200).json({ message: 'Notification deleted' });
    } catch (error) {
        console.error('Error deleting platform notification:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    getMyNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAllNotifications,
    getAdminNotificationSummary,
    sendAdminNotification,
    getAdminBroadcasts,
    getBroadcastRecipients,
    revokeAdminBroadcast,
    getAdminNotificationFeed,
    deleteAnyNotification
};
