#!/bin/bash
set -e

echo "========================================="
echo "IRLToolkit - Dependency Installation"
echo "========================================="

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

# Step 1: Install backend dependencies
cd backend

echo "Checking backend dependencies..."

if [ ! -d "node_modules" ]; then
    echo "Installing backend dependencies..."
    npm ci 2>/dev/null || npm install
else
    echo "Backend dependencies already installed. Running npm check..."
    npm ls --depth=0 2>/dev/null | head -20
fi

# Ensure .env exists
if [ ! -f ".env" ]; then
    if [ -f ".env.example" ]; then
        echo "Creating .env from example..."
        cp .env.example .env
        echo "WARNING: Please edit .env with your actual credentials before starting."
    else
        echo "ERROR: No .env.example found!"
        exit 1
    fi
fi

cd ..

# Step 2: Install dashboard dependencies
cd dashboard

echo "Checking dashboard dependencies..."

if [ ! -d "node_modules" ]; then
    echo "Installing dashboard dependencies..."
    npm ci 2>/dev/null || npm install
else
    echo "Dashboard dependencies already installed. Running npm check..."
    npm ls --depth=0 2>/dev/null | head -20
fi

# Step 3: Build dashboard for production
echo ""
echo "Building dashboard for production..."
npm run build
if [ $? -ne 0 ]; then
    echo "ERROR: Dashboard build failed!"
    exit 1
fi
echo "Dashboard build completed."

cd ..

echo ""
echo "========================================="
echo "Installation complete!"
echo "========================================="
echo ""
echo "To start the application, run: ./start.sh"
echo "To view the dashboard, open http://localhost:8080 in your browser"
echo ""
echo "WebSocket streaming: ws://localhost:8080/ws/stream/{streamKey}"
echo "HLS playback: http://localhost:8080/hls/{streamKey}/index.m3u8"