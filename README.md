# VKxd Launcher — Native Rust (Experimental)

This experimental branch, `rust-experimental`, contains the Rust-native Windows desktop implementation of VKxd Launcher. It is maintained independently from `main` (Electron) and `native-windows` (WPF/C#); it does not replace or merge into those branches.

The interface is written in Brazilian Portuguese and uses a native `egui`/`eframe` window with the `wgpu` renderer. It does not embed HTML, Electron, Chromium, or a WebView. See [`NativeRust/README.md`](NativeRust/README.md) for features, safeguards, build instructions, and limitations.

## Build and test

With stable Rust installed, run from the repository root:

```powershell
cargo fmt --manifest-path NativeRust/Cargo.toml --check
cargo test --manifest-path NativeRust/Cargo.toml --locked
cargo build --manifest-path NativeRust/Cargo.toml --locked --release
```

The Windows x64 executable is written to `NativeRust/target/release/vkxd-launcher.exe`. GitHub Actions runs formatting, unit tests, a Windows release build, and a strict native-window smoke test before uploading a 30-day artifact. No signed installer or permanent GitHub release is provided. A successful compile alone is not proof that the main window opened.

## Validation status

The latest Windows run, [47032757983](https://github.com/katakishi0/launchek/actions/runs/47032757983), passed formatting, 25 unit tests, and the release build, but failed the strict native-window smoke. At startup, `wgpu` reported `Failed to create wgpu adapter, no suitable adapter found: request_adapters returned None`; the smoke observed the startup-error window `VKxd Launcher — falha ao abrir` instead of `VKxd Launcher — Rust nativo`. No executable artifact was uploaded. **This branch is not Windows-smoke-validated and must not be described or distributed as a verified working build.**
