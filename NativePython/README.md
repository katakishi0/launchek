# VKxd Launcher — Native Python

The `native-python` branch contains a Windows desktop launcher implemented with Python 3.12 and PySide6 Qt Widgets. The interface is built from Qt widgets and custom painting; it does not use Electron, Chromium, HTML, or a WebView. All visible labels use plain-text rendering so release metadata and file paths cannot be interpreted as Qt rich text.

## Features

- Brazilian Portuguese UI with home, library, favorites, history, per-game profiles, release catalog, hardware information, and help/safety notes.
- Empty-by-default library with explicit executable selection. Removing a game record only removes the launcher entry; it does not delete the executable.
- Local JSON state, favorites, launch history, and profile metadata.
- Release metadata lookup from public GitHub/GitLab repositories. HTTPS URLs and redirects are restricted to the allowlist; downloads and archive contents have explicit byte, entry-count, and decompression limits.
- Optional per-game `dxvk.conf` editor. User-authored text is stored under launcher data and passed to DXVK through `DXVK_CONFIG_FILE` only for a DXVK game; the launcher never writes the file into the game directory or installs DXVK.
- Automatic startup and manual checks for public `native-python-beta.*` GitHub releases. The app links to the official release page for manual downloads and never installs updates automatically.
- Optional package application/restoration for DXVK and VKD3D-Proton. The executable's PE architecture is checked before download; DLL names are allowlisted per layer; an available published SHA-256 is verified; original files are backed up; the installed file hashes are tracked; and restoration preserves files that changed after installation.
- Hardware display avoids inventing VRAM and omits integrated graphics only when a discrete adapter is recognized. Codename identification is deliberately limited. Recommendations are heuristics, not hardware compatibility checks.

## Safety and limitations

Applying a DLL package modifies a game directory. Applying and restoring are separate actions, each requiring user confirmation. Such changes may break a game, violate its terms, trigger anti-cheat, or cause a ban. Review the game's rules and the package's upstream documentation first. The launcher does not modify or distribute drivers, spoof Vulkan versions, bypass signatures, DRM, anti-cheat, or compatibility controls.

DXVK, VKD3D-Proton, and listed community forks have specific upstream scopes; listing a release does not imply upstream support for Windows-local game-folder injection. HUD, async, and cache controls are per-game preferences/metadata and do not guarantee a selected build honors them. The application does not promise Vulkan/ICD functionality, performance, stability, or compatibility.

## Development and build

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r NativePython/requirements.txt
python -m unittest discover -s NativePython/tests -t NativePython -v
pyinstaller --noconfirm --clean --onefile --windowed --name vkxd-launcher-python --paths NativePython NativePython/launcher_entry.py
.\NativePython\scripts\windows-smoke.ps1 .\dist\vkxd-launcher-python.exe
```

The Windows workflow runs on Windows x64, runs the unit suite, builds a one-file executable, and runs a strict smoke check that requires the real window title `VKxd Launcher — Python nativo` and a successful `WM_NULL` response. A startup error dialog does not pass. A workflow artifact is uploaded only after all gates pass and is retained for 30 days; CI artifacts are not signed installers or permanent releases.

## Validation status

Windows run [47006144901](https://github.com/katakishi0/launchek/actions/runs/47006144901) validated code commit `bc79c4508218e3b2a407cecc34c4d516d26a5260`: build and 13 unit tests passed, and the strict smoke reported `PASS: responsive main window 'VKxd Launcher — Python nativo' (PID 1204)` after a successful `WM_NULL` probe.

The uploaded artifact is `VKxd-Launcher-Native-Python-Windows-x64-bc79c4508218e3b2a407cecc34c4d516d26a5260` (41,489,356 bytes), retained until 2027-01-02 00:48:29 UTC. This is a workflow artifact, not a signed installer or permanent release. The local offscreen GUI check is additional development evidence, not the Windows smoke test.
