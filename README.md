# VKxd Launcher — branch Rust nativo

Esta branch, `native-rust`, contém uma variante desktop feita em Rust com janela `egui/eframe`, sem aplicação web, Electron, Chromium ou WebView. A branch `main` continua com a versão Electron; `native-windows` contém a alternativa WPF/C#.

O código Rust e as instruções estão em [`NativeRust/`](NativeRust/README.md). No Windows com Rust stable, rode:

```powershell
cargo fmt --manifest-path NativeRust/Cargo.toml --check
cargo test --manifest-path NativeRust/Cargo.toml --locked
cargo build --manifest-path NativeRust/Cargo.toml --locked --release
```

O executável é `NativeRust/target/release/vkxd-launcher.exe`. O workflow [Build VKxd Launcher Rust Native for Windows](.github/workflows/native-rust.yml) testa, compila x64 e executa um smoke test Windows que verifica se a janela principal aparece e responde.

A versão Rust oferece biblioteca local, cadastro de jogos `.exe`, inventário de CPU/RAM/GPU sem estimar VRAM, consulta de releases públicas do GitHub/GitLab, perfis e aplicação/restauração explícita de DLLs DXVK/VKD3D por jogo com backup e verificação de conflitos. Aplicar camadas pode acionar anti-cheat; isso não garante compatibilidade ou desempenho. Consulte o [README da versão nativa](NativeRust/README.md) para segurança e limitações.
