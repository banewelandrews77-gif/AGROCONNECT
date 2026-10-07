@echo off
title AGROCONNECT - Database Seeder
cd /d "%~dp0backend"
echo ====================================================
echo  AGROCONNECT: Reset & Populate Master Demonstration Data
echo ====================================================
if exist agroconnect.db del agroconnect.db
.\venv\Scripts\python.exe seed.py
echo Database re-seeded successfully!
pause
