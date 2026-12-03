<div align="center">
  <img src="https://raw.githubusercontent.com/katakishi0/launchek/electron/public/favicon.svg" width="78" alt="VKxd Launcher project icon" />
  <h1>VKxd Launcher</h1>
  <p>A Windows game-library launcher with three independent desktop implementations.</p>
  <p>
    <a href="https://github.com/katakishi0/launchek/releases/tag/electron-v0.2.0">Official Electron release · v0.2.0</a>
    · <a href="https://github.com/katakishi0/launchek/releases">All releases</a>
    · <a href="https://github.com/katakishi0/launchek/issues">Report an issue</a>
  </p>
</div>

`main` is the project's central guide. It includes the overview, screenshots, releases, setup directions, and current technical notes for all variants. The application sources remain isolated on their own branches: [`electron`](https://github.com/katakishi0/launchek/tree/electron), [`native-python`](https://github.com/katakishi0/launchek/tree/native-python), and [`native-windows`](https://github.com/katakishi0/launchek/tree/native-windows).

VKxd Launcher manages a local library of Windows game executables. The interface is in Brazilian Portuguese, the library starts empty, and you add games manually. It is not a storefront and does not include game installers or game files. The implementations are independent; features and safeguards differ, so use the guide for the variant you install.

## Screenshots

### Electron — desktop library

![Electron home screen with an empty library, game search, manual add button, and per-game DXVK configuration entry point](docs/screenshots/vkxd-electron-home.png)

### Native Python — PySide6

![Native Python home screen with an empty game library and manual executable selection](docs/screenshots/vkxd-python-home.png)

### Native Windows — WPF

![Native WPF home screen with an empty game library and manual executable selection](docs/screenshots/vkxd-wpf-home.png)

## Select a variant

