$ErrorActionPreference = 'Stop'
$exe = (Resolve-Path $args[0]).Path
if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) { throw "Launcher executable not found: $exe" }

$expectedTitle = 'VKxd Launcher — Python nativo'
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
    $deadline = (Get-Date).AddSeconds(45)
    $window = [IntPtr]::Zero
    do {
        Start-Sleep -Milliseconds 500
        $process.Refresh()
        if ($process.HasExited) {
            throw "Python launcher exited during startup with code $($process.ExitCode)."
        }
        $candidate = $process.MainWindowHandle
        if ($candidate -ne [IntPtr]::Zero) {
            $title = $process.MainWindowTitle
            if ($title -eq $expectedTitle) {
                $window = $candidate
                break
            }
            if ($title -like 'VKxd Launcher*') {
                throw "Launcher showed '$title' instead of the required main window '$expectedTitle'."
            }
        }
    } while ((Get-Date) -lt $deadline)

    if ($window -eq [IntPtr]::Zero) {
        throw "Launcher remained active but did not expose the expected main window '$expectedTitle' within 45 seconds."
    }

    $reply = [UIntPtr]::Zero
    $response = [WindowProbe]::SendMessageTimeout($window, 0, [UIntPtr]::Zero, [IntPtr]::Zero, 2, 2000, [ref]$reply)
    if ($response -eq [IntPtr]::Zero) { throw 'Launcher main window did not respond to WM_NULL within 2 seconds.' }
    Write-Host "PASS: $($process.ProcessName) has a responsive main window '$expectedTitle' (PID $($process.Id))."
}
finally {
    if ($null -ne $process -and -not $process.HasExited) {
        $null = $process.CloseMainWindow()
        if (-not $process.WaitForExit(5000)) { Stop-Process -Id $process.Id -Force }
    }
}
