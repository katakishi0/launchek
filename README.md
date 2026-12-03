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

The latest recorded Windows run before the current renderer changes was workflow [46992720345](https://github.com/katakishi0/launchek/actions/runs/46992720345). It failed the strict smoke test: the former OpenGL renderer reported `egui_glow requires opengl 2.0+` and showed the startup-error dialog instead of the main window. The renderer was changed to `wgpu`; that change and the expanded interface still require a fresh Windows workflow and passing smoke test. **Do not treat this branch as Windows-smoke-validated or distribute its executable as a verified working build until that workflow passes.**
