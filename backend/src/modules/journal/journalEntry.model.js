const mongoose = require('mongoose');

const MOODS = ['HAPPY', 'PRODUCTIVE', 'NEUTRAL', 'STRESSED', 'SAD'];
const REFLECTION_TYPES = ['DAILY', 'WEEKLY', 'MONTHLY'];

const journalEntrySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    dateKey: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    title: {
      type: String,
      required: [true, 'Journal title is required'],
      trim: true,
      minlength: 1,
      maxlength: 200,
    },
    content: {
      type: String,
      required: [true, 'Journal content is required'],
      maxlength: 30000,
    },
    mood: {
      type: String,
      enum: MOODS,
      default: 'NEUTRAL',
    },
    reflectionType: {
      type: String,
      enum: REFLECTION_TYPES,
      default: 'DAILY',
    },
    tags: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

journalEntrySchema.index({ userId: 1, dateKey: -1 });
journalEntrySchema.index({ userId: 1, mood: 1 });
journalEntrySchema.index({ title: 'text', content: 'text', tags: 'text' });

const JournalEntry = mongoose.model('JournalEntry', journalEntrySchema);

module.exports = JournalEntry;
module.exports.MOODS = MOODS;
module.exports.REFLECTION_TYPES = REFLECTION_TYPES;
