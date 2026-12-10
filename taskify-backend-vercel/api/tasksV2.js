require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { withDB } = require('../lib/db');
const { router: taskV2Routes } = require('../routes/tasksV2');

const app = express();

app.use(cors());
app.use(express.json());

app.use(withDB);

app.use('/api/v2/tasks', taskV2Routes);

app.get('/health', (req, res) => res.json({ status: 'ok', fn: 'tasksV2' }));

module.exports = app;
