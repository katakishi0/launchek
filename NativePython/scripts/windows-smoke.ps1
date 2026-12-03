$ErrorActionPreference = 'Stop'
$exe = (Resolve-Path $args[0]).Path
$expectedImageName = [IO.Path]::GetFileName($exe)
if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) { throw "Launcher executable not found: $exe" }

$expectedTitle = 'VKxd Launcher — Python nativo'
Add-Type @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public sealed class WindowRecord {
    public IntPtr Handle { get; set; }
    public int ProcessId { get; set; }
    public string Title { get; set; }
}

public static class WindowProbe {
    private delegate bool EnumWindowsCallback(IntPtr hWnd, IntPtr lParam);
    [DllImport("user32.dll")] private static extern bool EnumWindows(EnumWindowsCallback callback, IntPtr lParam);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] private static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int maxCount);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);
    [DllImport("user32.dll", SetLastError=true)]
    public static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint Msg, UIntPtr wParam, IntPtr lParam, uint flags, uint timeout, out UIntPtr result);

    public static WindowRecord[] VisibleWindows() {
        var windows = new List<WindowRecord>();
        EnumWindows(delegate(IntPtr hWnd, IntPtr lParam) {
            if (!IsWindowVisible(hWnd)) return true;
            uint processId;
            GetWindowThreadProcessId(hWnd, out processId);
            var title = new StringBuilder(2048);
            GetWindowText(hWnd, title, title.Capacity);
            windows.Add(new WindowRecord { Handle = hWnd, ProcessId = (int)processId, Title = title.ToString() });
            return true;
        }, IntPtr.Zero);
        return windows.ToArray();
    }
}
'@

$logRoot = Join-Path $env:TEMP ("vkxd-python-smoke-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $logRoot | Out-Null
$stdoutLog = Join-Path $logRoot 'stdout.log'
$stderrLog = Join-Path $logRoot 'stderr.log'
$env:QT_DEBUG_PLUGINS = '1'
$process = Start-Process -FilePath $exe -PassThru -RedirectStandardOutput $stdoutLog -RedirectStandardError $stderrLog
$ownedPids = [System.Collections.Generic.HashSet[int]]::new()
$null = $ownedPids.Add([int]$process.Id)
$window = [IntPtr]::Zero
$lastObserved = @()
try {
    $deadline = (Get-Date).AddSeconds(45)
    do {
        $process.Refresh()

        # PyInstaller --onefile can extract its GUI child under a temporary path, so the
        # image basename is also checked. Descendants remain scoped to this invocation.
        $processTable = @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue)
        $added = $true
        while ($added) {
            $added = $false
            foreach ($row in $processTable) {
                $pidValue = [int]$row.ProcessId
                $parentValue = [int]$row.ParentProcessId
                if ($ownedPids.Contains($parentValue) -and -not $ownedPids.Contains($pidValue) -and $row.ExecutablePath) {
                    $childPath = [IO.Path]::GetFullPath($row.ExecutablePath)
                    $sameExecutable = $childPath.Equals($exe, [StringComparison]::OrdinalIgnoreCase)
                    $sameImageName = [IO.Path]::GetFileName($childPath).Equals($expectedImageName, [StringComparison]::OrdinalIgnoreCase)
                    if ($sameExecutable -or $sameImageName) {
                        $null = $ownedPids.Add($pidValue)
                        $added = $true
                    }
                }
            }
        }

        $activePids = @($processTable | Where-Object { $ownedPids.Contains([int]$_.ProcessId) } | ForEach-Object { [int]$_.ProcessId })
        if ($activePids.Count -eq 0) {
            $process.Refresh()
            throw "Python launcher and its packaged child exited during startup (root exit code $($process.ExitCode))."
        }

        $lastObserved = @( [WindowProbe]::VisibleWindows() | Where-Object { $ownedPids.Contains([int]$_.ProcessId) } )
        foreach ($candidate in $lastObserved) {
            if ($candidate.Title -eq $expectedTitle) {
                $window = $candidate.Handle
                break
            }
            if ($candidate.Title -like 'VKxd Launcher*') {
                throw "Launcher showed '$($candidate.Title)' instead of the required main window '$expectedTitle'."
            }
        }
        if ($window -ne [IntPtr]::Zero) { break }
        Start-Sleep -Milliseconds 500
    } while ((Get-Date) -lt $deadline)

    if ($window -eq [IntPtr]::Zero) {
        $visibleSummary = if ($lastObserved.Count) { ($lastObserved | ForEach-Object { "PID $($_.ProcessId): '$($_.Title)'" }) -join '; ' } else { 'no visible top-level windows for this invocation' }
        $stderrTail = if (Test-Path $stderrLog) { (Get-Content $stderrLog -Tail 40 -ErrorAction SilentlyContinue) -join "`n" } else { '' }
        $stdoutTail = if (Test-Path $stdoutLog) { (Get-Content $stdoutLog -Tail 20 -ErrorAction SilentlyContinue) -join "`n" } else { '' }
        throw "Launcher remained active but did not expose the expected main window '$expectedTitle' within 45 seconds. Owned PIDs: $($ownedPids -join ', '). Observed: $visibleSummary. Qt stderr tail: $stderrTail. stdout tail: $stdoutTail"
    }

    $reply = [UIntPtr]::Zero
    $response = [WindowProbe]::SendMessageTimeout($window, 0, [UIntPtr]::Zero, [IntPtr]::Zero, 2, 2000, [ref]$reply)
    if ($response -eq [IntPtr]::Zero) { throw 'Launcher main window did not respond to WM_NULL within 2 seconds.' }
    Write-Host "PASS: responsive main window '$expectedTitle' (PID $($lastObserved | Where-Object { $_.Handle -eq $window } | Select-Object -First 1 -ExpandProperty ProcessId))."
}
finally {
    if ($window -ne [IntPtr]::Zero) {
        $reply = [UIntPtr]::Zero
        $null = [WindowProbe]::SendMessageTimeout($window, 0x0010, [UIntPtr]::Zero, [IntPtr]::Zero, 2, 2000, [ref]$reply)
    }
    foreach ($ownedPid in $ownedPids) {
        $ownedProcess = Get-Process -Id $ownedPid -ErrorAction SilentlyContinue
        if ($null -ne $ownedProcess) {
            if (-not $ownedProcess.WaitForExit(5000)) { Stop-Process -Id $ownedPid -Force -ErrorAction SilentlyContinue }
            $ownedProcess.Dispose()
        }
    }
    Remove-Item -LiteralPath $logRoot -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item Env:QT_DEBUG_PLUGINS -ErrorAction SilentlyContinue
}
