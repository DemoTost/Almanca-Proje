# Hoppel arayüzünü derler: Dart -> JavaScript, sonra web\ dosyalarını build\ klasörüne kopyalar.
# HoppelHost (cmake --build) build\ klasörünü ui\ olarak çıktıya kopyalar.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

# Dart SDK: PATH'te yoksa winget'in kurduğu yerde ara
if (-not (Get-Command dart -ErrorAction SilentlyContinue)) {
    $wingetDart = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages\Google.DartSDK_Microsoft.Winget.Source_8wekyb3d8bbwe\dart-sdk\bin'
    if (Test-Path $wingetDart) { $env:PATH = "$wingetDart;$env:PATH" }
}
if (-not (Get-Command dart -ErrorAction SilentlyContinue)) {
    Write-Error "Dart SDK bulunamadi. Kurulum: winget install Google.DartSDK"
}

dart pub get
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if (Test-Path build) { Remove-Item -Recurse -Force build }
New-Item -ItemType Directory -Force build | Out-Null

dart compile js -O2 -o build\main.dart.js web\main.dart
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Copy-Item web\index.html, web\styles.css build\
Copy-Item web\fonts -Destination build\fonts -Recurse
Copy-Item web\vendor -Destination build\vendor -Recurse

# Gerekmeyen derleme yan ürünleri
Remove-Item build\*.deps, build\*.map -ErrorAction SilentlyContinue

Write-Host "Arayuz hazir: $PSScriptRoot\build"
