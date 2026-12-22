@echo off
cd /d "%~dp0.."
node --use-system-ca scripts/start-xiaomo.mjs
if errorlevel 1 pause
