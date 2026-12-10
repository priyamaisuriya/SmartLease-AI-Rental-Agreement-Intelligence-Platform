const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const ChatMessage = require('../models/ChatMessage');
const User = require('../models/User');
const Rental = require('../models/Rental');
const Property = require('../models/Property');
const { createNotification } = require('../services/notificationService');

// ============================================================
// GET ALL CONVERSATIONS FOR CURRENT USER
// GET /api/chat/conversations
// ============================================================
const getConversations = async (req, res) => {
    try {
        const currentUserId = req.user.id;
        const currentUserRole = req.user.role;

        // Auto-discover and ensure conversations exist so users never see an empty screen
        if (currentUserRole === 'tenant') {
            // 1. Check rentals for this tenant
            const rentals = await Rental.find({ tenant: currentUserId })
                .populate('landlord', '_id isActive')
                .populate('property', '_id title')
                .sort({ updatedAt: -1 });

            for (const r of rentals) {
                if (r.landlord && r.landlord.isActive && r.landlord._id.toString() !== currentUserId) {
                    const landlordId = r.landlord._id.toString();
                    const exists = await Conversation.findOne({
                        participants: { $all: [currentUserId, landlordId] },
                    });
                    if (!exists) {
                        await Conversation.create({
                            participants: [currentUserId, landlordId],
                            property: r.property?._id || null,
                            rental: r._id,
                            lastMessage: '',
                            lastMessageAt: r.createdAt || new Date(),
                            unreadCounts: { [currentUserId]: 0, [landlordId]: 0 },
                        });
                    } else if (!exists.property && r.property?._id) {
                        exists.property = r.property._id;
                        if (!exists.rental) exists.rental = r._id;
                        await exists.save();
                    }
                }
            }

            // 2. Discover active properties and link their landlords
            const properties = await Property.find({ status: 'active' })
                .populate('landlord', '_id name isActive')
                .sort({ createdAt: -1 });

            for (const p of properties) {
                if (p.landlord && p.landlord.isActive && p.landlord._id.toString() !== currentUserId) {
                    const landlordId = p.landlord._id.toString();
                    const exists = await Conversation.findOne({
                        participants: { $all: [currentUserId, landlordId] },
                    });
                    if (!exists) {
                        await Conversation.create({
                            participants: [currentUserId, landlordId],
                            property: p._id,
                            rental: null,
                            lastMessage: '',
                            lastMessageAt: p.createdAt || new Date(),
                            unreadCounts: { [currentUserId]: 0, [landlordId]: 0 },
                        });
                    }
                }
            }

            // 3. Discover any other active landlords in the platform
            const allLandlords = await User.find({ role: 'landlord', isActive: true });
            for (const l of allLandlords) {
                if (l._id.toString() !== currentUserId) {
                    const landlordId = l._id.toString();
                    const exists = await Conversation.findOne({
                        participants: { $all: [currentUserId, landlordId] },
                    });
                    if (!exists) {
                        const sampleProp = await Property.findOne({ landlord: l._id });
                        await Conversation.create({
                            participants: [currentUserId, landlordId],
                            property: sampleProp?._id || null,
                            rental: null,
                            lastMessage: '',
                            lastMessageAt: new Date(),
                            unreadCounts: { [currentUserId]: 0, [landlordId]: 0 },
                        });
                    }
                }
            }
        } else if (currentUserRole === 'landlord') {
            // For landlord:
            // 1. Check rentals for this landlord's properties
            const rentals = await Rental.find({ landlord: currentUserId })
                .populate('tenant', '_id isActive')
                .populate('property', '_id title')
                .sort({ updatedAt: -1 });

            for (const r of rentals) {
                if (r.tenant && r.tenant.isActive && r.tenant._id.toString() !== currentUserId) {
                    const tenantId = r.tenant._id.toString();
                    const exists = await Conversation.findOne({
                        participants: { $all: [currentUserId, tenantId] },
                    });
                    if (!exists) {
                        await Conversation.create({
                            participants: [currentUserId, tenantId],
                            property: r.property?._id || null,
                            rental: r._id,
                            lastMessage: '',
                            lastMessageAt: r.createdAt || new Date(),
                            unreadCounts: { [currentUserId]: 0, [tenantId]: 0 },
                        });
                    } else if (!exists.property && r.property?._id) {
                        exists.property = r.property._id;
                        if (!exists.rental) exists.rental = r._id;
                        await exists.save();
                    }
                }
            }

            // 2. Discover any active tenants in the platform
            const allTenants = await User.find({ role: 'tenant', isActive: true });
            const sampleLandlordProp = await Property.findOne({ landlord: currentUserId });

            for (const t of allTenants) {
                if (t._id.toString() !== currentUserId) {
                    const tenantId = t._id.toString();
                    const exists = await Conversation.findOne({
                        participants: { $all: [currentUserId, tenantId] },
                    });
                    if (!exists) {
                        await Conversation.create({
                            participants: [currentUserId, tenantId],
                            property: sampleLandlordProp?._id || null,
                            rental: null,
                            lastMessage: '',
                            lastMessageAt: new Date(),
                            unreadCounts: { [currentUserId]: 0, [tenantId]: 0 },
                        });
                    }
                }
            }
        }

        // Fetch conversations
        const conversations = await Conversation.find({
            participants: currentUserId,
        })
            .sort({ lastMessageAt: -1, updatedAt: -1 })
            .populate('participants', 'name email phone role profileImage')
            .populate('property', 'title address city state monthlyRent securityDeposit images status')
            .populate('rental', 'status startDate endDate monthlyRent')
            .populate('lastMessageSender', 'name role');

        const formatted = conversations
            .map((conv) => {
                const convObj = conv.toObject();

                const otherParticipant = convObj.participants.find(
                    (p) => p && p._id && p._id.toString() !== currentUserId
                ) || null;

                if (!otherParticipant) return null;

                let userUnread = 0;
                if (conv.unreadCounts) {
                    if (typeof conv.unreadCounts.get === 'function') {
                        userUnread = conv.unreadCounts.get(currentUserId) || 0;
                    } else if (typeof conv.unreadCounts === 'object') {
                        userUnread = conv.unreadCounts[currentUserId] || 0;
                    }
                }

                return {
                    ...convObj,
                    otherParticipant,
                    unreadCount: userUnread,
                };
            })
            .filter(Boolean);

        return res.json({
            count: formatted.length,
            conversations: formatted,
        });
    } catch (err) {
        console.error('Error fetching conversations:', err);
        return res.status(500).json({ message: 'Server error' });
    }
};

