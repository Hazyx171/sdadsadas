# IRLToolkit on Lightning AI Studio

## Overview

IRLToolkit adapted to run on Lightning AI Studios. This guide provides setup and running instructions specific to the Lightning AI platform.

## Important Notes

- **RTMP port 1935 is NOT exposed** in Lightning AI Studio. The platform restricts arbitrary TCP port exposure.
- **SRT port 7147 is NOT exposed** in Lightning AI Studio.
- **Use /mnt/data/ for persistent storage** that survives Studio sleep/restart cycles.
- **Dependencies are NOT preserved** after Studio sleep. The initialization script will reinstall them.
- **Default port is 8080** which is the Lightning AI Studio exposed port.
- **WebSocket-based streaming** replaces RTMP ingestion for Lightning AI compatibility.

## Architecture

```
Stream Source → WebSocket (ws://domain:8080/ws/stream/{key}) → Backend → HLS Storage → Browser Playback
                                                     ↓
                                          Dashboard Monitoring & Control
```

### Components

| Component | Port | Description |
|-----------|------|-------------|
| Backend API | 8080 | Express.js REST API + WebSocket server |
| Dashboard | 8080 | React frontend served statically by backend |
| WebSocket Streaming | 8080 | `ws://domain:8080/ws/stream/{streamKey}` |
| HLS Playback | 8080 | `http://domain:8080/hls/{streamKey}/index.m3u8` |
| Database | /mnt/data/ | SQLite file (persistent) |

## Installation

### 1. Clone or access the project

Ensure the IRLTOOLKIT project is available in your Lightning AI Studio workspace.

### 2. Run the installation script

```bash
chmod +x install.sh
./install.sh
```

This will install all backend and dashboard dependencies, and build the dashboard for production.

### 3. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` with your credentials. Essential variables:

- `DATABASE_URL` - Set to `sqlite:/mnt/data/irltoolkit.db` for persistent storage
- `TWITCH_CLIENT_ID` / `TWITCH_CLIENT_SECRET` - From Twitch developer console
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` - From Google Cloud console
- `DISCORD_TOKEN` - Discord bot token
- `TELEGRAM_TOKEN` - Telegram bot token
- `WEBHOOK_URL` - Your webhook endpoint (or disable if not needed)
- `SESSION_SECRET` - Random secret for session security (change in production)
- `ALLOWED_ORIGINS` - Comma-separated list of allowed CORS origins

### 4. Run the startup script

```bash
chmod +x start.sh
./start.sh
```

## Lightning AI Specific Setup

### Persistent Storage

Lightning AI provides a `/mnt/data/` directory that persists across Studio sessions.
- Database files stored here survive restarts
- HLS stream segments stored here survive restarts
- Logs and uploaded files can go here
- **Do not** use `/tmp/` for important data - it will be lost on sleep

### Port Configuration

- The application defaults to port **8080**
- This is the port Lightning AI exposes externally
- All services (API, Dashboard, WebSocket, HLS) run on port 8080
- Backend API: `http://localhost:8080` or `http://your-studio-domain:8080`

### Initialization on Studio Start

The file `.lightning_studio/on_start.sh` is automatically executed when the Studio starts. It will:
1. Check and install Node.js dependencies
2. Build the dashboard for production
3. Ensure `.env` exists
4. Set up persistent storage in `/mnt/data/`
5. Initialize the database
6. Display startup information

## Running the Application

### Manual Start

```bash
./start.sh
```

### Expected Output

```
Backend API:         http://localhost:8080
Health check:        http://localhost:8080/api/health
Metrics:             http://localhost:8080/api/metrics
Overlay API:         http://localhost:8080/api/overlay
Schedule API:        http://localhost:8080/api/schedule
Admin API:           http://localhost:8080/api/admin
Streams API:         http://localhost:8080/api/streams
Dashboard:           http://localhost:8080 (served by backend)
WebSocket streaming: ws://localhost:8080/ws/stream
HLS playback:        http://localhost:8080/hls/{streamKey}/index.m3u8
```

### Access Points

- **Backend API**: `http://YOUR_STUDIO_DOMAIN:8080`
  - `GET /api/health` - Health check
  - `GET /api/metrics` - Metrics
  - `GET /api/overlay` - Overlay manager
  - `POST /api/overlay` - Update overlay
  - `GET /api/schedule` - Stream scheduler
  - `POST /api/schedule` - Schedule job
  - `GET /api/admin` - Admin tools
  - `GET /api/dashboard` - Dashboard data
  - `GET /api/streams` - Active streams
  - `GET /api/streams/{key}` - Stream details
  - `GET /api/events` - Analytics events
  - `GET /auth/twitch` - Twitch OAuth login
  - `GET /auth/google` - Google OAuth login

