<div align="center">
  <img src="public/favicon.svg" width="78" alt="VKxd Launcher mark" />
  <h1>VKxd Launcher</h1>
  <p>Electron desktop source variant for a locally managed Windows game library.</p>
  <p>
    <a href="https://github.com/katakishi0/launchek/actions/workflows/windows-build.yml">Windows build workflow</a>
    · <a href="https://github.com/katakishi0/launchek/issues">Report an issue</a>
  </p>
</div>

This branch, `electron`, contains the Electron/Vite implementation source. The interface is in Brazilian Portuguese. The library starts empty, and games are added manually by selecting a local Windows executable. The `main` branch is an overview of all variants; see the [`native-windows`](https://github.com/katakishi0/launchek/tree/native-windows) and [`native-python`](https://github.com/katakishi0/launchek/tree/native-python) branches for the native implementations.

> **Latest Windows validation:** [workflow run 47008156958](https://github.com/katakishi0/launchek/actions/runs/47008156958) for commit `90bb0075656232a9bf6b276019e5be2d20ce9a98` passed the Windows build, packaged-renderer smoke check, NSIS packaging, and artifact upload. The artifact is available until 2027-01-02 01:03 UTC. It is a CI installer, not a permanent GitHub Release, and it is unsigned.

## Features

- Add a Windows `.exe` through the desktop file picker, launch it, mark it as a favorite, and review launch history and recent games.
- Use a responsive dark/neon interface with a vertical sidebar, broad search, manually managed library, favorites, launch history, settings, and useful empty states. No games, news, or hardware metrics are fabricated or inserted.
- Configure an optional free-text `dxvk.conf` independently for each game. The file starts empty and is preserved as written. When explicitly enabled, the launcher writes it under application data and sets `DXVK_CONFIG_FILE` only for that game's process; it does not install DXVK or alter the game directory.
- Check the public `katakishi0/launchek` GitHub releases and tags on startup and on demand in **Sobre**. Only `electron-beta.*` tags are considered. The app reports and links to a real release, but never installs an update silently.

## Download and install

1. Open the [Windows build workflow](https://github.com/katakishi0/launchek/actions/workflows/windows-build.yml) and select a successful run for the `electron` branch.
2. Download the `VKxd-Launcher-Windows-<commit>` artifact and extract its contents.
3. Run the included NSIS installer and open **VKxd Launcher** from the Start menu or desktop shortcut.
4. Choose **Adicionar jogo**. In desktop mode, this immediately opens the native file picker; select the game's executable to add it. The app then opens the library view. The browser demo cannot launch executables.

The workflow's smoke gate checks the packaged renderer dashboard and bridge before upload. It is not an end-to-end test of adding or launching a game, GitHub update availability, or Windows-specific process behavior. Artifacts expire after 30 days.

## Build from source

Requirements: Windows, Node.js 22, and pnpm 11.25.0.

```bash
pnpm install --frozen-lockfile
pnpm build
```

`pnpm dev` starts the Vite development server at `http://localhost:3000`; it is a browser preview, not the Electron desktop shell. `pnpm preview` serves the production Vite build for browser preview, also not the desktop shell. Browser mode stores demo entries in local browser storage, cannot add a real executable path, and cannot launch games.

For Electron development, start Vite in one terminal and the Electron shell in another:

```bash
pnpm dev
pnpm desktop:dev
```

Build the Windows NSIS installer with:

```bash
pnpm desktop:build:win
```

The installer is written under `release/`. The GitHub Actions workflow also supports manual dispatch. There is no unit-test script in this branch. Its workflow smoke check is limited to static renderer/dashboard readiness properties in the packaged app.

## Important limits and safety

This Electron version does **not** download, install, or restore game DLLs and does not inject code into a process. The DXVK profile only supplies a configuration-file path to the selected game's process when explicitly enabled; it requires a separately installed, loadable DXVK build. An empty `dxvk.conf` uses DXVK defaults. No other graphics-layer options are applied by the launcher.

The launcher does not install or replace graphics drivers, verify a Vulkan ICD, test a game's API, or establish compatibility. VKD3D-Proton is primarily focused on Proton/Wine; Windows behavior depends on the game and driver. Community forks are third-party software. Review their source, license, and risks. Modifying game files or using third-party graphics components may violate game terms, trigger anti-cheat, or result in suspension or a ban; this branch does not perform DLL modification.

## Troubleshooting

- **The window is blank:** use a recent artifact from a successful workflow run for this branch. The smoke check verifies the rendered empty-library home, navigation, desktop bridge, stylesheet, and hero.
- **Update check fails:** check network access and GitHub availability. Failed or timed-out requests leave the interface usable; no download or installation is attempted.
- **DXVK settings have no effect:** confirm DXVK is independently installed and loaded by the game. `DXVK_CONFIG_FILE` only points DXVK to the per-game config and does not install or activate the layer.
- **A game does not start:** check the selected executable and its permissions. The launcher does not modify game files or graphics drivers.

## Credits and license

The in-app brand mark is [`public/favicon.svg`](public/favicon.svg). Prototype image attribution notes are in [`public/assets/credits.txt`](public/assets/credits.txt); those prototype images are not displayed by the current interface. Electron, Vite, `systeminformation`, and other dependencies retain their respective upstream licenses.

There is no repository-wide `LICENSE` file at this time. This README grants no additional license; contact the repository owner before redistributing the project.
