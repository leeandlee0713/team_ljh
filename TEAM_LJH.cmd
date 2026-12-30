@echo off
cd /d "%~dp0"
title TEAM LJH
echo Open http://127.0.0.1:47139/ in your browser. Keep this window open.
node pc.mjs --open
if errorlevel 1 pause
