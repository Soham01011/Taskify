const mongoose = require('mongoose');

const TaskChangeLogSchema = new mongoose.Schema({
  entity_type: {
    type: String,
    enum: ['template', 'instance'],
    required: true
  },
  entity_id: { type: mongoose.Schema.Types.ObjectId, required: true },
  user_id: { type: String, required: true },
  op: {
    type: String,
    enum: ['upsert', 'delete'],
    required: true
  },
  at: { type: Date, default: Date.now, required: true }
});

TaskChangeLogSchema.index({ user_id: 1, _id: 1 });

module.exports = mongoose.model('TaskChangeLog', TaskChangeLogSchema);
