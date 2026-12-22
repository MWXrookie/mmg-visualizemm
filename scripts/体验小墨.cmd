@echo off
cd /d "%~dp0.."
node --use-system-ca scripts/start-xiaomo.mjs --demo
if errorlevel 1 pause
