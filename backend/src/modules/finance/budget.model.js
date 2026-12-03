const mongoose = require('mongoose');

const budgetSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    monthKey: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}$/,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    limitMinor: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'limitMinor must be an integer',
      },
    },
    alertThresholdPct: {
      type: Number,
      min: 1,
      max: 100,
      default: 80,
    },
    alertSent: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

budgetSchema.index({ userId: 1, monthKey: 1, category: 1 }, { unique: true });

const Budget = mongoose.model('Budget', budgetSchema);

module.exports = Budget;
