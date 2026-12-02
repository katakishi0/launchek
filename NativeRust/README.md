# VKxd Launcher — Rust nativo

Esta variante é um aplicativo desktop em Rust com janela `egui/eframe`, sem HTML, Electron, Chromium ou WebView. A branch é `native-rust`; `main` mantém a variante Electron e `native-windows` mantém o aplicativo WPF/C#.

## Compilar e testar

No Windows com Rust stable, execute da raiz do repositório:

```powershell
cargo fmt --manifest-path NativeRust/Cargo.toml --check
cargo test --manifest-path NativeRust/Cargo.toml --locked
cargo build --manifest-path NativeRust/Cargo.toml --locked --release
```

O `.exe` fica em `NativeRust/target/release/vkxd-launcher.exe`. O workflow `.github/workflows/native-rust.yml` executa formatação, testes, build x64 no Windows e um smoke test que exige o título exato da janela principal `VKxd Launcher — Rust nativo` e uma resposta à sondagem `WM_NULL`. Uma compilação local ou `cargo check` sozinhos não comprovam que a janela abre.

## Diagnóstico de inicialização

Falhas de inicialização e panics são registradas em `launcher.log` dentro do diretório de dados local retornado por `ProjectDirs` (sob `%LOCALAPPDATA%\VKxd\LauncherRust`). No Windows, o app também tenta exibir um diálogo de erro. O smoke test procura o log recursivamente dentro dessa pasta para não depender de um subdiretório presumido.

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

## Validação de janela

A execução Actions `46991142390` passou formatação, 19 testes e build Windows, mas o smoke antigo aceitou qualquer janela com título começando por `VKxd Launcher`; encontrou **`VKxd Launcher — falha ao abrir`**, que é o diálogo de erro mostrado quando `run_app()` falha. Portanto, esse status verde não validou a janela principal. O smoke foi corrigido para exigir `VKxd Launcher — Rust nativo` e a execução `46992190929` agora falhou corretamente diante do diálogo de erro. Essa execução ainda não encontrou o arquivo de log usando o caminho presumido; o script subsequente foi ajustado para procurar `launcher.log` recursivamente sob a pasta de dados local. O motivo interno do erro de inicialização continua desconhecido e a nova validação está pendente. **Não trate nem distribua o executável Rust como funcional até que esse smoke estrito passe.** Consulte também as [notas técnicas dos pacotes e fontes upstream](INTEGRATION_NOTES.md).
