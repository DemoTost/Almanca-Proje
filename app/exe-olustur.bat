@echo off
rem Hoppel'i tek dosya halinde paketler: dist\Hoppel.exe
rem Icinde her sey var (.NET, arayuz, resimler, sesler). Hedef bilgisayarda sadece
rem Microsoft Edge WebView2 Runtime gerekir (Windows 10/11'de genelde zaten kurulu).
rem Ilk acilista dosyalar %TEMP%\.net\Hoppel\ altina bir kez acilir; bu yuzden ilk acilis birkac saniye surer.
setlocal
set "ROOT=%~dp0"

echo [1/2] Arayuz derleniyor...
call "%ROOT%frontend\build.bat"
if errorlevel 1 goto :hata

echo [2/2] Hoppel.exe paketleniyor...
dotnet publish "%ROOT%HoppelHost" -c Release -r win-x64 --self-contained true ^
  -p:PublishSingleFile=true ^
  -p:IncludeNativeLibrariesForSelfExtract=true ^
  -p:IncludeAllContentForSelfExtract=true ^
  -p:EnableCompressionInSingleFile=true ^
  -p:DebugType=none ^
  -o "%ROOT%dist" -v q
if errorlevel 1 goto :hata

echo.
echo Hazir: %ROOT%dist\Hoppel.exe
exit /b 0

:hata
echo.
echo Paketleme basarisiz oldu. Yukaridaki hata mesajlarina bakin.
pause
exit /b 1
