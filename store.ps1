# Makes the package for the Microsoft Store. It does not send anything to Microsoft.
param([string]$Version)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue' # downloads are very slow with the progress bar
$root = Join-Path $env:LOCALAPPDATA 'SegraOurs\store'
$app = Join-Path $root 'app'
$sdk = Join-Path $root 'sdk'
$stage = Join-Path $root 'logos'
$packageName = 'Alingwa.UnShadowPlay'

function Stop-Here($text) { Write-Host $text -ForegroundColor Red; exit 1 }
function Step($text) { Write-Host $text -ForegroundColor Cyan }

if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
    Stop-Here 'Node is missing. Run this, then open STORE.cmd again:  winget install OpenJS.NodeJS.LTS'
}

# Same number as the newest version on GitHub, so both copies can be told apart from older ones
if (-not $Version) {
    try { $Version = (Invoke-RestMethod 'https://api.github.com/repos/xChaleur/unshadow-play/releases/latest').tag_name.TrimStart('v') }
    catch { Stop-Here 'Could not read the newest version from GitHub. Check your internet and try again.' }
    if ($Version -eq '1.0.1') { Stop-Here 'Run PUBLISH.cmd first. GitHub still has 1.0.1, which is older than these files.' }
}
if ($Version -notmatch '^[1-9]\d*\.\d+\.\d+$') { Stop-Here "'$Version' is not a version like 1.0.2" }

# The recorder the normal app already downloaded on this PC
$recorder = Join-Path $env:APPDATA 'Segra\obs.zip'
if (-not (Test-Path $recorder)) { Stop-Here 'Open UnShadow Play once on this PC first, so it has the recorder. Then open this again.' }

# A test install points at this folder, so it has to go before the folder does
Get-AppxPackage $packageName | Where-Object { $_.IsDevelopmentMode } | Remove-AppxPackage
foreach ($folder in $app, $stage) { if (Test-Path $folder) { Remove-Item $folder -Recurse -Force } }
New-Item $app, $stage -ItemType Directory -Force | Out-Null

Step "Building version $Version..."
$env:SEGRA_VERSION = $Version
$env:GITHUB_REPOSITORY = 'xChaleur/unshadow-play'
& (Join-Path $PSScriptRoot 'build.ps1') -OutFolder $app -Version $Version
if ($LASTEXITCODE -ne 0 -or -not (Test-Path (Join-Path $app 'UnShadow Play.exe'))) { exit 1 }

Step 'Adding the recorder...'
Expand-Archive $recorder $app -Force
if (-not (Test-Path (Join-Path $app 'obs.dll'))) { Stop-Here 'The recorder files are not complete.' }

# The recorder needs Microsoft's C++ files. The normal installer sets them up, a Store package has to bring them.
foreach ($name in 'msvcp140', 'msvcp140_1', 'msvcp140_2', 'msvcp140_atomic_wait', 'vcruntime140', 'vcruntime140_1', 'concrt140') {
    $file = Join-Path $env:SystemRoot "System32\$name.dll"
    if (-not (Test-Path $file)) { Stop-Here "$name.dll is missing. Run this, then open this again:  winget install Microsoft.VCRedist.2015+.x64" }
    Copy-Item $file $app -Force
}
Copy-Item (Join-Path $PSScriptRoot 'LICENSE.GPL2') (Join-Path $app 'LICENSE.txt') -Force
Copy-Item (Join-Path $PSScriptRoot 'store\THIRD-PARTY.txt') $app -Force

$manifest = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'store\AppxManifest.xml'))
$manifest = $manifest.Replace('Version="0.0.0.0"', "Version=`"$Version.0`"")
[IO.File]::WriteAllText((Join-Path $app 'AppxManifest.xml'), $manifest)
Copy-Item (Join-Path $PSScriptRoot 'store\Assets') $app -Recurse -Force
Copy-Item (Join-Path $PSScriptRoot 'store\Assets') $stage -Recurse -Force

# Microsoft's packing tools
if (-not (Test-Path $sdk)) {
    Step "Getting Microsoft's packing tools..."
    $zip = Join-Path $root 'sdk.zip'
    Invoke-WebRequest 'https://www.nuget.org/api/v2/package/Microsoft.Windows.SDK.BuildTools' -OutFile $zip -UseBasicParsing
    Expand-Archive $zip "$sdk.new" -Force
    Move-Item "$sdk.new" $sdk
    Remove-Item $zip
}
$makeappx = Get-ChildItem $sdk -Recurse -Filter makeappx.exe | Where-Object { $_.Directory.Name -eq 'x64' } | Select-Object -First 1
$makepri = Get-ChildItem $sdk -Recurse -Filter makepri.exe | Where-Object { $_.Directory.Name -eq 'x64' } | Select-Object -First 1
if (-not $makeappx -or -not $makepri) { Stop-Here "The packing tools are not complete. Delete $sdk and open this again." }

Step 'Packing...'
$ErrorActionPreference = 'Continue'
$config = Join-Path $root 'priconfig.xml'
& $makepri.FullName createconfig /cf $config /dq en-US /o | Out-Null
# Keep every logo size in this one package instead of splitting them up
[xml]$xml = Get-Content $config
$split = $xml.SelectSingleNode('//packaging')
if ($split) { $split.ParentNode.RemoveChild($split) | Out-Null; $xml.Save($config) }
$lines = & $makepri.FullName new /pr $stage /cf $config /mn (Join-Path $app 'AppxManifest.xml') /of (Join-Path $app 'resources.pri') /o
if ($LASTEXITCODE -ne 0) { $lines | Select-Object -Last 15; Stop-Here 'The logos could not be packed. Send over the lines above.' }

$package = Join-Path $root "UnShadowPlay_$Version.0_x64.msix"
$lines = & $makeappx.FullName pack /d $app /p $package /o
if ($LASTEXITCODE -ne 0) { $lines | Select-Object -Last 15; Stop-Here 'The package could not be made. Send over the lines above.' }
Write-Host "Done: $package" -ForegroundColor Green

Write-Host ''
if ((Read-Host 'Install it on this PC to try it? (y/n)') -eq 'y') {
    if (Get-Process Segra, 'UnShadow Play' -ErrorAction SilentlyContinue) {
        Read-Host 'UnShadow Play is running. Quit it from the icon by the clock, then press Enter' | Out-Null
    }
    try {
        Add-AppxPackage -Register (Join-Path $app 'AppxManifest.xml') -ErrorAction Stop
        Write-Host 'Installed. Open UnShadowPlay from the Start menu.' -ForegroundColor Green
        Write-Host 'To remove it, right-click it in the Start menu and choose Uninstall.'
    }
    catch {
        Write-Host $_.Exception.Message
        Write-Host 'If it mentions a developer license, turn on Developer Mode in Windows Settings, then open this again.' -ForegroundColor Yellow
    }
}
Start-Process explorer.exe "/select,`"$package`""
