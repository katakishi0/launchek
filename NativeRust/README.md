# VKxd Launcher — Rust nativo

Este diretório contém uma variante desktop **implementada em Rust**, com janela e interface nativas desenhadas por `egui/eframe`. Ela não usa HTML, JavaScript, Electron, Chromium ou WebView. A branch dessa versão é `native-rust`; `main` continua com o app Electron e `native-windows` contém a variante WPF/C#.

## Compilar no Windows

Instale a toolchain stable do Rust e execute a partir da raiz do repositório:

```powershell
cargo build --manifest-path NativeRust/Cargo.toml --release
```

O executável é `NativeRust/target/release/vkxd-launcher.exe`. Para validar antes de gerar a release:

```powershell
cargo fmt --manifest-path NativeRust/Cargo.toml --check
cargo test --manifest-path NativeRust/Cargo.toml --locked
cargo build --manifest-path NativeRust/Cargo.toml --locked --release
```

O workflow `.github/workflows/native-rust.yml` executa build no runner Windows ao enviar commits para `native-rust` ou ao ser iniciado manualmente, então anexa o executável x64 como artefato por 30 dias.

## O que a versão implementa

A UI usa uma janela nativa Rust/egui; o seletor de arquivos permite adicionar executáveis `.exe`; a biblioteca e os perfis são salvos localmente sob a pasta de dados do usuário. Iniciar jogo executa o binário selecionado com a pasta do jogo como diretório de trabalho. Remover uma entrada não apaga o arquivo original.

A CPU e a RAM são consultadas por `sysinfo`; em Windows, os nomes dos adaptadores gráficos são consultados via WMI. VRAM dedicada não é inferida nem reportada pelo launcher a partir de memória compartilhada. Quando identifica nomes comuns de iGPU e também outro adaptador, a UI omite os nomes integrados. O codinome só é inferido para correspondências explícitas, como N5100/Jasper Lake.

O catálogo aceita URLs HTTPS públicas do GitHub e GitLab, lista metadados de releases e permite escolher a tag para salvar no perfil. Há exemplos para DXVK GPLAsync e Sporif DXVK async. Recomendações são heurísticas, não testes de compatibilidade.

## Limites importantes

Perfis DXVK/VKD3D, releases, HUD, Async e cache são **preferências locais**. Esta versão não baixa, verifica, extrai, instala nem injeta DLLs; não modifica os arquivos do jogo e não confirma suporte Vulkan, compatibilidade, estabilidade ou desempenho. A abertura nativa apenas inicia o executável escolhido.
