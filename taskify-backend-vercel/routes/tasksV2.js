const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const TaskTemplate = require('../models/TaskTemplate');
const TaskInstance = require('../models/TaskInstance');
const TaskChangeLog = require('../models/TaskChangeLog');
const User = require('../models/User');
const { sendMultiplePushNotifications } = require('../utils/notificationService');
const { calculateNextDueDate, calculateInitialDueDate } = require('../utils/taskRecurrence');
const verifyToken = require('../middleware/auth');

const TOMBSTONE_RETENTION_DAYS = parseInt(process.env.TOMBSTONE_RETENTION_DAYS || '180', 10);

async function runInTransaction(fn) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } catch (err) {
    // Fallback for standalone MongoDB instances without replica sets
    if (err && (err.code === 20 || (err.message && err.message.includes('Transaction numbers are only allowed')))) {
      return await fn(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

function resolveTimeSlots(timeSlots, timeSlot, recurrence) {
  let resolved = timeSlots || timeSlot || (recurrence && (recurrence.timeSlots || recurrence.timeSlot));
  if (!resolved || (Array.isArray(resolved) && resolved.length === 0)) {
    return [{ hours: 0, minutes: 30 }];
  }
  if (!Array.isArray(resolved)) {
    if (typeof resolved === 'number') {
      return [{ hours: Math.floor(resolved / 60), minutes: resolved % 60 }];
    }
    if (typeof resolved === 'object') {
      return [{
        hours: resolved.hours || 0,
        minutes: resolved.minutes !== undefined ? resolved.minutes : 30
      }];
    }
    return [{ hours: 0, minutes: 30 }];
  }
  return resolved;
}

async function syncPushForInstances(userId, instances) {
  try {
    const user = await User.findById(userId);
    if (user && user.pushTokens && user.pushTokens.length > 0) {
      for (const inst of instances) {
        await sendMultiplePushNotifications(
          user.pushTokens,
          null,
          null,
          {
            taskId: inst._id.toString(),
            type: 'TASK_SYNC',
            title: inst.title,
            dueDate: inst.dueDate ? inst.dueDate.toISOString() : inst.occurrence_date.toISOString(),
            alarmTime: inst.alarm_reminder_time
              ? inst.alarm_reminder_time.toISOString()
              : (inst.dueDate ? inst.dueDate.toISOString() : inst.occurrence_date.toISOString())
          }
        );
        inst.syncSent = true;
        await inst.save();
      }
    }
  } catch (notifyError) {
    console.error('Failed to send task sync notification (v2):', notifyError);
  }
}

// ─── POST /v2 (and delegated from POST / when USE_TEMPLATES_V2=true) ─────────
async function createTaskV2(req, res) {
  try {
    const { title, description, dueDate, subtasks, timeSlots, timeSlot, alarm_type, alarm_reminder_time, recurrence } = req.body;
    const userId = req.userId;
    const resolvedTimeSlots = resolveTimeSlots(timeSlots, timeSlot, recurrence);

    let processedSubtasks = [];
    if (Array.isArray(subtasks)) {
      processedSubtasks = subtasks.map((sub) => {
        const subDueDate = sub.dueDate ? new Date(sub.dueDate) : new Date(Date.now() + 24 * 60 * 60 * 1000);
        if (subDueDate < new Date()) {
          throw new Error('Subtask dueDate cannot be in the past');
        }
        return { ...sub, dueDate: subDueDate };
      });
    }

    const freq = recurrence && recurrence.frequency ? recurrence.frequency : 'none';
    let type = 'single';
    if (freq === 'schedule' || freq === 'scheduled') {
      type = 'scheduled';
    } else if (freq !== 'none') {
      type = 'recurring';
    }

    const now = new Date();

    const { template, instances } = await runInTransaction(async (session) => {
      const opts = session ? { session, ordered: true } : {};

      if (type === 'scheduled') {
        const startDate = new Date(dueDate || recurrence.startDate || req.body.startDate);
        const endDate = new Date(recurrence.endDate || req.body.endDate);
        if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
          throw new Error('dueDate (or recurrence.startDate) and recurrence.endDate are required for schedule recurrence');
        }
        if (endDate < startDate) {
          throw new Error('endDate cannot be before startDate');
        }

        const [tpl] = await TaskTemplate.create([{
          userId,
          type: 'scheduled',
          title,
          description,
          timeSlots: resolvedTimeSlots,
          alarm_type,
          alarm_reminder_time: alarm_reminder_time ? new Date(alarm_reminder_time) : startDate,
          recurrence: { ...recurrence, startDate, endDate },
          start_date: startDate,
          end_date: endDate,
          last_completed_occurrence_at: null,
          next_occurrence_at: null,
          created_at: now,
          updated_at: now,
          deleted_at: null
        }], opts);

        await TaskChangeLog.create([{
          entity_type: 'template',
          entity_id: tpl._id,
          user_id: userId,
          op: 'upsert',
          at: now
        }], opts);

        return { template: tpl, instances: [] };
      }

      if (type === 'recurring') {
        const firstDueDate = calculateInitialDueDate(recurrence);
        if (firstDueDate < new Date()) {
          throw new Error('dueDate cannot be in the past');
        }

        const [tpl] = await TaskTemplate.create([{
          userId,
          type: 'recurring',
          title,
          description,
          timeSlots: resolvedTimeSlots,
          alarm_type,
          alarm_reminder_time: alarm_reminder_time ? new Date(alarm_reminder_time) : firstDueDate,
          recurrence,
          last_completed_occurrence_at: null,
          next_occurrence_at: firstDueDate,
          created_at: now,
          updated_at: now,
          deleted_at: null
        }], opts);

        const [inst] = await TaskInstance.create([{
          template_id: tpl._id,
          userId,
          occurrence_date: firstDueDate,
          title,
          description,
          subtasks: processedSubtasks,
          timeSlots: resolvedTimeSlots,
          alarm_type,
          alarm_reminder_time: alarm_reminder_time ? new Date(alarm_reminder_time) : firstDueDate,
          dueDate: firstDueDate,
          status: 'pending',
          completed_at: null,
          created_at: now,
          updated_at: now,
          deleted_at: null
        }], opts);

        await TaskChangeLog.create([
          { entity_type: 'template', entity_id: tpl._id, user_id: userId, op: 'upsert', at: now },
          { entity_type: 'instance', entity_id: inst._id, user_id: userId, op: 'upsert', at: now }
        ], opts);

        return { template: tpl, instances: [inst] };
      }

      // type === 'single'
      const taskDueDate = dueDate ? new Date(dueDate) : new Date(Date.now() + 24 * 60 * 60 * 1000);
      if (taskDueDate < new Date()) {
        throw new Error('dueDate cannot be in the past');
      }

      const [tpl] = await TaskTemplate.create([{
        userId,
        type: 'single',
        title,
        description,
        timeSlots: resolvedTimeSlots,
        alarm_type,
        alarm_reminder_time: alarm_reminder_time ? new Date(alarm_reminder_time) : taskDueDate,
        recurrence: { frequency: 'none' },
        last_completed_occurrence_at: null,
        next_occurrence_at: null,
        created_at: now,
        updated_at: now,
        deleted_at: null
      }], opts);

      const [inst] = await TaskInstance.create([{
        template_id: tpl._id,
        userId,
        occurrence_date: taskDueDate,
        title,
        description,
        subtasks: processedSubtasks,
        timeSlots: resolvedTimeSlots,
        alarm_type,
        alarm_reminder_time: alarm_reminder_time ? new Date(alarm_reminder_time) : taskDueDate,
        dueDate: taskDueDate,
        status: 'pending',
        completed_at: null,
        created_at: now,
        updated_at: now,
        deleted_at: null
      }], opts);

      await TaskChangeLog.create([
        { entity_type: 'template', entity_id: tpl._id, user_id: userId, op: 'upsert', at: now },
        { entity_type: 'instance', entity_id: inst._id, user_id: userId, op: 'upsert', at: now }
      ], opts);

      return { template: tpl, instances: [inst] };
    });

    if (instances.length > 0) {
      await syncPushForInstances(userId, instances);
    }

    res.status(201).json({ template, instances });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

router.post('/', verifyToken, createTaskV2);

// ─── PATCH /instances/:id/complete ───────────────────────────────────────────
router.patch('/instances/:id/complete', verifyToken, async (req, res) => {
  try {
    const userId = req.userId;
    const now = new Date();

    const { instance, nextInstance } = await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      const inst = await TaskInstance.findOne({ _id: req.params.id, userId, deleted_at: null }, null, opts);
      if (!inst) {
        const e = new Error('TaskInstance not found or not owned by user');
        e.status = 404;
        throw e;
      }

      const wasAlreadyCompleted = inst.status === 'completed';
      inst.status = 'completed';
      inst.completed_at = now;
      inst.updated_at = now;
      await inst.save(opts);

      const tpl = await TaskTemplate.findOne({ _id: inst.template_id, userId }, null, opts);
      let createdNext = null;

      if (tpl && !wasAlreadyCompleted) {
        tpl.completed_count = (tpl.completed_count || 0) + 1;
        tpl.total_count = (tpl.total_count || 0) + 1;
        tpl.current_streak = (tpl.current_streak || 0) + 1;
        tpl.longest_streak = Math.max(tpl.longest_streak || 0, tpl.current_streak);
      }

      if (tpl && tpl.type === 'recurring') {
        tpl.last_completed_occurrence_at = inst.occurrence_date;
        const nextOcc = calculateNextDueDate(inst.occurrence_date, tpl.recurrence);
        const endDate = tpl.recurrence && tpl.recurrence.endDate ? new Date(tpl.recurrence.endDate) : null;

        if (nextOcc && (!endDate || nextOcc <= endDate)) {
          tpl.next_occurrence_at = nextOcc;
          const nextSubtasks = (inst.subtasks || []).map((sub) => ({
            title: sub.title,
            completed: false,
            dueDate: nextOcc
          }));

          createdNext = await TaskInstance.findOneAndUpdate(
            { template_id: tpl._id, occurrence_date: nextOcc },
            {
              $setOnInsert: {
                template_id: tpl._id,
                userId: tpl.userId,
                occurrence_date: nextOcc,
                title: tpl.title,
                description: tpl.description,
                subtasks: nextSubtasks,
                timeSlots: tpl.timeSlots,
                alarm_type: tpl.alarm_type,
                alarm_reminder_time: nextOcc,
                dueDate: nextOcc,
                status: 'pending',
                completed_at: null,
                deleted_at: null
              }
            },
            { upsert: true, returnDocument: 'after', ...opts }
          );

          await TaskChangeLog.create([{
            entity_type: 'instance',
            entity_id: createdNext._id,
            user_id: userId,
            op: 'upsert',
            at: now
          }], opts);
        } else {
          tpl.next_occurrence_at = null;
        }
      }

      if (tpl) {
        tpl.updated_at = now;
        await tpl.save(opts);
        await TaskChangeLog.create([{
          entity_type: 'template',
          entity_id: tpl._id,
          user_id: userId,
          op: 'upsert',
          at: now
        }], opts);
      }

      await TaskChangeLog.create([{
        entity_type: 'instance',
        entity_id: inst._id,
        user_id: userId,
        op: 'upsert',
        at: now
      }], opts);

      return { instance: inst, nextInstance: createdNext };
    });

    if (nextInstance) {
      await syncPushForInstances(userId, [nextInstance]);
    }

    res.json({ instance, nextInstance });
  } catch (err) {
    console.error("Error in createInstance: ", err.status, ":", err.message)
    res.status(err.status || 400).json({ error: err.message });
  }
});

// ─── PATCH /instances/:id/skip (recurring tasks only) ────────────────────────
router.patch('/instances/:id/skip', verifyToken, async (req, res) => {
  try {
    const userId = req.userId;
    const now = new Date();

    const { instance, nextInstance } = await runInTransaction(async (session) => {
      const opts = session ? { session, ordered: true } : {};
      const inst = await TaskInstance.findOne({ _id: req.params.id, userId, deleted_at: null }, null, opts);
      if (!inst) {
        const e = new Error('TaskInstance not found or not owned by user');
        e.status = 404;
        throw e;
      }

      if (inst.status === 'completed') {
        const e = new Error('Cannot skip an instance that is already completed');
        e.status = 400;
        throw e;
      }
      if (inst.status === 'skipped') {
        const e = new Error('Instance is already skipped');
        e.status = 400;
        throw e;
      }

      const tpl = await TaskTemplate.findOne({ _id: inst.template_id, userId, deleted_at: null }, null, opts);
      if (!tpl || tpl.type !== 'recurring') {
        const e = new Error('Skip operation only applies to recurring tasks');
        e.status = 400;
        throw e;
      }

      inst.status = 'skipped';
      inst.skipped_at = now;
      inst.updated_at = now;
      await inst.save(opts);

      tpl.skipped_count = (tpl.skipped_count || 0) + 1;
      tpl.total_count = (tpl.total_count || 0) + 1;
      tpl.current_streak = 0;

      let createdNext = null;
      const nextOcc = calculateNextDueDate(inst.occurrence_date, tpl.recurrence);
      const endDate = tpl.recurrence && tpl.recurrence.endDate ? new Date(tpl.recurrence.endDate) : null;

      if (nextOcc && (!endDate || nextOcc <= endDate)) {
        tpl.next_occurrence_at = nextOcc;
        const nextSubtasks = (inst.subtasks || []).map((sub) => ({
          title: sub.title,
          completed: false,
          dueDate: nextOcc
        }));

        createdNext = await TaskInstance.findOneAndUpdate(
          { template_id: tpl._id, occurrence_date: nextOcc },
          {
            $setOnInsert: {
              template_id: tpl._id,
              userId: tpl.userId,
              occurrence_date: nextOcc,
              title: tpl.title,
              description: tpl.description,
              subtasks: nextSubtasks,
              timeSlots: tpl.timeSlots,
              alarm_type: tpl.alarm_type,
              alarm_reminder_time: nextOcc,
              dueDate: nextOcc,
              status: 'pending',
              completed_at: null,
              skipped_at: null,
              deleted_at: null
            }
          },
          { upsert: true, returnDocument: 'after', ...opts }
        );

        await TaskChangeLog.create([{
          entity_type: 'instance',
          entity_id: createdNext._id,
          user_id: userId,
          op: 'upsert',
          at: now
        }], opts);
      } else {
        tpl.next_occurrence_at = null;
      }

      tpl.updated_at = now;
      await tpl.save(opts);

      await TaskChangeLog.create([
        { entity_type: 'template', entity_id: tpl._id, user_id: userId, op: 'upsert', at: now },
        { entity_type: 'instance', entity_id: inst._id, user_id: userId, op: 'upsert', at: now }
      ], opts);

      return { instance: inst, nextInstance: createdNext };
    });

    if (nextInstance) {
      await syncPushForInstances(userId, [nextInstance]);
    }

    res.json({ instance, nextInstance });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

// ─── GET /analytics ──────────────────────────────────────────────────────────
router.get('/analytics', verifyToken, async (req, res) => {
  try {
    const userId = req.userId;

    const templates = await TaskTemplate.find({
      userId,
      deleted_at: null,
      type: { $in: ['recurring', 'scheduled'] }
    }).lean();

    const recurringTemplates = templates.filter((t) => t.type === 'recurring');
    const scheduledTemplates = templates.filter((t) => t.type === 'scheduled');

    const recurringMetrics = recurringTemplates.map((t) => {
      const completed = t.completed_count || 0;
      const skipped = t.skipped_count || 0;
      const total = t.total_count || (completed + skipped);
      return {
        template_id: t._id,
        title: t.title,
        frequency: t.recurrence?.frequency || 'none',
        completed_count: completed,
        skipped_count: skipped,
        total_count: total,
        current_streak: t.current_streak || 0,
        longest_streak: t.longest_streak || 0,
        completion_rate_percent: total > 0 ? Math.round((completed / total) * 100) : 0
      };
    });

    const scheduledIds = scheduledTemplates.map((t) => t._id);
    const scheduledInstances = scheduledIds.length > 0
      ? await TaskInstance.find({ template_id: { $in: scheduledIds }, userId, deleted_at: null }).lean()
      : [];

    const scheduledMetrics = scheduledTemplates.map((t) => {
      const insts = scheduledInstances.filter((i) => i.template_id.toString() === t._id.toString());
      const completed = insts.filter((i) => i.status === 'completed').length;
      const pending = insts.filter((i) => i.status === 'pending').length;
      return {
        template_id: t._id,
        title: t.title,
        start_date: t.start_date,
        end_date: t.end_date,
        completed_count: completed,
        pending_count: pending,
        total_instances: insts.length
      };
    });

    const totalRecurringCompleted = recurringMetrics.reduce((acc, r) => acc + r.completed_count, 0);
    const totalRecurringSkipped = recurringMetrics.reduce((acc, r) => acc + r.skipped_count, 0);
    const totalRecurringActions = totalRecurringCompleted + totalRecurringSkipped;

    res.json({
      summary: {
        recurring_templates_count: recurringMetrics.length,
        scheduled_templates_count: scheduledMetrics.length,
        total_recurring_completed: totalRecurringCompleted,
        total_recurring_skipped: totalRecurringSkipped,
        overall_recurring_completion_rate_percent: totalRecurringActions > 0
          ? Math.round((totalRecurringCompleted / totalRecurringActions) * 100)
          : 0
      },
      recurring: recurringMetrics,
      scheduled: scheduledMetrics
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── PATCH /instances/:id ────────────────────────────────────────────────────
router.patch('/instances/:id', verifyToken, async (req, res) => {
  try {
    const userId = req.userId;
    const now = new Date();
    const updateData = { ...req.body, updated_at: now };
    delete updateData._id;
    delete updateData.userId;
    delete updateData.template_id;

    const inst = await TaskInstance.findOneAndUpdate(
      { _id: req.params.id, userId, deleted_at: null },
      updateData,
      { returnDocument: 'after' }
    );
    if (!inst) return res.status(404).json({ error: 'TaskInstance not found or not owned by user' });

    await TaskChangeLog.create({
      entity_type: 'instance',
      entity_id: inst._id,
      user_id: userId,
      op: 'upsert',
      at: now
    });

    res.json(inst);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ─── DELETE /instances/:id (soft-delete) ─────────────────────────────────────
router.delete('/instances/:id', verifyToken, async (req, res) => {
  try {
    const userId = req.userId;
    const now = new Date();

    const inst = await TaskInstance.findOneAndUpdate(
      { _id: req.params.id, userId, deleted_at: null },
      { deleted_at: now, updated_at: now },
      { returnDocument: 'after' }
    );
    if (!inst) return res.status(404).json({ error: 'TaskInstance not found or not owned by user' });

    await TaskChangeLog.create({
      entity_type: 'instance',
      entity_id: inst._id,
      user_id: userId,
      op: 'delete',
      at: now
    });

    res.json({ message: 'Instance soft-deleted', instance: inst });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ─── DELETE /templates/:id (soft-delete + cascade pending instances) ──────────
router.delete('/templates/:id', verifyToken, async (req, res) => {
  try {
    const userId = req.userId;
    const now = new Date();

    const tpl = await runInTransaction(async (session) => {
      const opts = session ? { session, ordered: true } : {};
      const template = await TaskTemplate.findOneAndUpdate(
        { _id: req.params.id, userId, deleted_at: null },
        { deleted_at: now, updated_at: now },
        { returnDocument: 'after', ...opts }
      );
      if (!template) {
        const e = new Error('TaskTemplate not found or not owned by user');
        e.status = 404;
        throw e;
      }

      const pendingInstances = await TaskInstance.find(
        { template_id: template._id, userId, status: 'pending', deleted_at: null },
        '_id',
        opts
      );

      if (pendingInstances.length > 0) {
        await TaskInstance.updateMany(
          { _id: { $in: pendingInstances.map((i) => i._id) } },
          { $set: { deleted_at: now, updated_at: now } },
          opts
        );
      }

      const logs = [
        { entity_type: 'template', entity_id: template._id, user_id: userId, op: 'delete', at: now },
        ...pendingInstances.map((i) => ({
          entity_type: 'instance',
          entity_id: i._id,
          user_id: userId,
          op: 'delete',
          at: now
        }))
      ];
      await TaskChangeLog.create(logs, opts);

      return template;
    });

    res.json({ message: 'Template and pending instances soft-deleted', template: tpl });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

// ─── GET /sync ───────────────────────────────────────────────────────────────
router.get('/sync', verifyToken, async (req, res) => {
  try {
    const userId = req.userId;
    const {
      cursor,
      now: nowParam,
      lookaheadDays = '30',
      lookbackDays = '7',
      limit: limitParam = '200',
      after,
      relevanceAfter
    } = req.query;

    const now = nowParam ? new Date(nowParam) : new Date();
    if (isNaN(now.getTime())) {
      return res.status(400).json({ error: 'Invalid now parameter' });
    }

    const lookaheadMs = parseInt(lookaheadDays, 10) * 24 * 60 * 60 * 1000;
    const lookbackMs = parseInt(lookbackDays, 10) * 24 * 60 * 60 * 1000;
    const windowStart = new Date(now.getTime() - lookbackMs);
    const windowEnd = new Date(now.getTime() + lookaheadMs);
    const limit = Math.min(Math.max(parseInt(limitParam, 10) || 200, 1), 500);

    // Check cursor validity against oldest surviving change-log row / retention horizon
    if (cursor) {
      if (!mongoose.Types.ObjectId.isValid(cursor)) {
        return res.status(400).json({ error: 'Invalid cursor' });
      }
      const cursorId = new mongoose.Types.ObjectId(cursor);
      const oldestLog = await TaskChangeLog.findOne({}).sort({ _id: 1 }).select('_id').lean();
      if (oldestLog && cursorId.toString() < oldestLog._id.toString()) {
        return res.json({ fullResyncRequired: true });
      }
      const retentionCutoff = new Date(now.getTime() - TOMBSTONE_RETENTION_DAYS * 24 * 60 * 60 * 1000);
      if (cursorId.getTimestamp() < retentionCutoff) {
        return res.json({ fullResyncRequired: true });
      }
    }

    // 1. Read up to `limit` change-log rows for userId with _id > cursor
    const logQuery = { user_id: userId };
    if (cursor) {
      logQuery._id = { $gt: new mongoose.Types.ObjectId(cursor) };
    } else if (after && mongoose.Types.ObjectId.isValid(after)) {
      logQuery._id = { $gt: new mongoose.Types.ObjectId(after) };
    }

    const logs = await TaskChangeLog.find(logQuery).sort({ _id: 1 }).limit(limit).lean();
    const hasMoreLogs = logs.length === limit;
    const nextCursor = logs.length > 0
      ? logs[logs.length - 1]._id.toString()
      : (cursor || null);

    const templateIds = [];
    const instanceIds = [];
    for (const log of logs) {
      if (log.entity_type === 'template') templateIds.push(log.entity_id);
      else instanceIds.push(log.entity_id);
    }

    const [changedTemplates, changedInstances] = await Promise.all([
      templateIds.length > 0 ? TaskTemplate.find({ _id: { $in: templateIds } }).lean() : [],
      instanceIds.length > 0 ? TaskInstance.find({ _id: { $in: instanceIds } }).lean() : []
    ]);

    const templateMap = new Map(changedTemplates.map((t) => [t._id.toString(), t]));
    const instanceMap = new Map(changedInstances.map((i) => [i._id.toString(), i]));

    const templates = [];
    const instances = [];
    const tombstones = [];
    const seenTemplateIds = new Set();
    const seenInstanceIds = new Set();

    for (const log of logs) {
      const idStr = log.entity_id.toString();
      if (log.entity_type === 'template') {
        if (seenTemplateIds.has(idStr)) continue;
        seenTemplateIds.add(idStr);
        const doc = templateMap.get(idStr);
        if (doc) templates.push(doc);
        else tombstones.push({ entityType: 'template', id: idStr });
      } else {
        if (seenInstanceIds.has(idStr)) continue;
        seenInstanceIds.add(idStr);
        const doc = instanceMap.get(idStr);
        if (doc) instances.push(doc);
        else tombstones.push({ entityType: 'instance', id: idStr });
      }
    }

    // 2. Append unchanged-but-relevant rows in the live window (keyset paginated via relevanceAfter)
    const relAfterId = relevanceAfter && mongoose.Types.ObjectId.isValid(relevanceAfter)
      ? new mongoose.Types.ObjectId(relevanceAfter)
      : null;

    const relTemplateQuery = {
      userId,
      deleted_at: null,
      $or: [
        { type: 'scheduled', start_date: { $lte: windowEnd }, end_date: { $gte: windowStart } },
        { type: 'recurring', next_occurrence_at: { $lte: windowEnd } }
      ]
    };
    if (relAfterId) relTemplateQuery._id = { $gt: relAfterId };

    const relInstanceQuery = {
      userId,
      deleted_at: null,
      status: 'pending',
      occurrence_date: { $gte: windowStart, $lte: windowEnd }
    };
    if (relAfterId) relInstanceQuery._id = { $gt: relAfterId };

    const [relTemplates, relInstances] = await Promise.all([
      TaskTemplate.find(relTemplateQuery).sort({ _id: 1 }).limit(limit).lean(),
      TaskInstance.find(relInstanceQuery).sort({ _id: 1 }).limit(limit).lean()
    ]);

    for (const t of relTemplates) {
      const idStr = t._id.toString();
      if (!seenTemplateIds.has(idStr)) {
        seenTemplateIds.add(idStr);
        templates.push(t);
      }
    }
    for (const i of relInstances) {
      const idStr = i._id.toString();
      if (!seenInstanceIds.has(idStr)) {
        seenInstanceIds.add(idStr);
        instances.push(i);
      }
    }

    const hasMoreRel = relTemplates.length === limit || relInstances.length === limit;
    const relIds = [
      ...relTemplates.map((t) => t._id.toString()),
      ...relInstances.map((i) => i._id.toString())
    ].sort();
    const nextRelevanceAfter = hasMoreRel && relIds.length > 0 ? relIds[relIds.length - 1] : null;

    res.json({
      templates,
      instances,
      tombstones,
      nextCursor,
      relevanceAfter: nextRelevanceAfter,
      hasMore: hasMoreLogs || hasMoreRel
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = {
  router,
  createTaskV2,
  TOMBSTONE_RETENTION_DAYS
};
