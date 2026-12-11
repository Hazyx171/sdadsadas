# IRLTOOLKIT Lightning AI Adaptation - Audit Report

## 1. Repository Analysis

### Project Structure
```
IRLTOOLKIT-main/
├── backend/           # Node.js Express application
├── dashboard/         # React frontend
├── infra/             # Nginx + NodeMediaServer
├── docker-compose.yml # Multi-container setup
├── setup-deploy.sh   # Deployment script
└── .env.example      # Environment variables
```

### Language & Frameworks
- **Backend**: Node.js 18, Express 4.18.2, Passport OAuth
- **Frontend**: React 18, Chart.js, react-chartjs-2, video.js
- **Streaming**: NodeMediaServer 4.0.18 (RTMP/HLS/DASH/SRT)
- **Database**: sqlite3 (local file-based)
- **Cloud Storage**: AWS S3, Backblaze B2
- **OAuth**: Twitch, Google

### Communication Flow
- **Frontend ↔ Backend**: Axios HTTP calls to `/api/*` routes
- **Backend ↔ NMS**: NodeMediaServer runs internally, communicates via HTTP on port 8000
- **RTMP Ingestion**: Camera/software → port 1935 → Nginx → NMS → HLS/DASH
- **SRT Ingestion**: Stream → port 7147 → NMS
- **Backend ↔ Database**: SQLite3 local file `analytics.db`

### Ports Utilized
| Port | Service | Purpose |
|------|---------|---------|
| 1935 | RTMP | Live video ingestion |
| 8000 | NMS HTTP | NodeMediaServer API |
| 3000 | Backend | Express API |
| 3001 | Dashboard | React development server |
| 8080 | Nginx alternate | HTTP proxy |

### Database Analysis
- **Type**: SQLite3 (`analytics.db`)
- **Tables**: `events`, `users`, `jobs`
- **Data**: Event logs, user sessions, scheduled jobs
- **Issue**: File-based, no built-in migration mechanism beyond SQL scripts
- **Persistence**: Depends on filesystem location

### External Integrations
- **Twitch OAuth**: `passport-twitch` - requires client ID/secret
- **Google OAuth**: `passport-google-oauth2` - requires client ID/secret
- **Discord Bot**: `discord.js` - requires bot token
- **Telegram Bot**: `telegraf` - requires bot token
- **AWS S3**: `@aws-sdk/client-s3` - requires bucket name and credentials
- **Backblaze B2**: Compatible S3 endpoint - requires bucket name and credentials
- **Webhook**: Custom URL for event notifications

### Linux/Cloud Compatibility
- ✅ Express/Node.js runs on Linux
- ✅ SQLite3 works on Linux
- ✅ npm packages generally compatible
- ⚠️ NodeMediaServer may have limitations in containerized environments
- ⚠️ RTMP port 1935 may not be exposed by Lightning AI
- ⚠️ Docker compose may not function identically in AI Studios
- ✅ React frontend works on any modern browser

### Lightning AI Specific Issues

1. **RTMP on port 1935**: Lightning AI AI Studios does NOT expose arbitrary TCP ports like 1935. The platform has specific port allocations and restrictions.

2. **Docker compose**: While Docker runs in Lightning AI, the `docker-compose.yml` with port mappings for 1935, 8080, 7147 may need adjustment.

3. **Storage persistence**: `node_modules` is NOT preserved after Studio sleep. Must implement dependency re-installation on startup.

4. **Local file paths**: SQLite database stored in current directory would be lost on sleep. Must use Lightning AI persistent paths.

5. **Nginx configuration**: May need simplification for Lightning AI's reverse proxy.

6. **SRT on port 7147**: Similar RTMP concern - may not be exposable.

## 2. Problems Found

### Critical Compatibility Issues
1. **RTMP port 1935 not exposable**: Lightning AI does not allow inbound TCP connections on port 1935 for RTMP ingestion.
2. **SRT port 7147 similarly restricted**: Same issue as RTMP.
3. **Docker compose limitations**: May not fully support all service mappings.
4. **SQLite persistence**: Database file would be lost between Studio sessions.
5. **`node_modules` not preserved**: Must reinstall dependencies on each startup.