| Variant | Branch | Technology | Release | Summary |
|---|---|---|---|---|
| Electron | [`electron`](https://github.com/katakishi0/launchek/tree/electron) | Electron, Vite, JavaScript | Stable v0.2.0 | Electron desktop app and a browser-only development preview. Its launcher offers per-game free-text `dxvk.conf` configuration but does not install graphics DLLs. |
| Native Python | [`native-python`](https://github.com/katakishi0/launchek/tree/native-python) | Python 3.12, PySide6 / Qt Widgets | Beta 1 | Native Windows UI with explicit, separately confirmed DXVK/VKD3D-Proton package application and restoration. |
| Native Windows | [`native-windows`](https://github.com/katakishi0/launchek/tree/native-windows) | C#, WPF, .NET 10 | Beta 1 | Native WPF UI with explicit, separately confirmed DXVK/VKD3D-Proton package application and restoration. |

The native implementations do not use Electron, Chromium, HTML, or a WebView. None of the variants promises that a particular game, graphics layer, or driver will work. Read the safety and limitations sections before applying DLLs from the native variants.

## Releases and downloads

All releases are listed on the [GitHub Releases page](https://github.com/katakishi0/launchek/releases). Verify downloaded files using their adjacent `.sha256.txt` checksum sidecars.

### Electron — stable v0.2.0 (Windows x64)

- [Setup installer](https://github.com/katakishi0/launchek/releases/download/electron-v0.2.0/VKxd-Launcher-Electron-0.2.0-x64-Setup.exe) · [SHA-256](https://github.com/katakishi0/launchek/releases/download/electron-v0.2.0/VKxd-Launcher-Electron-0.2.0-x64-Setup.exe.sha256.txt)
- [Portable ZIP](https://github.com/katakishi0/launchek/releases/download/electron-v0.2.0/VKxd-Launcher-Electron-0.2.0-x64-Portable.zip) · [SHA-256](https://github.com/katakishi0/launchek/releases/download/electron-v0.2.0/VKxd-Launcher-Electron-0.2.0-x64-Portable.zip.sha256.txt)

### Native Python — Beta 1 (Windows x64)

- [Per-user Setup installer](https://github.com/katakishi0/launchek/releases/download/native-python-beta.1/VKxd-Launcher-Native-Python-beta.1-x64-Setup.exe) · [SHA-256](https://github.com/katakishi0/launchek/releases/download/native-python-beta.1/VKxd-Launcher-Native-Python-beta.1-x64-Setup.exe.sha256.txt)
- [Portable ZIP](https://github.com/katakishi0/launchek/releases/download/native-python-beta.1/VKxd-Launcher-Native-Python-beta.1-x64-Portable.zip) · [SHA-256](https://github.com/katakishi0/launchek/releases/download/native-python-beta.1/VKxd-Launcher-Native-Python-beta.1-x64-Portable.zip.sha256.txt)
- [Standalone executable](https://github.com/katakishi0/launchek/releases/download/native-python-beta.1/VKxd-Launcher-Native-Python-beta.1-x64.exe) · [SHA-256](https://github.com/katakishi0/launchek/releases/download/native-python-beta.1/VKxd-Launcher-Native-Python-beta.1-x64.exe.sha256.txt)

### Native Windows / WPF — Beta 1 (Windows x64)

- [Per-user Setup installer](https://github.com/katakishi0/launchek/releases/download/native-windows-beta.1/VKxd-Launcher-Native-Windows-WPF-beta.1-x64-Setup.exe) · [SHA-256](https://github.com/katakishi0/launchek/releases/download/native-windows-beta.1/VKxd-Launcher-Native-Windows-WPF-beta.1-x64-Setup.exe.sha256.txt)
- [Portable ZIP](https://github.com/katakishi0/launchek/releases/download/native-windows-beta.1/VKxd-Launcher-Native-Windows-WPF-beta.1-x64-Portable.zip) · [SHA-256](https://github.com/katakishi0/launchek/releases/download/native-windows-beta.1/VKxd-Launcher-Native-Windows-WPF-beta.1-x64-Portable.zip.sha256.txt)
- [Standalone executable](https://github.com/katakishi0/launchek/releases/download/native-windows-beta.1/VKxd-Launcher-Native-Windows-WPF-beta.1-x64.exe) · [SHA-256](https://github.com/katakishi0/launchek/releases/download/native-windows-beta.1/VKxd-Launcher-Native-Windows-WPF-beta.1-x64.exe.sha256.txt)

The Python and WPF Setup packages are per-user installers and do not require administrator installation. Their portable ZIPs contain the application, not a portable copy of your library: user data is kept in the Windows profile. Electron's portable ZIP also stores library/settings data in the standard per-user application-data directory. Keep each ZIP's extracted application files together. All current Windows executables are unsigned; review Windows security warnings and verify checksums before running them. Beta builds are prerelease software.

## Shared usage

1. Install the chosen Setup package, or extract the portable ZIP and run the application executable.
2. Select **Adicionar jogo** / **Escolher executável** and choose a game's local `.exe`. No game is added automatically.
3. Launch, organize, favorite, and search the games you have added. Removing a launcher record does not delete the selected game executable.
4. Read the variant-specific notes below before using DXVK/VKD3D-Proton or changing files inside a game folder.

## Electron guide

The Electron branch contains the desktop implementation. **Vite browser mode is only a development preview:** it stores demo data in browser storage, cannot add a real executable path, and cannot launch games.

### Features and exact scope

- Add a Windows `.exe` through the desktop file picker, launch it, search the library, mark favorites, and review recent games and launch history.
- Use a responsive dark/neon interface with navigation for home, games, library, favorites, history, the release catalog, hardware, settings, and About.
- View system information returned by the local system-information provider. Some values can be unavailable depending on Windows and drivers; no hardware metrics are fabricated.
- Query public GitHub/GitLab release metadata and register public repositories. This Electron version displays catalog information but does **not** download or install graphics-layer packages.
- Edit an optional per-game free-text `dxvk.conf`. It starts empty, is stored with launcher data, and is referenced through `DXVK_CONFIG_FILE` only when explicitly enabled for that game's process. It does not write into the game folder or install DXVK.
- Check public stable launcher releases at startup or on demand in **Sobre**. Only published, non-prerelease `electron-vX.Y.Z` tags are considered. The app links to the release page and never downloads or installs updates silently.

### Electron setup and portable mode

Use the v0.2.0 Windows x64 assets in the download list above. Run the Setup installer, or extract the Portable ZIP and run `VKxd Launcher.exe`. The portable application files do not include the user's library or settings; those remain in per-user application data and do not travel with the ZIP.

### Electron source build

Requirements: Windows, Node.js 22, and pnpm 11.25.0.

```powershell
pnpm install --frozen-lockfile
pnpm build
```

`pnpm dev` starts a Vite browser preview at `http://localhost:3000`; it is not the desktop shell. `pnpm preview` serves the production Vite build for browser preview. For desktop development, run Vite and the Electron shell in separate terminals:

```powershell
pnpm dev
pnpm desktop:dev
```

Create a Windows x64 NSIS installer with:

```powershell
pnpm desktop:build:win
```

The Windows Actions workflow builds the renderer and packaged app, runs a smoke check against the packaged Electron window, then produces a portable ZIP, a Setup installer, and SHA-256 sidecars. Its latest stable-v0.2.0 validation is [workflow run 47026826877](https://github.com/katakishi0/launchek/actions/runs/47026826877), which passed the packaged-renderer smoke and artifact steps. The smoke exercises the empty-library renderer, navigation, desktop bridge, stylesheet, and hero; it does not test every control, launching a real game, update availability, or behavior across all Windows hardware. There is no unit-test script in this branch. CI artifacts expire after 30 days and are distinct from permanent GitHub Release assets.

### Electron limits and safety

This implementation does **not** download, install, or restore game DLLs and does not inject code into a process. The DXVK profile only supplies a configuration-file path to the selected game's process when explicitly enabled; it requires a separately installed and loadable DXVK build. An empty `dxvk.conf` uses DXVK defaults. No other graphics-layer options are applied by the launcher.

The launcher does not install or replace graphics drivers, verify a Vulkan ICD, test a game's API, or establish compatibility. VKD3D-Proton primarily targets Proton/Wine; Windows behavior depends on the game and driver. Community forks are third-party software. Modifying game files or using third-party graphics components may violate game terms, trigger anti-cheat, or result in suspension or a ban.

## Native Python guide

The `native-python` branch is a Windows desktop application implemented with Python 3.12 and PySide6 Qt Widgets. It uses native Qt widgets and custom painting, not Electron, Chromium, HTML, or a WebView. Visible release metadata and paths are rendered as plain text.

### Python features and exact scope

- Brazilian Portuguese home, library, favorites, history, per-game profiles, release catalog, hardware page, and help/safety notes.
- Local JSON state, favorite flags, recent launch metadata, and per-game profile metadata; the library starts empty.
- Public GitHub/GitLab release lookup with HTTPS host and redirect allowlists and bounded download/archive handling.
- Optional per-game `dxvk.conf` stored outside the game directory and passed through `DXVK_CONFIG_FILE` only when the DXVK profile is enabled.
- Optional DXVK/VKD3D-Proton package apply/restore workflow. Applying and restoring are distinct confirmed actions. It checks executable architecture, restricts DLL names by layer, verifies published hashes when available, backs up originals, and tracks installed-file hashes so user-modified files are preserved on restoration.
- Hardware display avoids inventing VRAM. Recommendations are heuristics, not compatibility checks.
- Checks public `native-python-beta.*` releases and links to the real release page for manual download; it does not install updates automatically.

### Python build and tests

Requirements: Windows x64 and Python 3.12. From the repository root:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r NativePython/requirements.txt
python -m unittest discover -s NativePython/tests -t NativePython -v
pyinstaller --noconfirm --clean --onefile --windowed --name vkxd-launcher-python --paths NativePython NativePython/launcher_entry.py
.\NativePython\scripts\windows-smoke.ps1 .\dist\vkxd-launcher-python.exe
```

The Windows workflow runs the tests, builds a one-file executable, and uses a strict smoke check requiring the real `VKxd Launcher — Python nativo` window to respond to a `WM_NULL` message. It also builds and smoke-tests the per-user Inno Setup installer. The current validated workflow is [run 47025795059](https://github.com/katakishi0/launchek/actions/runs/47025795059). Build artifacts and permanent Beta Release assets are separate; the release contains the standalone executable, Portable ZIP, and Setup installer with checksums.

### Python safety and limitations

Applying package DLLs modifies the selected game directory and requires confirmation. Such changes can break the game, violate its terms, trigger anti-cheat, or result in a ban. Review upstream documentation and the publisher's rules before applying them. Listing a DXVK/VKD3D-Proton release does not imply that upstream supports Windows game-folder use. Profile toggles and recommendations do not promise Vulkan, compatibility, performance, or stability. The application does not replace drivers, bypass DRM/anti-cheat, or inject a layer into a running process.

## Native Windows / WPF guide

The `native-windows` branch is a Windows-native C# / WPF desktop application targeting .NET 10 and Windows x64. It uses WPF controls, not Electron, Chromium, a browser, or a WebView. The library remains empty until you explicitly select local `.exe` files.

### WPF features and exact scope

- Add, launch, remove, search, and sort games; favorite games and see each game's latest launch time. Removing a record does not delete the executable. History is the latest launch time per game, not a full event log.
- Review locally detected CPU, RAM, Windows, and graphics-adapter details. VRAM is reported as unavailable when the system inventory does not provide it; codenames are inferred only under narrow documented conditions.
- Query public GitHub/GitLab releases for DXVK, VKD3D-Proton and listed community forks; add public repositories. The launcher does not invent release versions.
- Associate releases/assets to per-game graphics profiles. Selection alone does not install anything. Optional DXVK-only HUD/async/cache settings and `dxvk.conf` are separate from VKD3D-Proton.
- Apply and restore allowlisted DLLs as distinct, explicitly confirmed operations. Downloads and archives are bounded, executable architecture is checked, original files are backed up, and conflicts are preserved rather than overwritten automatically.
- Check public `native-windows-beta.*` releases and link to the real release for manual download. The app does not silently update itself.

### WPF build and tests

Requirements: Windows x64 and the .NET 10 SDK. From the repository root:

```powershell
dotnet test Native/VKxd.Launcher.Tests/VKxd.Launcher.Tests.csproj -c Release
dotnet build Native/VKxd.Launcher/VKxd.Launcher.csproj -c Release -r win-x64
dotnet publish Native/VKxd.Launcher/VKxd.Launcher.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true
```

The published executable is `Native/VKxd.Launcher/bin/Release/net10.0-windows/win-x64/publish/VKxd.Launcher.exe`. The Windows workflow runs tests, builds and publishes the self-contained app, then verifies that the actual WPF window appears with the expected title and responds to a `WM_NULL` probe. It also builds and smoke-tests the per-user Inno Setup installer. Latest validated workflow: [run 47025801369](https://github.com/katakishi0/launchek/actions/runs/47025801369). The release has the standalone executable, Portable ZIP, and Setup with checksums.

### WPF data, safety, and limitations

Library, favorites, launch times, profiles, catalog sources, install manifests, and logs are stored under `%LOCALAPPDATA%\VKxd\Launcher`. Removing a record does not delete a game. Optional `dxvk.conf` is stored outside the game directory and referenced using `DXVK_CONFIG_FILE` only when enabled.

Applying package DLLs modifies a game directory and requires a separate confirmation; restoration is also an explicit action. Existing files are backed up and only files whose hashes still match the installer's records are replaced or removed automatically. Modified or missing files are reported as conflicts and preserved. Review the game's terms: DLL replacement can break games, trigger anti-cheat, or result in bans. VKD3D-Proton and DXVK are primarily associated with Wine/Proton workflows, and no Windows compatibility or performance is guaranteed. Hardware advice is heuristic; WMI does not provide reliable VRAM for every device.

## Troubleshooting

- **The window does not appear:** download the latest successful package for the same branch. The Windows smoke checks validate startup/rendering and the expected window, but do not cover every UI operation or all hardware.
- **No game appears:** add a local game executable manually. The library is intentionally empty on first run.
- **No public releases are shown:** confirm the repository is public and has published releases; API limits, offline access, and network errors may affect results.
- **A graphics layer has no effect:** catalog selection is not installation. In Electron there is no DLL installer; in Python/WPF, applying files is explicit and still does not guarantee driver, Vulkan, or game compatibility.
- **A restore reports a conflict:** the native launchers preserve files that no longer match their recorded hashes. Resolve them manually and keep the backups/install records until you know which copy to retain.
- **A portable app has no prior library data:** the portable ZIP contains application files; data is stored separately in the Windows user profile and is not copied with the ZIP.

## Sources, attribution, and license

The project mark and source credits are in the Electron branch at [`public/favicon.svg`](https://github.com/katakishi0/launchek/blob/electron/public/favicon.svg) and [`public/assets/credits.txt`](https://github.com/katakishi0/launchek/blob/electron/public/assets/credits.txt). Useful upstream references include [DXVK releases and configuration](https://github.com/doitsujin/dxvk/releases), [VKD3D-Proton releases](https://github.com/HansKristian-Work/vkd3d-proton/releases), [DXVK GPLAsync by Ph42oN](https://gitlab.com/Ph42oN/dxvk-gplasync), [DXVK async by Sporif](https://github.com/Sporif/dxvk-async/releases), [Microsoft WPF documentation](https://learn.microsoft.com/dotnet/desktop/wpf/), and the upstream dependency licenses for each variant.

There is no repository-wide `LICENSE` file at this time. Third-party assets and dependencies retain their respective licenses. This README does not grant permission to redistribute VKxd Launcher; contact the repository owner before redistributing it.
