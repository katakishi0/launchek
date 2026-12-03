# Native Python validation plan

## Scope

Maintain `native-python` as a Windows desktop variant implemented with PySide6 Widgets, independently from `main` (Electron) and `native-windows` (WPF/C#). Keep interface strings in Brazilian Portuguese and project documentation in English. Do not scan for games; keep the library empty until a user adds executables manually.

## Validation gates

1. Run the `unittest` suite and `compileall`; check dependency declarations and ensure the application does not use WebEngine/WebView, HTML, or Electron.
2. Instantiate and exercise the UI locally if the platform permits. Record that this is not Windows validation.
3. Run `.github/workflows/native-python.yml` on Windows x64. Require the exact `VKxd Launcher — Python nativo` main window and a successful `WM_NULL` probe. A build success, startup-error dialog, or offscreen test is not a pass.
4. If the strict smoke fails, preserve the failure, diagnose the actual log, and fix without weakening the smoke.
5. Only after a passing Windows smoke, record its run, artifact name, configured 30-day retention, and evidence in `NativePython/README.md` and `TODO.md`.

## Current status

Windows workflow [47006144901](https://github.com/katakishi0/launchek/actions/runs/47006144901) passed for commit `bc79c4508218e3b2a407cecc34c4d516d26a5260`: the Windows build and 13 unit tests succeeded, and the strict smoke confirmed the real main window's exact title and `WM_NULL` response. The artifact is recorded in `NativePython/README.md` and is retained until 2027-01-02 00:48:29 UTC. Keep documenting only verified scope; no signing or permanent release is claimed.
