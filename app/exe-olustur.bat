@echo off
rem Hoppel'i tek dosya halinde paketler: dist\Hoppel.exe
rem Gerekenler: Visual Studio 2022 (C++ ile masaustu gelistirme), CMake, Dart SDK.
rem Icinde her sey var (program, arayuz, resimler, sesler). Hedef bilgisayarda sadece
rem Microsoft Edge WebView2 Runtime gerekir (Windows 10/11'de genelde zaten kurulu).
rem Ilk acilista icerik %TEMP%\Hoppel\ altina bir kez acilir; bu yuzden ilk acilis birkac saniye surer.
setlocal
set "ROOT=%~dp0"
set "BUILD=%ROOT%HoppelHost\build"

echo [1/3] Arayuz derleniyor...
call "%ROOT%frontend\build.bat"
if errorlevel 1 goto :hata

echo [2/3] Hoppel.exe derleniyor...
cmake -S "%ROOT%HoppelHost" -B "%BUILD%" -A x64
if errorlevel 1 goto :hata
cmake --build "%BUILD%" --config Release -- /nologo /v:q
if errorlevel 1 goto :hata

echo [3/3] Hoppel.exe paketleniyor...
cmake --build "%BUILD%" --config Release --target tek_dosya -- /nologo /v:q
if errorlevel 1 goto :hata

echo.
echo Hazir: %ROOT%dist\Hoppel.exe
exit /b 0

:hata
echo.
echo Paketleme basarisiz oldu. Yukaridaki hata mesajlarina bakin.
pause
exit /b 1
