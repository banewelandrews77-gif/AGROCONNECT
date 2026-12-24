@echo off
title AGROCONNECT - Flutter Mobile App
cd /d "%~dp0mobile_flutter"
echo ====================================================
echo  AGROCONNECT: Flutter Mobile Application
echo  Clearing any OneDrive ReadOnly locks on build cache...
echo ====================================================
if exist "build" attrib -R /S /D "build\*" >nul 2>&1
if exist "windows\flutter\ephemeral" attrib -R /S /D "windows\flutter\ephemeral\*" >nul 2>&1
echo Starting Flutter Mobile App in Chrome (Phone Preview)...
flutter run -d chrome
pause
