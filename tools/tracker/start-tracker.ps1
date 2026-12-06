# Start the Nhanh task tracker (project-task-tracking) if it is not already answering. Used at Windows sign-in and by
# studio-setup.sh --tracker-start. One server per data directory: when the port already answers as nhanh-local, do nothing.
#   powershell -NoProfile -ExecutionPolicy Bypass -File start-tracker.ps1 -Dir <tracker repo> [-Port 5173]
param(
    [Parameter(Mandatory = $true)][string]$Dir,
    [int]$Port = 5173
)
$ErrorActionPreference = 'Stop'

$logDir = Join-Path $Dir '.local'
New-Item -Path $logDir -ItemType Directory -Force | Out-Null
$launchLog = Join-Path $logDir 'windows-logon.log'
function Write-LaunchLog($message) {
    Add-Content -LiteralPath $launchLog -Value ("{0:s} {1}" -f (Get-Date), $message)
}

try {
    $health = $null
    try { $health = Invoke-RestMethod "http://127.0.0.1:$Port/api/health" -TimeoutSec 3 } catch { }
    if ($health.service -eq 'nhanh-local') { Write-LaunchLog "Tracker already answers on port $Port."; exit 0 }
    if ($health) { throw "Port $Port is served by something that is not the tracker." }
    if (!(Test-Path (Join-Path $Dir 'server\index.js'))) { throw "No tracker in $Dir." }

    $node = (Get-Command node.exe -CommandType Application).Source
    $stdout = Join-Path $logDir 'windows-server.stdout.log'
    $stderr = Join-Path $logDir 'windows-server.stderr.log'
    # Win32_Process.Create starts the server outside the caller's process tree: a server started with Start-Process
    # from a Claude session or studio-setup.sh is killed when that caller's process tree is cleaned up.
    $command = "cmd.exe /d /c `"set PORT=$Port&& `"$node`" server\index.js 1>`"$stdout`" 2>`"$stderr`"`""
    $created = Invoke-CimMethod -ClassName Win32_Process -MethodName Create `
        -Arguments @{ CommandLine = $command; CurrentDirectory = $Dir }
    if ($created.ReturnValue -ne 0) { throw "Could not start the tracker (Win32_Process.Create returned $($created.ReturnValue))." }

    $health = $null
    for ($i = 0; $i -lt 20 -and $health.service -ne 'nhanh-local'; $i++) {
        Start-Sleep -Milliseconds 500
        try { $health = Invoke-RestMethod "http://127.0.0.1:$Port/api/health" -TimeoutSec 2 } catch { }
    }
    if ($health.service -ne 'nhanh-local') { throw "The tracker did not answer on port $Port; see $stderr." }
    $serverPid = Get-Content -LiteralPath (Join-Path $logDir 'server.lock') -ErrorAction SilentlyContinue
    Write-LaunchLog "Started tracker (PID $serverPid, port $Port)."
} catch {
    Write-LaunchLog $_.Exception.Message
    Write-Error $_.Exception.Message -ErrorAction Continue
    exit 1
}
