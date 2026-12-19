require('dotenv').config();
const mongoose = require('mongoose');
const TaskTemplate = require('../models/TaskTemplate');
const TaskInstance = require('../models/TaskInstance');

function computeStreaks(instances) {
  let completedCount = 0;
  let skippedCount = 0;
  let currentStreak = 0;
  let longestStreak = 0;

  for (const inst of instances) {
    if (inst.status === 'completed') {
      completedCount += 1;
      currentStreak += 1;
      if (currentStreak > longestStreak) {
        longestStreak = currentStreak;
      }
    } else if (inst.status === 'skipped') {
      skippedCount += 1;
      currentStreak = 0;
    }
  }

  return {
    completed_count: completedCount,
    skipped_count: skippedCount,
    total_count: completedCount + skippedCount,
    current_streak: currentStreak,
    longest_streak: longestStreak
  };
}

async function backfillStreaks({ dryRun = false, batchSize = 500 } = {}) {
  const stats = {
    templatesProcessed: 0,
    templatesUpdated: 0,
    dryRun
  };

  let lastId = null;

  while (true) {
    const query = { deleted_at: null };
    if (lastId) query._id = { $gt: lastId };

    const templates = await TaskTemplate.find(query).sort({ _id: 1 }).limit(batchSize).lean();
    if (templates.length === 0) break;

    lastId = templates[templates.length - 1]._id;
    const templateIds = templates.map((t) => t._id);

    const instances = await TaskInstance.find({
      template_id: { $in: templateIds },
      deleted_at: null,
      status: { $in: ['completed', 'skipped'] }
    })
      .sort({ occurrence_date: 1 })
      .lean();

    const instancesByTemplate = new Map();
    for (const inst of instances) {
      const key = inst.template_id.toString();
      if (!instancesByTemplate.has(key)) instancesByTemplate.set(key, []);
      instancesByTemplate.get(key).push(inst);
    }

    const bulkOps = [];
    for (const tpl of templates) {
      stats.templatesProcessed += 1;
      const tplInstances = instancesByTemplate.get(tpl._id.toString()) || [];
      const computed = computeStreaks(tplInstances);

      bulkOps.push({
        updateOne: {
          filter: { _id: tpl._id },
          update: { $set: computed }
        }
      });
    }

    if (!dryRun && bulkOps.length > 0) {
      const res = await TaskTemplate.bulkWrite(bulkOps);
      stats.templatesUpdated += res.modifiedCount;
    } else if (dryRun) {
      stats.templatesUpdated += bulkOps.length;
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
      console.log(`[backfill-streaks] Connected. Running (dryRun=${dryRun})...`);
      const result = await backfillStreaks({ dryRun, batchSize: 500 });
      console.log('[backfill-streaks] Result:', result);
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('[backfill-streaks] Error:', err);
      process.exit(1);
    });
}

module.exports = { backfillStreaks, computeStreaks };
