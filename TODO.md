# VKxd Launcher — Native Rust TODO

This checklist is specific to the independent `rust-experimental` branch.

- [x] **Native desktop shell:** use Rust with `egui`/`eframe`; do not embed HTML, Electron, Chromium, or WebView.
- [x] **Brazilian Portuguese interface:** provide navigation for home, library, favorites, history, per-game profiles, release catalog, system information, and help.
- [x] **Manual library:** start empty, let users select executable files explicitly, and remove library records without deleting game executables.
- [x] **Local state:** persist library entries, favorites, profiles, and the last launch time per game; support defaults for older records.
- [x] **Discovery and inventory:** provide title/path search, sorting, CPU/RAM/GPU reporting without invented VRAM, cautious Intel/AMD normalization, limited explicit codename inference, and qualified heuristic recommendations.
- [x] **Release catalog:** read public release metadata from GitHub/GitLab sources, including official DXVK/VKD3D-Proton and documented community examples; do not invent tags, assets, or hashes.
- [x] **Explicit DLL operations:** keep installation and restoration distinct and confirmed; retain HTTPS/host restrictions, size and extraction limits, architecture/API allowlists, backups, hashes, and conflict-preserving restore behavior.
- [x] **Warnings and scope:** explain anti-cheat, game terms, failure/ban risks, and the limited DXVK/VKD3D-Proton/fork scope of optional settings.
- [x] **Strict Windows smoke:** require the exact main-window title and a `WM_NULL` response; reject startup-error dialogs.
- [ ] **Windows validation after renderer/UI changes:** run the latest workflow on `rust-experimental`; only mark the variant verified if the strict main-window smoke passes.
- [ ] **Artifact verification:** after a passing workflow, record its run ID, exact artifact name, retention, and smoke evidence in the release notes.

The latest strict Windows smoke, workflow [47032757983](https://github.com/katakishi0/launchek/actions/runs/47032757983), failed because `wgpu` found no suitable adapter and the application showed its startup-error window. Formatting, 25 unit tests, and the release build passed, but the main window did not open and no executable artifact was uploaded.
