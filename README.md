# VKxd Launcher

A native desktop launcher for Windows, implemented in Python with PySide6 Widgets. This branch keeps the launcher UI in Qt widgets and does not embed Electron, Chromium, HTML, or a WebView.

> **Windows validation:** workflow [47006144901](https://github.com/katakishi0/launchek/actions/runs/47006144901) for commit `bc79c4508218e3b2a407cecc34c4d516d26a5260` passed the Windows build, all 13 unit tests, and the strict real-window smoke (`VKxd Launcher — Python nativo` answered `WM_NULL`). Its artifact expires on 2027-01-02 at 00:48 UTC. This is a CI artifact, not a signed installer or permanent release.

## Current scope

- Brazilian Portuguese desktop UI with home, manually managed library, favorites, history, game profiles, release catalog, hardware information, and safety notes.
- The library starts empty. Users select executable files explicitly; removing a library record does not delete the game executable.
- Public release metadata lookup for GitHub and GitLab projects, with constrained HTTPS hosts and archive handling.
- Optional per-game `dxvk.conf` editor. The file is stored under launcher data and passed to DXVK through `DXVK_CONFIG_FILE` only for DXVK profiles; no game-directory config is overwritten and no layer is installed.
- Automatic-on-start and manual checks for public `native-python-beta.*` GitHub releases. The app links to real releases for manual download and never updates silently.
- Optional DXVK and VKD3D-Proton package operations are explicitly separate from game launching. Applying and restoring are separate, confirmed actions; the application validates the PE architecture, keeps per-game backups and hashes, and preserves files changed by another installer as conflicts.
- Hardware recommendations are heuristics, not compatibility, performance, stability, or Vulkan/ICD guarantees. VRAM is not invented. An integrated GPU is omitted only when a discrete GPU is recognized.

The DXVK/VKD3D-Proton and community-fork options are not claims of upstream Windows-game support. HUD, async, and cache preferences are profile metadata; they do not guarantee that a selected build honors them. DLL changes can violate a game's terms, trigger anti-cheat, break a game, or result in a ban. Review the game's rules and upstream documentation before applying anything.

## Build and test

Requirements: Windows x64, Python 3.12, and the dependencies in `NativePython/requirements.txt`.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r NativePython/requirements.txt
python -m unittest discover -s NativePython/tests -t NativePython -v
pyinstaller --noconfirm --clean --onefile --windowed --name vkxd-launcher-python --paths NativePython NativePython/launcher_entry.py
.\NativePython\scripts\windows-smoke.ps1 .\dist\vkxd-launcher-python.exe
```

The Windows Actions workflow runs the tests, builds the standalone executable, and requires the main window to answer a `WM_NULL` message under the expected title. Only a passing run uploads the executable artifact; configured artifact retention is 30 days. CI artifacts are not digitally signed.

See [NativePython/README.md](NativePython/README.md) for implementation details, safeguards, and the current validation checklist.
