const express = require('express');
const cron = require('node-cron');
const { createJob, getJobs, logEvent } = require('./db');
const router = express.Router();
const jobs = {};

router.post('/', (req, res) => {
  const { name, cronTime, command } = req.body;
  if (jobs[name]) {
    jobs[name].stop();
  }
  jobs[name] = cron.schedule(cronTime, () => {
    logEvent('scheduled_job', { name, run: new Date().toISOString(), command });
    console.log(`Running job ${name}: ${command}`);
  });
  jobs[name].start();

  createJob(name, cronTime, command, (err, row) => {
    if (err) console.error('Job creation error:', err);
  });

  res.json({ status: 'scheduled', name });
});

router.get('/jobs', (req, res) => {
  getJobs((err, rows) => {
    if (err) return res.json([]);
    res.json(rows);
  });
});

module.exports = router;