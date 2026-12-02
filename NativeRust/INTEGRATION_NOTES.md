# DXVK/VKD3D integration — upstream facts checked 2 Dec 2026

Official DXVK releases currently publish `dxvk-<version>.tar.gz`; the archive contains architecture folders `x64/` and `x32/`. DXVK documents DLL sets for D3D8 (`d3d8.dll` and `d3d9.dll`), D3D9 (`d3d9.dll`), D3D10 (`d3d10core.dll`, `d3d11.dll`, `dxgi.dll`) and D3D11 (`d3d11.dll`, `dxgi.dll`). DXVK's README primarily describes Wine/prefix installation. It also explicitly warns that manipulating D3D libraries in multiplayer games may be treated as cheating and can lead to bans. The upstream README does not present Windows-local game-folder injection as a tested/supported game feature.

Official VKD3D-Proton releases currently publish `vkd3d-proton-<version>.tar.zst`. Its README says the intended native Win32 DLLs are `d3d12.dll` and `d3d12core.dll`; VKD3D-Proton does not supply DXGI itself and shares an implementation with DXVK. The project targets Proton/Wine and says native Windows use is mostly for developer testing. Its documented requirements include Vulkan 1.3 plus descriptor indexing and other advanced Vulkan features.

Recent community release metadata checked: Sporif DXVK async publishes `.tar.gz`; Ph42oN DXVK GPLAsync publishes both `.tar.gz` and `.zip` assets through GitLab release links. Fork assets and hashes are not always signed or independently verifiable, so the launcher must restrict extraction to expected architecture-specific DLL basenames, enforce download/extraction limits, validate published SHA-256 where available, preserve pre-existing files and offer restore.

Sources:

- Official DXVK releases: https://github.com/doitsujin/DXVK/releases
- Official DXVK README and DLL mapping: https://github.com/doitsujin/DXVK/blob/master/README.md
- Official VKD3D-Proton README and native DLL names/requirements: https://github.com/HansKristian-Work/vkd3d-proton
- Sporif DXVK async releases: https://github.com/Sporif/dxvk-async/releases
- Ph42oN DXVK GPLAsync releases: https://gitlab.com/Ph42oN/dxvk-gplasync/-/releases


For .NET handling of VKD3D-Proton `.tar.zst`, the current NuGet package `ZstdSharp.Port` 0.9.1 supports .NET 5+ and documents a streaming `DecompressionStream(Stream)` wrapper. The WPF branch currently rejects `.tar.zst`; use the package only after the WPF build/test workflow confirms it compiles and archive size limits remain enforced while streaming.

- ZstdSharp.Port NuGet package: https://www.nuget.org/packages/zstdsharp.port/
- ZstdSharp upstream streaming decompression example: https://github.com/oleg-st/ZstdSharp

The upstream README confirms `new DecompressionStream(input)` for streaming decompression and `new CompressionStream(output, level)` for streaming test fixture generation. NuGet 0.9.1 metadata lists .NET 5+ compatibility, including the target framework used by the WPF app and its test project.

The upstream `DecompressionStream` source also exposes `SetParameter`, and its README demonstrates `ZSTD_dParameter.ZSTD_d_windowLogMax`; use a bounded Zstandard window for untrusted assets rather than relying on the decoder default. Source: https://github.com/oleg-st/ZstdSharp/blob/master/src/ZstdSharp/DecompressionStream.cs
