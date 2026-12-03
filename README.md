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
- View CPU, operating system, RAM, and detected graphics controllers in the Windows app. VRAM is shown only when reported; no VRAM estimate is invented. Integrated graphics are omitted from the primary list when a discrete GPU is detected. Codename inference is limited to declared model mappings.
- Save per-game preferences for Direct3D API, graphics layer, release source, DXVK HUD, shader-cache, and experimental async options. These preferences do not prove Vulkan support or game compatibility.
- Browse public DXVK and VKD3D-Proton release sources, review supplied Ph42oN DXVK GPLAsync and Sporif DXVK async examples, and inspect public tags for supported GitHub/GitLab repositories.
- View hardware-based recommendations as heuristics only, not compatibility tests, performance measurements, or automatic system changes.

## Download and install

1. Open the [Windows build workflow](https://github.com/katakishi0/launchek/actions/workflows/windows-build.yml) and select a successful run for the `electron` branch.
2. Download the `VKxd-Launcher-Windows-<commit>` artifact and extract its contents.
3. Run the included NSIS installer and open **VKxd Launcher** from the Start menu or desktop shortcut.
4. Choose **Adicionar jogo**. In desktop mode, this immediately opens the native file picker; select the game's executable to add it. The app then opens the library view. The browser demo cannot launch executables.

The workflow's smoke gate checks the packaged renderer dashboard and bridge before upload. It is not an end-to-end test of adding or launching a game, profile persistence, release queries, or Windows hardware APIs. Artifacts expire after 30 days.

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

This Electron version does **not** download, install, apply, or restore game DLLs; it does not inject code into a process or pass the saved graphics-profile preferences to the launched game. Selecting DXVK, VKD3D-Proton, a release, HUD, async, or cache option only saves local preference data. Launching a game opens the executable selected by the user.

The launcher does not install or replace graphics drivers, verify a Vulkan ICD, test a game's API, or establish compatibility. VKD3D-Proton is primarily focused on Proton/Wine; Windows behavior depends on the game and driver. Community forks are third-party software. Review their source, license, and risks. Modifying game files or using third-party graphics components may violate game terms, trigger anti-cheat, or result in suspension or a ban; this branch does not perform DLL modification.

## Troubleshooting

- **The window is blank:** use a recent artifact from a successful workflow run for this branch. The packaged smoke predicate checks the dashboard heading/root, navigation count, desktop bridge, stylesheet, and hero background; it does not prove every feature works.
- **No release tags appear:** confirm that the repository is public and contains releases. Network access, API rate limits, and repositories without published releases can prevent results.
- **Hardware values are missing:** the app reports only values exposed by Windows and its inventory library. It does not estimate VRAM or infer an unrecognized codename.
- **A game does not start:** check the selected executable and its permissions. The launcher does not modify game files or graphics drivers.

## Credits and license

The in-app brand mark is [`public/favicon.svg`](public/favicon.svg). Prototype image attribution notes are in [`public/assets/credits.txt`](public/assets/credits.txt); those prototype images are not displayed by the current interface. Electron, Vite, `systeminformation`, and other dependencies retain their respective upstream licenses.

There is no repository-wide `LICENSE` file at this time. This README grants no additional license; contact the repository owner before redistributing the project.
