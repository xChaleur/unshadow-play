# Shows how often each version was downloaded. GitHub counts this for public pages, no sign-in needed.
param([string]$Repo = 'xChaleur/unshadow-play')
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$releases = @()
try {
    for ($page = 1; $page -le 10; $page++) {
        # Assigned first: Windows PowerShell hands a JSON list on as one item otherwise
        $batch = Invoke-RestMethod "https://api.github.com/repos/$Repo/releases?per_page=100&page=$page" -Headers @{ 'User-Agent' = 'UnShadowPlay' }
        $releases += @($batch | ForEach-Object { $_ })
        if (@($batch).Count -lt 100) { break }
    }
}
catch {
    Write-Host "Could not read the numbers. Is https://github.com/$Repo published?" -ForegroundColor Yellow
    Write-Host $_.Exception.Message
    exit 1
}
if ($releases.Count -eq 0) { Write-Host 'No version is published yet.' -ForegroundColor Yellow; exit 0 }

function Get-Count($release, $pattern) {
    [int]($release.assets | Where-Object { $_.name -like $pattern } | Measure-Object -Property download_count -Sum).Sum
}

$rows = foreach ($release in $releases) {
    [pscustomobject]@{
        Version  = $release.tag_name.TrimStart('v')
        Released = ([datetime]$release.published_at).ToLocalTime().ToString('MMM d, yyyy')
        Installs = Get-Count $release '*Setup.exe'
        Updates  = Get-Count $release '*.nupkg'
    }
}
Write-Host (($rows | Format-Table -AutoSize | Out-String -Width 100).TrimEnd() + "`n")
Write-Host "Installer downloads in total: $(($rows | Measure-Object Installs -Sum).Sum)" -ForegroundColor Green
Write-Host 'Installs = the installer was downloaded. Updates = an installed app got that version.'
