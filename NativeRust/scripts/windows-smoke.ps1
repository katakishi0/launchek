$ErrorActionPreference = 'Stop'
$exe = (Resolve-Path $args[0]).Path
if (-not (Test-Path $exe -PathType Leaf)) { throw "Launcher executable not found: $exe" }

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
        if ($process.HasExited) { throw "Launcher exited during startup with code $($process.ExitCode)." }
        $window = $process.MainWindowHandle
        if ($window -ne [IntPtr]::Zero -and $process.MainWindowTitle -like 'VKxd Launcher*') { break }
    } while ((Get-Date) -lt $deadline)

    if ($window -eq [IntPtr]::Zero) { throw 'Launcher process remained active but did not expose a main window within 30 seconds.' }
    if ($process.MainWindowTitle -notlike 'VKxd Launcher*') { throw "Unexpected window title: $($process.MainWindowTitle)" }
    $reply = [UIntPtr]::Zero
    $response = [WindowProbe]::SendMessageTimeout($window, 0, [UIntPtr]::Zero, [IntPtr]::Zero, 2, 2000, [ref]$reply)
    if ($response -eq [IntPtr]::Zero) { throw 'Launcher main window did not respond to a WM_NULL probe within 2 seconds.' }
    Write-Host "PASS: $($process.ProcessName) has a responsive window '$($process.MainWindowTitle)' (PID $($process.Id))."
}
finally {
    if ($null -ne $process -and -not $process.HasExited) {
        $null = $process.CloseMainWindow()
        if (-not $process.WaitForExit(5000)) { Stop-Process -Id $process.Id -Force }
    }
}
