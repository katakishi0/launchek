[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string] $ExecutablePath,
    [int] $TimeoutSeconds = 45,
    [string] $ScreenshotPath = ''
)

$resolvedPath = (Resolve-Path -LiteralPath $ExecutablePath -ErrorAction Stop).Path
$process = $null
$startedAt = [DateTime]::UtcNow
$deadline = [DateTime]::UtcNow.AddSeconds($TimeoutSeconds)
Add-Type -AssemblyName UIAutomationClient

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
                try {
                    $root = [System.Windows.Automation.AutomationElement]::FromHandle($process.MainWindowHandle)
                    $condition = [System.Windows.Automation.PropertyCondition]::new(
                        [System.Windows.Automation.AutomationElement]::AutomationIdProperty,
                        'LauncherStartupStatus')
                    $marker = $root.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $condition)
                    $startupState = if ($null -ne $marker) { $marker.Current.HelpText } else { '' }
                    if ($startupState -eq 'VKxdLauncherStartupFailed') {
                        Write-StartupDiagnostics
                        throw 'Launcher displayed its main window but initialization failed.'
                    }
                    if ($startupState -eq 'VKxdLauncherStartupComplete') {
                        Write-Host 'Native launcher startup and UI Automation smoke test passed.'
                        if (-not [string]::IsNullOrWhiteSpace($ScreenshotPath)) {
                            try {
                                Add-Type -AssemblyName System.Drawing
                                Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class VKxdWindowCapture {
    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr handle, int command);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr handle);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr handle, out RECT rectangle);
}
'@
                                [VKxdWindowCapture]::ShowWindow($process.MainWindowHandle, 3) | Out-Null
                                [VKxdWindowCapture]::SetForegroundWindow($process.MainWindowHandle) | Out-Null
                                Start-Sleep -Milliseconds 500
                                $windowRect = [VKxdWindowCapture+RECT]::new()
                                if (-not [VKxdWindowCapture]::GetWindowRect($process.MainWindowHandle, [ref]$windowRect)) { throw 'Could not read the launcher window bounds.' }
                                $left = $windowRect.Left
                                $top = $windowRect.Top
                                $width = $windowRect.Right - $windowRect.Left
                                $height = $windowRect.Bottom - $windowRect.Top
                                if ($width -le 0 -or $height -le 0) { throw 'The launcher window has no capturable bounds.' }
                                $outputPath = [System.IO.Path]::GetFullPath($ScreenshotPath)
                                [System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($outputPath)) | Out-Null
                                $bitmap = [System.Drawing.Bitmap]::new($width, $height)
                                $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
                                try {
                                    $graphics.CopyFromScreen([System.Drawing.Point]::new($left, $top), [System.Drawing.Point]::Empty, [System.Drawing.Size]::new($width, $height))
                                    $bitmap.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
                                    Write-Host "Saved real WPF window screenshot to $outputPath."
                                } finally {
                                    $graphics.Dispose()
                                    $bitmap.Dispose()
                                }
                            } catch {
                                Write-Warning "Could not capture the optional WPF screenshot: $($_.Exception.Message)"
                            }
                        }
                        exit 0
                    }
                } catch {
                    if ($_.Exception.Message -match 'initialization failed') { throw }
                    Write-Host "Waiting for the launcher startup marker: $($_.Exception.Message)"
                }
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
