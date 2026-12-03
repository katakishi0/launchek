<div align="center">
  <img src="https://raw.githubusercontent.com/katakishi0/launchek/electron/public/favicon.svg" width="78" alt="VKxd Launcher project icon" />
  <h1>VKxd Launcher</h1>
  <p>A Windows game-library launcher with an Electron desktop implementation.</p>
  <p>
    <a href="https://github.com/katakishi0/launchek/releases/tag/electron-v0.2.0">Stable Electron release · v0.2.0</a>
    · <a href="https://github.com/katakishi0/launchek/tree/electron">Electron source</a>
    · <a href="https://github.com/katakishi0/launchek/issues">Report an issue</a>
  </p>
</div>

VKxd Launcher manages a local library of Windows game executables. The interface is in Brazilian Portuguese, the library starts empty, and games are added manually. It is not a storefront and does not include game installers or game files.

## Screenshot

![VKxd Launcher Electron desktop window showing its home screen and empty game library](docs/screenshots/vkxd-electron-home.png)

## Release status

The published stable release remains [Electron v0.2.0](https://github.com/katakishi0/launchek/releases/tag/electron-v0.2.0). The newer [Electron source branch](https://github.com/katakishi0/launchek/tree/electron) passed its [Windows packaged-EXE smoke run #47032141158](https://github.com/katakishi0/launchek/actions/runs/47032141158) on 2026-12-03. The run exercised the actual packaged executable, including the empty library, three palettes, fork-dialog interactions, reduced motion, scrolling, and seven responsive window widths; it also generated temporary portable and installer workflow artifacts. The changes are not part of the existing stable release, which was not changed or republished.

## Download and install

Open the [stable v0.2.0 release](https://github.com/katakishi0/launchek/releases/tag/electron-v0.2.0) and choose one of the Windows x64 assets:

- **Setup installer:** run `VKxd-Launcher-Electron-0.2.0-x64-Setup.exe` and follow the Windows installer prompts.
- **Portable ZIP:** extract `VKxd-Launcher-Electron-0.2.0-x64-Portable.zip` to a folder and run `VKxd Launcher.exe`. Keep the extracted application files together; no installer is required.

Each package has a `.sha256.txt` sidecar. Verify a download with a SHA-256 utility before running it. The portable package contains application files, not a self-contained user profile: library and settings data are saved in the standard per-user application-data location and do not travel with the ZIP. The Windows executables are not digitally signed.

Choose **Adicionar jogo** to select a local `.exe`. The library remains empty until you add one. Removing a launcher entry does not delete the original game file.

## Features

- Add Windows executables through the system file picker; launch, search, sort, favorite, and review recently played games.
- Navigate home, games, library, favorites, history, a public release catalog, hardware information, settings, and About.
- Use a responsive dark interface with persistent Azul noturno, Violeta, and Esmeralda accent themes. Scrollbar chrome is hidden while normal scrolling remains available.
- Register public GitHub/GitLab repositories and query their published release metadata. This Electron implementation displays catalog information but does **not** download or install graphics-layer packages.
- Edit an optional per-game free-text `dxvk.conf`. It starts empty, is stored with launcher data, and is referenced through `DXVK_CONFIG_FILE` only when explicitly enabled for that game's process.
- Check public stable launcher releases at startup or on demand. Only published, non-prerelease `electron-vX.Y.Z` tags are considered. The app links to the release page and never downloads or installs updates silently.
- Use keyboard-accessible fork registration with focus management; changing the URL or DirectX type does not dismiss the dialog.

System information reflects values returned by the local provider. Some hardware details may be unavailable depending on Windows and drivers; no metrics are fabricated. Reduced-motion preferences are respected by decorative interface motion.

## Build from source

Requirements: Windows, Node.js 22, and pnpm 11.25.0.

```powershell
pnpm install --frozen-lockfile
pnpm build
```

`pnpm dev` starts a Vite browser preview at `http://localhost:3000`; it is for renderer development only and cannot add or launch a real executable. For Electron desktop development, start the renderer and shell in separate terminals:

```powershell
pnpm dev
pnpm desktop:dev
```

Build a Windows x64 NSIS installer with:

```powershell
pnpm desktop:build:win
```

The Windows Actions workflow builds the unpacked Windows application, runs `VKxd Launcher.exe --smoke` against that packaged executable, then produces a portable ZIP, an installer, and SHA-256 sidecars. The expanded smoke covers the empty library, navigation, desktop bridge, persistent themes, fork modal interactions, reduced-width layout, scroll behavior, and hidden scrollbar styling. It does not launch a real game or prove compatibility across all Windows hardware. Workflow artifacts are temporary (30-day retention) and are distinct from permanent GitHub Release assets.

## Important limits and safety

This Electron implementation does **not** download, install, or restore game DLLs and does not inject code into a process. The DXVK profile only supplies a configuration-file path to the selected game's process when explicitly enabled; it requires a separately installed and loadable DXVK build. An empty `dxvk.conf` uses DXVK defaults. The launcher does not modify the game directory.

The launcher does not install or replace graphics drivers, verify a Vulkan ICD, test a game's API, or establish compatibility. VKD3D-Proton primarily targets Proton/Wine; Windows behavior depends on the game and driver. Community forks are third-party software. Modifying game files or using third-party graphics components may violate game terms, trigger anti-cheat, or result in suspension or a ban.

## Troubleshooting

- **The window is blank or does not start:** download a fresh Windows x64 package from the stable release or inspect the latest [Electron Windows workflow](https://github.com/katakishi0/launchek/actions/workflows/windows-build.yml). A passing packaged-executable smoke validates the renderer and selected interactions, not every desktop action.
- **The update check does not show a release:** it checks published stable `electron-vX.Y.Z` tags, not prereleases. Network errors or GitHub API limits may temporarily prevent lookup; the rest of the interface remains available.
- **DXVK settings have no effect:** confirm DXVK is independently installed and loaded by the game. `DXVK_CONFIG_FILE` points DXVK at the per-game config; it does not install or activate the graphics layer.
- **A game does not start:** confirm the selected executable and its permissions. The launcher does not change game files or graphics drivers.

## Credits and license

The in-app mark is [`public/favicon.svg`](https://github.com/katakishi0/launchek/blob/electron/public/favicon.svg). Prototype image attribution notes are in [`public/assets/credits.txt`](https://github.com/katakishi0/launchek/blob/electron/public/assets/credits.txt); those images are not displayed by the current interface. Electron, Vite, `systeminformation`, and other dependencies retain their respective upstream licenses.

There is no repository-wide `LICENSE` file at this time. This README grants no additional license; contact the repository owner before redistributing the project.
