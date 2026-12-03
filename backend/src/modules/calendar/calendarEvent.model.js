const mongoose = require('mongoose');

const calendarEventSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Event title is required'],
      trim: true,
      minlength: 1,
      maxlength: 200,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    startAt: {
      type: Date,
      required: [true, 'Event start time is required'],
    },
    endAt: {
      type: Date,
      required: [true, 'Event end time is required'],
    },
    allDay: {
      type: Boolean,
      default: false,
    },
    category: {
      type: String,
      trim: true,
      maxlength: 50,
      default: 'General',
    },
    color: {
      type: String,
      default: '#3b82f6',
    },
    location: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    recurrence: {
      frequency: {
        type: String,
        enum: ['NONE', 'DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'],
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
    },
    reminderMinutesBefore: {
      type: Number,
      min: 0,
      max: 10080,
      default: 15,
    },
    reminderDispatchedAt: {
      type: Date,
      default: null,
    },
    externalProvider: {
      type: String,
      enum: ['NONE', 'GOOGLE'],
      default: 'NONE',
    },
    externalEventId: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

calendarEventSchema.index({ userId: 1, startAt: 1, endAt: 1 });
calendarEventSchema.index({ reminderDispatchedAt: 1, startAt: 1 });
calendarEventSchema.index({ title: 'text', description: 'text' });

const CalendarEvent = mongoose.model('CalendarEvent', calendarEventSchema);

module.exports = CalendarEvent;
