<div align="center">
  <img src="public/favicon.svg" width="76" alt="VKxd Launcher mark" />
  <h1>VKxd Launcher</h1>
  <p>A native Windows game library with explicit, per-game graphics-layer management.</p>
  <p>
    <a href="https://github.com/katakishi0/launchek/actions/workflows/native-windows.yml">Download a Windows build</a>
    · <a href="#getting-started">Getting started</a>
    · <a href="Native/README.md">Technical guide</a>
    · <a href="https://github.com/katakishi0/launchek/issues">Report an issue</a>
  </p>
  <p><a href="https://github.com/katakishi0/launchek/actions/workflows/native-windows.yml"><img src="https://github.com/katakishi0/launchek/actions/workflows/native-windows.yml/badge.svg?branch=native-windows" alt="Windows native build status" /></a></p>
</div>

VKxd Launcher is the **native WPF / C# variant** on the `native-windows` branch. It is a Windows desktop application—not a web app—and does not use Electron, Chromium, or a WebView. The interface is in Brazilian Portuguese. The library starts empty: you choose which local `.exe` files to add.

> **Build availability:** The Windows workflow uploads a self-contained x64 executable as a GitHub Actions artifact and retains it for 30 days. This repository does not currently publish a permanent GitHub Release or installer, and the executable is not digitally signed.

> **Latest Windows validation:** [workflow run 47008493038](https://github.com/katakishi0/launchek/actions/runs/47008493038) for commit `a4997542467bdee5d30760c1bcdb684c696e4165` passed the unit tests, build, publish, real-window smoke (`VKxd Launcher` appeared and responded), and artifact upload. The executable artifact is available until 2027-01-02 01:05 UTC.

## Features

- **Local library:** add, launch, remove, search, and sort games; mark favorites; view recently launched games and each game's most recent launch time. Removing an entry does not delete the executable.
- **Per-game profiles:** choose official DXVK, the supplied Ph42oN DXVK GPLAsync or Sporif DXVK async examples, or official VKD3D-Proton. DXVK-only HUD, cache, and experimental async controls are separated from VKD3D-Proton.
- **Public release catalog:** query published GitHub and GitLab releases, review their tags and assets, and add public HTTPS repositories of your own. The app does not invent release versions.
- **Explicit DLL operations:** applying a selected package requires confirmation. An asset is bound to the graphics layer selected at association time, and applying is blocked if that layer changes. Downloads and extraction are bounded, DLL names and executable architecture are checked, existing files are backed up, and restoration preserves files that no longer match the launcher's recorded hashes.
- **Local hardware overview:** read CPU vendor/model, total and available RAM, and Windows graphics-adapter names. Jasper Lake is inferred only for a model explicitly matching Intel N5100. Integrated graphics are omitted from the primary list when a discrete adapter is detected. This WMI inventory does not report VRAM, so the app does not estimate it.
- **Heuristic guidance:** recommendations are informational starting points, not Vulkan, compatibility, stability, or performance tests.

## Getting started

1. Open the [Windows native workflow](https://github.com/katakishi0/launchek/actions/workflows/native-windows.yml) and select a successful run for `native-windows`.
2. Download and extract the `VKxd-Launcher-Native-Windows-x64-<commit>` artifact.
3. Run `VKxd.Launcher.exe`. The published executable is self-contained; no separate .NET runtime installation is required.
4. Choose **Adicionar jogo** and select a game's executable. The library is intentionally empty until you add one.
5. To use a graphics layer, choose a game, select a published release asset in **Catálogo**, associate that asset with the game, and explicitly apply or restore the DLLs as needed.

Artifacts expire after 30 days. Use a current successful workflow run rather than an old artifact.

## Build from source

Use Windows and the .NET 10 SDK. From the repository root:

```powershell
dotnet test Native/VKxd.Launcher.Tests/VKxd.Launcher.Tests.csproj -c Release
dotnet build Native/VKxd.Launcher/VKxd.Launcher.csproj -c Release -r win-x64
dotnet publish Native/VKxd.Launcher/VKxd.Launcher.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true
```

The published executable is written to `Native/VKxd.Launcher/bin/Release/net10.0-windows/win-x64/publish/VKxd.Launcher.exe`. The [GitHub Actions workflow](.github/workflows/native-windows.yml) runs the installer/profile unit tests, builds and publishes the app, then checks that the published WPF window appears with the expected title and responds to a Windows message. That smoke test validates startup responsiveness—not every UI action or compatibility with a game, driver, or Vulkan.

## Safety and limitations

Selecting a layer or release does not change a game. The launcher applies only its allowlisted DLLs after a separate confirmation; restoration is also explicit. It does not install or replace graphics drivers, inject code into a running process, verify a Vulkan ICD, or guarantee that DXVK/VKD3D-Proton works with a Windows game. VKD3D-Proton is primarily developed for Proton/Wine; behavior on Windows depends on the game and driver.

Third-party forks and their release assets are not reviewed or endorsed by VKxd Launcher. Replacing game DLLs can break files, violate a game's terms, trigger anti-cheat, or lead to a suspension or ban. Do not apply layers to protected games unless their publisher explicitly permits it. Read the [technical guide](Native/README.md) for archive handling, backup behavior, storage paths, and other safeguards.

## Troubleshooting

- **The window does not appear:** use a fresh artifact from a successful `native-windows` workflow run. Startup failures and unhandled WPF exceptions are written to `%LOCALAPPDATA%\VKxd\Launcher\logs\launcher.log` when logging is available. The executable is unsigned, so review any Windows security prompt before running it.
- **No releases or assets are listed:** confirm that the repository is public and has published releases. GitHub/GitLab rate limits, network access, or a repository without release assets may prevent results.
- **A restore reports a conflict:** the launcher deliberately avoids overwriting a game DLL that changed after VKxd installed it. Resolve that file manually; do not delete the backup or install-state records until you have confirmed which copy to keep.
- **Hardware values are missing:** WMI exposes different fields depending on Windows and the display driver. This build reports VRAM as unavailable rather than deriving it from shared memory or an unreliable estimate.

## Technical sources

- [DXVK releases](https://github.com/doitsujin/dxvk/releases)
- [VKD3D-Proton releases](https://github.com/HansKristian-Work/vkd3d-proton/releases)
- [DXVK GPLAsync — Ph42oN](https://gitlab.com/Ph42oN/dxvk-gplasync)
- [DXVK async — Sporif](https://github.com/Sporif/dxvk-async/releases)
- [Microsoft WPF documentation](https://learn.microsoft.com/dotnet/desktop/wpf/)

## Credits and license

The branch-local brand mark is [`public/favicon.svg`](public/favicon.svg). Prototype image credits, including watermarked assets not used by the current interface, are listed in [`public/assets/credits.txt`](public/assets/credits.txt). .NET and all third-party packages retain their respective licenses.

There is no repository-wide `LICENSE` file at this time. This README grants no additional license; contact the repository owner before redistributing the project.
