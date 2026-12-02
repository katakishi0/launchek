$ErrorActionPreference = 'Stop'
$exe = (Resolve-Path $args[0]).Path
if (-not (Test-Path $exe -PathType Leaf)) { throw "Launcher executable not found: $exe" }

$expectedTitle = 'VKxd Launcher — Rust nativo'
$startupLogRoot = Join-Path $env:LOCALAPPDATA 'VKxd\LauncherRust'

function Write-StartupDiagnostics {
    $logs = @()
    if (Test-Path -LiteralPath $startupLogRoot) {
        $logs = @(Get-ChildItem -LiteralPath $startupLogRoot -Filter 'launcher.log' -File -Recurse -ErrorAction SilentlyContinue)
    }
    if ($logs.Count -gt 0) {
        foreach ($log in $logs) {
            Write-Host "--- Launcher startup log: $($log.FullName) ---"
            Get-Content -LiteralPath $log.FullName -Tail 100 | Write-Host
        }
    } else {
        Write-Host "Launcher startup log not found under $startupLogRoot."
    }
}

Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class WindowProbe {
    [DllImport("user32.dll", SetLastError=true)]
    public static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint Msg, UIntPtr wParam, IntPtr lParam, uint flags, uint timeout, out UIntPtr result);
}
'@

$process = Start-Process -FilePath $exe -PassThru
try {
    $deadline = (Get-Date).AddSeconds(30)
    $window = [IntPtr]::Zero
    do {
        Start-Sleep -Milliseconds 500
        $process.Refresh()
        if ($process.HasExited) {
            Write-StartupDiagnostics
            throw "Launcher exited during startup with code $($process.ExitCode)."
        }

        $candidate = $process.MainWindowHandle
        if ($candidate -ne [IntPtr]::Zero) {
            $title = $process.MainWindowTitle
            if ($title -eq $expectedTitle) {
                $window = $candidate
                break
            }
            if ($title -like 'VKxd Launcher*') {
                Write-StartupDiagnostics
                throw "Launcher showed '$title' instead of the main window '$expectedTitle'."
            }
        }
    } while ((Get-Date) -lt $deadline)

    if ($window -eq [IntPtr]::Zero) {
        Write-StartupDiagnostics
        throw "Launcher process remained active but did not expose the expected main window '$expectedTitle' within 30 seconds."
    }

    $reply = [UIntPtr]::Zero
    $response = [WindowProbe]::SendMessageTimeout($window, 0, [UIntPtr]::Zero, [IntPtr]::Zero, 2, 2000, [ref]$reply)
    if ($response -eq [IntPtr]::Zero) { throw 'Launcher main window did not respond to a WM_NULL probe within 2 seconds.' }
    Write-Host "PASS: $($process.ProcessName) has a responsive main window '$expectedTitle' (PID $($process.Id))."
}
finally {
    if ($null -ne $process -and -not $process.HasExited) {
        $null = $process.CloseMainWindow()
        if (-not $process.WaitForExit(5000)) { Stop-Process -Id $process.Id -Force }
    }
}
