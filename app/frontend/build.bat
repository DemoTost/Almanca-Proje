@echo off
rem Hoppel arayuzunu derler (build.ps1 calistirir).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0build.ps1"
exit /b %ERRORLEVEL%
