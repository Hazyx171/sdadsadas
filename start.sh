#!/bin/bash
set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo ""
echo "========================================="
echo "IRLToolkit - Lightning AI Studio Startup"
echo "========================================="
echo ""

# Determine the project root
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

echo "Project directory: $PROJECT_DIR"
echo ""

# Log file
LOG_DIR="$PROJECT_DIR/logs"
mkdir -p "$LOG_DIR"
LOG_FILE="$LOG_DIR/startup.log"

log() {
    echo -e "$1" | tee -a "$LOG_FILE"
}

log ""
log "========================================="
log "$(date) - IRLToolkit Startup"
log "========================================="

# Step 1: Verify dependencies
log ""
log "${GREEN}step 1:${NC} Verifying dependencies..."

# Check Node.js
if ! command -v node &> /dev/null; then
    log "${RED}ERROR: node is not installed${NC}"
    exit 1
else
    NODE_VERSION=$(node --version)
    log "${GREEN}Node.js $NODE_VERSION found${NC}"
fi

# Check npm
if ! command -v npm &> /dev/null; then
    log "${RED}ERROR: npm is not installed${NC}"
    exit 1
else
    NPM_VERSION=$(npm --version)
    log "${GREEN}npm $NPM_VERSION found${NC}"
fi

# Step 2: Prepare environment
log ""
log "${GREEN}step 2:${NC} Preparing environment..."

# Install backend dependencies if needed
cd backend
if [ ! -d "node_modules" ]; then
    log "Backend node_modules not found. Installing..."
    npm ci --quiet 2>/dev/null || npm install --quiet
else
    log "Backend dependencies already installed."
fi

# Ensure .env exists
if [ ! -f ".env" ]; then
    if [ -f ".env.example" ]; then
        cp .env.example .env
        log "${YELLOW}Created .env from .env.example - please configure your credentials${NC}"
    else
        log "${RED}ERROR: No .env.example found${NC}"
        exit 1
    fi
fi

# Check and set default PORT for Lightning AI
if [ -z "$PORT" ]; then
    export PORT=8080
    log "PORT not set, defaulting to 8080 (Lightning AI default)"
fi

cd ..

# Install dashboard dependencies if needed
cd dashboard
if [ ! -d "node_modules" ]; then
    log "Dashboard node_modules not found. Installing..."
    npm ci --quiet 2>/dev/null || npm install --quiet
else
    log "Dashboard dependencies already installed."
fi
cd ..

# Build dashboard for production (served statically by backend)
log ""
log "${GREEN}step 2b:${NC} Building dashboard for production..."
cd dashboard
npm run build 2>&1 | tee -a "$LOG_FILE"
if [ $? -ne 0 ]; then
    log "${RED}ERROR: Dashboard build failed${NC}"
    exit 1
fi
log "${GREEN}Dashboard build completed${NC}"
cd ..

# Step 3: Verify configurations
log ""
log "${GREEN}step 3:${NC} Verifying configurations..."

# Load .env if it exists
if [ -f ".env" ]; then
    set -a
    . ./.env
    set +a
fi

# Validate essential environment variables
ESSENTIAL_VARS=(
    "DATABASE_URL"
    "TWITCH_CLIENT_ID"
    "TWITCH_CLIENT_SECRET"
    "GOOGLE_CLIENT_ID"
    "GOOGLE_CLIENT_SECRET"
    "DISCORD_TOKEN"
    "TELEGRAM_TOKEN"
)

ALL_SET=true
for var in "${ESSENTIAL_VARS[@]}"; do
    if [ -z "${!var}" ]; then
        log "${YELLOW}WARNING: $var is not set${NC}"
        ALL_SET=false
    fi
done

if [ "$ALL_SET" = true ]; then
    log "All essential environment variables are configured."
else
    log "${YELLOW}Some environment variables are not set. Functionality may be limited.${NC}"
fi

# Step 4: Initialize database
log ""
log "${GREEN}step 4:${NC} Initializing database..."

cd backend

# Ensure data directory exists for SQLite
mkdir -p data

# Ensure persistent /mnt/data directory exists (Lightning AI)
if [ -d "/mnt/data" ]; then
    mkdir -p /mnt/data/irltoolkit/hls
    log "Persistent storage ready at /mnt/data/irltoolkit/"
fi

# Run database initialization
log "Setting up database..."
node -e "
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Resolve database path
const dbPath = path.resolve(
    process.env.DATABASE_PATH ||
    (process.env.DATABASE_URL || '').replace('sqlite:', '') ||
    path.join(process.cwd(), 'data', 'irltoolkit.db')
);

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Database connection error:', err);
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
db.close();
"

cd ..

# Step 5: Initialize services
log ""
log "${GREEN}step 5:${NC} Initializing services..."

# Start backend (includes HTTP API, WebSocket streaming, HLS server)
cd backend
log "Starting backend server on port ${PORT}..."
node src/index.js >> "$LOG_FILE" 2>&1 &
BACKEND_PID=$!
cd ..

# Wait for backend to start
log "Waiting for backend to start..."
sleep 3

# Verify backend is running
if ! kill -0 $BACKEND_PID 2>/dev/null; then
    log "${RED}ERROR: Backend failed to start. Check logs at $LOG_FILE${NC}"
    exit 1
fi

# Health check
log "Running health check..."
HEALTH=$(curl -s http://localhost:${PORT}/api/health 2>/dev/null || echo "FAILED")
if [ "$HEALTH" != "FAILED" ]; then
    log "${GREEN}Backend health check passed${NC}"
else
    log "${YELLOW}WARNING: Health check failed, but backend process is running${NC}"
fi

# Step 6: Display addresses and ports
log ""
log "========================================="
log "Services started"
log "========================================="
log ""
log -e "Backend API:         ${GREEN}http://localhost:${PORT}${NC}"
log -e "Health check:        ${GREEN}http://localhost:${PORT}/api/health${NC}"
log -e "Metrics:             ${GREEN}http://localhost:${PORT}/api/metrics${NC}"
log -e "Overlay API:         ${GREEN}http://localhost:${PORT}/api/overlay${NC}"
log -e "Schedule API:        ${GREEN}http://localhost:${PORT}/api/schedule${NC}"
log -e "Admin API:           ${GREEN}http://localhost:${PORT}/api/admin${NC}"
log -e "Streams API:         ${GREEN}http://localhost:${PORT}/api/streams${NC}"
log -e "Dashboard:           ${GREEN}http://localhost:${PORT}${NC} (served by backend)"
log -e "WebSocket streaming: ${GREEN}ws://localhost:${PORT}/ws/stream${NC}"
log -e "HLS playback:        ${GREEN}http://localhost:${PORT}/hls/{streamKey}/index.m3u8${NC}"
log ""
log "Note: RTMP port 1935 is not exposed in Lightning AI Studio."
log "Using WebSocket-based streaming alternative instead."
log ""
log "Log file: $LOG_FILE"
log "========================================="

# Step 7: Set up trap for graceful shutdown
trap cleanup INT TERM

cleanup() {
    log ""
    log "${YELLOW}Shutting down services...${NC}"
    kill $BACKEND_PID 2>/dev/null || true
    wait $BACKEND_PID 2>/dev/null || true
    log "Services stopped."
    exit 0
}

# Keep running and wait for interrupt
log "Press Ctrl+C to stop all services."
while true; do
    sleep 1
done