// ============================================================
// GET OR CREATE CONVERSATION
// POST /api/chat/conversations
// ============================================================
const getOrCreateConversation = async (req, res) => {
    try {
        const currentUserId = req.user.id;
        const { recipientId, propertyId, rentalId, initialMessage } = req.body;

        if (!recipientId) {
            return res.status(400).json({ message: 'Recipient ID is required' });
        }

        if (recipientId.toString() === currentUserId.toString()) {
            return res.status(400).json({ message: 'Cannot start conversation with yourself' });
        }

        const recipient = await User.findById(recipientId).select('name email phone role profileImage isActive');
        if (!recipient) {
            return res.status(404).json({ message: 'Recipient not found' });
        }

        if (!recipient.isActive) {
            return res.status(400).json({ message: 'Recipient account is inactive' });
        }

        // Try finding existing conversation between these two participants
        const query = {
            participants: { $all: [currentUserId, recipientId] },
        };

        if (propertyId) {
            query.property = propertyId;
        }

        let conversation = await Conversation.findOne(query)
            .populate('participants', 'name email phone role profileImage')
            .populate('property', 'title address city state monthlyRent securityDeposit images status')
            .populate('rental', 'status startDate endDate monthlyRent')
            .populate('lastMessageSender', 'name role');

        // If not found with propertyId, check if a conversation without property restriction exists
        if (!conversation && propertyId) {
            conversation = await Conversation.findOne({
                participants: { $all: [currentUserId, recipientId] },
            })
                .populate('participants', 'name email phone role profileImage')
                .populate('property', 'title address city state monthlyRent securityDeposit images status')
                .populate('rental', 'status startDate endDate monthlyRent')
                .populate('lastMessageSender', 'name role');

            // If found existing, optionally link property if missing
            if (conversation && !conversation.property) {
                conversation.property = propertyId;
                if (rentalId && !conversation.rental) {
                    conversation.rental = rentalId;
                }
                await conversation.save();
            }
        }

        // If still no conversation, create new
        let isNew = false;
        if (!conversation) {
            isNew = true;
            const newConv = new Conversation({
                participants: [currentUserId, recipientId],
                property: propertyId || null,
                rental: rentalId || null,
                lastMessage: '',
                lastMessageAt: new Date(),
                unreadCounts: {
                    [currentUserId]: 0,
                    [recipientId]: 0,
                },
            });

            await newConv.save();

            conversation = await Conversation.findById(newConv._id)
                .populate('participants', 'name email phone role profileImage')
                .populate('property', 'title address city state monthlyRent securityDeposit images status')
                .populate('rental', 'status startDate endDate monthlyRent')
                .populate('lastMessageSender', 'name role');
        }

        // If initialMessage was supplied, send it right away
        if (initialMessage && typeof initialMessage === 'string' && initialMessage.trim()) {
            const trimmed = initialMessage.trim();
            const message = new ChatMessage({
                conversation: conversation._id,
                sender: currentUserId,
                recipient: recipientId,
                text: trimmed,
            });
            await message.save();

            conversation.lastMessage = trimmed;
            conversation.lastMessageSender = currentUserId;
            conversation.lastMessageAt = new Date();

            const currentCount = (conversation.unreadCounts?.get?.(recipientId) || conversation.unreadCounts?.[recipientId] || 0) + 1;
            if (conversation.unreadCounts && typeof conversation.unreadCounts.set === 'function') {
                conversation.unreadCounts.set(recipientId.toString(), currentCount);
            } else {
                conversation.unreadCounts = {
                    ...(conversation.unreadCounts || {}),
                    [recipientId.toString()]: currentCount,
                };
            }
            await conversation.save();

            // Send notification to recipient
            const currentUser = await User.findById(currentUserId).select('name role');
            const link = currentUser?.role === 'landlord'
                ? `/messages?conversation=${conversation._id}`
                : `/landlord/messages?conversation=${conversation._id}`;

            await createNotification({
                user: recipientId,
                title: `New message from ${currentUser?.name || 'User'}`,
                message: trimmed.length > 70 ? trimmed.substring(0, 67) + '...' : trimmed,
                type: 'chat_message',
                link,
                relatedEntityModel: 'Conversation',
                relatedEntityId: conversation._id,
            });
        }

        const convObj = conversation.toObject();
        const otherParticipant = convObj.participants.find(
            (p) => p._id.toString() !== currentUserId
        ) || null;

        return res.status(isNew ? 201 : 200).json({
            conversation: {
                ...convObj,
                otherParticipant,
                unreadCount: 0,
            },
        });
    } catch (err) {
        console.error('Error creating or finding conversation:', err);
        return res.status(500).json({ message: 'Server error' });
    }
};

