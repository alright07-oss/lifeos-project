const mongoose = require('mongoose');

const GOAL_CATEGORIES = [
  'CAREER',
  'EDUCATION',
  'HEALTH',
  'FITNESS',
  'FINANCE',
  'PERSONAL_DEV',
  'OTHER',
];

const GOAL_STATUSES = ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'PAUSED', 'ARCHIVED'];

const goalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Goal title is required'],
      trim: true,
      minlength: 2,
      maxlength: 160,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    category: {
      type: String,
      enum: GOAL_CATEGORIES,
      default: 'PERSONAL_DEV',
    },
    status: {
      type: String,
      enum: GOAL_STATUSES,
      default: 'IN_PROGRESS',
    },
    progressPercentage: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    targetDate: {
      type: Date,
      required: [true, 'Target date is required'],
    },
    completedAt: {
      type: Date,
      default: null,
    },
    deadlineReminderSentAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

goalSchema.index({ userId: 1, status: 1, targetDate: 1 });
goalSchema.index({ userId: 1, category: 1 });
goalSchema.index({ title: 'text', description: 'text' });

const Goal = mongoose.model('Goal', goalSchema);

module.exports = Goal;
module.exports.GOAL_CATEGORIES = GOAL_CATEGORIES;
module.exports.GOAL_STATUSES = GOAL_STATUSES;
