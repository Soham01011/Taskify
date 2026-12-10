const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Mock auth middleware to inject req.userId
jest.mock('../middleware/auth', () => (req, res, next) => {
  req.userId = req.headers['x-test-user'] || 'user-1';
  next();
});

// Mock notification service
jest.mock('../utils/notificationService', () => ({
  sendMultiplePushNotifications: jest.fn().mockResolvedValue([])
}));

const Task = require('../models/Task');
const TaskTemplate = require('../models/TaskTemplate');
const TaskInstance = require('../models/TaskInstance');
const TaskChangeLog = require('../models/TaskChangeLog');
const tasksRouter = require('../routes/tasks');
const { migrateV2 } = require('../scripts/migrate-v2');

let mongoServer;
let app;

jest.setTimeout(60000);

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({
    binary: { version: '7.0.14' }
  });
  await mongoose.connect(mongoServer.getUri());
  await TaskTemplate.syncIndexes();
  await TaskInstance.syncIndexes();
  await TaskChangeLog.syncIndexes();

  app = express();
  app.use(express.json());
  app.use('/api/tasks', tasksRouter);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

beforeEach(async () => {
  await Promise.all([
    Task.deleteMany({}),
    TaskTemplate.deleteMany({}),
    TaskInstance.deleteMany({}),
    TaskChangeLog.deleteMany({})
  ]);
});

describe('Taskify v2 Master/Instance & Sync', () => {
  test('Daily recurring template creates 1 pending instance; completing it materializes 1 next instance without duplicates', async () => {
    const createRes = await request(app)
      .post('/api/tasks/v2')
      .send({
        title: 'Daily Standup',
        recurrence: { frequency: 'daily', timeOfDay: '09:00' }
      })
      .expect(201);

    expect(createRes.body.template.type).toBe('recurring');
    expect(createRes.body.instances).toHaveLength(1);
    const firstInst = createRes.body.instances[0];
    expect(firstInst.status).toBe('pending');

    // Complete first instance
    const comp1 = await request(app)
      .patch(`/api/tasks/instances/${firstInst._id}/complete`)
      .expect(200);

    expect(comp1.body.instance.status).toBe('completed');
    expect(comp1.body.nextInstance).toBeTruthy();
    expect(comp1.body.nextInstance.status).toBe('pending');

    // Retry completion — should not create duplicate next instance
    await request(app)
      .patch(`/api/tasks/instances/${firstInst._id}/complete`)
      .expect(200);

    const allInstances = await TaskInstance.find({ template_id: createRes.body.template._id });
    expect(allInstances).toHaveLength(2);
  });

  test('Scheduled template creates 1 template and 0 bulk instances; completing one day does not auto-create others', async () => {
    const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 30 * 24 * 60 * 60 * 1000);

    const createRes = await request(app)
      .post('/api/tasks/v2')
      .send({
        title: 'Month-long Habit',
        recurrence: {
          frequency: 'scheduled',
          startDate: start.toISOString(),
          endDate: end.toISOString()
        }
      })
      .expect(201);

    expect(createRes.body.template.type).toBe('scheduled');
    expect(createRes.body.instances).toHaveLength(0);

    const countInDb = await TaskInstance.countDocuments({ template_id: createRes.body.template._id });
    expect(countInDb).toBe(0);

    // Manually create one day's instance and complete it
    const dayInst = await TaskInstance.create({
      template_id: createRes.body.template._id,
      userId: 'user-1',
      occurrence_date: start,
      title: 'Month-long Habit',
      dueDate: start,
      status: 'pending'
    });

    const compRes = await request(app)
      .patch(`/api/tasks/instances/${dayInst._id}/complete`)
      .expect(200);

    expect(compRes.body.instance.status).toBe('completed');
    expect(compRes.body.nextInstance).toBeNull();
    expect(await TaskInstance.countDocuments({ template_id: createRes.body.template._id })).toBe(1);
  });

  test('/sync with cursor returns only change-log rows after cursor + live window, and tombstones for soft-deleted/hard-deleted', async () => {
    const firstSync = await request(app).get('/api/tasks/sync').expect(200);
    expect(firstSync.body.templates).toHaveLength(0);

    const createRes = await request(app)
      .post('/api/tasks/v2')
      .send({
        title: 'Syncable Task',
        dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString()
      })
      .expect(201);

    const secondSync = await request(app).get('/api/tasks/sync').expect(200);
    expect(secondSync.body.templates).toHaveLength(1);
    expect(secondSync.body.instances).toHaveLength(1);
    const cursor = secondSync.body.nextCursor;
    expect(cursor).toBeTruthy();

    // Soft-delete the instance
    const instId = createRes.body.instances[0]._id;
    await request(app).delete(`/api/tasks/instances/${instId}`).expect(200);

    const thirdSync = await request(app).get(`/api/tasks/sync?cursor=${cursor}`).expect(200);
    expect(thirdSync.body.instances.some((i) => i._id === instId && i.deleted_at !== null)).toBe(true);

    // Hard-delete the instance (simulating tombstone beyond soft-delete) -> /sync emits tombstone
    await TaskInstance.deleteOne({ _id: instId });
    const fourthSync = await request(app).get(`/api/tasks/sync?cursor=${cursor}`).expect(200);
    expect(fourthSync.body.tombstones).toEqual(
      expect.arrayContaining([expect.objectContaining({ entityType: 'instance', id: instId })])
    );
  });

  test('Client with cursor older than TOMBSTONE_RETENTION_DAYS gets fullResyncRequired: true', async () => {
    const oldDate = new Date(Date.now() - 200 * 24 * 60 * 60 * 1000);
    const oldObjectId = mongoose.Types.ObjectId.createFromTime(Math.floor(oldDate.getTime() / 1000));

    const res = await request(app)
      .get(`/api/tasks/sync?cursor=${oldObjectId.toString()}`)
      .expect(200);

    expect(res.body).toEqual({ fullResyncRequired: true });
  });

  test('Migration groups multiple v1 tasks sharing originTaskId into one template with N instances', async () => {
    const originId = new mongoose.Types.ObjectId();
    const t1 = new Date('2026-10-01T09:00:00.000Z');
    const t2 = new Date('2026-10-02T09:00:00.000Z');

    await Task.create([
      {
        _id: originId,
        userId: 'user-1',
        title: 'Meditate',
        dueDate: t1,
        completed: true,
        recurrence: { frequency: 'daily', originTaskId: originId },
        created_at: t1,
        updated_at: t1
      },
      {
        userId: 'user-1',
        title: 'Meditate',
        dueDate: t2,
        completed: false,
        recurrence: { frequency: 'daily', originTaskId: originId },
        created_at: t2,
        updated_at: t2
      }
    ]);

    const stats = await migrateV2({ dryRun: false, batchSize: 500 });
    expect(stats.templatesCreated).toBe(1);
    expect(stats.instancesCreated).toBe(2);

    const templates = await TaskTemplate.find({ userId: 'user-1' });
    expect(templates).toHaveLength(1);
    const instances = await TaskInstance.find({ template_id: templates[0]._id });
    expect(instances).toHaveLength(2);
  });
});
