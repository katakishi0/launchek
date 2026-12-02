# Notas técnicas do VKxd Launcher

Consulta técnica: 2 de dezembro de 2026.

## Inventário do sistema

- `systeminformation` documenta `cpu.brand`/`manufacturer`, memória em bytes e gráficos por `graphics.controllers[]`; `vram` é informado em MB e pode não estar disponível. A interface mantém “não informado” em vez de estimar VRAM dedicada. Fonte: [documentação systeminformation](https://github.com/sebhildebrandt/systeminformation).
- O binário Windows consulta as informações pelo processo Electron principal e envia dados selecionados ao renderer por IPC. O renderer não recebe Node.js diretamente.
- O codinome só é apresentado em correspondências locais declaradas para um nome de CPU identificado. Ele é inferência pelo modelo, não telemetria independente.
- No Preview web, modelo CPU, nome da GPU e VRAM exata não são dados expostos de forma confiável pelos navegadores modernos; o app mostra essa limitação.

## Segurança de desktop

- O BrowserWindow usa `contextIsolation`, sandbox e `nodeIntegration: false`. O `preload` usa uma ponte `contextBridge` de funções limitadas. Navegação externa é negada na janela do app; links HTTPS permitidos são abertos pelo sistema. Fonte: [segurança Electron](https://www.electronjs.org/docs/latest/tutorial/security).
- O seletor nativo grava caminhos de executáveis em arquivo local do aplicativo. A remoção da biblioteca não apaga o arquivo original.
- A consulta de releases só aceita repositórios públicos HTTPS do GitHub/GitLab; busca metadados via APIs públicas. As releases não são baixadas nem instaladas.

## Empacotamento Windows

- `electron-builder` usa alvo NSIS x64, nome de produto VKxd Launcher e diretório `release/`. O workflow de CI roda em `windows-latest` e envia o instalador como artefato, sem publicar release ou assinar. Fonte: [electron-builder Windows](https://www.electron.build/win).
- O workflow usa ações oficiais do GitHub Actions: [`checkout`](https://github.com/actions/checkout), [`setup-node`](https://github.com/actions/setup-node), [`upload-artifact`](https://github.com/actions/upload-artifact) e [`pnpm/action-setup`](https://github.com/pnpm/action-setup).

## Gráficos e compatibilidade

- DXVK oficial implementa Direct3D 8–11 sobre Vulkan: [releases](https://github.com/doitsujin/dxvk/releases) e [repositório](https://github.com/doitsujin/DXVK).
- VKD3D-Proton implementa Direct3D 12 sobre Vulkan e exige recursos Vulkan avançados, incluindo Vulkan 1.3; seu foco principal é Proton/Wine: [releases](https://github.com/HansKristian-Work/vkd3d-proton/releases) e [README](https://github.com/HansKristian-Work/vkd3d-proton/blob/master/README.md).
- O Mesa Dozen 26.3.1 revisto no trabalho anterior declara Vulkan 1.1.363; não equivale a Vulkan 1.4 nem confirma funcionamento numa GPU específica.
- Exemplos de forks fornecidos pelo usuário: [DXVK GPLAsync — Ph42oN](https://gitlab.com/Ph42oN/dxvk-gplasync) e [DXVK async — Sporif](https://github.com/Sporif/dxvk-async/releases). São fontes comunitárias, não releases oficiais do DXVK.
- Versões e seleção no perfil são metadados/preferências locais. O app não injeta nem copia DLLs para pastas de jogos e não afirma compatibilidade, Vulkan funcional ou desempenho.
