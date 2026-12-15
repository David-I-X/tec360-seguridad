[CmdletBinding()]
param(
    [string]$AvdName = "",
    [switch]$SkipInstall = $false,
    [switch]$StartArtemisUi = $false
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$ApkPath = Join-Path $RepoRoot "frontend\public\app\tec360-seguridad-latest.apk"
$ArtemisDir = Join-Path $RepoRoot "tools\artemis"
$SdkDir = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA "Android\Sdk" }

# Añadir rutas locales de Android CLI, platform-tools y emulator a la sesión
$ExtraPaths = @(
    (Join-Path $env:USERPROFILE "AppData\AndroidCLI"),
    (Join-Path $SdkDir "platform-tools"),
    (Join-Path $SdkDir "emulator"),
    (Join-Path $SdkDir "cmdline-tools\latest\bin")
) | Where-Object { Test-Path $_ }

if ($ExtraPaths.Count -gt 0) {
    $env:Path = ($ExtraPaths -join ";") + ";" + $env:Path
}
$env:ANDROID_HOME = $SdkDir
$env:ANDROID_SDK_ROOT = $SdkDir
if (-not $env:AEMU_NO_TRAMPOLINE) {
    $env:AEMU_NO_TRAMPOLINE = "1"
}
foreach ($proxyBypassVar in @("NO_PROXY", "no_proxy")) {
    $curVal = [Environment]::GetEnvironmentVariable($proxyBypassVar)
    if ([string]::IsNullOrWhiteSpace($curVal)) {
        [Environment]::SetEnvironmentVariable($proxyBypassVar, "localhost,127.0.0.1,::1")
    } elseif ($curVal -notmatch "127\.0\.0\.1") {
        [Environment]::SetEnvironmentVariable($proxyBypassVar, "$curVal,localhost,127.0.0.1,::1")
    }
}

function Resolve-AndroidCli {
    foreach ($name in @("android-cli.exe", "android.exe")) {
        $cmd = Get-Command $name -ErrorAction SilentlyContinue
        if ($cmd) { return $cmd.Source }
    }
    return $null
}

$AndroidCli = Resolve-AndroidCli
$AdbCmd = Get-Command "adb" -ErrorAction SilentlyContinue
if (-not $AdbCmd) {
    throw "No se encontró adb. Verifica que platform-tools esté instalado en '$SdkDir\platform-tools'."
}

Write-Host "=== Estado inicial de dispositivos ADB ===" -ForegroundColor Cyan
$devicesRaw = & $AdbCmd.Source devices
$onlineDevice = ($devicesRaw | Select-String -Pattern "^(\S+)\s+device$" | ForEach-Object { $_.Matches[0].Groups[1].Value } | Select-Object -First 1)

if (-not $onlineDevice) {
    if (-not $AndroidCli) {
        throw "No hay dispositivo conectado y tampoco se encontró android-cli.exe / android.exe."
    }
    if (-not $AvdName) {
        $avds = & $AndroidCli emulator list 2>$null | Where-Object { -not [string]::IsNullOrWhiteSpace($_) }
        $AvdName = ($avds | Select-Object -First 1)
    }
    if (-not $AvdName) {
        throw "No hay ningún emulador AVD creado. Ejecuta 'android-cli.exe emulator create medium_phone' o usa Android Device Hub."
    }
    Write-Host "Iniciando emulador '$AvdName'..." -ForegroundColor Yellow
    & $AndroidCli emulator start $AvdName
    if ($LASTEXITCODE -ne 0) {
        throw "Falló al iniciar el emulador '$AvdName'."
    }
    $devicesRaw = & $AdbCmd.Source devices
    $onlineDevice = ($devicesRaw | Select-String -Pattern "^(\S+)\s+device$" | ForEach-Object { $_.Matches[0].Groups[1].Value } | Select-Object -First 1)
}

if (-not $onlineDevice) {
    throw "El emulador arrancó pero no aparece en estado 'device' en adb devices."
}

Write-Host "Dispositivo activo: $onlineDevice" -ForegroundColor Green

# Esperar boot completo del sistema operativo Android
for ($i = 0; $i -lt 30; $i++) {
    $boot = (& $AdbCmd.Source -s $onlineDevice shell getprop sys.boot_completed 2>$null).Trim()
    if ($boot -eq "1") { break }
    Start-Sleep -Seconds 2
}

if (-not $SkipInstall) {
    if (-not (Test-Path $ApkPath)) {
        throw "No se encontró el APK en '$ApkPath'."
    }
    Write-Host "Instalando APK de ORVA ($ApkPath)..." -ForegroundColor Cyan
    & $AdbCmd.Source -s $onlineDevice install -r -g $ApkPath
    if ($LASTEXITCODE -ne 0) {
        throw "Falló adb install para '$ApkPath'."
    }
}

Write-Host "Abriendo app ORVA (com.tec360.seguridad)..." -ForegroundColor Cyan
& $AdbCmd.Source -s $onlineDevice shell monkey -p com.tec360.seguridad -c android.intent.category.LAUNCHER 1 | Out-Null

Write-Host ""
Write-Host "Comandos útiles para diagnosticar:" -ForegroundColor Yellow
Write-Host "  1) Logs en vivo:  adb -s $onlineDevice logcat *:W ReactNativeJS:V FirebaseAuth:V"
Write-Host "  2) UI JSON:       android-cli.exe layout --device $onlineDevice --pretty"
Write-Host "  3) ARTEMIS UI:    cd `"$ArtemisDir`"; .\.venv\Scripts\artemis.exe ui --open"

if ($StartArtemisUi) {
    $artemisExe = Join-Path $ArtemisDir ".venv\Scripts\artemis.exe"
    if (-not (Test-Path $artemisExe)) {
        throw "No se encontró ARTEMIS en '$artemisExe'."
    }
    Push-Location $ArtemisDir
    try {
        & $artemisExe ui --open
    } finally {
        Pop-Location
    }
}
