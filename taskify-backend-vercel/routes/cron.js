const express = require('express');
const router = express.Router();
const TaskInstance = require('../models/TaskInstance');
const TaskTemplate = require('../models/TaskTemplate');
const TaskChangeLog = require('../models/TaskChangeLog');
const CronStatus = require('../models/cronStatus');

const TOMBSTONE_RETENTION_DAYS = parseInt(process.env.TOMBSTONE_RETENTION_DAYS || '180', 10);

// ─── Cron auth middleware ──────────────────────────────────────────────────────
// Vercel cron jobs send: Authorization: Bearer <CRON_SECRET>
// Set CRON_SECRET in your Vercel environment variables.
function verifyCron(req, res, next) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    // If CRON_SECRET is not configured, block all requests for safety
    return res.status(500).json({ error: 'CRON_SECRET is not configured on this server.' });
  }

  const authHeader = req.headers['authorization'];
  if (!authHeader || authHeader !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  next();
}

/**
 * Job A (monthly): Soft-delete completed TaskInstances older than 30 days.
 * Never touches TaskTemplates. Emits change-log op:'delete' for each.
 */
async function runJobA(now = new Date()) {
  const cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const instancesToSoftDelete = await TaskInstance.find({
    status: 'completed',
    completed_at: { $lt: cutoff },
    deleted_at: null
  }).select('_id userId').lean();

  if (instancesToSoftDelete.length === 0) {
    return { softDeletedCount: 0, instanceIds: [] };
  }

  const ids = instancesToSoftDelete.map((i) => i._id);
  await TaskInstance.updateMany(
    { _id: { $in: ids } },
    { $set: { deleted_at: now, updated_at: now } }
  );

  await TaskChangeLog.insertMany(
    instancesToSoftDelete.map((i) => ({
      entity_type: 'instance',
      entity_id: i._id,
      user_id: i.userId,
      op: 'delete',
      at: now
    }))
  );

  return { softDeletedCount: ids.length, instanceIds: ids };
}

/**
 * Job B (monthly): Hard-delete tombstones older than TOMBSTONE_RETENTION_DAYS.
 * Does NOT emit change-log rows (beyond any client's cursor horizon).
 */
async function runJobB(now = new Date(), retentionDays = TOMBSTONE_RETENTION_DAYS) {
  const retentionCutoff = new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000);
  const [instRes, tplRes] = await Promise.all([
    TaskInstance.deleteMany({ deleted_at: { $ne: null, $lt: retentionCutoff } }),
    TaskTemplate.deleteMany({ deleted_at: { $ne: null, $lt: retentionCutoff } })
  ]);
  return {
    hardDeletedInstances: instRes.deletedCount || 0,
    hardDeletedTemplates: tplRes.deletedCount || 0
  };
}

// ─── Cleanup completed instances & expired tombstones ─────────────────────────
// POST /api/cron/cleanup-tasks
router.post('/cleanup-tasks', verifyCron, async (req, res) => {
  try {
    const now = new Date();
    const jobA = await runJobA(now);
    const jobB = await runJobB(now);

    await CronStatus.create({
      runAt: now,
      deletedCount: jobA.softDeletedCount,
      deletedTaskIds: jobA.instanceIds,
      info: { jobA, jobB, tombstoneRetentionDays: TOMBSTONE_RETENTION_DAYS }
    });

    console.log(`[CRON cleanup-tasks] Job A soft-deleted ${jobA.softDeletedCount} instances; Job B hard-deleted ${jobB.hardDeletedInstances} instances, ${jobB.hardDeletedTemplates} templates.`);

    res.status(200).json({
      message: 'Cleanup complete.',
      soft_deleted_instances: jobA.softDeletedCount,
      hard_deleted_instances: jobB.hardDeletedInstances,
      hard_deleted_templates: jobB.hardDeletedTemplates
    });
  } catch (err) {
    console.error('[CRON cleanup-tasks] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
module.exports.runJobA = runJobA;
module.exports.runJobB = runJobB;
module.exports.TOMBSTONE_RETENTION_DAYS = TOMBSTONE_RETENTION_DAYS;
