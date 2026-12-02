# Nebula Launcher

Protótipo web interativo em português, com aparência de launcher desktop baseada na imagem de referência do usuário. A prévia organiza uma biblioteca demonstrativa e perfis gráficos por jogo. As preferências de demonstração ficam no `localStorage` do navegador.

## Limites importantes

Esta versão não é um executável Windows e não tem acesso para abrir jogos, instalar DLLs, trocar drivers, editar o Registro ou inspecionar o computador. Os jogos exibidos são apenas exemplos; adicionar um executável no protótipo guarda o nome mostrado, não o caminho local.

DXVK implementa Direct3D 8–11 sobre Vulkan. VKD3D-Proton implementa Direct3D 12 sobre Vulkan. São camadas de tradução, não drivers gráficos. Mesa Dozen tenta fornecer Vulkan sobre Direct3D 12; isso pode permitir uso da GPU em sistemas compatíveis, mas o funcionamento no Celeron N5100 ainda não foi validado. O pacote Mesa Windows 26.3.1 verificado no trabalho anterior declara Vulkan 1.1.363.

O README oficial do VKD3D-Proton informa requisitos de Vulkan 1.3 e descreve seu uso principal como suporte de Direct3D 12 no Proton. O próprio projeto diz que uso nativo no Windows é sobretudo para testes/desenvolvimento e não é estressado para executar aplicações reais. Portanto, VKD3D-Proton 3.1 não deve ser apresentado como uma solução comprovada para o Windows/N5100 ou para Mesa Dozen 1.1.363.

## Fontes oficiais

- [DXVK — releases](https://github.com/doitsujin/dxvk/releases)
- [DXVK — repositório e escopo D3D8–11](https://github.com/doitsujin/DXVK)
- [VKD3D-Proton — releases](https://github.com/HansKristian-Work/vkd3d-proton/releases)
- [VKD3D-Proton — README e requisitos](https://github.com/HansKristian-Work/vkd3d-proton/blob/master/README.md)

Versões listadas na interface refletem as páginas oficiais consultadas em 2 de dezembro de 2026: DXVK 3.1.1 e VKD3D-Proton 3.1 aparecem como releases mais recentes nessas páginas, com algumas versões anteriores disponíveis para seleção demonstrativa.

## Assets

Os fundos da interface usam três imagens de resultados Unsplash, guardadas em `public/assets/`: `neon-city-wide.jpg`, `neon-street.jpg` e `neon-city-night.jpg`. A identidade Nebula e os nomes dos jogos de exemplo são originais do protótipo.
