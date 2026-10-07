@echo off
title AGROCONNECT - Backend API (FastAPI)
cd /d "%~dp0backend"
echo ====================================================
echo  AGROCONNECT: Takoradi Technical University Capstone
echo  Starting FastAPI Backend Server on http://127.0.0.1:8000
echo  Interactive Swagger Docs: http://127.0.0.1:8000/docs
echo ====================================================
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
pause
