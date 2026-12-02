<div align="center">
  <img src="public/favicon.svg" width="78" alt="VKxd Launcher mark" />
  <h1>VKxd Launcher</h1>
  <p>A local Windows game library with per-game graphics profiles.</p>
  <p>
    <a href="https://github.com/katakishi0/launchek/actions/workflows/windows-build.yml">Download the Windows build</a>
    · <a href="#getting-started">Getting started</a>
    · <a href="https://github.com/katakishi0/launchek/issues">Report an issue</a>
  </p>
  <p><a href="https://github.com/katakishi0/launchek/actions/workflows/windows-build.yml"><img src="https://github.com/katakishi0/launchek/actions/workflows/windows-build.yml/badge.svg?branch=main" alt="Windows build status" /></a></p>
</div>

VKxd Launcher is a Windows desktop application for organizing executables that you add yourself, keeping graphics preferences by game, and reviewing public DXVK, VKD3D-Proton, and community-fork releases. The interface is in Brazilian Portuguese. The library starts empty; the app does not scan for or invent games.

> **Build status:** Windows installers are uploaded as GitHub Actions artifacts and retained for 30 days. This repository does not currently publish a permanent GitHub Release, and the installer is not digitally signed.

## Features

- Add a Windows `.exe` through the native file picker, launch it from the library, mark it as a favorite, and review launch history and recent games.
- View CPU, operating system, RAM, and detected graphics controllers in the Windows app. VRAM is shown only when the system reports it; shared memory is not presented as dedicated VRAM. Integrated graphics are omitted from the primary list when a discrete GPU is detected. Codename inference is limited to explicit model mappings, currently including Intel N5100 / Jasper Lake.
- Save per-game preferences for Direct3D API, graphics layer, release source, DXVK HUD, shader-cache and experimental async options. The app explains that these choices do not prove Vulkan support or game compatibility.
- Browse official DXVK and VKD3D-Proton release sources, review the supplied Ph42oN DXVK GPLAsync and Sporif DXVK async examples, and add public HTTPS GitHub or GitLab repositories to inspect release tags.
- Use hardware-based recommendations as starting heuristics only. They are not compatibility tests, performance measurements, or automatic system changes.

## Download and install

1. Open the [Windows build workflow](https://github.com/katakishi0/launchek/actions/workflows/windows-build.yml) and choose a successful run on `main`.
2. Download its `VKxd-Launcher-Windows-<commit>` artifact and extract the archive.
3. Run the included NSIS installer, then open **VKxd Launcher** from the Start menu or desktop shortcut.
4. Select **Adicionar um jogo** and choose the game's executable. Create a graphics profile only after adding a game.

The workflow checks the packaged desktop renderer before it uploads the installer. Artifacts expire after 30 days; use the current successful run rather than an older download if the launcher opens to a blank window.

## Build from source

Requirements: Windows, Node.js 22, and pnpm 11.25.0.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

The browser preview runs through the project's Vite Preview. It cannot reliably expose the exact CPU model, GPU model, or VRAM. To run the Electron desktop shell during development, keep the Vite server running and start a second terminal:

```bash
pnpm desktop:dev
```

Build a Windows installer with:

```bash
pnpm desktop:build:win
```

The output is written to `release/`. The GitHub Actions workflow also supports a manual run from the Actions page.

## Important limits

This branch is the Electron desktop variant. Selecting DXVK, VKD3D-Proton, a release, HUD, async, or cache option **only saves a local preference**. This version does not download, install, apply, or restore game DLLs, does not inject code into a process, and does not pass those profile preferences to the launched game. Launching a game simply opens the executable you selected.

The launcher does not install or replace graphics drivers, verify a Vulkan ICD, test a game's API, or establish compatibility. VKD3D-Proton is primarily focused on Proton/Wine; Windows behavior depends on the game and driver. Community forks are third-party software. Review their source, license, and risks before using them.

## Troubleshooting

- **The window is blank or only shows its background:** install a fresh artifact from a successful Windows workflow run. The packaged smoke test verifies the actual Home dashboard, stylesheet, and desktop bridge. If the problem continues, include the launcher log from Electron's application data directory when opening an issue.
- **No release tags appear:** confirm the repository is public and contains releases. GitHub/GitLab rate limits, network access, and repositories without published releases can prevent results.
- **Hardware values are missing:** the app reports what Windows and its inventory library expose. It does not estimate VRAM or infer an unrecognized codename.
- **A game does not start:** verify the selected executable and its permissions. The launcher does not change the game's files or graphics driver.

## Credits and license

The in-app brand mark is the project SVG at [`public/favicon.svg`](public/favicon.svg). Prototype image attribution notes are kept in [`public/assets/credits.txt`](public/assets/credits.txt); those watermarked prototype images are not displayed by the current interface. Electron, Vite, `systeminformation`, and other dependencies retain their respective upstream licenses.

There is no repository-wide `LICENSE` file at this time. No additional license is granted by this README; check with the repository owner before redistributing the project.
