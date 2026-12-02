[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string] $ExecutablePath,
    [int] $TimeoutSeconds = 45
)

$resolvedPath = (Resolve-Path -LiteralPath $ExecutablePath -ErrorAction Stop).Path
$process = $null
$deadline = [DateTime]::UtcNow.AddSeconds($TimeoutSeconds)

try {
    $process = Start-Process -FilePath $resolvedPath -PassThru
    Write-Host "Started launcher process PID $($process.Id). Waiting up to $TimeoutSeconds seconds for a responsive main window."

    while ([DateTime]::UtcNow -lt $deadline) {
        $process.Refresh()
        if ($process.HasExited) {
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
