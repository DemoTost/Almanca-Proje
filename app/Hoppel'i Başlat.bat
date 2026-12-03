@echo off
rem Hoppel'i baslatir. Arayuz ya da program derlenmemisse once derler.
rem Yayin (publish) icin:  dotnet publish HoppelHost -c Release -r win-x64 --self-contained false
rem   cikti: HoppelHost\bin\Release\net9.0-windows\win-x64\publish\  (Hoppel.exe + ui\ + icerik\)
setlocal
set "ROOT=%~dp0"
set "EXE=%ROOT%HoppelHost\bin\Debug\net9.0-windows\Hoppel.exe"

if not exist "%ROOT%frontend\build\index.html" (
  echo Arayuz derleniyor...
  call "%ROOT%frontend\build.bat"
  if errorlevel 1 goto :hata
)
rem Her acilista hizli (artimli) derleme: arayuzdeki son degisiklikler ui klasorune kopyalanir.
(
  echo Hazirlaniyor...
  dotnet build "%ROOT%HoppelHost" -v q
  if errorlevel 1 goto :hata
)
start "" "%EXE%"
exit /b 0

:hata
echo.
echo Derleme basarisiz oldu. Yukaridaki hata mesajlarina bakin.
pause
exit /b 1