### Moderate Issues
6. **Nginx configuration complexity**: May be overkill for Lightning AI's simple proxy needs.
7. **Multiple port exposures**: 1935, 8000, 7147, 8000, 3000, 3001 - too many for AI Studios.

### Minor Issues
8. **OAuth callbacks**: Redirect URIs need to match Lightning AI domain format.
9. **SSL/TLS**: Let's Encrypt may not be available in the same way.

## 3. Dependencies Incompatibility Analysis

| Dependency | Status | Notes |
|------------|--------|-------|
| express | ✅ Compatible | Core framework |
| passport-twitch | ✅ Compatible | OAuth, needs env vars |
| passport-google-oauth2 | ✅ Compatible | OAuth, needs env vars |
| discord.js | ✅ Compatible | Bot token needed |
| telegraf | ✅ Compatible | Telegram bot needed |
| @aws-sdk/client-s3 | ⚠️ Limited | May need alternative storage |
| sqlite3 | ✅ Compatible | Use persistent path |
| csv-writer | ✅ Compatible | CSV export |
| node-cron | ✅ Compatible | Scheduler jobs |
| react | ✅ Compatible | Frontend framework |
| node-media-server | ⚠️ Limited | RTMP port may be blocked |
| nginx | ⚠️ Simplified | May need reconfiguration |

## 4. Required Modifications

### High Priority
1. **Replace RTMP/SRT ingestion with WebSocket-based alternative**
2. **Migrate SQLite to use Lightning AI persistent directory**
3. **Create startup scripts (start.sh, install.sh, on_start.sh)**
4. **Update .env.example for Lightning AI paths**
5. **Simplify nginx configuration for AI Studios**
6. **Add dependency check/reinstall on startup**

### Medium Priority
7. **Update CORS configuration for external access**
8. **Configure proper environment variable secrets**
9. **Add health check endpoints**
10. **Implement graceful shutdown**

### Low Priority
11. **Update OAuth callback URLs**
12. **Adjust port mappings for AI Studios**
13. **Add logging infrastructure**

## 5. Migration Plan

### Phase 1: Foundation
- [ ] Create `start.sh` - Main initialization script
- [ ] Create `install.sh` - Dependency installation with check
- [ ] Create `.lightning_studio/on_start.sh` - Lightning AI startup
- [ ] Update `.env.example` with Lightning AI paths
- [ ] Create `README_LIGHTNING.md` with platform-specific instructions

### Phase 2: Backend Adaptation
- [ ] Modify backend to use WebSocket instead of RTMP where possible
- [ ] Configure SQLite to use `/mnt/data/` or Lightning AI persistent path
- [ ] Add dependency verification and auto-install
- [ ] Simplify CORS for AI Studios access
- [ ] Add health check endpoints

### Phase 3: Frontend Adaptation
- [ ] Ensure dashboard connects to backend via proper API
- [ ] Update VideoPlayer for HLS playback from accessible sources
- [ ] Maintain all existing UI functionality

### Phase 4: Streaming Architecture
- [ ] Design WebSocket-based streaming ingestion alternative
- [ ] Keep HLS generation where possible
- [ ] Update overlay and scheduler functionality
- [ ] Preserve DVR/cloud storage concepts with alternative backend

### Phase 5: Testing & Validation
- [ ] Clean install test
- [ ] Full startup test
- [ ] Frontend access test
- [ ] Backend API test
- [ ] Database persistence test
- [ ] Post-reinitalization test

## 6. Lightning AI Specific Considerations

### Persistent Paths
- Use `/mnt/data/` for persistent storage that survives Studio sleep
- `process.env.HOME` or `process.env.LIGHTNING_STUDIO_PATH` for user directory
- Avoid `/tmp/` for important data

### Port Allocation
- Lightning AI exposes port 8080 by default for web services
- Additional ports may be available but need verification
- Use `process.env.PORT` or default to 8080

### Storage
- Cloud storage (S3/B2) can still be used for uploaded files
- Database must use persistent local storage
- Logs should go to standard output or `/mnt/data/logs`

### Startup
- `on_start.sh` in `.lightning_studio/` runs on Studio startup
- Must be executable (`chmod +x`)
- Should be idempotent (safe to run multiple times)