const sqlite3 = require('sqlite3').verbose();
const { createObjectCsvWriter } = require('csv-writer');
const path = require('path');

// Database instance - will be set from index.js
let db = null;

/** 
 * Set the database instance from backend index.js
 * @param {sqlite3.Database} database - The database instance
 */
function setDb(database) {
  db = database;
}

/** 
 * Log an event to the database 
 * @param {string} type - Event type
 * @param {object} data - Event data 
 */
function logEvent(type, data) {
  if (!db) {
    console.warn('Database not initialized, cannot log event:', type);
    return;
  }
  db.run(
    'INSERT INTO events (type, data, timestamp) VALUES (?, ?, ?)',
    [type, JSON.stringify(data), new Date().toISOString()],
    (err) => {
      if (err) {
        console.error('Error logging event:', err);
      }
    }
  );
}

/** 
 * Export events to CSV 
 * @param {string} outputPath - Output CSV file path 
 */
async function exportCsv(outputPath = path.join(process.cwd(), 'analytics.csv')) {
  if (!db) {
    console.warn('Database not initialized, cannot export CSV');
    return;
  }
  
  const rows = await new Promise((resolve, reject) => {
    db.all('SELECT * FROM events', [], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
  
  if (rows.length === 0) {
    console.log('No events to export');
    return;
  }
  
  const csvWriter = createObjectCsvWriter({
    path: outputPath,
    header: [
      { id: 'id', title: 'ID' },
      { id: 'type', title: 'Type' },
      { id: 'data', title: 'Data' },
      { id: 'timestamp', title: 'Timestamp' }
    ]
  });
  
  csvWriter.writeRecords(rows);
  console.log(`Exported ${rows.length} events to ${outputPath}`);
}

/** 
 * Get all events 
 * @param {function} callback - Callback with events data
 */
function getEvents(callback) {
  if (!db) {
    callback(null, []);
    return;
  }
  db.all('SELECT * FROM events', [], callback);
}

module.exports = { setDb, logEvent, exportCsv, getEvents };