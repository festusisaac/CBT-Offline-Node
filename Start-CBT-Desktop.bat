@echo off
setlocal

set "ROOT=%~dp0"

echo ============================================
echo CBT Offline Desktop Launcher
echo ============================================
echo.

where npm >nul 2>nul
if errorlevel 1 (
  echo npm is not installed or not in PATH.
  echo Install Node.js LTS first: https://nodejs.org
  pause
  exit /b 1
)

if not exist "%ROOT%package.json" (
  echo Root package.json not found in "%ROOT%"
  pause
  exit /b 1
)

if not exist "%ROOT%node_modules" (
  echo Installing desktop launcher dependencies...
  pushd "%ROOT%"
  call npm install
  if errorlevel 1 (
    popd
    echo Failed to install desktop launcher dependencies.
    pause
    exit /b 1
  )
  popd
)

if not exist "%ROOT%backend\node_modules" (
  echo Installing backend dependencies...
  pushd "%ROOT%"
  call npm install --prefix backend
  if errorlevel 1 (
    popd
    echo Failed to install backend dependencies.
    pause
    exit /b 1
  )
  popd
)

if not exist "%ROOT%frontend\node_modules" (
  echo Installing frontend dependencies...
  pushd "%ROOT%"
  call npm install --prefix frontend
  if errorlevel 1 (
    popd
    echo Failed to install frontend dependencies.
    pause
    exit /b 1
  )
  popd
)

if not exist "%ROOT%backend\dist\index.js" (
  echo Building backend...
  pushd "%ROOT%"
  call npm run build --prefix backend
  if errorlevel 1 (
    popd
    echo Backend build failed.
    pause
    exit /b 1
  )
  popd
)

if not exist "%ROOT%frontend\dist\index.html" (
  echo Building frontend...
  pushd "%ROOT%"
  call npm run build --prefix frontend
  if errorlevel 1 (
    popd
    echo Frontend build failed.
    pause
    exit /b 1
  )
  popd
)

echo Launching CBT Desktop app...
pushd "%ROOT%"
call npm run desktop:start
set "ERR=%ERRORLEVEL%"
popd

if not "%ERR%"=="0" (
  echo.
  echo CBT Desktop failed to start.
  pause
  exit /b %ERR%
)
