@echo off
rem Opens the campaign level editor, with SAVE writing straight into src\campaign\campaignLevels.js.
rem Starts the game's little server (tools\serve.js, in WSL) on port 8093 first, unless it's already running.
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing -Uri http://localhost:8093/editor.html -TimeoutSec 2 | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  start "Pixel Scott editor server" /min wsl.exe --cd "%~dp0.." -e bash -ic "node tools/serve.js 8093"
  powershell -NoProfile -Command "for ($i = 0; $i -lt 20; $i++) { try { Invoke-WebRequest -UseBasicParsing -Uri http://localhost:8093/editor.html -TimeoutSec 1 | Out-Null; exit 0 } catch { Start-Sleep -Milliseconds 500 } }"
)
start "" http://localhost:8093/editor.html
