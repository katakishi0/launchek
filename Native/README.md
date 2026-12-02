# VKxd Launcher — Windows nativo

Esta pasta contém a variante **aplicativo Windows nativo**, feita em C#/.NET 10 e WPF. Ela não renderiza interface web e não depende de Vite, Chromium ou Electron. A branch GitHub desta variante é `native-windows`; `main` mantém a versão anterior baseada em Electron.

## Compilar no Windows

Instale o .NET 10 SDK e rode na raiz do repositório:

```powershell
dotnet publish Native/VKxd.Launcher/VKxd.Launcher.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true
```

O executável publicado fica em `Native/VKxd.Launcher/bin/Release/net10.0-windows/win-x64/publish/VKxd.Launcher.exe`. O workflow `.github/workflows/native-windows.yml` compila no runner Windows quando há push para `native-windows` e publica o executável como artefato do Actions por 30 dias.

## Funcionalidade e limites

A interface e os diálogos são controles WPF nativos. Jogos adicionados por seletor de `.exe` e perfis ficam em `%LOCALAPPDATA%\VKxd\Launcher`; iniciar abre o executável normalmente, e remover uma entrada não apaga o jogo. O inventário usa WMI local do Windows para CPU, RAM e nomes de adaptadores gráficos. A VRAM dedicada não é inferida de campos WMI genéricos; GPU integrada pode ser omitida se um adaptador não classificado como integrado também foi detectado. Codinome é identificado apenas para o N5100 mapeado explicitamente.

A consulta de releases públicas aceita repositórios HTTPS do GitHub/GitLab cadastrados pelo usuário; por exemplo, Sporif DXVK async e Ph42oN DXVK GPLAsync. As tags podem ser registradas no perfil. Sugestões são heurísticas, não testes de compatibilidade.

**DXVK/VKD3D ainda são preferências salvas, não integração de execução.** Esta variante não baixa, extrai ou injeta DLLs, não troca drivers e não modifica arquivos do jogo. A interface esclarece esse limite.