// ============================================================
// GET MESSAGES FOR A CONVERSATION
// GET /api/chat/conversations/:id/messages
// ============================================================
const getConversationMessages = async (req, res) => {
    try {
        const currentUserId = req.user.id;
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid conversation ID' });
        }

        const conversation = await Conversation.findById(id)
            .populate('participants', 'name email phone role profileImage')
            .populate('property', 'title address city state monthlyRent securityDeposit images status')
            .populate('rental', 'status startDate endDate monthlyRent');

        if (!conversation) {
            return res.status(404).json({ message: 'Conversation not found' });
        }

        const isParticipant = conversation.participants.some(
            (p) => p._id.toString() === currentUserId
        );

        if (!isParticipant && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied to this conversation' });
        }

        // Fetch messages
        const messages = await ChatMessage.find({ conversation: id })
            .sort({ createdAt: 1 })
            .populate('sender', 'name role profileImage')
            .populate('recipient', 'name role profileImage');

        // Mark unread messages sent to current user as read
        const unreadIds = messages
            .filter((m) => m.recipient && m.recipient._id.toString() === currentUserId && !m.read)
            .map((m) => m._id);

        if (unreadIds.length > 0) {
            await ChatMessage.updateMany(
                { _id: { $in: unreadIds } },
                { $set: { read: true, readAt: new Date() } }
            );

            // Update in-memory messages array so client gets updated read state immediately
            messages.forEach((m) => {
                if (unreadIds.some((uid) => uid.toString() === m._id.toString())) {
                    m.read = true;
                    m.readAt = new Date();
                }
            });

            // Reset unread count for current user
            if (conversation.unreadCounts) {
                if (typeof conversation.unreadCounts.set === 'function') {
                    conversation.unreadCounts.set(currentUserId, 0);
                } else {
                    conversation.unreadCounts[currentUserId] = 0;
                }
                await conversation.save();
            }
        }

        const convObj = conversation.toObject();
        const otherParticipant = convObj.participants.find(
            (p) => p._id.toString() !== currentUserId
        ) || null;

        return res.json({
            conversation: {
                ...convObj,
                otherParticipant,
                unreadCount: 0,
            },
            messages,
        });
    } catch (err) {
        console.error('Error fetching conversation messages:', err);
        return res.status(500).json({ message: 'Server error' });
    }
};

