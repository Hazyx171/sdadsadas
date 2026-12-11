#!/bin/bash
set -e

# Lightning AI Studio startup script for IRLToolkit
# This file is automatically executed when the Lightning AI Studio starts.
# It is idempotent: safe to run multiple times.

echo "========================================="
echo "IRLToolkit - Lightning AI Studio Initialization"
echo "========================================="
echo ""

# Determine project directory
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_DIR"

echo "Working directory: $PROJECT_DIR"
echo ""

# Log file
LOG_DIR="$PROJECT_DIR/logs"
mkdir -p "$LOG_DIR"
LOG_FILE="$LOG_DIR/on_start.log"

log() {
    echo -e "$1" | tee -a "$LOG_FILE"
}

log ""
log "$(date) - on_start.sh execution"

# Step 1: Check and install dependencies
log ""
log "Step 1: Checking dependencies..."

# Check Node.js
if ! command -v node &> /dev/null; then
    log "ERROR: node is not available"
    exit 1
fi
log "Node.js available: $(node --version)"

# Check and install backend dependencies
cd backend
if [ ! -d "node_modules" ]; then
    log "Installing backend dependencies..."
    npm ci --quiet 2>/dev/null || npm install --quiet
else
    log "Backend dependencies already installed."
fi

# Check and install dashboard dependencies
cd ../dashboard
if [ ! -d "node_modules" ]; then
    log "Installing dashboard dependencies..."
    npm ci --quiet 2>/dev/null || npm install --quiet
else
    log "Dashboard dependencies already installed."
fi
cd ..

# Step 2: Environment setup
log ""
log "Step 2: Environment setup..."

# Ensure .env exists
if [ ! -f ".env" ]; then
    if [ -f ".env.example" ]; then
        cp .env.example .env
        log "Created .env from .env.example"
    else
        log "WARNING: No .env.example found, creating basic .env"
        cat > .env << 'EOF'
DATABASE_URL=sqlite:/mnt/data/irltoolkit.db
PORT=8080
EOF
    fi
fi

# Load .env
set -a
. ./.env
set +a

# Step 3: Configure persistent storage
log ""
log "Step 3: Configuring persistent storage..."

if [ -d "/mnt/data" ]; then
    log "Using /mnt/data for persistent storage"

    mkdir -p /mnt/data/irltoolkit/hls

    # Update DATABASE_URL to use persistent path if using SQLite
    if grep -q "DATABASE_URL" .env; then
        sed -i 's|DATABASE_URL=.*|DATABASE_URL=sqlite:/mnt/data/irltoolkit.db|' .env
        log "DATABASE_URL updated to use /mnt/data/irltoolkit.db"
    fi

    # Update HLS_DIR in .env if present
    if grep -q "HLS_DIR" .env; then
        sed -i 's|HLS_DIR=.*|HLS_DIR=/mnt/data/irltoolkit/hls|' .env
    else
        echo "HLS_DIR=/mnt/data/irltoolkit/hls" >> .env
    fi
fi

# Step 4: Database initialization
log ""
log "Step 4: Initializing database..."

cd backend
node -e "
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Use persistent path
const dbPath = process.env.DATABASE_PATH ||
    (process.env.DATABASE_URL || '').replace('sqlite:', '') ||
    path.join(process.cwd(), 'data', 'irltoolkit.db');

// Ensure directory exists
const dir = path.dirname(dbPath);
if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
}

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Database error:', err);
    process.exit(1);
  }
});

db.run(\`CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)\`);

db.run(\`CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  schedule TEXT NOT NULL,
  command TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)\`);

db.run(\`CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY, type TEXT, data TEXT, timestamp TEXT
)\`);

console.log('Database initialized at:', dbPath);

const { logEvent } = require('./src/analytics');
logEvent('initialization', { status: 'completed', path: dbPath });
db.close();
"

cd ..

# Step 5: Build dashboard for production
log ""
log "Step 5: Building dashboard for production..."
cd dashboard
npm run build --quiet 2>&1 | tee -a "$LOG_FILE"
if [ $? -ne 0 ]; then
    log "WARNING: Dashboard build failed, will try on manual start"
fi
cd ..

# Step 6: Make scripts executable
chmod +x ../start.sh ../install.sh

# Step 7: Display information
log ""
log "========================================="
log "Initialization complete!"
log "========================================="
log ""
log "To start the application manually, run:"
log "  ./start.sh"
log ""
log "Or the Studio will auto-start the application."
log ""
log "Persistent data stored in: /mnt/data/irltoolkit/"
log "Log file: $LOG_FILE"
log "========================================="