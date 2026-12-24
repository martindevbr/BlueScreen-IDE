@echo off
rem Compila o BlueScreen deste codigo e abre.  start.bat C:\meus\projetos
setlocal
set "EXE=%~dp0app\target\lychee\bluescreen.exe"
rem o programa aberto nao deixa trocar o .exe: pede que ele saia (so o deste codigo, e sem forcar)
if exist "%EXE%" "%EXE%" --quit >nul 2>&1
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\lychee\montar.ps1"
if errorlevel 1 (echo. & echo A compilacao falhou. Veja os erros acima. & pause & exit /b 1)
start "" "%EXE%" %*