// ============================================================
// SEND MESSAGE IN CONVERSATION
// POST /api/chat/conversations/:id/messages
// ============================================================
const sendMessage = async (req, res) => {
    try {
        const currentUserId = req.user.id;
        const { id } = req.params;
        const rawText = req.body?.text;
        const file = req.file;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid conversation ID' });
        }

        const trimmed = typeof rawText === 'string' ? rawText.trim() : '';

        if (!trimmed && !file) {
            return res.status(400).json({ message: 'Message text or attachment is required' });
        }

        const conversation = await Conversation.findById(id);
        if (!conversation) {
            return res.status(404).json({ message: 'Conversation not found' });
        }

        const isParticipant = conversation.participants.some(
            (p) => p.toString() === currentUserId
        );

        if (!isParticipant) {
            return res.status(403).json({ message: 'Access denied' });
        }

        const recipientId = conversation.participants.find(
            (p) => p.toString() !== currentUserId
        );

        if (!recipientId) {
            return res.status(400).json({ message: 'Conversation has no other participant' });
        }

        let attachment;
        if (file) {
            const isImage = file.mimetype.startsWith('image/');
            attachment = {
                url: `/uploads/chat/${file.filename}`,
                originalName: file.originalname,
                mimeType: file.mimetype,
                size: file.size,
                kind: isImage ? 'image' : 'file',
            };
        }

        const message = new ChatMessage({
            conversation: id,
            sender: currentUserId,
            recipient: recipientId,
            text: trimmed,
            ...(attachment ? { attachment } : {}),
        });

        await message.save();

        const previewText = trimmed
            ? trimmed
            : attachment?.kind === 'image'
                ? '📷 Photo'
                : `📎 ${attachment?.originalName || 'Attachment'}`;

        // Update conversation state
        conversation.lastMessage = previewText;
        conversation.lastMessageSender = currentUserId;
        conversation.lastMessageAt = new Date();

        let recipientUnread = 0;
        if (conversation.unreadCounts) {
            if (typeof conversation.unreadCounts.get === 'function') {
                recipientUnread = (conversation.unreadCounts.get(recipientId.toString()) || 0) + 1;
                conversation.unreadCounts.set(recipientId.toString(), recipientUnread);
            } else {
                recipientUnread = (conversation.unreadCounts[recipientId.toString()] || 0) + 1;
                conversation.unreadCounts[recipientId.toString()] = recipientUnread;
            }
        } else {
            conversation.unreadCounts = {
                [currentUserId]: 0,
                [recipientId.toString()]: 1,
            };
        }

        await conversation.save();

        // Populate sender & recipient
        await message.populate('sender', 'name role profileImage');
        await message.populate('recipient', 'name role profileImage');

        // Create Notification for recipient
        try {
            const senderUser = await User.findById(currentUserId).select('name role');
            const link = senderUser?.role === 'landlord'
                ? `/messages?conversation=${conversation._id}`
                : `/landlord/messages?conversation=${conversation._id}`;

            await createNotification({
                user: recipientId,
                title: `New message from ${senderUser?.name || 'User'}`,
                message: previewText.length > 70 ? previewText.substring(0, 67) + '...' : previewText,
                type: 'chat_message',
                link,
                relatedEntityModel: 'Conversation',
                relatedEntityId: conversation._id,
            });
        } catch (notifErr) {
            console.error('Failed to create chat notification:', notifErr);
        }

        return res.status(201).json({
            message,
            conversation: {
                _id: conversation._id,
                lastMessage: conversation.lastMessage,
                lastMessageAt: conversation.lastMessageAt,
            },
        });
    } catch (err) {
        console.error('Error sending message:', err);
        return res.status(500).json({ message: 'Server error' });
    }
};

