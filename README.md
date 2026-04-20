# CBT Offline Node

Standalone CBT (Computer Based Test) local node project extracted from the School Management System. Run exams offline with no internet required—perfect for schools, testing centers, and exam halls.

## Prerequisites

Before installing, ensure you have:
- **Node.js LTS** (v18 or higher) - [Download here](https://nodejs.org)
- **npm** (comes with Node.js)
- **Windows 10/11** (for desktop app installer)
- **Administrator access** (for batch file execution)

Verify installation:
```bash
node --version
npm --version
```

## Installation

### Quick Setup (All-in-One)
1. Clone or extract the project
2. Run in PowerShell/Command Prompt:
   ```bash
   npm install
   npm install --prefix backend
   npm install --prefix frontend
   ```
   This installs dependencies for root, backend, and frontend in one go.

### Verify Installation
After installation completes, verify the structure:
- `backend/node_modules/` exists
- `frontend/node_modules/` exists
- `node_modules/` exists in root

## Quick Start (Recommended for Non-Technical Users)

**Desktop App (No Terminal Required)**
1. Double-click `Start-CBT-Desktop.bat` in the project root
2. Wait for the initial build (first launch takes 2-3 minutes)
3. CBT opens as a normal desktop window
4. That's it! ✅

The batch file handles:
- Installing missing dependencies
- Building frontend/backend if needed
- Starting the Electron desktop app

## Structure
- `backend/` Express + SQLite local engine
- `frontend/` Vite + React admin and exam UI

## Run (Development)
1. Backend
   - `cd backend`
   - `npm install` (if not already done)
   - `npm run dev`
2. Frontend (new terminal)
   - `cd frontend`
   - `npm install` (if not already done)
   - `npm run dev`

## Run (Non-Technical / Desktop App - Recommended)
1. Double-click `Start-CBT-Desktop.bat` in the project root.
2. Wait for initial setup/build (first launch takes longer).
3. CBT opens as a normal desktop app window (no manual terminal commands).

Notes:
- This launcher installs dependencies automatically (root, backend, frontend).
- It builds frontend/backend only when build output is missing.
- If `npm` is not found, install Node.js LTS from `https://nodejs.org`.
- Backend still runs locally on `http://localhost:4000` inside the desktop app flow.

## Package As Installer (Windows)
1. Ensure dependencies are installed:
   - `npm install`
   - `npm install --prefix backend`
   - `npm install --prefix frontend`
2. Set your app logo icon:
   - Replace `electron/assets/icon.ico` with your official logo icon.
3. Build Windows installer:
   - `npm run dist:win`
4. Collect installer output:
   - Check the `release/` folder for the generated `.exe` installer.

Notes:
- Installer includes backend/frontend build outputs and opens the admin app directly.
- App data (SQLite DB + student photos) is stored in user data directory, not inside Program Files.

## Run (Fallback One Click - Browser + 2 Terminals)
1. Double-click `Start-CBT-System.bat`.
2. Keep both opened terminal windows running during exams.
3. Browser opens automatically at `http://localhost:4001`.

## Exam Day: Student Browser Access (Important)
After starting the system (desktop app or fallback launcher), students can open the CBT portal from any lab computer browser.

1. On the main CBT host computer:
   - Open Command Prompt and run `ipconfig`.
   - Copy the IPv4 address (example: `192.168.1.25`).
2. On each student computer (same network), open browser and go to:
   - `http://<HOST_IPV4>:4000`
   - Example: `http://192.168.1.25:4000`
3. Students should see the Student Login page.

Notes:
- Admin portal URL is `http://<HOST_IPV4>:4000/admin/login`
- If student computers cannot open the URL, check Windows Firewall and ensure all systems are on the same LAN.
- Keep the CBT host app running until all students submit.

Frontend dev server runs on `http://localhost:4001` and proxies `/api` to backend on `http://localhost:4000`.

## Offline Behavior
- CBT app UI/assets run locally with no CDN dependency.
- Internet is only needed for cloud sync operations:
  - Pull exam package
  - Push scores
  - Check push status

## Environment
Copy `.env.example` to `.env` in backend (or set env vars externally).

## Troubleshooting

### Node.js or npm not found
- Ensure Node.js LTS is installed from https://nodejs.org
- Restart your terminal/PowerShell after installation
- Run `node --version` to verify

### Dependencies install fails
```bash
# Clear npm cache and retry
npm cache clean --force
npm install
npm install --prefix backend
npm install --prefix frontend
```

### Desktop app won't start
1. Ensure frontend and backend built successfully:
   ```bash
   npm run build
   ```
2. Check that `frontend/dist` and `backend/dist` directories exist
3. Try running from development mode first:
   ```bash
   npm run desktop:start
   ```

### Port 4000 already in use
If backend fails to start on port 4000:
- Check what process is using port 4000
- Change the port in `backend/.env` or environment variables
- Restart the application

### Build fails with "publisherName" error
This has been fixed in the latest version. If you encounter it:
- Update `package.json` build configuration
- Remove any invalid `publisherName` properties from the `win` section
