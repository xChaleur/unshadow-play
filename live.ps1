# Runs our copy of Segra in live mode: edits in this folder show up in the running app.
$ErrorActionPreference = 'Stop'
$work = Join-Path $env:LOCALAPPDATA 'SegraOurs\live'
$frontend = Join-Path $work 'Frontend'
$port = 2882

# OneDrive should only hold the source, so builds happen in a local copy under AppData.
function Copy-Source([string]$to, [string[]]$alsoSkip = @()) {
    $skip = @('node_modules', 'bin', 'obj', 'publish', 'dist', '.git', '_backups') + $alsoSkip
    & robocopy.exe $PSScriptRoot $to /MIR /XD $skip /R:2 /W:1 /NJH /NJS /NDL /NFL /NP | Out-Null
    if ($LASTEXITCODE -ge 8) { Write-Host 'Some files could not be copied. Is OneDrive still syncing them?' -ForegroundColor Yellow; return $false }
    return $true
}

function Test-DotnetSdk {
    $sdks = @()
    if (Get-Command dotnet -ErrorAction SilentlyContinue) { $sdks = @(dotnet --list-sdks) }
    if ($sdks | Where-Object { $_ -match '^10\.' }) { return $true }
    Write-Host 'The .NET 10 SDK is missing. Install it with this command, then open this again:' -ForegroundColor Yellow
    Write-Host '  winget install Microsoft.DotNet.SDK.10'
    return $false
}

function Test-Node {
    if (Get-Command npm.cmd -ErrorAction SilentlyContinue) { return $true }
    return $false
}

function Test-Port {
    # Looks at every address, because Windows may use IPv4 or IPv6 for localhost.
    $listeners = [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
    return [bool]($listeners | Where-Object { $_.Port -eq $port })
}

function Stop-Tree($process) {
    if ($process -and -not $process.HasExited) { & taskkill.exe /PID $process.Id /T /F | Out-Null }
}

# Closing the window with the X skips the cleanup at the end, so clear what an earlier live session
# left behind. Only matches processes started from the live folder or by this script's own commands.
function Stop-Leftovers {
    $mine = [regex]::Escape($work) + '\\'
    $watch = '--non-interactive\s+--project\s+Segra\.csproj'
    $old = @(Get-CimInstance Win32_Process | Where-Object {
        $_.ProcessId -ne $PID -and (($_.ExecutablePath -match $mine) -or ($_.CommandLine -match $mine) -or ($_.CommandLine -match $watch))
    })
    if ($old.Count -eq 0) { return }

    Write-Host 'Closing what an earlier live session left running...' -ForegroundColor Cyan
    # The watcher goes first, otherwise it could start Segra again
    foreach ($process in ($old | Sort-Object { $_.CommandLine -notmatch $watch })) {
        Stop-Process -Id $process.ProcessId -Force -ErrorAction SilentlyContinue
    }
    for ($i = 0; $i -lt 20 -and (Test-Port); $i++) { Start-Sleep -Milliseconds 250 }
}

if (-not (Test-DotnetSdk)) { exit 1 }
if (-not (Test-Node)) {
    Write-Host 'Node is missing. Install it with this command, then open this again:' -ForegroundColor Yellow
    Write-Host '  winget install OpenJS.NodeJS.LTS'
    exit 1
}
Stop-Leftovers
if (Get-Process Segra, 'UnShadow Play' -ErrorAction SilentlyContinue) {
    Write-Host 'Segra or UnShadow Play is already running. Quit it from the tray, then open this again.' -ForegroundColor Yellow
    exit 1
}
if (Test-Port) {
    $owner = (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1).OwningProcess
    $name = if ($owner) { (Get-Process -Id $owner -ErrorAction SilentlyContinue).ProcessName } else { 'unknown' }
    Write-Host "Another program is using port $port ($name, process $owner). Close it, then open this again." -ForegroundColor Yellow
    exit 1
}

# The packaged interface is not used in live mode. It only has to exist and look newer than the
# source, otherwise every rebuild would also rebuild the interface. Leave it out of the copying.
$web = 'Resources\wwwroot'
$index = Join-Path $work "$web\index.html"
$skipWeb = @((Join-Path $PSScriptRoot $web), (Join-Path $work $web))
if (-not (Copy-Source $work $skipWeb)) { exit 1 }
if (-not (Test-Path $index)) {
    Copy-Item (Join-Path $PSScriptRoot $web) (Join-Path $work 'Resources') -Recurse -Force
}
(Get-Item $index).LastWriteTime = (Get-Date).AddYears(20)

if (-not (Test-Path (Join-Path $frontend 'node_modules\.package-lock.json'))) {
    Write-Host 'First run: getting the interface packages...' -ForegroundColor Cyan
    Push-Location $frontend
    & npm.cmd ci
    $code = $LASTEXITCODE
    Pop-Location
    if ($code -ne 0) { Write-Host 'That failed. Send over the error lines above.' -ForegroundColor Red; exit 1 }
}

$env:SEGRA_LIVE = '1'
$vite = $null
$app = $null
try {
    $vite = Start-Process cmd.exe -ArgumentList '/c', 'npm run dev -- --strictPort --host 127.0.0.1' -WorkingDirectory $frontend -NoNewWindow -PassThru
    $tries = 0
    while (-not (Test-Port)) {
        $tries++
        if ($vite.HasExited -or $tries -gt 60) { Write-Host 'The interface did not start. Send over the lines above.' -ForegroundColor Red; exit 1 }
        Start-Sleep -Milliseconds 500
    }

    $app = Start-Process dotnet -ArgumentList 'watch', '--non-interactive', '--project', 'Segra.csproj', 'run', '-f', 'net10.0-windows10.0.19041.0', '--no-launch-profile' -WorkingDirectory $work -NoNewWindow -PassThru
    Write-Host 'Live mode is on. Leave this window open. Press Ctrl+C to stop.' -ForegroundColor Green
    while (-not $app.HasExited) {
        Copy-Source $work $skipWeb | Out-Null
        Start-Sleep -Seconds 1
    }
}
finally {
    Stop-Tree $app
    Stop-Tree $vite
}
