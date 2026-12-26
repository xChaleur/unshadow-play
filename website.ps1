# Updates only the website (the docs folder). It does not make a new version of the app.
$repo = 'xChaleur/unshadow-play'
$domain = 'unshadowplay.com'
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
$login = gh api user --jq .login
if ($login -ne 'xChaleur') { Stop-Here "You are signed in to GitHub as '$login', not xChaleur. Run: gh auth login" }
gh auth setup-git --hostname github.com

if (-not (Test-Path (Join-Path $work '.git'))) {
    gh repo clone $repo $work
    if ($LASTEXITCODE -ne 0) { Stop-Here 'Could not get the files from GitHub.' }
}
git -C $work fetch -q origin main
if ($LASTEXITCODE -ne 0) { Stop-Here 'Could not reach GitHub.' }
git -C $work reset -q --hard origin/main

robocopy.exe (Join-Path $PSScriptRoot 'docs') (Join-Path $work 'docs') /MIR /R:2 /W:1 /NJH /NJS /NDL /NFL /NP | Out-Null
if ($LASTEXITCODE -ge 8) { Stop-Here 'Some files could not be copied. Is OneDrive still syncing them?' }

$id = gh api user --jq .id
git -C $work config user.name $login
git -C $work config user.email "$id+$login@users.noreply.github.com"
git -C $work config core.autocrlf false
git -C $work config core.safecrlf false
git -C $work add -A docs
git -C $work diff --cached --quiet
if ($LASTEXITCODE -ne 0) {
    # [skip ci] keeps GitHub from building a new installer
    git -C $work commit -q -m 'Update the website [skip ci]'
    git -C $work push -q origin HEAD:main
    if ($LASTEXITCODE -ne 0) { Stop-Here 'The upload failed. Send over the lines above.' }
}
else { Write-Host 'The website files are already up to date.' }

gh api "repos/$repo/pages" 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
    gh api -X POST "repos/$repo/pages" -f 'source[branch]=main' -f 'source[path]=/docs' 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) { Stop-Here "Could not turn the website on. Do it at https://github.com/$repo/settings/pages" }
}
$now = gh api "repos/$repo/pages" --jq .cname
if ($now -ne $domain) { gh api -X PUT "repos/$repo/pages" -f "cname=$domain" 2>&1 | Out-Null }
gh api -X POST "repos/$repo/pages/builds" 2>&1 | Out-Null
gh repo edit $repo --homepage "https://$domain/" 2>&1 | Out-Null
Write-Host "Done. https://$domain/ shows the change in a minute or two." -ForegroundColor Green
