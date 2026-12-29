@echo off
rem Double-click to run the whole app on Windows.
title Hospital Management System
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto nonode
node scripts\start.mjs %*
if errorlevel 1 goto failed
exit /b 0

:nonode
echo Node.js is not installed.
echo Install the LTS version from https://nodejs.org, then run this again.

:failed
if not defined CI pause
exit /b 1
