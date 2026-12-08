@echo off
rem Hoppel'i baslatir. Arayuz ya da program derlenmemisse once derler.
rem Gerekenler: Visual Studio 2022 (C++ ile masaustu gelistirme), CMake, Dart SDK.
rem Yayin icin: exe-olustur.bat  (cikti: dist\Hoppel.exe, tek dosya)
setlocal
set "ROOT=%~dp0"
set "BUILD=%ROOT%HoppelHost\build"
set "EXE=%BUILD%\bin\Debug\Hoppel.exe"

if not exist "%ROOT%frontend\build\index.html" (
  echo Arayuz derleniyor...
  call "%ROOT%frontend\build.bat"
  if errorlevel 1 goto :hata
)
if not exist "%BUILD%\CMakeCache.txt" (
  echo CMake ayarlaniyor...
  cmake -S "%ROOT%HoppelHost" -B "%BUILD%" -A x64
  if errorlevel 1 goto :hata
)
rem Her acilista hizli (artimli) derleme: arayuzdeki son degisiklikler ui klasorune kopyalanir.
(
  echo Hazirlaniyor...
  cmake --build "%BUILD%" --config Debug -- /nologo /v:q
  if errorlevel 1 goto :hata
)
start "" "%EXE%"
exit /b 0

:hata
echo.
echo Derleme basarisiz oldu. Yukaridaki hata mesajlarina bakin.
pause
exit /b 1
