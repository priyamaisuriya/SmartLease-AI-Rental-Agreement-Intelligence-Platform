const mongoose = require('mongoose');
const User = require('../models/User');
const Agreement = require('../models/Agreement');
const AIUsage = require('../models/AIUsage');
const { createActivityLog } = require('../services/activityLogService');

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ALL_OPERATIONS = [
  'summary',
  'risk_detection',
  'clause_explanation',
  'question',
  'conditions_analysis',
  'document_chat',
];

const getAIUsage = async (req, res) => {
  try {
    const {
      operation,
      status,
      model,
      userId,
      search,
      days,
      limit = 15,
      page = 1,
    } = req.query;

    const filter = {};

    if (operation) {
      filter.operation = String(operation).trim();
    }

    if (status) {
      const normalizedStatus = String(status).trim().toLowerCase();
      if (normalizedStatus === 'success' || normalizedStatus === 'failed') {
        filter.status = normalizedStatus;
      }
    }

    if (model) {
      const m = String(model).trim();
      if (m === '__default__') {
        filter.$and = [...(filter.$and || []), { $or: [{ model: '' }, { model: null }, { model: { $exists: false } }] }];
      } else {
        filter.model = m;
      }
    }

    if (userId) {
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return res.status(400).json({ message: 'Invalid user ID filter' });
      }
      filter.user = userId;
    }

    const parsedDays = parseInt(days, 10);
    if (parsedDays > 0 && parsedDays <= 3650) {
      filter.createdAt = {
        $gte: new Date(Date.now() - parsedDays * 24 * 60 * 60 * 1000),
      };
    }

    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim().slice(0, 100)), 'i');
      const [matchingUsers, matchingAgreements] = await Promise.all([
        User.find({ $or: [{ name: regex }, { email: regex }] }).select('_id').limit(200).lean(),
        Agreement.find({ $or: [{ title: regex }, { originalFileName: regex }] }).select('_id').limit(200).lean(),
      ]);

      const orConditions = [
        { operation: regex },
        { model: regex },
        { errorMessage: regex },
      ];

      if (matchingUsers.length > 0) {
        orConditions.push({ user: { $in: matchingUsers.map((u) => u._id) } });
      }

      if (matchingAgreements.length > 0) {
        orConditions.push({ agreement: { $in: matchingAgreements.map((a) => a._id) } });
      }

      filter.$and = [...(filter.$and || []), { $or: orConditions }];
    }

    const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 15, 1), 1000);
    const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
    const skip = (parsedPage - 1) * parsedLimit;

    const [usage, total] = await Promise.all([
      AIUsage.find(filter)
        .populate('user', 'name email role')
        .populate('agreement', 'title originalFileName status')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parsedLimit)
        .lean(),
      AIUsage.countDocuments(filter),
    ]);

    return res.json({
      count: usage.length,
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.max(Math.ceil(total / parsedLimit), 1),
      usage,
    });
  } catch (err) {
    console.error('Get AI usage error:', err.message);
    return res.status(500).json({
      message: 'Failed to get AI usage',
    });
  }
};

