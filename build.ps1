# Builds UnShadow Play for normal use. Start it afterwards with RUN.cmd
param([string]$OutFolder, [string]$Version = '2.0.3')
$ErrorActionPreference = 'Stop'
$work = Join-Path $env:LOCALAPPDATA 'SegraOurs\build'
$out = if ($OutFolder) { $OutFolder } else { Join-Path $env:LOCALAPPDATA 'SegraOurs\app' }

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

if (-not (Test-DotnetSdk)) { exit 1 }
if (Get-Process Segra, 'UnShadow Play' -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($out, 'OrdinalIgnoreCase') }) {
    Write-Host 'UnShadow Play is running. Quit it from the tray, then open this again.' -ForegroundColor Yellow
    exit 1
}
if (-not (Copy-Source $work)) { exit 1 }

# Without Node the interface that came with the source is used as is.
if (-not (Test-Node)) { (Get-Item (Join-Path $work 'Resources\wwwroot\index.html')).LastWriteTime = Get-Date }

# A numbered build needs its own interface, because the number is built into it
if ($env:SEGRA_VERSION) { Remove-Item (Join-Path $work 'Resources\wwwroot\index.html') -ErrorAction SilentlyContinue }

Set-Location $work
dotnet publish Segra.csproj -c Release --self-contained -r win-x64 -f net10.0-windows10.0.19041.0 -p:Version=$Version -p:DebugType=none -o $out
if ($LASTEXITCODE -ne 0) {
    Write-Host 'Build failed. Copy the error lines above and send them over.' -ForegroundColor Red
    exit 1
}
# The exe only has to sit next to Segra.dll, so it can have our name
Move-Item (Join-Path $out 'Segra.exe') (Join-Path $out 'UnShadow Play.exe') -Force
# Under this name it only tells the running app to save a replay. Made for Stream Deck buttons.
Copy-Item (Join-Path $out 'UnShadow Play.exe') (Join-Path $out 'Save Replay.exe') -Force
if (-not $OutFolder) { Write-Host 'Done. Start it with RUN.cmd' -ForegroundColor Green }
