# Native Rust validation plan

## Current scope

Maintain the experimental branch `rust-experimental` independently from `main` (Electron) and `native-windows` (WPF/C#). Keep the UI in Brazilian Portuguese, the README documentation in professional English, and the library empty until the user manually adds games. Preserve explicit, separately confirmed DLL installation/restoration and the existing safety constraints.

## Validation gates

1. `cargo fmt --manifest-path NativeRust/Cargo.toml --check` passes.
2. `cargo test --manifest-path NativeRust/Cargo.toml --locked` passes.
3. `cargo build --manifest-path NativeRust/Cargo.toml --locked --release` passes.
4. Verify the Rust application has no Electron, Chromium, HTML, or WebView dependency or implementation.
5. Run `.github/workflows/native-rust.yml` on Windows. Require the exact `VKxd Launcher — Rust nativo` window and a successful `WM_NULL` probe. A compiler success or error dialog is not a pass.
6. Only after the smoke passes, record the workflow run, artifact name and retention, and update the branch's validation status. If it fails, preserve the failure as pending and diagnose from the actual log.

## Status at last documentation update

The last recorded strict Windows smoke (run `46992720345`) failed because the prior OpenGL renderer reported `egui_glow requires opengl 2.0+` and displayed the startup-error dialog. The renderer has been switched to `wgpu`, but no subsequent Windows smoke result has yet validated that change. The Rust implementation is therefore **not yet verified as functional on Windows**.
