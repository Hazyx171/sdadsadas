require('dotenv').config();
const express = require('express');
const passport = require('passport');
const session = require('express-session');
const path = require('path');
const http = require('http');
const sqlite3 = require('sqlite3').verbose();
const WebSocket = require('ws');

// Create HTTP server for WebSocket support
const app = express();

// CORS configuration for Lightning AI external access
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
  : ['http://localhost:3000', 'http://127.0.0.1:3000'];

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

app.use(express.json());
app.use(session({ secret: process.env.SESSION_SECRET || 'irltoolkit-secret', resave: false, saveUninitialized: false }));
app.use(passport.initialize());
app.use(passport.session());

// Database setup with persistent path for Lightning AI
const DATABASE_URL = process.env.DATABASE_URL || 'sqlite:/mnt/data/irltoolkit.db';
const dbPath = DATABASE_URL.replace('sqlite:', '');

require('fs').mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Database connection error:', err);
    process.exit(1);
  }
  console.log('Connected to SQLite database at:', dbPath);
});

// Initialize tables
db.serialize(() => {
  db.run('CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)');
  db.run('CREATE TABLE IF NOT EXISTS jobs (id INTEGER PRIMARY KEY, name TEXT NOT NULL, schedule TEXT NOT NULL, command TEXT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)');
  db.run('CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, type TEXT, data TEXT, timestamp TEXT)');
});

// Health check
app.get('/api/health', (req, res) => res.json({ ok: true, uptime: process.uptime(), timestamp: new Date().toISOString() }));

app.get('/api/metrics', (req, res) => res.json({ activeUsers: 0, uptime: process.uptime(), timestamp: new Date().toISOString() }));

app.get('/api/status', (req, res) => res.json({ status: 'operational', timestamp: new Date().toISOString() }));

// Admin routes
const adminRoutes = require('./admin');
app.use('/api/admin', adminRoutes);

// Overlay routes
const overlayRoutes = require('./overlay');
app.use('/api/overlay', overlayRoutes);

// Schedule routes
const schedulerRoutes = require('./scheduler');
app.use('/api/schedule', schedulerRoutes);

// WebSocket streaming signaling endpoint
const server = http.createServer(app);

const wss = new WebSocket.Server({ server });

wss.on('connection', (ws) => {
  console.log('Client connected via WebSocket');

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      // Handle signaling messages for streaming
      if (data.type === 'start_stream') {
        console.log('Starting stream:', data.streamKey);
        // Broadcast to other connected clients
        wss.clients.forEach((client) => {
          if (client !== ws && client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify({ type: 'stream_started', streamKey: data.streamKey }));
          }
        });
      } else if (data.type === 'stop_stream') {
        console.log('Stopping stream');
        wss.clients.forEach((client) => {
          if (client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify({ type: 'stream_stopped' }));
          }
        });
      } else {
        ws.send(JSON.stringify({ type: 'echo', data: data }));
      }
    } catch (e) {
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid JSON' }));
    }
  });

  ws.on('close', () => {
    console.log('Client disconnected from WebSocket');
  });
});

// Start HTTP server
const PORT = process.env.PORT || 8080;

server.listen(PORT, () => {
  console.log(`Backend running on http://0.0.0.0:${PORT}`);
  console.log(`Database path: ${dbPath}`);
  console.log(`Health check: http://0.0.0.0:${PORT}/api/health`);
  console.log(`WebSocket signaling: ws://0.0.0.0:${PORT}/ws`);
  console.log(`Stream control endpoints:`);
  console.log(`  POST ws -> type: start_stream, streamKey`);
  console.log(`  POST ws -> type: stop_stream`);
});

module.exports = app;

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received - shutting down gracefully');
  wss.close();
  server.close();
  db.close();
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received - shutting down gracefully');
  wss.close();
  server.close();
  db.close();
  process.exit(0);
});