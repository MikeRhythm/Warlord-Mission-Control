$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'RHYTHM TRADING CO. - LIVE PORTAL DEPLOY'

$pubDir    = 'C:\Warlord_Inc\Warlord_WASP\MCNC\public'
$baseDir   = 'C:\Warlord_Inc\Warlord_WASP\MCNC\Data\Projects\Rhythm_Trading_Portal'
$envFile   = Join-Path $baseDir '.ftp.env'
$sourceDir = Join-Path $baseDir 'Web_And_Social\Namecheap_Public_Html'

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  RHYTHM TRADING CO. - AUTOMATED LIVE PORTAL DEPLOYMENT" -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Sync all portal pages, SEO files, Auth_Gate.js, and structured assets from MCNC\public -> Namecheap_Public_Html
$portalFiles = @(
    'index.html',
    'Overview.html',
    'Rhythm_Trading_Platform.html',
    'Roxy_Algo.html',
    'Forex_Forecaster.html',
    'Rhythm_Options.html',
    'Rhythm_Sports_Betting.html',
    'Rhythm_AI.html',
    'Trading_AI_Tools.html',
    'About.html',
    'Philanthropy.html',
    'portal.html',
    'invite.html',
    'Auth_Gate.js',
    'robots.txt',
    'sitemap.xml',
    'mcnc.html',
    'Us.jpeg'
)

Write-Host "[1/3] Syncing latest portal files from MCNC\public -> Namecheap_Public_Html..." -ForegroundColor Cyan
if (-not (Test-Path -LiteralPath $sourceDir)) {
    New-Item -ItemType Directory -Path $sourceDir -Force | Out-Null
}
foreach ($fileName in $portalFiles) {
    $srcFile = Join-Path $pubDir $fileName
    if (Test-Path -LiteralPath $srcFile) {
        Copy-Item -LiteralPath $srcFile -Destination (Join-Path $sourceDir $fileName) -Force
    }
}

$pubAssets = Join-Path $pubDir 'assets'
$ncAssets  = Join-Path $sourceDir 'assets'
if (Test-Path -LiteralPath $pubAssets) {
    $assetFileCount = @(Get-ChildItem -LiteralPath $pubAssets -Recurse -File -ErrorAction SilentlyContinue).Count
    if ($assetFileCount -gt 0) {
        if (Test-Path -LiteralPath $ncAssets) {
            Remove-Item -LiteralPath $ncAssets -Recurse -Force
        }
        New-Item -ItemType Directory -Path $ncAssets -Force | Out-Null
        Copy-Item -Path "$pubAssets\*" -Destination $ncAssets -Recurse -Force
        Write-Host "  [SYNC] Mirrored $assetFileCount asset file(s) with folder structure." -ForegroundColor Gray
    } else {
        Write-Host "  [WARN] MCNC\public\assets has 0 files - staging assets left untouched." -ForegroundColor Yellow
    }
}

# 2. Validate .ftp.env credentials
Write-Host "[2/3] Checking .ftp.env credentials..." -ForegroundColor Cyan
if (-not (Test-Path -LiteralPath $envFile)) {
    Write-Host "[ERROR] Missing $envFile - credentials not found." -ForegroundColor Red
    Read-Host "Press Enter to close"
    exit 1
}

$cfg = @{}
Get-Content -LiteralPath $envFile | ForEach-Object {
    if ($_ -match '^\s*([^#=]+?)\s*=\s*(.*)\s*$') {
        $cfg[$matches[1].Trim()] = $matches[2].Trim()
    }
}

$ftpHost   = $cfg['FTP_HOST']
$ftpUser   = $cfg['FTP_USER']
$ftpPass   = $cfg['FTP_PASS']
$remoteDir = $cfg['FTP_REMOTE_DIR'].TrimEnd('/')

if ([string]::IsNullOrWhiteSpace($ftpPass) -or $ftpPass -eq 'YOUR_CPANEL_PASSWORD') {
    Write-Host "[ERROR] .ftp.env password is empty or placeholder." -ForegroundColor Red
    Read-Host "Press Enter to close"
    exit 1
}

