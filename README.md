<div align="center">
  <h1>VKxd Launcher</h1>
  <p>A Windows game-library launcher with three independent desktop implementations.</p>
  <p>
    <a href="https://github.com/katakishi0/launchek/releases/tag/electron-v0.2.0">Official Electron release · v0.2.0</a>
    · <a href="https://github.com/katakishi0/launchek/releases">All releases</a>
    · <a href="https://github.com/katakishi0/launchek/issues">Report an issue</a>
  </p>
</div>

VKxd Launcher provides a locally managed library for Windows game executables. Each implementation lives on its own branch; `main` is this project overview, not the application source. The interface is in Brazilian Portuguese, the library starts empty, and users add games manually. No game catalogue, game files, or promotional entries are preloaded.

## Electron interface

The following screenshot shows the Electron desktop application's empty-library home screen. Games and system data are not fabricated in the library view.

![VKxd Launcher Electron desktop showing its empty library and manual add-game controls](https://raw.githubusercontent.com/katakishi0/launchek/electron/docs/screenshots/vkxd-electron-home.png)

## Choose an implementation

| Variant | Source branch | Stack | Release channel | Overview |
|---|---|---|---|---|
| Electron | [`electron`](https://github.com/katakishi0/launchek/tree/electron) | Electron, Vite, JavaScript | Stable `v0.2.0` | Desktop application with a separate browser development preview. See its README for downloads, scope, build requirements, and limits. |
| Native Windows | [`native-windows`](https://github.com/katakishi0/launchek/tree/native-windows) | C#, WPF, .NET | Beta | Windows-native desktop application. Its README documents the current feature set, installer, tests, and build process. |
| Native Python | [`native-python`](https://github.com/katakishi0/launchek/tree/native-python) | Python, PySide6 | Beta | Windows-native desktop application. Its README documents the current feature set, installer, tests, and build process. |

The variants are independent implementations, not interchangeable builds of one shared codebase. Their feature sets and safeguards differ; consult the selected branch's README rather than assuming feature parity. Native Python and WPF use native desktop UI frameworks and do not embed Electron, Chromium, HTML, or a WebView.

## Downloads

- **Electron v0.2.0:** [official stable release](https://github.com/katakishi0/launchek/releases/tag/electron-v0.2.0) provides the Windows x64 installer and portable ZIP, each with a SHA-256 sidecar. The portable ZIP does not require installation; application data is still stored in the user's Windows profile.
- **Native Python Beta:** [release assets](https://github.com/katakishi0/launchek/releases/tag/native-python-beta.1) include the standalone executable, portable ZIP, per-user Setup installer, and checksums.
- **Native Windows/WPF Beta:** [release assets](https://github.com/katakishi0/launchek/releases/tag/native-windows-beta.1) include the standalone executable, portable ZIP, per-user Setup installer, and checksums.

Check the matching branch README for supported Windows architecture, data-storage behavior, and installation guidance. Beta releases are prerelease software. Build artifacts from GitHub Actions are separate from permanent Release assets and expire according to workflow retention.

## Shared design principles

- **Your library, your choices:** add local game executables explicitly; removing a library entry does not imply deleting the game.
- **No silent changes:** review each implementation's documented behavior before using graphics-layer options or applying file changes. The Electron variant only passes a `DXVK_CONFIG_FILE` path when explicitly enabled; the native variants have their own separately confirmed package operations.
- **Local scope:** the launcher is not a game storefront and does not include game installers or game binaries.
- **No compatibility promises:** hardware notes and graphics-layer recommendations are informational, not compatibility, stability, performance, or Vulkan-driver tests.

Replacing game DLLs or using third-party graphics components can break a game, violate its terms, trigger anti-cheat, or result in a suspension or ban. Review the publisher's rules and each upstream project's documentation. See the implementation-specific safety sections for exact behavior; the variants do not all modify game files in the same way.

## Source branches and contribution

- [`electron`](https://github.com/katakishi0/launchek/tree/electron) — Electron desktop source, browser preview, Windows workflow, and implementation guide.
- [`native-windows`](https://github.com/katakishi0/launchek/tree/native-windows) — native C# / WPF source, Windows workflow, and implementation guide.
- [`native-python`](https://github.com/katakishi0/launchek/tree/native-python) — native Python / PySide6 source, Windows workflow, and implementation guide.

Please open an [issue](https://github.com/katakishi0/launchek/issues) to report a problem. Include the application variant, release or commit, Windows version, and steps to reproduce; remove personal paths or other sensitive information from logs first.

## License and redistribution

There is no repository-wide `LICENSE` file at this time. Third-party dependencies and assets retain their respective licenses. This README and the existence of public source do not grant permission to redistribute VKxd Launcher; contact the repository owner for authorization.
