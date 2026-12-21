@echo off
cd /d "D:\System\StudyNest\server"
node index.js > server.out.log 2> server.err.log
echo Server started, pid=%ERRORLEVEL%
timeout /t 5 >nul
