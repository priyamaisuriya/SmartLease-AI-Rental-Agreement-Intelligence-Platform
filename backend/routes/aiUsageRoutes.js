const express = require('express');
const router = express.Router();

const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

const {
  getAIUsage,
  getAIUsageStats,
  deleteAIUsageLog,
  clearFailedAIUsageLogs,
} = require('../controllers/aiUsageController');

router.get('/stats', auth, adminOnly, getAIUsageStats);
router.get('/', auth, adminOnly, getAIUsage);
router.delete('/failed', auth, adminOnly, clearFailedAIUsageLogs);
router.delete('/:id', auth, adminOnly, deleteAIUsageLog);

module.exports = router;
