$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'RHYTHM TRADING CO. - LIVE PORTAL DEPLOY'

$pubDir    = 'C:\Warlord_Inc\Warlord_WASP\MCNC\public'
$baseDir   = 'C:\Warlord_Inc\Warlord_WASP\MCNC\Data\Projects\Rhythm_Trading_Portal'
$envFile   = Join-Path $baseDir '.ftp.env'
$sourceDir = Join-Path $baseDir 'Web_And_Social\Namecheap_Public_Html'

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  RHYTHM TRADING CO. - AUTOMATED LIVE PORTAL DEPLOYMENT" -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Sync portal HTML pages and assets from MCNC\public -> Namecheap_Public_Html so nothing is ever out of date
$portalPages = @(
    'index.html',
    'Overview.html',
    'Rhythm_Trading_Platform.html',
    'Roxy_Algo.html',
    'Rhythm_AI.html',
    'Trading_AI_Tools.html',
    'About.html',
    'Philanthropy.html'
)

Write-Host "[1/3] Syncing latest portal files from MCNC\public -> Namecheap_Public_Html..." -ForegroundColor Cyan
foreach ($page in $portalPages) {
    $srcFile = Join-Path $pubDir $page
    if (Test-Path $srcFile) {
        Copy-Item -Path $srcFile -Destination (Join-Path $sourceDir $page) -Force
    }
}

$pubAssets = Join-Path $pubDir 'assets'
$ncAssets  = Join-Path $sourceDir 'assets'
if (Test-Path $pubAssets) {
    if (-not (Test-Path $ncAssets)) { New-Item -ItemType Directory -Path $ncAssets -Force | Out-Null }
    Copy-Item -Path "$pubAssets\*" -Destination $ncAssets -Recurse -Force
}

# 2. Validate .ftp.env credentials
Write-Host "[2/3] Checking .ftp.env credentials..." -ForegroundColor Cyan
if (-not (Test-Path $envFile)) {
    Write-Host "[ERROR] Missing $envFile - credentials not found." -ForegroundColor Red
    Read-Host "Press Enter to close"
    exit 1
}

$cfg = @{}
Get-Content $envFile | ForEach-Object {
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

function Ensure-FtpDir([string]$remotePath) {
    try {
        $req = New-FtpRequest -remotePath $remotePath -method ([System.Net.WebRequestMethods+Ftp]::MakeDirectory)
        $resp = $req.GetResponse()
        $resp.Close()
    } catch {
        # Directory already exists
    }
}

function Upload-FtpFile([string]$localFile, [string]$remoteFile) {
    $req = New-FtpRequest -remotePath $remoteFile -method ([System.Net.WebRequestMethods+Ftp]::UploadFile)
    $bytes = [System.IO.File]::ReadAllBytes($localFile)
    $req.ContentLength = $bytes.Length

    $stream = $req.GetRequestStream()
    $stream.Write($bytes, 0, $bytes.Length)
    $stream.Flush()
    $stream.Close()

    $resp = $req.GetResponse()
    $resp.Close()
}

# 3. Upload all staged files over FTPS to /rhythmtradingco.com
Write-Host "[3/3] Uploading files to ftp://$ftpHost$remoteDir ..." -ForegroundColor Cyan
Ensure-FtpDir "$remoteDir"
Ensure-FtpDir "$remoteDir/assets"

$files = Get-ChildItem -Path $sourceDir -Recurse -File
foreach ($f in $files) {
    $relPath = $f.FullName.Substring($sourceDir.Length).Replace('\', '/')
    $target  = "$remoteDir$relPath"
    Upload-FtpFile -localFile $f.FullName -remoteFile $target
    Write-Host "  -> Uploaded $relPath" -ForegroundColor Green
}

Write-Host ""
Write-Host "[COMPLETE] Live site updated at https://rhythmtradingco.com" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Cyan
Read-Host "Press Enter to close this window"