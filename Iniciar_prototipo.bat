@echo off
set NG_CLI_ANALYTICS=false
cd /d "%~dp0"
if not exist node_modules call npm ci
start "" http://localhost:4300
call npx ng serve --port 4300
