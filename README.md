# VKxd Launcher — branch Rust nativo

Esta branch, `native-rust`, contém uma variante desktop **feita em Rust**, com interface nativa egui/eframe. Não usa aplicação web, HTML/JavaScript, Electron, Chromium ou WebView. A branch `main` continua com a versão Electron; a branch `native-windows` contém uma alternativa WPF/C#.

O código Rust fica em [`NativeRust/`](NativeRust/README.md). No Windows com Rust stable:

```powershell
cargo fmt --manifest-path NativeRust/Cargo.toml --check
cargo build --manifest-path NativeRust/Cargo.toml --locked --release
```

O executável será gerado em `NativeRust/target/release/vkxd-launcher.exe`. O workflow [Build VKxd Launcher Rust Native for Windows](.github/workflows/native-rust.yml) compila a aplicação no runner Windows em cada push para `native-rust` e disponibiliza o executável x64 como artifact do Actions por 30 dias.

A variante inclui biblioteca local vazia, cadastro de jogos `.exe`, abertura do executável selecionado, persistência local, perfis gráficos por jogo, inventário CPU/RAM/GPU e consulta de releases públicas do GitHub/GitLab. Consulte [as notas de implementação e limitações](NativeRust/README.md).

Os perfis DXVK/VKD3D são preferências guardadas localmente; esta versão não baixa nem instala DLLs, não injeta camadas e não altera o jogo. As recomendações são heurísticas; o app não testa compatibilidade Vulkan ou desempenho.
