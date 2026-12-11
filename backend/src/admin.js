const express = require('express');
const router = express.Router();
const { getUsers, createUser, logEvent } = require('./db');

const users = new Map();

router.get('/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

router.get('/users', (req, res) => {
  getUsers((err, rows) => {
    if (err) {
      res.json([...users.entries()]);
    } else {
      res.json(rows);
    }
  });
});

router.post('/users/:id/ban', (req, res) => {
  const u = users.get(req.params.id) || {};
  u.banned = true;
  users.set(req.params.id, u);
  logEvent('user_ban', { id: req.params.id, timestamp: new Date().toISOString() });
  res.sendStatus(204);
});

router.post('/users/:id/reset-key', (req, res) => {
  const key = Math.random().toString(36).slice(2);
  const u = users.get(req.params.id) || {};
  u.key = key;
  users.set(req.params.id, u);
  logEvent('key_reset', { id: req.params.id, key: key.substring(0, 8), timestamp: new Date().toISOString() });
  res.json({ key });
});

router.delete('/users/:id', (req, res) => {
  users.delete(req.params.id);
  logEvent('user_delete', { id: req.params.id, timestamp: new Date().toISOString() });
  res.sendStatus(204);
});

module.exports = router;