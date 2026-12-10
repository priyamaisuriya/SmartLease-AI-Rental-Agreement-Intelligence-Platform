const mongoose = require('mongoose');
const ActivityLog = require('../models/ActivityLog');
const User = require('../models/User');
const { escapeRegex } = require('../utils/dates');

const getActivityLogs = async (req, res) => {
  try {
    const {
      action,
      module,
      status,
      userId,
      targetType,
      search,
      from,
      to,
      page = 1,
      limit = 25
    } = req.query;

    const filter = {};

    if (typeof search === 'string' && search.trim()) {
      const re = new RegExp(escapeRegex(search.trim().slice(0, 100)), 'i');
      const matchingUsers = await User.find({
        $or: [{ name: re }, { email: re }]
      }).select('_id').lean();

      const orConditions = [
        { description: re },
        { action: re },
        { module: re },
        { targetType: re }
      ];

      if (matchingUsers.length > 0) {
        orConditions.push({ user: { $in: matchingUsers.map((u) => u._id) } });
      }

      filter.$or = orConditions;
    }

    // Support both YYYY-MM-DD (UTC day) and ISO timestamps with time (local timezone bounds).
    const fromStr = typeof from === 'string' ? from.trim() : '';
    const toStr = typeof to === 'string' ? to.trim() : '';
    const fromDate = fromStr ? new Date(fromStr) : null;
    const toDate = toStr ? new Date(toStr) : null;

    if ((fromDate && !Number.isNaN(fromDate.getTime())) || (toDate && !Number.isNaN(toDate.getTime()))) {
      filter.createdAt = {};
      if (fromDate && !Number.isNaN(fromDate.getTime())) {
        filter.createdAt.$gte = fromDate;
      }
      if (toDate && !Number.isNaN(toDate.getTime())) {
        if (toStr.includes('T')) {
          filter.createdAt.$lte = toDate;
        } else {
          filter.createdAt.$lt = new Date(toDate.getTime() + 24 * 60 * 60 * 1000);
        }
      }
    }

    if (typeof action === 'string' && action.trim()) {
      filter.action = new RegExp(`^${escapeRegex(action.trim())}$`, 'i');
    }

    if (typeof module === 'string' && module.trim()) {
      filter.module = new RegExp(`^${escapeRegex(module.trim())}$`, 'i');
    }

    if (typeof status === 'string' && status.trim()) {
      filter.status = status.trim().toLowerCase();
    }

    if (userId) {
      if (!mongoose.Types.ObjectId.isValid(String(userId))) {
        return res.status(400).json({ message: 'Invalid userId' });
      }

      filter.user = userId;
    }

    if (targetType) {
      filter.targetType = targetType;
    }

    const pageNumber = Math.max(
      parseInt(page, 10) || 1,
      1
    );

    const limitNumber = Math.min(
      Math.max(parseInt(limit, 10) || 25, 1),
      100
    );

    const skip =
      (pageNumber - 1) * limitNumber;

    const [
      logs,
      total
    ] = await Promise.all([
      ActivityLog.find(filter)
        .populate(
          'user',
          'name email role'
        )
        .sort({
          createdAt: -1
        })
        .skip(skip)
        .limit(limitNumber),

      ActivityLog.countDocuments(filter)
    ]);

    return res.json({
      logs,
      pagination: {
        page: pageNumber,
        limit: limitNumber,
        total,
        totalPages: Math.ceil(
          total / limitNumber
        )
      }
    });

  } catch (error) {
    console.error(
      'Get activity logs error:',
      error.message
    );

    return res.status(500).json({
      message: 'Server error'
    });
  }
};

const getActivityLogStats = async (req, res) => {
  try {
    const [
      total,
      successful,
      failed
    ] = await Promise.all([
      ActivityLog.countDocuments(),

      ActivityLog.countDocuments({
        status: 'success'
      }),

      ActivityLog.countDocuments({
        status: 'failed'
      })
    ]);

    const actionStats =
      await ActivityLog.aggregate([
        {
          $group: {
            _id: '$action',
            count: {
              $sum: 1
            }
          }
        },
        {
          $sort: {
            count: -1
          }
        }
      ]);

    const moduleStats =
      await ActivityLog.aggregate([
        {
          $group: {
            _id: { $toLower: '$module' },
            count: {
              $sum: 1
            }
          }
        },
        {
          $sort: {
            count: -1
          }
        }
      ]);

    return res.json({
      total,
      successful,
      failed,

      actions: actionStats.map(
        (item) => ({
          action: item._id,
          count: item.count
        })
      ),

      modules: moduleStats.map(
        (item) => ({
          module: item._id,
          count: item.count
        })
      )
    });

  } catch (error) {
    console.error(
      'Activity log stats error:',
      error.message
    );

    return res.status(500).json({
      message: 'Server error'
    });
  }
};

const getActivityLogById = async (req, res) => {
  try {
    const log =
      await ActivityLog.findById(
        req.params.id
      ).populate(
        'user',
        'name email role phone'
      );

    if (!log) {
      return res.status(404).json({
        message: 'Activity log not found'
      });
    }

    return res.json({
      log
    });

  } catch (error) {
    console.error(
      'Get activity log details error:',
      error.message
    );

    return res.status(500).json({
      message: 'Server error'
    });
  }
};

module.exports = {
  getActivityLogs,
  getActivityLogStats,
  getActivityLogById
};