[System.Net.ServicePointManager]::ServerCertificateValidationCallback = { $true }
[System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12

function New-FtpRequest([string]$remotePath, [string]$method) {
    $cleanPath = '/' + $remotePath.TrimStart('/')
    $uri = [Uri]::new("ftp://${ftpHost}${cleanPath}")
    $req = [System.Net.FtpWebRequest]::Create($uri)
    $req.Method = $method
    $req.Credentials = [System.Net.NetworkCredential]::new($ftpUser, $ftpPass)
    $req.EnableSsl = $true
    $req.UsePassive = $true
    $req.UseBinary = $true
    $req.KeepAlive = $false
    return $req
}

function Ensure-FtpDirTree([string]$remoteDirPath, [System.Collections.Generic.HashSet[string]]$checkedDirs) {
    $clean = ($remoteDirPath -replace '\\', '/').Trim('/')
    if ([string]::IsNullOrWhiteSpace($clean)) { return }
    $segments = $clean -split '/'
    $current  = ''
    foreach ($seg in $segments) {
        if ([string]::IsNullOrWhiteSpace($seg)) { continue }
        $current = "$current/$seg"
        if ($checkedDirs.Contains($current)) { continue }
        try {
            $req  = New-FtpRequest -remotePath $current -method ([System.Net.WebRequestMethods+Ftp]::MakeDirectory)
            $resp = $req.GetResponse()
            $resp.Close()
            Write-Host "  [DIR+] $current" -ForegroundColor DarkCyan
        } catch [System.Net.WebException] {
            $ftpResp = $_.Exception.Response -as [System.Net.FtpWebResponse]
            if ($ftpResp) {
                $code = [int]$ftpResp.StatusCode
                $ftpResp.Close()
                # 550 / 521 indicates directory already exists on standard FTP servers
                if ($code -ne 550 -and $code -ne 521) {
                    throw
                }
            } else {
                throw
            }
        }
        [void]$checkedDirs.Add($current)
    }
}

function Upload-FtpFile([string]$localFile, [string]$remoteFile) {
    $req   = New-FtpRequest -remotePath $remoteFile -method ([System.Net.WebRequestMethods+Ftp]::UploadFile)
    $bytes = [System.IO.File]::ReadAllBytes($localFile)
    $req.ContentLength = $bytes.Length

    $stream = $req.GetRequestStream()
    $stream.Write($bytes, 0, $bytes.Length)
    $stream.Flush()
    $stream.Close()

    $resp = $req.GetResponse()
    $resp.Close()
}

# 3. Upload all staged files over FTPS to /rhythmtradingco.com (creating nested dirs as needed)
Write-Host "[3/3] Uploading files to ftp://$ftpHost$remoteDir ..." -ForegroundColor Cyan
$checkedDirs = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::Ordinal)
Ensure-FtpDirTree -remoteDirPath $remoteDir -checkedDirs $checkedDirs
Ensure-FtpDirTree -remoteDirPath "$remoteDir/assets" -checkedDirs $checkedDirs

$files = Get-ChildItem -LiteralPath $sourceDir -Recurse -File | Where-Object { $_.Name -notmatch '\.bak_' } | Sort-Object FullName
foreach ($f in $files) {
    $relPath = $f.FullName.Substring($sourceDir.Length).Replace('\', '/')
    $target  = "$remoteDir$relPath"
    $lastSlash = $target.LastIndexOf('/')
    if ($lastSlash -gt 0) {
        $parentRemote = $target.Substring(0, $lastSlash)
        Ensure-FtpDirTree -remoteDirPath $parentRemote -checkedDirs $checkedDirs
    }
    Upload-FtpFile -localFile $f.FullName -remoteFile $target
    Write-Host "  -> Uploaded $relPath" -ForegroundColor Green
}

Write-Host ""
Write-Host "[COMPLETE] Live site updated at https://rhythmtradingco.com" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Cyan
Read-Host "Press Enter to close this window"