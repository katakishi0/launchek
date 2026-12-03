<div align="center">
  <img src="../public/favicon.svg" width="68" alt="VKxd Launcher mark" />
  <h1>VKxd Launcher — WPF</h1>
  <p>Native C# / .NET 10 desktop client for Windows x64.</p>
  <p><a href="https://github.com/katakishi0/launchek/actions/workflows/native-windows.yml">Windows build artifacts</a> · <a href="../README.md">Branch overview</a></p>
</div>

This directory contains the WPF desktop application on the `native-windows` branch. It renders its interface with native Windows controls; it does not use a browser, WebView, Electron, or Chromium.

## Build and test

Install the .NET 10 SDK. From the repository root, run:

```powershell
dotnet test Native/VKxd.Launcher.Tests/VKxd.Launcher.Tests.csproj -c Release
dotnet build Native/VKxd.Launcher/VKxd.Launcher.csproj -c Release -r win-x64
dotnet publish Native/VKxd.Launcher/VKxd.Launcher.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true
```

The published single-file executable is written to `Native/VKxd.Launcher/bin/Release/net10.0-windows/win-x64/publish/VKxd.Launcher.exe`. The [`native-windows.yml`](../.github/workflows/native-windows.yml) workflow runs the unit tests, builds and publishes the app, then launches the published executable on a Windows runner. Its smoke test requires the expected main-window title and a responsive `WM_NULL` probe. This verifies startup and window responsiveness; it does not exercise every control or test a game, graphics driver, Vulkan support, or compatibility.

The Actions artifact is named `VKxd-Launcher-Native-Windows-x64-<commit>` and is retained for 30 days. The workflow does not create a permanent GitHub Release, an installer, or a signed binary.

## Library and local data

The library is empty until the user selects local `.exe` files. The launcher stores the library, per-game graphics profiles, favorite flags, most recent launch timestamps, catalog sources, and install manifests under:

```text
%LOCALAPPDATA%\VKxd\Launcher
```

Removing a library entry does not delete the executable. History currently records the most recent launcher-start time per game; it is not a multi-entry event log. Startup and unhandled WPF exceptions are written, when possible, to:

```text
%LOCALAPPDATA%\VKxd\Launcher\logs\launcher.log
```

The log keeps a current file and one rotated copy. Logging failures do not stop the app.

## Catalog and per-game profiles

Built-in sources include the official DXVK and VKD3D-Proton repositories plus the supplied Ph42oN DXVK GPLAsync and Sporif DXVK async examples. You can add public HTTPS GitHub or GitLab repositories. Release tags and assets come from the repositories' public release APIs; the launcher does not invent versions. Network errors, rate limits, private repositories, or projects without published releases can leave the lists empty.

Select a game's graphics layer, release, and downloadable asset, then associate that asset with the selected game's profile. The profile records the layer at association time; applying is blocked if the selected layer no longer matches, so re-associate an asset after changing layers. Choosing an asset does not install it. DXVK HUD, async, cache, and optional free-form `dxvk.conf` controls are DXVK-only settings; the launcher passes their environment variables only when it starts a game. The per-game configuration content is stored under `%LOCALAPPDATA%\VKxd\Launcher\dxvk-config`, outside the game directory, and selected through `DXVK_CONFIG_FILE`. Leaving it disabled or empty leaves DXVK defaults unchanged. These controls are not applied to VKD3D-Proton. See the [DXVK configuration documentation](https://github.com/doitsujin/dxvk/wiki/Configuration) before overriding defaults.

## Hardware inventory

The app reads CPU vendor/model, Windows caption, installed physical RAM, and available RAM through local WMI queries. It recognizes Jasper Lake only for a CPU model explicitly containing `N5100`; other codenames remain unidentified rather than guessed. GPU names come from `Win32_VideoController`. When a non-integrated adapter is detected, entries classified as integrated by model name are omitted from the primary list.

This WMI inventory does not retrieve dedicated VRAM, so the interface reports it as unavailable instead of estimating it from shared memory. Hardware-based recommendations are heuristics only; they do not verify a Vulkan driver, a game's API, stability, compatibility, or performance.

## Applying and restoring DLLs

Changes to a game directory are explicit. **Apply DLLs from profile** presents an anti-cheat warning and requires confirmation before downloading or replacing files. Downloads are limited to 500 MiB. The launcher checks the advertised size when available and verifies SHA-256 when the release API publishes one; a published hash does not establish that a third-party binary is safe.

Supported package formats are `.zip`, `.tar.gz`, `.tgz`, `.tar.zst`, `.tzst`, and `.tar`. Expanded content is limited to 1 GiB and 10,000 entries. Zstandard streams are decoded with a maximum 128 MiB window. Absolute paths, traversal, wrong-architecture files, and DLLs outside the allowlist are not written into the game directory. The executable's PE architecture determines which package paths are eligible.

The allowed DLL names are:

| Layer | DLLs |
| --- | --- |
| DXVK | `d3d8.dll`, `d3d9.dll`, `d3d10core.dll`, `d3d11.dll`, `dxgi.dll` |
| VKD3D-Proton | `d3d12.dll`, `d3d12core.dll` |

Before replacing an existing DLL for the first time, VKxd saves a local copy and records the installed-file hash under `%LOCALAPPDATA%\VKxd\Launcher\installs`. New files are also recorded so they can be removed during restoration. On later updates, a tracked file is replaced only if its current hash still matches the version last installed by VKxd.

**Restore backups** is a separate explicit action. Restoration replaces or removes only files that still match the installer's recorded hash. Modified files, missing files, changed backups, and incomplete operations are reported as conflicts and preserved; VKxd does not overwrite them automatically. Keep the local backup and install-state files until you have resolved any conflict and completed restoration.

## Launch environment and safety

When VKxd starts a game, it may pass `DXVK_HUD=fps`, `DXVK_ASYNC=1`, or `DXVK_STATE_CACHE=1` according to the saved DXVK profile. `DXVK_ASYNC` is experimental and useful only with a compatible fork. These variables do not install DLLs and do not guarantee that a game will load a layer. VKD3D-Proton does not receive these DXVK-specific variables.

The launcher does not install or replace graphics drivers, inject a layer into an already-running process, verify a Vulkan ICD, or guarantee Windows support for DXVK/VKD3D-Proton. These projects are primarily associated with Wine/Proton workflows. Replacing game-directory DLLs can break a game, violate its rules, trigger anti-cheat, or result in a suspension or ban. Confirm that the game's publisher permits the change; do not use it with protected games unless explicitly allowed.

## Native app updates

At startup, and on request from **Sobre e ajuda**, the app asynchronously checks the public GitHub Releases API for tags matching `native-windows-beta.*`. The current informational version is `native-windows-beta.0`; only a newer numeric suffix is offered. Offline and API errors leave the app usable. The launcher opens the official release page for manual download; it never installs updates automatically.

## Sources

- [DXVK releases](https://github.com/doitsujin/dxvk/releases)
- [VKD3D-Proton releases](https://github.com/HansKristian-Work/vkd3d-proton/releases)
- [DXVK GPLAsync — Ph42oN](https://gitlab.com/Ph42oN/dxvk-gplasync)
- [DXVK async — Sporif](https://github.com/Sporif/dxvk-async/releases)
- [Microsoft WPF documentation](https://learn.microsoft.com/dotnet/desktop/wpf/)

## License

No repository-wide `LICENSE` file is present. This README grants no additional license. .NET and third-party dependencies remain subject to their upstream licenses; contact the repository owner before redistributing VKxd Launcher.
