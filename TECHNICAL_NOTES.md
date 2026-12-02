# Notas técnicas utilizadas pela interface

Consulta feita em 2 de dezembro de 2026.

- DXVK oficial descreve uma implementação Vulkan de Direct3D 8, 9, 10 e 11; a página de releases consultada apresenta 3.1.1 como a mais recente, com 3.1, 3.0.2, 2.7.1 e 2.6.2 entre as versões anteriores. Fontes: [releases](https://github.com/doitsujin/dxvk/releases) e [README](https://github.com/doitsujin/DXVK).
- VKD3D-Proton oficial descreve D3D12 sobre Vulkan e lista requisitos duros como Vulkan 1.3, descriptor indexing e extensões/features adicionais. A página de releases consultada apresenta 3.1 como a mais recente. Fontes: [releases](https://github.com/HansKristian-Work/vkd3d-proton/releases) e [README](https://github.com/HansKristian-Work/vkd3d-proton/blob/master/README.md).
- O mesmo README afirma que uso nativo no Windows é principalmente para testes/desenvolvimento; a finalidade principal é suportar D3D12 no Proton. Ele pode fornecer DLLs Win32, mas isso não constitui compatibilidade geral com jogos comerciais Windows.
- O pacote Mesa 26.3.1 Windows x64 analisado em sessão anterior reporta Dozen Vulkan 1.1.363 e Lavapipe 1.4.363 (CPU). O usuário exige GPU; portanto a interface não apresenta Lavapipe como solução de desempenho e assinala que Dozen não satisfaz o requisito Vulkan 1.3 do VKD3D-Proton.
- A integração real de DXVK/VKD3D ou Mesa Dozen na Intel UHD do Celeron N5100 não foi executada nem validada. O protótipo nunca deve sugerir que marcou uma opção significa que DLLs foram aplicadas.