const getAIUsageStats = async (req, res) => {
  try {
    const days = parseInt(req.query.days, 10);
    const match = {};

    if (days > 0 && days <= 3650) {
      match.createdAt = {
        $gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000),
      };
    }

    const [byOperation, byStatus, byModel, daily, topUsers, allTimeTotal, recentErrors] =
      await Promise.all([
        AIUsage.aggregate([
          { $match: match },
          { $group: { _id: '$operation', count: { $sum: 1 } } },
        ]),

        AIUsage.aggregate([
          { $match: match },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),

        AIUsage.aggregate([
          { $match: match },
          {
            $group: {
              _id: {
                $cond: [
                  { $or: [{ $eq: ['$model', ''] }, { $eq: ['$model', null] }] },
                  '__default__',
                  '$model',
                ],
              },
              count: { $sum: 1 },
              failed: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } },
            },
          },
          { $sort: { count: -1 } },
        ]),

        AIUsage.aggregate([
          { $match: match },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
              total: { $sum: 1 },
              successful: { $sum: { $cond: [{ $eq: ['$status', 'success'] }, 1, 0] } },
              failed: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } },
            },
          },
          { $sort: { _id: 1 } },
        ]),

        AIUsage.aggregate([
          { $match: match },
          {
            $group: {
              _id: '$user',
              count: { $sum: 1 },
              successful: { $sum: { $cond: [{ $eq: ['$status', 'success'] }, 1, 0] } },
              failed: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } },
              lastUsedAt: { $max: '$createdAt' },
            },
          },
          { $sort: { count: -1 } },
          { $limit: 5 },
          {
            $lookup: {
              from: 'users',
              localField: '_id',
              foreignField: '_id',
              as: 'user',
            },
          },
          { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              _id: 1,
              count: 1,
              successful: 1,
              failed: 1,
              lastUsedAt: 1,
              name: '$user.name',
              email: '$user.email',
              role: '$user.role',
            },
          },
        ]),

        AIUsage.countDocuments(),

        AIUsage.aggregate([
          { $match: { ...match, status: 'failed', errorMessage: { $nin: [null, ''] } } },
          {
            $group: {
              _id: '$errorMessage',
              count: { $sum: 1 },
              lastSeen: { $max: '$createdAt' },
            },
          },
          { $sort: { count: -1, lastSeen: -1 } },
          { $limit: 5 },
        ]),
      ]);

    const operations = Object.fromEntries(ALL_OPERATIONS.map((op) => [op, 0]));
    byOperation.forEach((o) => {
      if (o._id) {
        operations[o._id] = o.count;
      }
    });

    const statusCount = (st) => (byStatus.find((x) => x._id === st) || {}).count || 0;
    const successful = statusCount('success');
    const failed = statusCount('failed');
    const total = successful + failed;

    return res.json({
      days: days > 0 ? days : null,
      allTimeTotal,
      total,
      successful,
      failed,
      successRate: total ? Math.round((successful / total) * 1000) / 10 : null,
      operations,
      models: byModel.map((m) => ({
        model: m._id,
        count: m.count,
        failed: m.failed,
      })),
      daily: daily.map((d) => ({
        date: d._id,
        total: d.total,
        successful: d.successful,
        failed: d.failed,
      })),
      topUsers: topUsers.map((u) => ({
        userId: u._id,
        name: u.name || 'Unknown',
        email: u.email || '',
        role: u.role || '',
        count: u.count,
        successful: u.successful,
        failed: u.failed,
        lastUsedAt: u.lastUsedAt,
      })),
      recentErrors: recentErrors.map((e) => ({
        message: e._id,
        count: e.count,
        lastSeen: e.lastSeen,
      })),
      config: {
        configured: Boolean(process.env.GEMINI_API_KEY),
        primaryModel: process.env.GEMINI_MODEL || 'gemini-3.7-flash',
        fallbackModel: process.env.GEMINI_FALLBACK_MODEL || 'gemini-2.5-flash',
      },
    });
  } catch (err) {
    console.error('Get AI usage stats error:', err.message);
    return res.status(500).json({
      message: 'Failed to get AI usage statistics',
    });
  }
};

const deleteAIUsageLog = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid AI usage log ID' });
    }

    const deleted = await AIUsage.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ message: 'AI usage log not found' });
    }

    return res.json({ message: 'AI usage log deleted' });
  } catch (err) {
    console.error('Delete AI usage log error:', err.message);
    return res.status(500).json({ message: 'Failed to delete AI usage log' });
  }
};

const clearFailedAIUsageLogs = async (req, res) => {
  try {
    const result = await AIUsage.deleteMany({ status: 'failed' });

    await createActivityLog({
      userId: req.user.id,
      action: 'AI_USAGE_FAILED_CLEARED',
      module: 'ai',
      description: `Cleared ${result.deletedCount} failed AI usage log(s)`,
      targetType: 'AIUsage',
      metadata: { deletedCount: result.deletedCount },
      req,
      status: 'success',
    });

    return res.json({
      message: `Cleared ${result.deletedCount} failed log${result.deletedCount === 1 ? '' : 's'}`,
      deletedCount: result.deletedCount,
    });
  } catch (err) {
    console.error('Clear failed AI usage logs error:', err.message);
    return res.status(500).json({ message: 'Failed to clear failed AI usage logs' });
  }
};

module.exports = {
  getAIUsage,
  getAIUsageStats,
  deleteAIUsageLog,
  clearFailedAIUsageLogs,
};
