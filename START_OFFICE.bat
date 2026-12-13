@echo off
title FJRX Studio 3D Office (Lo-Fi Night Attic)
cd /d "%~dp0"
echo Starting FJRX Studio 3D Office at http://127.0.0.1:3333 ...
start "" http://127.0.0.1:3333
python server.py --port 3333
pause
