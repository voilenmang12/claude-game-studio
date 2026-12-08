# Start the Nhanh task tracker (project-task-tracking) and keep it running.
#   powershell -NoProfile -ExecutionPolicy Bypass -File start-tracker.ps1 -Dir <tracker repo> [-Port 5173]
#       Starts the tracker now if it does not answer: through the scheduled task "Nhanh tracker at logon" when it is
#       registered (studio-setup.sh --tracker-start), otherwise with Win32_Process.Create. Both start the server
#       outside the caller's process tree, so it outlives the Claude session or shell that asked for it.
#   ... -Serve
#       What the scheduled task runs: start the server and wait on it; when it dies, start it again. After repeated
#       quick crashes it exits 1, and Task Scheduler restarts the task. One server per data directory: when the port
#       already answers as nhanh-local, it does nothing.
#   ... -Register
#       Registers (or updates) the scheduled task for the current user: at sign-in, no time limit, restarted by Task
#       Scheduler when the supervisor fails. Used by studio-setup.sh --tracker-start.
param(
    [Parameter(Mandatory = $true)][string]$Dir,
    [int]$Port = 5173,
    [switch]$Serve,
    [switch]$Register
)
$ErrorActionPreference = 'Stop'
$TaskName = 'Nhanh tracker at logon'

$logDir = Join-Path $Dir '.local'
New-Item -Path $logDir -ItemType Directory -Force | Out-Null
$launchLog = Join-Path $logDir 'windows-logon.log'
$stdout = Join-Path $logDir 'windows-server.stdout.log'
$stderr = Join-Path $logDir 'windows-server.stderr.log'
function Write-LaunchLog($message) {
    Add-Content -LiteralPath $launchLog -Value ("{0:s} {1}" -f (Get-Date), $message)
}

function Test-Tracker {
    $health = $null
    try { $health = Invoke-RestMethod "http://127.0.0.1:$Port/api/health" -TimeoutSec 3 } catch { }
    if ($health.service -eq 'nhanh-local') { return $true }
    if ($health) { throw "Port $Port is served by something that is not the tracker." }
    return $false
}

function Wait-Tracker {
    for ($i = 0; $i -lt 30; $i++) {
        if (Test-Tracker) { return }
        Start-Sleep -Milliseconds 500
    }
    throw "The tracker did not answer on port $Port; see $stderr."
}

function Get-ServerPid {
    Get-Content -LiteralPath (Join-Path $logDir 'server.lock') -ErrorAction SilentlyContinue
}

try {
    if (!(Test-Path (Join-Path $Dir 'server\index.js'))) { throw "No tracker in $Dir." }
    $node = (Get-Command node.exe -CommandType Application).Source

    if ($Register) {
        $user = "$env:USERDOMAIN\$env:USERNAME"
        $arguments = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Dir `"$Dir`" -Port $Port -Serve"
        $action = New-ScheduledTaskAction -Execute (Join-Path $PSHOME 'powershell.exe') -Argument $arguments -WorkingDirectory $Dir
        $trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
        $settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 `
            -RestartInterval (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew
        $principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
        Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal `
            -Description 'Starts the Nhanh task tracker (project-task-tracking) and restarts it when it stops.' -Force | Out-Null
        Write-LaunchLog "Registered scheduled task '$TaskName'."
        exit 0
    }

    if ($Serve) {
        $quickCrashes = 0
        while ($true) {
            if (Test-Tracker) { Write-LaunchLog "Tracker already answers on port $Port; supervisor not needed."; exit 0 }
            $env:PORT = "$Port"
            $started = Get-Date
            $server = Start-Process -FilePath $node -ArgumentList 'server/index.js' -WorkingDirectory $Dir -WindowStyle Hidden -PassThru `
                -RedirectStandardOutput $stdout -RedirectStandardError $stderr
            $null = $server.Handle # keep the process handle, or ExitCode is empty after WaitForExit
            Write-LaunchLog "Supervisor started tracker (PID $($server.Id), port $Port)."
            $server.WaitForExit()
            $ranFor = [int]((Get-Date) - $started).TotalSeconds
            Write-LaunchLog "Tracker exited (PID $($server.Id), code $($server.ExitCode), after $ranFor s)."
            if ($ranFor -lt 30) { $quickCrashes++ } else { $quickCrashes = 0 }
            if ($quickCrashes -ge 5) { throw "Tracker crashed 5 times in a row; see $stderr." }
            Start-Sleep -Seconds 5
        }
    }

    if (Test-Tracker) { Write-LaunchLog "Tracker already answers on port $Port."; exit 0 }
    $task = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
    if ($task) {
        if ($task.State -eq 'Running') { Stop-ScheduledTask -TaskName $TaskName }
        Start-ScheduledTask -TaskName $TaskName
        Wait-Tracker
        Write-LaunchLog "Started tracker through the scheduled task (PID $(Get-ServerPid), port $Port)."
        exit 0
    }

    # No scheduled task: start it detached, without a supervisor.
    $command = "cmd.exe /d /c `"set PORT=$Port&& `"$node`" server\index.js 1>`"$stdout`" 2>`"$stderr`"`""
    $created = Invoke-CimMethod -ClassName Win32_Process -MethodName Create `
        -Arguments @{ CommandLine = $command; CurrentDirectory = $Dir }
    if ($created.ReturnValue -ne 0) { throw "Could not start the tracker (Win32_Process.Create returned $($created.ReturnValue))." }
    Wait-Tracker
    Write-LaunchLog "Started tracker (PID $(Get-ServerPid), port $Port)."
} catch {
    Write-LaunchLog $_.Exception.Message
    Write-Error $_.Exception.Message -ErrorAction Continue
    exit 1
}
