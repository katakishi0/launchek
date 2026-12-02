# VKxd Launcher — TODO

- [x] **Marca e interface:** renomear para VKxd Launcher; manter interface em português, identidade escura/neon e responsiva; remover jogos fictícios e informações fixas de hardware.
- [x] **Biblioteca pessoal:** iniciar vazia; adicionar jogos apenas por ação do usuário; mostrar entradas adicionadas em Meus jogos, Favoritos, Histórico e Jogos recentes; remover entrada sem apagar o executável original.
- [x] **App Windows:** criar wrapper Electron com seletor nativo de `.exe`, persistência local do caminho e abertura normal do executável selecionado.
- [x] **Detecção de hardware:** obter CPU/fabricante/modelo, inferir codinome apenas para modelos mapeados, informar sistema, RAM e controladores gráficos; mostrar VRAM só quando reportada; omitir iGPU da lista principal quando uma GPU dedicada for detectada.
- [x] **Preview web com limite honesto:** não afirmar que o navegador sabe modelo exato de CPU/GPU ou VRAM; expor somente capacidades aproximadas que o navegador permite e orientar uso do app Windows para inventário completo.
- [x] **Recomendações gráficas:** gerar sugestões heurísticas com base no inventário, explicar que não medem compatibilidade e não aplicar mudanças automaticamente.
- [x] **Perfis por jogo:** disponibilizar API/layer driver controls, fonte DXVK/VKD3D, tags de release, HUD/cache e opção experimental async; salvar localmente por jogo e explicar que esta versão não aplica overrides ao processo.
- [x] **Catálogo de forks:** incluir links de exemplo para DXVK GPLAsync e Sporif DXVK async; permitir cadastrar URL pública GitHub/GitLab e consultar releases/tag públicas para seleção por jogo.
- [x] **Workflow Windows:** adicionar GitHub Actions em `main` e execução manual para gerar instalador NSIS x64, anexando o `.exe` como artefato de CI sem publicar release automaticamente.
- [ ] **Aplicação opcional de camadas:** não copiar nem injetar DLLs nesta versão. Se o usuário pedir essa etapa, desenhar antes um fluxo explícito por jogo, com backup/restauração e avisos de anti-cheat/licença, e testar com jogo/drivers concretos.
