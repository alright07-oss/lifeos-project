const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    goalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Goal',
      default: null,
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Note title is required'],
      trim: true,
      minlength: 1,
      maxlength: 200,
    },
    contentHtml: {
      type: String,
      default: '',
      maxlength: 100000,
    },
    plainText: {
      type: String,
      default: '',
      maxlength: 100000,
    },
    category: {
      type: String,
      trim: true,
      maxlength: 60,
      default: 'General',
    },
    tags: {
      type: [String],
      default: [],
    },
    isPinned: {
      type: Boolean,
      default: false,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
    version: {
      type: Number,
      default: 1,
      min: 1,
    },
  },
  {
    timestamps: true,
  }
);

noteSchema.index({ userId: 1, isArchived: 1, isPinned: -1, updatedAt: -1 });
noteSchema.index({ userId: 1, category: 1 });
noteSchema.index({ title: 'text', plainText: 'text', tags: 'text' });

const Note = mongoose.model('Note', noteSchema);

module.exports = Note;
