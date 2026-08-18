param(
  [Parameter(Mandatory = $true)]
  [string]$ConfigPath,
  [switch]$Remove
)

$ErrorActionPreference = "Stop"
$startupPath = [Environment]::GetFolderPath("Startup")
$linkPath = Join-Path $startupPath "Daily Log Feishu Bot.lnk"

if ($Remove) {
  if (Test-Path -LiteralPath $linkPath) { Remove-Item -LiteralPath $linkPath -Force }
  Write-Output "Removed: $linkPath"
  exit 0
}

$resolvedConfig = (Resolve-Path -LiteralPath $ConfigPath).Path
$nodePath = (Get-Command node.exe -ErrorAction Stop).Source
$botScript = Join-Path $PSScriptRoot "daily-log-bot.js"
$powerShellPath = "$env:WINDIR\System32\WindowsPowerShell\v1.0\powershell.exe"

$shell = New-Object -ComObject WScript.Shell
$link = $shell.CreateShortcut($linkPath)
$link.TargetPath = $powerShellPath
$link.Arguments = '-NoProfile -WindowStyle Hidden -Command "& ''' + $nodePath + ''' ''' + $botScript + ''' --config ''' + $resolvedConfig + '''"'
$link.WorkingDirectory = Split-Path -Parent $resolvedConfig
$link.WindowStyle = 7
$link.Description = "Feishu messages to Daily Log Base"
$link.Save()
Write-Output "Installed: $linkPath"
