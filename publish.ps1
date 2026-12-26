# Puts UnShadow Play on GitHub. GitHub then builds the installer and gives you one link to share.
# Run it again after changes: everyone who installed it gets the update.
$owner = 'xChaleur'
$repoName = 'unshadow-play'
$work = Join-Path $env:LOCALAPPDATA 'SegraOurs\github'

function Stop-Here($text) { Write-Host $text -ForegroundColor Red; exit 1 }

function Update-Path {
    $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}

# Git and GitHub's own command line tool do the uploading
foreach ($tool in @(@('git', 'Git.Git'), @('gh', 'GitHub.cli'))) {
    if (Get-Command $tool[0] -ErrorAction SilentlyContinue) { continue }
    Write-Host "Installing $($tool[1])..." -ForegroundColor Cyan
    winget install --id $tool[1] -e --source winget --accept-source-agreements --accept-package-agreements
    Update-Path
    if (-not (Get-Command $tool[0] -ErrorAction SilentlyContinue)) { Stop-Here "$($tool[1]) did not install. Send over the lines above." }
}

$status = (gh auth status --hostname github.com 2>&1 | Out-String)
if ($LASTEXITCODE -ne 0) {
    Write-Host 'Sign in to GitHub. Your browser asks for the code shown below.' -ForegroundColor Cyan
    gh auth login --hostname github.com --git-protocol https --web --scopes workflow
    if ($LASTEXITCODE -ne 0) { Stop-Here 'Signing in did not work.' }
}
elseif ($status -notmatch 'workflow') {
    Write-Host 'GitHub needs one more permission, to build the installer.' -ForegroundColor Cyan
    gh auth refresh --hostname github.com --scopes workflow
    if ($LASTEXITCODE -ne 0) { Stop-Here 'That did not work.' }
}
gh auth setup-git --hostname github.com

$login = gh api user --jq .login
$id = gh api user --jq .id
if (-not $login -or -not $id) { Stop-Here 'Could not read your GitHub account.' }
if ($login -ne $owner) {
    Write-Host "You are signed in to GitHub as $login, not $owner." -ForegroundColor Yellow
    Write-Host "Run this, then open this again:  gh auth logout --user $login"
    exit 1
}
$repo = "$owner/$repoName"

gh repo view $repo --json name 2>&1 | Out-Null
$exists = $LASTEXITCODE -eq 0
if (-not $exists) {
    Write-Host ''
    Write-Host "This makes a PUBLIC page at https://github.com/$repo" -ForegroundColor Yellow
    Write-Host 'Anyone can see it and download the app. Your clips and settings are not included.'
    if ((Read-Host 'Continue? (y/n)') -ne 'y') { exit 0 }
}

if (-not (Test-Path (Join-Path $work '.git'))) {
    if ($exists) { gh repo clone $repo $work } else { git init -q -b main $work }
    if ($LASTEXITCODE -ne 0) { Stop-Here 'Could not prepare the upload folder.' }
}
if ($exists) {
    # Start from what is on GitHub, which may have edits made on the website
    git -C $work fetch -q origin main
    if ($LASTEXITCODE -ne 0) { Stop-Here 'Could not reach GitHub.' }
    git -C $work reset -q --hard origin/main
}

# Segra's own release files, and what only matters on this PC, stay out
$skipFolders = @('node_modules', 'bin', 'obj', 'publish', 'output', 'dist', '.git', '_backups', '.signpath', 'packaging', '.husky', 'Obs', 'wwwroot')
$skipFiles = @('create-prerelease.yml', 'create-release.yml', 'next-prerelease-version.ps1', 'wait-signpath.ps1', 'OUR-CHANGES.patch', 'SHARE.cmd', 'share.ps1', 'FRIEND-README.txt', 'build-flatpak.sh', 'build-local.sh', 'CONTRIBUTING.md')
# The menu card is edited on GitHub once it is there
if (Test-Path (Join-Path $work 'promo.json')) { $skipFiles += 'promo.json' }
robocopy.exe $PSScriptRoot $work /MIR /XD $skipFolders /XF $skipFiles /R:2 /W:1 /NJH /NJS /NDL /NFL /NP | Out-Null
if ($LASTEXITCODE -ge 8) { Stop-Here 'Some files could not be copied. Is OneDrive still syncing them?' }

Set-Location $work
# GitHub's no-reply address keeps your real email out of the public history
git config user.name $login
git config user.email "$id+$login@users.noreply.github.com"
git config core.autocrlf false
git config core.safecrlf false
git add -A
git diff --cached --quiet
$changed = $LASTEXITCODE -ne 0
if ($changed) {
    $note = 'First release'
    if ($exists) {
        $note = Read-Host 'What changed? (shown to everyone who gets the update)'
        if (-not $note) { $note = 'Small fixes' }
    }
    $noteFile = Join-Path $env:TEMP 'unshadow-note.txt'
    [IO.File]::WriteAllText($noteFile, $note)
    git commit -q -F $noteFile
    if ($LASTEXITCODE -ne 0) { Stop-Here 'Could not save the changes.' }
}

Write-Host 'Uploading...' -ForegroundColor Cyan
if ($exists) { git push -u origin main }
else { gh repo create $repoName --public --source . --remote origin --push --description 'Saves the last 30 seconds of your game with one key' }
if ($LASTEXITCODE -ne 0) { Stop-Here 'The upload failed. Send over the lines above.' }

# The website in the docs folder. GitHub hosts it for free and updates it after every upload.
$site = 'https://unshadowplay.com/'
gh api "repos/$repo/pages" 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
    gh api -X POST "repos/$repo/pages" -f 'source[branch]=main' -f 'source[path]=/docs' 2>&1 | Out-Null
    if ($LASTEXITCODE -eq 0) { gh repo edit $repo --homepage $site 2>&1 | Out-Null }
}
if ($LASTEXITCODE -eq 0) { Write-Host "Your website: $site  (the first time, give it a few minutes)" -ForegroundColor Green }
else { Write-Host "The website could not be turned on. Do it at https://github.com/$repo/settings/pages - branch main, folder /docs." -ForegroundColor Yellow }

$commit = git rev-parse HEAD
$link = "https://github.com/$repo/releases/latest/download/UnShadowPlay-win-Setup.exe"
if ($changed) {
    Write-Host 'GitHub is building the installer. You can close this window, it keeps going without it.' -ForegroundColor Cyan
    Write-Host "Watch it here: https://github.com/$repo/actions"
}

$run = $null
$tries = if ($changed) { 24 } else { 1 }
for ($i = 0; $i -lt $tries -and -not $run; $i++) {
    Start-Sleep -Seconds 5
    $run = gh run list --repo $repo --workflow release.yml --commit $commit --limit 1 --json databaseId --jq '.[].databaseId'
}
if (-not $run -and -not $changed) {
    Write-Host 'Nothing changed since the last version, so there is nothing to publish.' -ForegroundColor Yellow
    exit 0
}
if (-not $run) { Stop-Here 'The build did not start. Look at the page above.' }

while ((gh run view $run --repo $repo --json status --jq .status) -ne 'completed') {
    Write-Host '.' -NoNewline
    Start-Sleep -Seconds 15
}
Write-Host ''
if ((gh run view $run --repo $repo --json conclusion --jq .conclusion) -ne 'success') {
    gh run view $run --repo $repo --log-failed | Select-Object -Last 40
    Stop-Here 'The build failed. Send over the lines above.'
}

Set-Clipboard $link
Write-Host 'Done. Send your friend this link (already copied):' -ForegroundColor Green
Write-Host "  $link"
