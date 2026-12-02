# VKxd Launcher — Rust nativo

Esta variante é um aplicativo desktop em Rust com janela `egui/eframe`, sem HTML, Electron, Chromium ou WebView. A branch é `native-rust`; `main` mantém a variante Electron e `native-windows` mantém o aplicativo WPF/C#.

## Compilar e testar

No Windows com Rust stable, execute da raiz do repositório:

```powershell
cargo fmt --manifest-path NativeRust/Cargo.toml --check
cargo test --manifest-path NativeRust/Cargo.toml --locked
cargo build --manifest-path NativeRust/Cargo.toml --locked --release
```

O `.exe` fica em `NativeRust/target/release/vkxd-launcher.exe`. O workflow `.github/workflows/native-rust.yml` executa formatação e testes, compila x64 em Windows e tenta abrir o executável. O smoke test procura uma janela cujo título começa com “VKxd Launcher” e envia uma sondagem de resposta à janela antes de fechar o processo. Esse teste de CI é a validação real de janela; uma compilação local ou `cargo check` sozinhos não comprovam que a janela abre.

Falhas de inicialização e panics são registradas em `launcher.log` na pasta de dados local do aplicativo (normalmente `%LOCALAPPDATA%\VKxd\LauncherRust\launcher.log`); em Windows o app também tenta exibir um diálogo de erro.

## O que o launcher faz

A biblioteca começa vazia. O usuário escolhe executáveis `.exe` para adicionar; a lista e os perfis ficam em armazenamento local. Remover uma entrada não apaga o executável, e o app bloqueia a remoção da entrada enquanto existir um backup VKxd pendente. “Iniciar executável” abre o jogo a partir da pasta dele e aplica ao processo somente as variáveis do perfil selecionado.

O inventário lê CPU/RAM com `sysinfo` e nomes de adaptadores gráficos via WMI no Windows. VRAM não é estimada com memória compartilhada. A interface omite nomes reconhecidos como integrados quando também encontra outro adaptador. O codinome só é inferido em casos explícitos; recomendações são heurísticas, não testes de Vulkan, compatibilidade, estabilidade ou desempenho.

O catálogo aceita repositórios públicos HTTPS do GitHub e GitLab e consulta metadados de releases. Para uma release, tenta reconhecer assets `.zip`, `.tar.gz`, `.tgz` e `.tar.zst`. Quando o provedor publica um SHA-256, o launcher compara o valor antes de extrair o pacote; sem hash publicado, mostra o aviso correspondente. Nem a presença de um hash nem a URL do projeto comprovam que um binário de terceiros é seguro ou compatível.

## Aplicação e reversão de camadas

Baixar e instalar não acontece ao selecionar uma release. O usuário precisa escolher o pacote no perfil do jogo e confirmar explicitamente a alteração. O launcher limita o download e a extração, aceita apenas assets HTTPS de hosts GitHub/GitLab previstos, e extrai somente DLLs permitidas para a camada e arquitetura selecionadas. DXVK requer `d3d11.dll` e `dxgi.dll`; VKD3D-Proton requer `d3d12.dll` e `d3d12core.dll`. Pacotes fora desses padrões são recusados sem instalação.

Os arquivos são aplicados ao diretório do executável daquele jogo. DLLs preexistentes são copiadas para backup local antes da substituição. A reversão só restaura ou remove DLLs que ainda correspondem ao hash da versão aplicada; se o arquivo tiver mudado, o app o preserva e informa o conflito. O manifesto de backup também é vinculado à pasta do jogo selecionado. Mantenha o launcher e os arquivos de backup até concluir a reversão.

Para perfis DXVK, o launcher pode definir `DXVK_HUD`, desativar o cache de estado via `DXVK_STATE_CACHE=0` e definir `DXVK_ASYNC=1` quando o usuário seleciona um fork e marca a opção experimental. O fork precisa documentar e implementar essa opção. Para VKD3D-Proton, `VKD3D_CONFIG` é uma configuração opcional em texto; os valores reconhecidos dependem da versão usada. Variáveis por si só não instalam nem garantem carregamento das DLLs.

## Riscos e limites

DXVK e VKD3D-Proton são projetos voltados principalmente a Wine/Proton; o uso nativo no Windows não é garantia de suporte a jogos. A instalação local de DLLs pode causar falhas, corrupção de arquivos ou alertas e banimento por anti-cheat. Só aplique em jogos que você controla, feche o jogo antes de alterar os arquivos e mantenha cópias de segurança. As camadas não substituem um driver Vulkan compatível, e o launcher não promete compatibilidade ou ganhos de desempenho.

O smoke test de janela é executado por GitHub Actions no Windows. Neste ambiente de desenvolvimento foi possível rodar testes unitários, compilar para Windows x64 e gerar um executável, mas não iniciar uma janela Windows para confirmar comportamento visual. Consulte também as [notas técnicas dos pacotes e fontes upstream](INTEGRATION_NOTES.md).
