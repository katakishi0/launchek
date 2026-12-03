<div align="center">
  <img src="public/favicon.svg" width="78" alt="VKxd Launcher mark" />
  <h1>VKxd Launcher</h1>
  <p>Electron desktop source for a locally managed Windows game library.</p>
  <p>
    <a href="https://github.com/katakishi0/launchek/releases/tag/electron-v0.2.0">Download stable v0.2.0</a>
    · <a href="https://github.com/katakishi0/launchek/actions/workflows/windows-build.yml">Windows workflow</a>
    · <a href="https://github.com/katakishi0/launchek/issues">Report an issue</a>
  </p>
  <p><a href="https://github.com/katakishi0/launchek/actions/workflows/windows-build.yml"><img src="https://github.com/katakishi0/launchek/actions/workflows/windows-build.yml/badge.svg?branch=electron" alt="Electron Windows build status" /></a></p>
</div>

This branch, `electron`, contains the Electron/Vite implementation source. The desktop interface is in Brazilian Portuguese. The library starts empty: users explicitly select local Windows executables to add. This is a desktop app; the browser preview is for development and cannot launch games.

## Screenshot

![VKxd Launcher Electron desktop showing the Brazilian Portuguese home screen, empty library, and manual add-game controls](docs/screenshots/vkxd-electron-home.png)

## Release status

The published stable release remains [Electron v0.2.0](https://github.com/katakishi0/launchek/releases/tag/electron-v0.2.0). Commit `d4442bb` passed [Windows workflow run #47032141158](https://github.com/katakishi0/launchek/actions/runs/47032141158) on 2026-12-03: CI launched `release\\win-unpacked\\VKxd Launcher.exe --smoke` on Windows and confirmed the empty library, nine navigation entries, all three palettes, fork-dialog ARIA/focus and close paths, reduced motion, real scrolling with hidden scrollbar chrome, and responsive layouts at seven widths. The run also produced and uploaded temporary portable ZIP and Setup installer workflow artifacts. This validates the packaged renderer smoke, not real-game launching or every Windows device. The existing stable release and its assets were not changed or republished.

## Current scope

- **Local library:** add a Windows executable using the native file picker, launch it, search the library, mark favorites, and review recent games and launch history. Removing a library record does not delete the executable.
- **Empty by default:** no games, news, or hardware metrics are fabricated or inserted automatically.
- **Persistent appearance:** choose Azul noturno, Violeta, or Esmeralda. Scrollbar chrome is hidden while wheel, touch, keyboard, and programmatic scrolling remain available; decorative motion respects the operating-system reduced-motion preference.
- **Accessible fork dialog:** register a public repository with keyboard-operable focus management. Editing the URL or changing the DXVK/VKD3D-Proton type does not dismiss the dialog.
- **Per-game DXVK configuration:** edit an optional free-text `dxvk.conf`. It starts empty and is stored in launcher data. When explicitly enabled, the launcher points that game's process to the file with `DXVK_CONFIG_FILE`; it does not install DXVK or modify the game directory.
- **Release catalog:** query public GitHub or GitLab releases and add public repositories. The Electron variant displays release information but does not download or install graphics-layer files.
- **Hardware information:** show data returned by the local system-information provider; values may be unavailable depending on Windows and the installed driver.
- **Stable release check:** on startup and on demand in **Sobre**, the app checks published, non-prerelease tags in the `electron-vX.Y.Z` format. It links to a real GitHub release and never downloads or installs updates automatically.

## Download and install

Open the [stable v0.2.0 release](https://github.com/katakishi0/launchek/releases/tag/electron-v0.2.0) and choose one of the Windows x64 assets:

- **Setup installer:** run `VKxd-Launcher-Electron-0.2.0-x64-Setup.exe` and follow the Windows installer prompts.
- **Portable ZIP:** extract `VKxd-Launcher-Electron-0.2.0-x64-Portable.zip` to a folder and run `VKxd Launcher.exe`. Keep the extracted files together; no installer is required.

Each package has a `.sha256.txt` sidecar. Verify a download with a SHA-256 utility before running it. The portable package contains the application files, not a self-contained user profile: library and settings data are saved in the standard per-user application-data location and do not travel with the ZIP. The Windows executables are not digitally signed.

Choose **Adicionar jogo** to select an executable. The library remains empty until you add one. Do not delete game files by removing a launcher entry.

## Build from source

Requirements: Windows, Node.js 22, and pnpm 11.25.0.

```powershell
pnpm install --frozen-lockfile
pnpm build
```

`pnpm dev` starts the Vite browser preview at `http://localhost:3000`; it is not the Electron desktop shell. `pnpm preview` serves the production Vite build for browser preview. Browser mode stores demo entries in browser storage and cannot add a real executable path or launch games.

For Electron development, start Vite and the desktop shell in separate terminals:

```powershell
pnpm dev
pnpm desktop:dev
```

Build the Windows x64 NSIS installer with:

```powershell
pnpm desktop:build:win
```

The installer is written under `release/`. The GitHub Actions workflow builds the Windows app and runs `VKxd Launcher.exe --smoke` against the packaged executable, not a Vite server. The smoke exercises the empty library, navigation, desktop bridge, persistent palette rendering, fork-dialog input and close paths, focus/ARIA behavior, reduced motion, real scrolling with hidden scrollbars, and responsive layouts at seven widths around the breakpoints. It then uploads the installer and portable ZIP as temporary (30-day retention) workflow artifacts, not permanent releases. There is no unit-test script in this branch; the smoke does not launch a real game or prove compatibility across all Windows hardware.

## Important limits and safety

This Electron version does **not** download, install, or restore game DLLs and does not inject code into a process. The DXVK profile only supplies a configuration-file path to the selected game's process when explicitly enabled; it requires a separately installed and loadable DXVK build. An empty `dxvk.conf` uses DXVK defaults. No other graphics-layer options are applied by the launcher.

The launcher does not install or replace graphics drivers, verify a Vulkan ICD, test a game's API, or establish compatibility. VKD3D-Proton primarily targets Proton/Wine; Windows behavior depends on the game and driver. Community forks are third-party software. Modifying game files or using third-party graphics components may violate game terms, trigger anti-cheat, or result in suspension or a ban; this branch does not perform DLL modification.

## Troubleshooting

- **The window is blank or does not start:** download a fresh Windows x64 package from the stable release or use a successful run from the [`electron` workflow](https://github.com/katakishi0/launchek/actions/workflows/windows-build.yml). The CI smoke check validates packaged renderer content and bridge readiness, not every desktop action.
- **The update check does not show a release:** it checks published stable `electron-vX.Y.Z` tags, not prereleases such as `electron-beta.1`. Network errors or GitHub limits may temporarily prevent lookup; the rest of the interface remains available.
- **DXVK settings have no effect:** confirm DXVK is independently installed and loaded by the game. `DXVK_CONFIG_FILE` points DXVK at the per-game config; it does not install or activate the graphics layer.
- **A game does not start:** confirm the selected executable and its permissions. The launcher does not change game files or graphics drivers.

## Credits and license

The in-app brand mark is [`public/favicon.svg`](public/favicon.svg). Prototype image attribution notes are in [`public/assets/credits.txt`](public/assets/credits.txt); those prototype images are not displayed by the current interface. Electron, Vite, `systeminformation`, and other dependencies retain their respective upstream licenses.

There is no repository-wide `LICENSE` file at this time. This README grants no additional license; contact the repository owner before redistributing the project.
