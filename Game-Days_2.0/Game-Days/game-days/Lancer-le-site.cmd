@echo off
setlocal
cd /d "%~dp0"
set "GD_NODE=node"
where node >nul 2>nul
if errorlevel 1 (
  set "GD_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
)
"%GD_NODE%" --version >nul 2>nul
if errorlevel 1 (
  echo Node.js est necessaire pour ouvrir le site.
  echo Installe Node.js 24 depuis https://nodejs.org puis relance ce fichier.
  pause
  exit /b 1
)
echo.
echo Game Day - Apercu local
echo.
echo Quand le serveur est pret, ouvre cette adresse dans ton navigateur :
echo http://127.0.0.1:5173/
echo.
echo Garde cette fenetre ouverte pendant que tu utilises le site.
echo Pour arreter le serveur, appuie sur Ctrl+C ou ferme la fenetre.
echo.
"%GD_NODE%" preview\start.mjs
echo.
echo Si l'adresse est deja utilisee, le site est peut-etre deja ouvert.
echo Essaie http://127.0.0.1:5173/ dans ton navigateur.
pause
