const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const {
    getAdminNotificationSummary,
    sendAdminNotification,
    getAdminBroadcasts,
    getBroadcastRecipients,
    revokeAdminBroadcast,
    getAdminNotificationFeed,
    deleteAnyNotification
} = require('../controllers/notificationController');

router.use(auth, adminOnly);

router.get('/summary', getAdminNotificationSummary);
router.post('/send', sendAdminNotification);
router.get('/broadcasts', getAdminBroadcasts);
router.get('/broadcasts/:broadcastId/recipients', getBroadcastRecipients);
router.delete('/broadcasts/:broadcastId', revokeAdminBroadcast);
router.get('/feed', getAdminNotificationFeed);
router.delete('/feed/:id', deleteAnyNotification);

module.exports = router;
