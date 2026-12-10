require('dotenv').config();
const mongoose = require('mongoose');
const Task = require('../models/Task');
const TaskTemplate = require('../models/TaskTemplate');
const TaskInstance = require('../models/TaskInstance');
const TaskChangeLog = require('../models/TaskChangeLog');
const { calculateNextDueDate, calculateInitialDueDate } = require('../utils/taskRecurrence');

function determineType(task) {
  const freq = task.recurrence && task.recurrence.frequency;
  if (freq === 'schedule' || freq === 'scheduled') return 'scheduled';
  if (freq && freq !== 'none') return 'recurring';
  return 'single';
}

async function migrateV2({ dryRun = false, batchSize = 500 } = {}) {
  const stats = {
    totalLegacyTasks: 0,
    templatesCreated: 0,
    instancesCreated: 0,
    changeLogsCreated: 0,
    legacyBackfilled: 0,
    dryRun
  };

  // Group recurring tasks by originTaskId (or own _id if missing)
  // For non-recurring tasks, each task is its own group
  const groups = new Map();
  let lastId = null;

  while (true) {
    const query = lastId ? { _id: { $gt: lastId } } : {};
    const batch = await Task.find(query).sort({ _id: 1 }).limit(batchSize).lean();
    if (batch.length === 0) break;

    lastId = batch[batch.length - 1]._id;
    stats.totalLegacyTasks += batch.length;

    for (const task of batch) {
      const type = determineType(task);
      let groupKey;
      if (type === 'recurring' && task.recurrence && task.recurrence.originTaskId) {
        groupKey = `recurring:${task.userId}:${task.recurrence.originTaskId.toString()}`;
      } else if (type === 'recurring') {
        groupKey = `recurring:${task.userId}:${task._id.toString()}`;
      } else {
        groupKey = `${type}:${task.userId}:${task._id.toString()}`;
      }

      if (!groups.has(groupKey)) {
        groups.set(groupKey, { type, tasks: [] });
      }
      groups.get(groupKey).tasks.push(task);
    }

    // Backfill updated_at / deleted_at on legacy Task docs if missing
    if (!dryRun) {
      const bulkOps = batch
        .filter((t) => !t.updated_at || t.deleted_at === undefined)
        .map((t) => ({
          updateOne: {
            filter: { _id: t._id },
            update: {
              $set: {
                updated_at: t.updated_at || t.created_at || new Date(),
                deleted_at: t.deleted_at !== undefined ? t.deleted_at : null
              }
            }
          }
        }));
      if (bulkOps.length > 0) {
        const res = await Task.bulkWrite(bulkOps);
        stats.legacyBackfilled += res.modifiedCount;
      }
    }
  }

  for (const [, group] of groups.entries()) {
    const { type, tasks } = group;
    // Earliest doc becomes the template base
    tasks.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    const base = tasks[0];

    const completedDates = tasks
      .filter((t) => t.completed)
      .map((t) => new Date(t.updated_at || t.created_at));
    const lastCompletedAt = completedDates.length > 0
      ? new Date(Math.max(...completedDates.map((d) => d.getTime())))
      : null;

    let nextOccurrenceAt = null;
    if (type === 'recurring' && base.recurrence) {
      const anchor = lastCompletedAt || base.dueDate || calculateInitialDueDate(base.recurrence);
      nextOccurrenceAt = calculateNextDueDate(anchor, base.recurrence);
    }

    const templateId = base._id;
    const baseCreatedAt = base.created_at || new Date();

    const templateDoc = {
      _id: templateId,
      userId: base.userId,
      type,
      title: base.title,
      description: base.description,
      timeSlots: base.timeSlots,
      alarm_type: base.alarm_type || 'push',
      alarm_reminder_time: base.alarm_reminder_time,
      recurrence: base.recurrence || { frequency: 'none' },
      start_date: type === 'scheduled' ? (base.recurrence?.startDate || base.dueDate) : undefined,
      end_date: type === 'scheduled' ? base.recurrence?.endDate : undefined,
      last_completed_occurrence_at: lastCompletedAt,
      next_occurrence_at: nextOccurrenceAt,
      created_at: baseCreatedAt,
      updated_at: baseCreatedAt,
      deleted_at: null
    };

    if (!dryRun) {
      const existingTemplate = await TaskTemplate.findById(templateId).lean();
      if (!existingTemplate) {
        await TaskTemplate.create(templateDoc);
        await TaskChangeLog.create({
          entity_type: 'template',
          entity_id: templateId,
          user_id: base.userId,
          op: 'upsert',
          at: baseCreatedAt
        });
        stats.templatesCreated += 1;
        stats.changeLogsCreated += 1;
      }
    } else {
      stats.templatesCreated += 1;
      stats.changeLogsCreated += 1;
    }

    for (const t of tasks) {
      const occDate = t.dueDate || t.created_at || new Date();
      const instCreatedAt = t.created_at || new Date();
      const isCompleted = Boolean(t.completed);
      const instanceDoc = {
        template_id: templateId,
        userId: t.userId,
        occurrence_date: occDate,
        title: t.title,
        description: t.description,
        subtasks: t.subtasks || [],
        timeSlots: t.timeSlots || [],
        alarm_type: t.alarm_type || 'push',
        alarm_reminder_time: t.alarm_reminder_time,
        notificationSent: Boolean(t.notificationSent),
        syncSent: Boolean(t.syncSent),
        dueDate: t.dueDate || occDate,
        status: isCompleted ? 'completed' : 'pending',
        completed_at: isCompleted ? (t.updated_at || instCreatedAt) : null,
        created_at: instCreatedAt,
        updated_at: instCreatedAt,
        deleted_at: null
      };

      if (!dryRun) {
        const existingInst = await TaskInstance.findOne({
          template_id: templateId,
          occurrence_date: occDate
        }).lean();
        if (!existingInst) {
          const created = await TaskInstance.create(instanceDoc);
          await TaskChangeLog.create({
            entity_type: 'instance',
            entity_id: created._id,
            user_id: t.userId,
            op: 'upsert',
            at: instCreatedAt
          });
          stats.instancesCreated += 1;
          stats.changeLogsCreated += 1;
        }
      } else {
        stats.instancesCreated += 1;
        stats.changeLogsCreated += 1;
      }
    }
  }

  return stats;
}

if (require.main === module) {
  const dryRun = process.argv.includes('--dry-run');
  const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/Taskify';
  mongoose
    .connect(MONGO_URI)
    .then(async () => {
      console.log(`[migrate-v2] Connected. Running migration (dryRun=${dryRun})...`);
      const result = await migrateV2({ dryRun, batchSize: 500 });
      console.log('[migrate-v2] Result:', result);
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('[migrate-v2] Error:', err);
      process.exit(1);
    });
}

module.exports = { migrateV2, determineType };
