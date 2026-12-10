const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const chatUpload = require('../middleware/chatUpload');

const {
    getConversations,
    getOrCreateConversation,
    getConversationMessages,
    sendMessage,
    markConversationAsRead,
    getUnreadCount,
    getChatContacts,
} = require('../controllers/chatController');

// All chat routes require user to be authenticated
router.use(auth);

// Get conversations list
router.get('/conversations', getConversations);

// Create or find a conversation
router.post('/conversations', getOrCreateConversation);

// Get available contacts to chat with
router.get('/contacts', getChatContacts);

// Get total unread messages count
router.get('/unread-count', getUnreadCount);

// Get messages in a specific conversation
router.get('/conversations/:id/messages', getConversationMessages);

// Send message to a conversation (supports optional file/photo upload)
router.post('/conversations/:id/messages', chatUpload.single('attachment'), sendMessage);

// Mark conversation as read
router.patch('/conversations/:id/read', markConversationAsRead);

module.exports = router;
