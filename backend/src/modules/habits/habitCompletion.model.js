const mongoose = require('mongoose');

const habitCompletionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    habitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Habit',
      required: true,
      index: true,
    },
    dateKey: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    completedAt: {
      type: Date,
      default: Date.now,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate completion records for the same habit and scheduled date
habitCompletionSchema.index({ habitId: 1, dateKey: 1 }, { unique: true });
habitCompletionSchema.index({ userId: 1, dateKey: -1 });

const HabitCompletion = mongoose.model('HabitCompletion', habitCompletionSchema);

module.exports = HabitCompletion;
