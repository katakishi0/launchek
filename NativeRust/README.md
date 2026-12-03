# VKxd Launcher — Native Rust for Windows (Experimental)

VKxd Launcher is an experimental native Windows desktop launcher implemented in Rust with `egui`/`eframe` and the `wgpu` renderer. Its user interface is in Brazilian Portuguese. This independent `rust-experimental` branch does not use HTML, Electron, Chromium, or a WebView. The other implementations remain on `main` (Electron) and `native-windows` (WPF/C#).

## Build and test

Install stable Rust and run these commands from the repository root:

```powershell
cargo fmt --manifest-path NativeRust/Cargo.toml --check
cargo test --manifest-path NativeRust/Cargo.toml --locked
cargo build --manifest-path NativeRust/Cargo.toml --locked --release
```

The release executable is `NativeRust/target/release/vkxd-launcher.exe`. The workflow in `.github/workflows/native-rust.yml` performs these checks on Windows, runs the strict window smoke test, and uploads the executable as a GitHub Actions artifact retained for 30 days. No signed installer or permanent GitHub release is provided. The smoke test requires the exact main-window title `VKxd Launcher — Rust nativo` and a successful `WM_NULL` responsiveness probe; an error dialog is not accepted as success.

## Current validation status

Windows run [47032757983](https://github.com/katakishi0/launchek/actions/runs/47032757983) passed formatting, 25 unit tests, and the release build, but failed the strict smoke test. `wgpu` returned `Failed to create wgpu adapter, no suitable adapter found: request_adapters returned None`, and the smoke found the startup-error window rather than the required main window. No executable artifact was uploaded. Local formatting, tests, and release builds do not establish that the Windows window opens. Do not label this experimental branch functional or distribute it as verified until a later strict smoke run passes.

## Features

- The library starts empty. Users choose `.exe` files manually; removing a library entry does not delete the executable. Library records, favorites, per-game profiles, and the latest launch time per game are stored locally. History is the most recent launch timestamp, not a full launch log.
- Search filters games by title or executable path; library views can be sorted alphabetically or by recent activity. Favorites are explicit user toggles.
- System information includes CPU vendor/model where identifiable, installed and available RAM, and Windows graphics-adapter names. The app does not estimate VRAM. It omits recognized integrated adapters when another adapter is present and explains that choice. Codename inference is deliberately limited to the explicit Intel N5100/Jasper Lake mapping; recommendations are heuristics, not compatibility tests.
- Users can inspect public releases from approved GitHub and GitLab repositories, including official DXVK and VKD3D-Proton sources and the documented Ph42oN GPLAsync and Sporif async examples. Repository and asset URLs are restricted to approved HTTPS hosts; tags and release metadata come from provider APIs rather than fabricated version data.
- Profiles expose per-game environment options, including DXVK HUD/cache variables, the opt-in DXVK async variable for a selected fork, and the optional `VKD3D_CONFIG` string. These settings depend on the selected layer/fork and do not guarantee that a game reads them.
- Applying a selected DLL package and restoring originals are separate, explicit, confirmation-gated operations. The installer validates archive size and expansion limits, accepted hosts, architecture, expected DLL names, and any upstream SHA-256 digest it receives. It backs up existing files and records installed hashes. Restoration preserves and reports files that have changed since installation.

## DLL safety and compatibility

Selecting a release does not download or modify a game. Installation begins only after a user selects a package for a game and confirms. Restoration is a separate confirmed action. Keep the launcher's local backup data until restoration is complete.

DXVK and VKD3D-Proton primarily target Wine/Proton environments. Their use in native Windows games is not guaranteed to work. DLL changes can prevent a game from starting, violate publisher terms, trigger anti-cheat, or lead to suspension or a ban. Do not apply graphics layers to protected games without the publisher's authorization. The launcher does not install or modify drivers, inject code into running processes, verify a Vulkan ICD, bypass protections, or promise compatibility, stability, or performance.

## Diagnostics and upstream sources

Startup errors and panics are logged to `launcher.log` under the application data directory resolved by `ProjectDirs`; the Windows startup path also attempts to show an error dialog. The strict smoke test searches this data directory recursively when collecting diagnostics.

- [DXVK](https://github.com/doitsujin/DXVK)
- [VKD3D-Proton](https://github.com/HansKristian-Work/vkd3d-proton)
- [Ph42oN DXVK GPLAsync](https://github.com/Ph42oN/dxvk-gplasync)
- [Sporif DXVK async](https://github.com/Sporif/dxvk-async)
