# VKxd Launcher — Native Python TODO

Checklist for the `native-python` branch. A checked implementation item does not mean the Windows GUI has passed its smoke test.

- [x] **Native desktop shell:** PySide6 Qt Widgets; no embedded Electron, Chromium, HTML, or WebView UI.
- [x] **Brazilian Portuguese UI:** home, manual library, favorites, history, game profiles, release catalog, hardware, and safety notes.
- [x] **Manual library and local state:** empty by default, explicit executable selection, persistent records, and non-destructive library removal.
- [x] **Hardware reporting:** conservative vendor/codename handling, no invented VRAM, and conditional omission of recognized integrated graphics.
- [x] **Release metadata and package safeguards:** public GitHub/GitLab metadata, constrained HTTPS, bounded downloads/extraction, PE architecture checks, DLL allowlist, backup, hashes, and conflict-preserving restore.
- [x] **Warnings and preferences scope:** explain anti-cheat, game terms, ban risk, upstream limits, and non-guaranteed HUD/async/cache preferences.
- [x] **Windows workflow and strict smoke implementation:** exact main-window title and `WM_NULL` response; error dialog is a failure.
- [ ] **Windows validation:** run `.github/workflows/native-python.yml` and require the real main window smoke to pass. Until then, this variant is not Windows-verified.
- [ ] **Artifact record:** only after a passing run, record the run ID, artifact name, 30-day retention, and smoke evidence here and in `NativePython/README.md`.
