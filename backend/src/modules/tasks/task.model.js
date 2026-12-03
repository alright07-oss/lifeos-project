const mongoose = require('mongoose');

const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'COMPLETED', 'CANCELLED'];
const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const RECURRENCE_FREQUENCIES = ['NONE', 'DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY', 'CUSTOM'];

const subtaskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    isCompleted: {
      type: Boolean,
      default: false,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: true }
);

const historyEntrySchema = new mongoose.Schema(
  {
    field: { type: String, required: true },
    fromValue: { type: mongoose.Schema.Types.Mixed },
    toValue: { type: mongoose.Schema.Types.Mixed },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const taskSchema = new mongoose.Schema(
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
    milestoneId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Milestone',
      default: null,
    },
    projectName: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      minlength: 1,
      maxlength: 200,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 4000,
      default: '',
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: 'TODO',
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: 'MEDIUM',
    },
    startDate: {
      type: Date,
      default: null,
    },
    dueDate: {
      type: Date,
      default: null,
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
    subtasks: {
      type: [subtaskSchema],
      default: [],
    },
    estimatedMinutes: {
      type: Number,
      min: 0,
      max: 10080,
      default: 0,
    },
    actualMinutes: {
      type: Number,
      min: 0,
      default: 0,
    },
    recurrence: {
      frequency: {
        type: String,
        enum: RECURRENCE_FREQUENCIES,
        default: 'NONE',
      },
      interval: {
        type: Number,
        min: 1,
        max: 365,
        default: 1,
      },
      endDate: {
        type: Date,
        default: null,
      },
      nextRunAt: {
        type: Date,
        default: null,
      },
      sourceTaskId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Task',
        default: null,
      },
    },
    reminderAt: {
      type: Date,
      default: null,
    },
    reminderSentAt: {
      type: Date,
      default: null,
    },
    overdueNotifiedAt: {
      type: Date,
      default: null,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
    position: {
      type: Number,
      default: 0,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    history: {
      type: [historyEntrySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

taskSchema.index({ userId: 1, isArchived: 1, status: 1, dueDate: 1 });
taskSchema.index({ userId: 1, goalId: 1 });
taskSchema.index({ userId: 1, category: 1 });
taskSchema.index({ reminderAt: 1, reminderSentAt: 1 }, { sparse: true });
taskSchema.index({ 'recurrence.nextRunAt': 1 }, { sparse: true });
taskSchema.index({ title: 'text', description: 'text', tags: 'text' });

const Task = mongoose.model('Task', taskSchema);

module.exports = Task;
module.exports.TASK_STATUSES = TASK_STATUSES;
module.exports.TASK_PRIORITIES = TASK_PRIORITIES;
module.exports.RECURRENCE_FREQUENCIES = RECURRENCE_FREQUENCIES;
