[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string] $ExecutablePath,
    [int] $TimeoutSeconds = 45
)

$resolvedPath = (Resolve-Path -LiteralPath $ExecutablePath -ErrorAction Stop).Path
$process = $null
$startedAt = [DateTime]::UtcNow
$deadline = [DateTime]::UtcNow.AddSeconds($TimeoutSeconds)

function Write-StartupDiagnostics {
    $logPath = Join-Path $env:LOCALAPPDATA 'VKxd\Launcher\logs\launcher.log'
    if (Test-Path -LiteralPath $logPath) {
        Write-Host "--- Launcher diagnostic log: $logPath ---"
        Get-Content -LiteralPath $logPath -Tail 200 | Write-Host
    } else {
        Write-Host "Launcher diagnostic log not found at $logPath."
    }

    try {
        $events = Get-WinEvent -FilterHashtable @{ LogName = 'Application'; StartTime = $startedAt.AddSeconds(-2) } -MaxEvents 50 -ErrorAction Stop |
            Where-Object { $_.ProviderName -in @('.NET Runtime', 'Application Error', 'Windows Error Reporting') -or $_.Message -match 'VKxd\.Launcher' } |
            Select-Object -First 10 TimeCreated, ProviderName, Id, Message
        if ($events) {
            Write-Host '--- Relevant Windows Application events ---'
            $events | Format-List | Out-String | Write-Host
        }
    } catch {
        Write-Host "Could not read Windows Application events: $($_.Exception.Message)"
    }
}

try {
    $process = Start-Process -FilePath $resolvedPath -PassThru
    Write-Host "Started launcher process PID $($process.Id). Waiting up to $TimeoutSeconds seconds for a responsive main window."

    while ([DateTime]::UtcNow -lt $deadline) {
        $process.Refresh()
        if ($process.HasExited) {
            Write-Host "Launcher process exited with code $($process.ExitCode). Collecting startup diagnostics."
            Write-StartupDiagnostics
            throw "Launcher exited before presenting its main window (exit code $($process.ExitCode))."
        }

        if ($process.MainWindowHandle -ne [IntPtr]::Zero) {
            $title = $process.MainWindowTitle
            $responding = $process.Responding
            Write-Host "Observed window '$title'; Responding=$responding."
            if ($title -eq 'VKxd Launcher' -and $responding) {
                Write-Host 'Native launcher smoke test passed.'
                exit 0
            }
        }
        Start-Sleep -Milliseconds 500
    }

    Write-StartupDiagnostics
    throw "Timed out waiting for a responsive 'VKxd Launcher' window after $TimeoutSeconds seconds."
}
finally {
    if ($null -ne $process) {
        $process.Refresh()
        if (-not $process.HasExited) {
            Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
            Write-Host "Stopped smoke-test process PID $($process.Id)."
        }
    }
}
