const mongoose = require('mongoose');

const FOCUS_MODES = ['POMODORO', 'CUSTOM'];
const FOCUS_STATUSES = ['ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED'];

const focusSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
    },
    label: {
      type: String,
      trim: true,
      maxlength: 160,
      default: 'Focus Session',
    },
    mode: {
      type: String,
      enum: FOCUS_MODES,
      default: 'POMODORO',
    },
    status: {
      type: String,
      enum: FOCUS_STATUSES,
      default: 'ACTIVE',
    },
    plannedDurationSec: {
      type: Number,
      required: true,
      min: 60,
      max: 8 * 3600,
    },
    breakDurationSec: {
      type: Number,
      min: 60,
      max: 3600,
      default: 300,
    },
    actualDurationSec: {
      type: Number,
      min: 0,
      default: 0,
    },
    pausedSec: {
      type: Number,
      min: 0,
      default: 0,
    },
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    pausedAt: {
      type: Date,
      default: null,
    },
    endedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Guarantees at most one ACTIVE or PAUSED session per user at the database level
focusSessionSchema.index(
  { userId: 1 },
  {
    name: 'uniq_active_focus_per_user',
    unique: true,
    partialFilterExpression: { status: { $in: ['ACTIVE', 'PAUSED'] } },
  }
);
focusSessionSchema.index({ userId: 1, startedAt: -1 });
focusSessionSchema.index({ userId: 1, taskId: 1 });

const FocusSession = mongoose.model('FocusSession', focusSessionSchema);

module.exports = FocusSession;
module.exports.FOCUS_MODES = FOCUS_MODES;
module.exports.FOCUS_STATUSES = FOCUS_STATUSES;
