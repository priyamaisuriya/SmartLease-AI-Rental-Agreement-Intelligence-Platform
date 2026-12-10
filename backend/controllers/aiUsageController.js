const User = require('../models/User');
const Agreement = require('../models/Agreement');
const AIUsage = require('../models/AIUsage');

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getAIUsage = async (req, res) => {
  try {
    const {
      operation,
      status,
      userId,
      search,
      days,
      limit = 15,
      page = 1
    } = req.query;

    const filter = {};

    if (operation) {
      filter.operation = operation;
    }

    if (status) {
      filter.status = status;
    }

    if (userId) {
      filter.user = userId;
    }

    const parsedDays = parseInt(days, 10);
    if (parsedDays > 0 && parsedDays <= 3650) {
      filter.createdAt = {
        $gte: new Date(Date.now() - parsedDays * 24 * 60 * 60 * 1000)
      };
    }

    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      const [matchingUsers, matchingAgreements] = await Promise.all([
        User.find({ $or: [{ name: regex }, { email: regex }] }).select('_id').lean(),
        Agreement.find({ $or: [{ title: regex }, { originalFileName: regex }] }).select('_id').lean()
      ]);

      const orConditions = [
        { operation: regex },
        { model: regex },
        { errorMessage: regex }
      ];

      if (matchingUsers.length > 0) {
        orConditions.push({ user: { $in: matchingUsers.map((u) => u._id) } });
      }

      if (matchingAgreements.length > 0) {
        orConditions.push({ agreement: { $in: matchingAgreements.map((a) => a._id) } });
      }

      filter.$or = orConditions;
    }

    const parsedLimit = Math.min(
      Math.max(parseInt(limit, 10) || 15, 1),
      100
    );

    const parsedPage = Math.max(
      parseInt(page, 10) || 1,
      1
    );

    const skip =
      (parsedPage - 1) * parsedLimit;

    const [usage, total] = await Promise.all([
      AIUsage.find(filter)
        .populate('user', 'name email role')
        .populate(
          'agreement',
          'title originalFileName status'
        )
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parsedLimit),

      AIUsage.countDocuments(filter)
    ]);

    return res.json({
      count: usage.length,
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(
        total / parsedLimit
      ),
      usage
    });

  } catch (err) {
    console.error(
      'Get AI usage error:',
      err.message
    );

    return res.status(500).json({
      message: 'Failed to get AI usage'
    });
  }
};


const getAIUsageStats = async (req, res) => {
  try {
    // Optional time window: ?days=7|30|180|365 (default: all time)
    const days = parseInt(req.query.days, 10);
    const match = {};

    if (days > 0 && days <= 3650) {
      match.createdAt = {
        $gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000)
      };
    }

    const [byOperation, byStatus, daily, topUsers] = await Promise.all([
      AIUsage.aggregate([
        { $match: match },
        { $group: { _id: '$operation', count: { $sum: 1 } } }
      ]),

      AIUsage.aggregate([
        { $match: match },
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]),

      AIUsage.aggregate([
        { $match: match },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            total: { $sum: 1 },
            failed: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } }
          }
        },
        { $sort: { _id: 1 } }
      ]),

      AIUsage.aggregate([
        { $match: match },
        { $group: { _id: '$user', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'user'
          }
        },
        { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
        { $project: { _id: 1, count: 1, name: '$user.name', email: '$user.email' } }
      ])
    ]);

    const operations = Object.fromEntries(
      ['summary', 'risk_detection', 'clause_explanation', 'question', 'conditions_analysis', 'document_chat']
        .map((op) => [op, 0])
    );
    byOperation.forEach((o) => {
      operations[o._id] = o.count;
    });

    const statusCount = (st) => (byStatus.find((x) => x._id === st) || {}).count || 0;
    const successful = statusCount('success');
    const failed = statusCount('failed');
    const total = successful + failed;

    return res.json({
      days: days > 0 ? days : null,
      total,
      successful,
      failed,
      successRate: total ? Math.round((successful / total) * 1000) / 10 : null,
      operations,
      daily: daily.map((d) => ({ date: d._id, total: d.total, failed: d.failed })),
      topUsers: topUsers.map((u) => ({ userId: u._id, name: u.name || 'Unknown', email: u.email || '', count: u.count }))
    });

  } catch (err) {
    console.error(
      'Get AI usage stats error:',
      err.message
    );

    return res.status(500).json({
      message: 'Failed to get AI usage statistics'
    });
  }
};

module.exports = {
  getAIUsage,
  getAIUsageStats
};
