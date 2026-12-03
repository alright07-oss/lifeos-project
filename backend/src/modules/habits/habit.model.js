const mongoose = require('mongoose');

const FREQUENCY_TYPES = ['DAILY', 'WEEKLY', 'CUSTOM'];

const habitSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Habit title is required'],
      trim: true,
      minlength: 1,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
    category: {
      type: String,
      trim: true,
      maxlength: 50,
      default: 'Wellness',
    },
    frequencyType: {
      type: String,
      enum: FREQUENCY_TYPES,
      default: 'DAILY',
    },
    customDays: {
      type: [Number],
      validate: {
        validator: (arr) => arr.every((d) => Number.isInteger(d) && d >= 0 && d <= 6),
        message: 'Custom days must be integers between 0 (Sun) and 6 (Sat)',
      },
      default: [0, 1, 2, 3, 4, 5, 6],
    },
    targetPerPeriod: {
      type: Number,
      min: 1,
      max: 7,
      default: 1,
    },
    reminderTime: {
      type: String,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
      default: null,
    },
    color: {
      type: String,
      default: '#6366f1',
    },
    currentStreak: {
      type: Number,
      default: 0,
      min: 0,
    },
    longestStreak: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastCompletedDateKey: {
      type: String,
      default: null,
    },
    isPaused: {
      type: Boolean,
      default: false,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

habitSchema.index({ userId: 1, isArchived: 1, isPaused: 1 });

const Habit = mongoose.model('Habit', habitSchema);

module.exports = Habit;
module.exports.FREQUENCY_TYPES = FREQUENCY_TYPES;
