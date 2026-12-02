# VKxd Launcher

Launcher desktop para Windows, em português, com biblioteca de executáveis adicionados pelo usuário, perfis separados por jogo e catálogo de releases de DXVK, VKD3D-Proton e forks comunitários.

## Rodar em desenvolvimento

Requer Node.js 22 e pnpm 11.25.0.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

A prévia web fica disponível pelo Preview do projeto. No navegador, os modelos exatos de CPU/GPU e a VRAM não são expostos com confiabilidade; a página mostra essa limitação em vez de inventar uma detecção.

Para testar o wrapper Electron durante o desenvolvimento, mantenha `pnpm dev` rodando e execute em outro terminal:

```bash
pnpm desktop:dev
```

## Gerar o instalador Windows

Em um Windows compatível, execute:

```bash
pnpm desktop:build:win
```

O instalador NSIS x64 aparecerá em `release/`. O workflow [Build VKxd Launcher for Windows](.github/workflows/windows-build.yml) faz esse build ao enviar commits para `main` ou quando acionado manualmente. O instalador é publicado como artefato da execução do GitHub Actions por 30 dias; o workflow não cria uma GitHub Release nem assina o instalador.

## O que funciona

No app Windows, o seletor nativo adiciona o caminho do executável à biblioteca local; o botão de abrir inicia esse executável sem argumentos. As entradas, favoritos, histórico e perfis são mantidos no dispositivo. A tela de hardware usa `systeminformation` para ler o nome da CPU, RAM e controladores gráficos. Quando identifica uma GPU dedicada, a interface omite os gráficos integrados da lista principal. O tamanho de VRAM é exibido apenas quando o driver o informa; memória compartilhada não é tratada como VRAM dedicada. O nome do codinome é inferido somente quando há uma correspondência explícita na tabela do app.

O catálogo inclui releases oficiais listadas no projeto, dois exemplos de forks enviados pelo usuário e permite cadastrar URLs públicas HTTPS de GitHub/GitLab. O app consulta metadados públicos de releases e torna suas tags selecionáveis nos perfis por jogo. A consulta pode falhar por limites de API, ausência de releases ou indisponibilidade da rede.

## Limites e segurança

As recomendações são heurísticas informativas, não testes de compatibilidade. A detecção do inventário não confirma Vulkan, versão do ICD, recursos requeridos pelo jogo, desempenho ou estabilidade.

Selecionar DXVK/VKD3D, uma release, o HUD ou cache salva preferências no perfil; **esta variante Electron** não baixa nem instala DLLs, não injeta camadas e não altera a pasta do jogo. O botão de abrir inicia o executável escolhido sem aplicar esses perfis. A variante WPF da branch `native-windows` tem um fluxo separado e explícito de associação de assets, aplicação com backups e restauração; consulte [Native/README.md](Native/README.md) para suporte, limites e riscos. Forks são projetos de terceiros; confira origem, licença e regras de anti-cheat antes de usar.

O processo renderer do Electron mantém `nodeIntegration` desligado, isolamento de contexto e sandbox habilitados. O preload expõe somente funções necessárias para inventário, biblioteca local, abertura do executável, releases públicas e controles da janela.

## Fontes técnicas

- [DXVK — releases](https://github.com/doitsujin/dxvk/releases)
- [VKD3D-Proton — releases](https://github.com/HansKristian-Work/vkd3d-proton/releases)
- [DXVK GPLAsync — Ph42oN](https://gitlab.com/Ph42oN/dxvk-gplasync)
- [DXVK async — Sporif](https://github.com/Sporif/dxvk-async/releases)
- [systeminformation — campos de CPU, RAM, GPU e VRAM](https://github.com/sebhildebrandt/systeminformation)
- [Electron — recomendações de segurança](https://www.electronjs.org/docs/latest/tutorial/security)
- [electron-builder — Windows](https://www.electron.build/win)
