const mongoose = require('mongoose');

const TimeSlotSchema = new mongoose.Schema({
  hours: { type: Number, required: false },
  minutes: { type: Number, required: true }
});

const TaskTemplateSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  type: {
    type: String,
    enum: ['recurring', 'scheduled', 'single'],
    required: true
  },
  title: { type: String, required: true },
  description: String,
  timeSlots: [TimeSlotSchema],
  alarm_type: { type: String, enum: ['email', 'sms', 'push', 'alarm'], default: 'push' },
  alarm_reminder_time: { type: Date },
  recurrence: {
    frequency: {
      type: String,
      enum: ['none', 'daily', 'weekly', 'monthly', 'six-months', 'annually', 'schedule', 'scheduled'],
      default: 'none'
    },
    daysOfWeek: [Number],
    dayOfMonth: Number,
    lastWeekend: { type: Boolean, default: false },
    timeOfDay: String,
    startDate: { type: Date },
    endDate: { type: Date }
  },
  start_date: { type: Date },
  end_date: { type: Date },
  last_completed_occurrence_at: { type: Date, default: null },
  next_occurrence_at: { type: Date, default: null, index: true },
  completed_count: { type: Number, default: 0 },
  skipped_count: { type: Number, default: 0 },
  total_count: { type: Number, default: 0 },
  current_streak: { type: Number, default: 0 },
  longest_streak: { type: Number, default: 0 },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
  deleted_at: { type: Date, default: null }
}, {
  timestamps: {
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  }
});

TaskTemplateSchema.index({ userId: 1, updated_at: 1 });
TaskTemplateSchema.index({ userId: 1, type: 1, next_occurrence_at: 1 });
TaskTemplateSchema.index({ userId: 1, start_date: 1, end_date: 1 });

module.exports = mongoose.model('TaskTemplate', TaskTemplateSchema);
