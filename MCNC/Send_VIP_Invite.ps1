param(
    [string]$Name,
    [string]$Email,
    [string]$Note = "",
    [ValidateSet("home","mcnc","platform","options","roxy","forecaster")]
    [string]$Page = "home",
    [ValidateSet("RHYTHM","ADMIN")]
    [string]$Profile = "RHYTHM",
    [string]$Csv = "",
    [switch]$DryRun,
    [switch]$Force
)

$ScriptPath = Join-Path $PSScriptRoot "scripts\vip_invite_sender.cjs"
$NodeArgs = @($ScriptPath, "--profile", $Profile, "--page", $Page)

if ($Csv) {
    $NodeArgs += @("--csv", $Csv)
} else {
    if (-not $Email) {
        Write-Warning "Provide -Email (for a single invite) OR -Csv (for a batch list)."
        return
    }
    $NodeArgs += @("--to", $Email)
    if ($Name) { $NodeArgs += @("--name", $Name) }
    if ($Note) { $NodeArgs += @("--note", $Note) }
}

if ($DryRun) { $NodeArgs += "--dry-run" }
if ($Force)  { $NodeArgs += "--force" }

& node @NodeArgs