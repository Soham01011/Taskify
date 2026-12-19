const mongoose = require('mongoose');

const SubtaskSchema = new mongoose.Schema({
  title: { type: String, required: true },
  completed: { type: Boolean, default: false },
  dueDate: { type: Date }
});

const TimeSlotSchema = new mongoose.Schema({
  hours: { type: Number, required: false },
  minutes: { type: Number, required: true }
});

const TaskInstanceSchema = new mongoose.Schema({
  template_id: { type: mongoose.Schema.Types.ObjectId, ref: 'TaskTemplate', required: true, index: true },
  userId: { type: String, required: true, index: true },
  occurrence_date: { type: Date, required: true },
  title: { type: String, required: true },
  description: String,
  subtasks: [SubtaskSchema],
  timeSlots: [TimeSlotSchema],
  alarm_type: { type: String, enum: ['email', 'sms', 'push', 'alarm'], default: 'push' },
  alarm_reminder_time: { type: Date },
  notificationSent: { type: Boolean, default: false },
  syncSent: { type: Boolean, default: false },
  dueDate: { type: Date },
  status: {
    type: String,
    enum: ['pending', 'completed', 'skipped'],
    default: 'pending'
  },
  completed_at: { type: Date, default: null },
  skipped_at: { type: Date, default: null },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
  deleted_at: { type: Date, default: null }
}, {
  timestamps: {
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  }
});

TaskInstanceSchema.index({ template_id: 1, occurrence_date: 1 }, { unique: true });
TaskInstanceSchema.index({ userId: 1, updated_at: 1 });
TaskInstanceSchema.index({ userId: 1, status: 1, occurrence_date: 1 });

module.exports = mongoose.model('TaskInstance', TaskInstanceSchema);
