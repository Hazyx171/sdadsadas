const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Resolve database path - prioritize environment variable, fall back to persistent path
const dbPath = path.resolve(
  process.env.DATABASE_PATH ||
  (process.env.DATABASE_URL || '').replace('sqlite:', '') ||
  path.join(process.cwd(), 'data', 'irltoolkit.db')
);

// Ensure data directory exists
const dbDir = path.dirname(dbPath);
fs.mkdirSync(dbDir, { recursive: true });

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Database connection error:', err);
    process.exit(1);
  }
  console.log('Connected to SQLite database at:', dbPath);
});

// Initialize tables on connection
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS jobs (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    schedule TEXT NOT NULL,
    command TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY, type TEXT, data TEXT, timestamp TEXT
  )`);
});

// Set DATABASE_URL in .env if not already set (for SQLite compatibility)
if (process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('sqlite')) {
  // Convert PostgreSQL URL to SQLite if needed
  // For Lightning AI, we use SQLite with persistent path
  const sqliteUrl = 'sqlite:' + dbPath;
  if (!process.env.DATABASE_URL.startsWith('sqlite:')) {
    // We'll use the dbPath directly instead
  }
}

// Users
function getUsers(callback) {
  db.all('SELECT * FROM users', callback);
}

function createUser(email, callback) {
  db.run('INSERT INTO users (email) VALUES (?)', [email], function(err) {
    if (err) return callback(err);
    db.get('SELECT * FROM users WHERE id = ?', [this.lastID], callback);
  });
}

function getUserByEmail(email, callback) {
  db.get('SELECT * FROM users WHERE email = ?', [email], callback);
}

// Jobs
function getJobs(callback) {
  db.all('SELECT * FROM jobs', callback);
}

function createJob(name, schedule, command, callback) {
  db.run('INSERT INTO jobs (name, schedule, command) VALUES (?, ?, ?)', [name, schedule, command], function(err) {
    if (err) return callback(err);
    db.get('SELECT * FROM jobs WHERE id = ?', [this.lastID], callback);
  });
}

function getJobByName(name, callback) {
  db.get('SELECT * FROM jobs WHERE name = ?', [name], callback);
}

// Events
function getEvents(callback) {
  db.all('SELECT * FROM events', callback);
}

function logEvent(type, data, callback) {
  const timestamp = new Date().toISOString();
  db.run(
    'INSERT INTO events (type, data, timestamp) VALUES (?, ?, ?)',
    [type, JSON.stringify(data), timestamp],
    callback
  );
}

function deleteOldEvents(days, callback) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  db.run(
    'DELETE FROM events WHERE timestamp < ?',
    [cutoff.toISOString()],
    callback
  );
}

// Close and persist the database
function close(callback) {
  db.close((err) => {
    if (err) console.error('Error closing database:', err);
    if (callback) callback(err);
  });
}

// Export all functions
module.exports = {
  db,
  getUsers,
  createUser,
  getUserByEmail,
  getJobs,
  createJob,
  getJobByName,
  getEvents,
  logEvent,
  deleteOldEvents,
  close
};