- **Dashboard**: Access through your Studio domain at port 8080
  - The React frontend connects to the backend API on the same origin
  - Overlay editor and scheduler work via API calls
  - Stream monitor shows active WebSocket streams

- **Database**: `/mnt/data/irltoolkit.db` (persistent)
  - Tables: `users`, `jobs`, `events`

- **HLS Storage**: `/mnt/data/irltoolkit/hls/` (persistent)

## Streaming Architecture (Lightning AI Compatible)

### RTMP/SRT Limitations

Lightning AI Studio does NOT allow:
- Inbound connections on port 1935 (RTMP)
- Inbound connections on port 7147 (SRT)
- Arbitrary TCP port exposure

### WebSocket-Based Alternative

IRLToolkit uses WebSocket for streaming ingestion:

1. **WebSocket Ingestion**: Stream source sends to `ws://YOUR_STUDIO_DOMAIN:8080/ws/stream/{streamKey}`
2. **Backend Processing**: Express handles WebSocket connections, tracks viewers and bytes
3. **HLS Generation**: HLS playlists and segments stored in `/mnt/data/irltoolkit/hls/{streamKey}/`
4. **Playback**: `http://YOUR_STUDIO_DOMAIN:8080/hls/{streamKey}/index.m3u8`

### Supported Streaming Flow

```
Stream Source → WebSocket → Backend → HLS Storage → Browser Playback
         ↑                                                      ↓
   (Alternative)                                        Dashboard Monitoring
```

### Stream API

- `GET /api/streams` - List all active streams with viewer counts
- `GET /api/streams/{streamKey}` - Get details for a specific stream
- WebSocket: `ws://domain:8080/ws/stream/{streamKey}` - Ingest stream data

## Database Persistence

The SQLite database is stored at the path specified in `DATABASE_URL`.
- Default: `/mnt/data/irltoolkit.db`
- Survives Studio sleep and restart
- Contains tables: `users`, `jobs`, `events`
- Backups should be regularly created from this directory

## Streaming Features

| Feature | Status | Notes |
|---------|--------|-------|
| WebSocket Ingestion | ✅ Supported | Replaces RTMP on port 8080 |
| HLS Playback | ✅ Supported | Served from /mnt/data/irltoolkit/hls/ |
| Stream Monitor | ✅ Supported | Real-time viewer count via WebSocket |
| Stream Stats | ✅ Supported | Bytes, uptime, viewers per stream |
| RTMP Ingestion | ❌ Not supported | Port 1935 not exposed by Lightning AI |
| SRT Ingestion | ❌ Not supported | Port 7147 not exposed by Lightning AI |
| NodeMediaServer | ❌ Not used | Replaced by WebSocket + Express |

## Troubleshooting

### Dependencies Not Found

If you get "command not found" or module errors, run:
```bash
./install.sh
```

### Service Won't Start

Check that:
- `.env` file exists with proper credentials
- Port 8080 is available in the Studio
- `/mnt/data/` directory is writable
- Check logs: `cat logs/startup.log`

### Dashboard Not Connecting

- Verify backend is running: `curl http://localhost:8080/api/health`
- Check browser console for API errors
- Ensure CORS allows your domain (set `ALLOWED_ORIGINS` in `.env`)

### Database Lost After Restart

- Ensure you're using `DATABASE_URL=sqlite:/mnt/data/irltoolkit.db`
- The `/mnt/data/` directory must be accessible
- Check that the startup script ran successfully

### WebSocket Streaming Not Working

- Verify backend is running and WebSocket server is active
- Test: `curl -i http://localhost:8080/api/health`
- Check browser WebSocket console for connection errors
- Ensure the stream key in the URL matches between publisher and player

## Development

### Adding New Features

1. Modify the backend as needed
2. Update the dashboard frontend
3. Rebuild dashboard: `cd dashboard && npm run build`
4. Test with `./start.sh`
5. Commit changes

### Testing

The project includes basic health check endpoints. Additional tests can be run:
```bash
cd backend
npm test
```

## License

Refer to the original README.md for license information.