// ============================================================
// MARK CONVERSATION AS READ
// PATCH /api/chat/conversations/:id/read
// ============================================================
const markConversationAsRead = async (req, res) => {
    try {
        const currentUserId = req.user.id;
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid conversation ID' });
        }

        const conversation = await Conversation.findById(id);
        if (!conversation) {
            return res.status(404).json({ message: 'Conversation not found' });
        }

        await ChatMessage.updateMany(
            { conversation: id, recipient: currentUserId, read: false },
            { $set: { read: true, readAt: new Date() } }
        );

        if (conversation.unreadCounts) {
            if (typeof conversation.unreadCounts.set === 'function') {
                conversation.unreadCounts.set(currentUserId, 0);
            } else {
                conversation.unreadCounts[currentUserId] = 0;
            }
            await conversation.save();
        }

        return res.json({ success: true, message: 'Conversation marked as read' });
    } catch (err) {
        console.error('Error marking conversation as read:', err);
        return res.status(500).json({ message: 'Server error' });
    }
};

// ============================================================
// GET TOTAL UNREAD COUNT ACROSS ALL CONVERSATIONS
// GET /api/chat/unread-count
// ============================================================
const getUnreadCount = async (req, res) => {
    try {
        const currentUserId = req.user.id;

        const count = await ChatMessage.countDocuments({
            recipient: currentUserId,
            read: false,
        });

        return res.json({ unreadCount: count });
    } catch (err) {
        console.error('Error fetching unread count:', err);
        return res.status(500).json({ message: 'Server error' });
    }
};

// ============================================================
// GET AVAILABLE CONTACTS (LANDLORDS / TENANTS)
// GET /api/chat/contacts
// ============================================================
const getChatContacts = async (req, res) => {
    try {
        const currentUserId = req.user.id;
        const currentUserRole = req.user.role;

        const contactsMap = new Map();

        if (currentUserRole === 'landlord') {
            // Find all rentals for properties owned by this landlord
            const rentals = await Rental.find({ landlord: currentUserId })
                .populate('tenant', 'name email phone profileImage role')
                .populate('property', 'title address city monthlyRent images')
                .sort({ updatedAt: -1 });

            for (const r of rentals) {
                if (r.tenant && r.tenant._id) {
                    const tid = r.tenant._id.toString();
                    if (!contactsMap.has(tid)) {
                        contactsMap.set(tid, {
                            user: r.tenant,
                            property: r.property || null,
                            rentalId: r._id,
                            relationship: `Rental: ${r.status}`,
                        });
                    }
                }
            }
        } else if (currentUserRole === 'tenant') {
            // Find all rentals booked/inquired by this tenant
            const rentals = await Rental.find({ tenant: currentUserId })
                .populate('landlord', 'name email phone profileImage role')
                .populate('property', 'title address city monthlyRent images')
                .sort({ updatedAt: -1 });

            for (const r of rentals) {
                if (r.landlord && r.landlord._id) {
                    const lid = r.landlord._id.toString();
                    if (!contactsMap.has(lid)) {
                        contactsMap.set(lid, {
                            user: r.landlord,
                            property: r.property || null,
                            rentalId: r._id,
                            relationship: `Property: ${r.property?.title || 'Rental'} (${r.status})`,
                        });
                    }
                }
            }

            // Also check properties tenant might be interested in
            const recentProperties = await Property.find({ status: 'active' })
                .limit(5)
                .populate('landlord', 'name email phone profileImage role');

            for (const p of recentProperties) {
                if (p.landlord && p.landlord._id && p.landlord._id.toString() !== currentUserId) {
                    const lid = p.landlord._id.toString();
                    if (!contactsMap.has(lid)) {
                        contactsMap.set(lid, {
                            user: p.landlord,
                            property: {
                                _id: p._id,
                                title: p.title,
                                address: p.address,
                                city: p.city,
                                monthlyRent: p.monthlyRent,
                                images: p.images,
                            },
                            rentalId: null,
                            relationship: `Listing: ${p.title}`,
                        });
                    }
                }
            }
        }

        const contacts = Array.from(contactsMap.values());
        return res.json({ count: contacts.length, contacts });
    } catch (err) {
        console.error('Error fetching chat contacts:', err);
        return res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    getConversations,
    getOrCreateConversation,
    getConversationMessages,
    sendMessage,
    markConversationAsRead,
    getUnreadCount,
    getChatContacts,
};
