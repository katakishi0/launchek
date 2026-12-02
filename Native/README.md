# VKxd Launcher — Windows nativo

Esta pasta contém a variante **aplicativo Windows nativo**, feita em C#/.NET 10 e WPF. Ela não renderiza interface web e não depende de Vite, Chromium ou Electron. A branch desta variante é `native-windows`; `main` mantém a versão anterior baseada em Electron.

## Compilar e testar no Windows

Instale o .NET 10 SDK e rode na raiz do repositório:

```powershell
dotnet build Native/VKxd.Launcher/VKxd.Launcher.csproj -c Release -r win-x64
dotnet test Native/VKxd.Launcher.Tests/VKxd.Launcher.Tests.csproj -c Release
dotnet publish Native/VKxd.Launcher/VKxd.Launcher.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true
```

O executável publicado fica em `Native/VKxd.Launcher/bin/Release/net10.0-windows/win-x64/publish/VKxd.Launcher.exe`. O workflow `.github/workflows/native-windows.yml` compila no runner Windows, inicia o executável publicado e verifica se a janela principal aparece com o título esperado e responde antes de publicar o executável como artefato do Actions por 30 dias. Essa verificação é um teste de inicialização/responsividade, não valida compatibilidade de jogos, drivers ou Vulkan.

## Diagnósticos de inicialização

Falhas ao construir/mostrar a janela e exceções não tratadas do dispatcher WPF são exibidas ao usuário e registradas em `%LOCALAPPDATA%\VKxd\Launcher\logs\launcher.log`. Exceções não tratadas no domínio do processo e tarefas não observadas também são registradas quando possível. O log tem rotação simples, mantendo o arquivo atual e uma cópia anterior; problemas de escrita do log não interrompem o app.

## Biblioteca e catálogo

Jogos são adicionados por seletor de `.exe`; biblioteca, fontes e perfis ficam em `%LOCALAPPDATA%\VKxd\Launcher`. Remover um jogo da biblioteca não apaga seus arquivos. O inventário de hardware usa WMI local. As recomendações são heurísticas informativas, não verificações de suporte a Vulkan ou compatibilidade.

O catálogo consulta releases públicas de projetos HTTPS no GitHub e GitLab, expondo os assets disponíveis, URLs de download, tamanho quando a API o informa e SHA-256 quando publicado. Selecione uma release e um asset, escolha o jogo na biblioteca e use **Associar asset ao jogo selecionado**. O asset escolhido, a camada e as opções de perfil são persistidos separadamente por jogo.

## Aplicar e restaurar DXVK/VKD3D

A alteração da pasta do jogo é explícita. **Aplicar DLLs do perfil** solicita confirmação com aviso de anti-cheat, baixa o asset HTTPS escolhido (limite de 500 MiB), confere o tamanho anunciado quando disponível e valida o SHA-256 quando publicado. A extração tem limite de 1 GiB de conteúdo e 10.000 entradas; somente DLLs allowlist são consideradas, em pastas que correspondam à arquitetura PE detectada do executável:

- DXVK: `d3d8.dll`, `d3d9.dll`, `d3d10core.dll`, `d3d11.dll` e `dxgi.dll`.
- VKD3D-Proton: `d3d12.dll` e `d3d12core.dll`.

São suportados `.zip`, `.tar.gz`, `.tgz`, `.tar.zst`, `.tzst` e `.tar`. Arquivos Zstandard são descompactados em streaming por `ZstdSharp.Port` com janela de decodificação limitada a 128 MiB; também se aplicam limites de 1 GiB de conteúdo expandido e 10.000 entradas. Caminhos absolutos, traversal e conteúdo fora da arquitetura/lista permitida não são extraídos para a pasta do jogo. Assets sem DLLs correspondentes à camada/arquitetura selecionada são recusados.

Antes da primeira substituição de cada DLL existente, o launcher grava uma cópia local em `%LOCALAPPDATA%\VKxd\Launcher\installs`; arquivos novos também são registrados para remoção na restauração. Em aplicações seguintes, uma DLL rastreada só pode ser atualizada se seu SHA-256 ainda corresponder à cópia instalada pelo launcher. **Restaurar backups** substitui/remove somente arquivos que ainda correspondam ao hash da versão instalada; arquivo modificado, ausente, backup alterado ou operação incompleta é tratado como conflito e preservado, sem sobrescrita automática. Após um conflito, resolva a situação manualmente; backups e estado permanecem no dispositivo.

O launcher não instala drivers, injeta DLLs no processo, nem garante que o jogo funcionará. DXVK/VKD3D e forks são software de terceiros; podem causar falhas e podem conflitar com mecanismos anti-cheat ou regras do serviço. Confirme a permissão do jogo antes de aplicar. HUD, async e cache DXVK do perfil são enviados somente como variáveis de ambiente ao processo iniciado pelo launcher (`DXVK_HUD=fps`, `DXVK_ASYNC=1`, `DXVK_STATE_CACHE=1`); essas opções não são garantidas por todo fork. Para VKD3D, essas opções específicas de DXVK não são definidas.

## Smoke test e cobertura

O projeto `Native/VKxd.Launcher.Tests` compila diretamente a lógica de instalação em um alvo .NET 10 portátil e testa filtragem por arquitetura, caminhos de arquivo, detecção de arquitetura PE, extração `.tar.zst`, backup/restauração e preservação de conflitos. Neste sandbox, os 6 testes passaram. O app WPF é compilado/publicado para Windows x64, mas sua janela ainda não foi executada aqui. O script `.github/scripts/native-smoke-test.ps1` verifica abertura e responsividade no runner Windows; não é uma validação de instalação. Na execução `da9459f`, os testes, build e publish passaram, mas o processo WPF encerrou antes de mostrar a janela com código `0xC0000409`; nenhum artefato foi publicado. A próxima execução também coleta o log local e eventos de erro do Windows para diagnóstico.
