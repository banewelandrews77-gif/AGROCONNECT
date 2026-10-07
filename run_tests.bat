@echo off
title AGROCONNECT - Automated Test Suite
cd /d "%~dp0backend"
echo ====================================================
echo  AGROCONNECT: Executing Automated Pytest Test Suite
echo ====================================================
.\venv\Scripts\pytest.exe -v
echo ====================================================
echo  All Tests Completed!
echo ====================================================
pause
