# VKxd Launcher — Native Python TODO

Checklist for the `native-python` branch. Implementation checks and the Windows GUI smoke are tracked separately.

- [x] **Native desktop shell:** PySide6 Qt Widgets; no embedded Electron, Chromium, HTML, or WebView UI.
- [x] **Brazilian Portuguese UI:** home, manual library, favorites, history, game profiles, release catalog, hardware, and safety notes.
- [x] **Manual library and local state:** empty by default, explicit executable selection, persistent records, and non-destructive library removal.
- [x] **Hardware reporting:** conservative vendor/codename handling, no invented VRAM, and conditional omission of recognized integrated graphics.
- [x] **Release metadata and package safeguards:** public GitHub/GitLab metadata, constrained HTTPS, bounded downloads/extraction, PE architecture checks, DLL allowlist, backup, hashes, and conflict-preserving restore.
- [x] **Warnings and preferences scope:** explain anti-cheat, game terms, ban risk, upstream limits, and non-guaranteed HUD/async/cache preferences.
- [x] **Windows workflow and strict smoke implementation:** exact main-window title and `WM_NULL` response; error dialog is a failure.
- [x] **Windows validation:** workflow [47006144901](https://github.com/katakishi0/launchek/actions/runs/47006144901) passed build, all 13 unit tests, and strict smoke for the real `VKxd Launcher — Python nativo` window responding to `WM_NULL` on commit `bc79c4508218e3b2a407cecc34c4d516d26a5260`.
- [x] **Artifact record:** `VKxd-Launcher-Native-Python-Windows-x64-bc79c4508218e3b2a407cecc34c4d516d26a5260`, retained until 2027-01-02 00:48:29 UTC; details are recorded in `NativePython/README.md`.
