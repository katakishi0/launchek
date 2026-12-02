using System.Formats.Tar;
using System.IO.Compression;
using System.Text;
using VKxd.Launcher;
using ZstdSharp;
using Xunit;

namespace VKxd.Launcher.Tests;

public sealed class LayerInstallerTests : IDisposable
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), "vkxd-tests-" + Guid.NewGuid().ToString("N"));
    private string StateRoot => Path.Combine(_root, "state");

    [Fact]
    public void MapsOnlyLayerDllsFromTheSelectedArchitectureAndRejectsTraversal()
    {
        Assert.Equal("d3d11.dll", LayerInstaller.MapAllowedDllName("DXVK", GameArchitecture.X64, "package/x64/d3d11.dll"));
        Assert.Null(LayerInstaller.MapAllowedDllName("DXVK", GameArchitecture.X64, "package/x32/d3d11.dll"));
        Assert.Null(LayerInstaller.MapAllowedDllName("DXVK", GameArchitecture.X64, "../x64/d3d11.dll"));
        Assert.Null(LayerInstaller.MapAllowedDllName("DXVK", GameArchitecture.X64, "x64/../../d3d11.dll"));
        Assert.Null(LayerInstaller.MapAllowedDllName("DXVK", GameArchitecture.X64, "x64/vulkan-1.dll"));
        Assert.Equal("d3d12.dll", LayerInstaller.MapAllowedDllName("VKD3D-Proton", GameArchitecture.Arm64, "arm64/d3d12.dll"));
        Assert.Null(LayerInstaller.MapAllowedDllName("VKD3D-Proton", GameArchitecture.X64, "x64/d3d11.dll"));
    }

    [Fact]
    public void DetectsPeMachineArchitecture()
    {
        Directory.CreateDirectory(_root);
        var path = Path.Combine(_root, "game.exe");
        File.WriteAllBytes(path, MinimalPe(0x8664));
        Assert.Equal(GameArchitecture.X64, LayerInstaller.ReadPeArchitecture(path));
        File.WriteAllBytes(path, MinimalPe(0x014c));
        Assert.Equal(GameArchitecture.X86, LayerInstaller.ReadPeArchitecture(path));
        File.WriteAllBytes(path, MinimalPe(0xAA64));
        Assert.Equal(GameArchitecture.Arm64, LayerInstaller.ReadPeArchitecture(path));
    }

    [Fact]
    public async Task AppliesAllowedDllAndRestoresItsOriginalBackup()
    {
        var (gamePath, archivePath, gameDirectory) = CreateGameAndArchive(new Dictionary<string, string>
        {
            ["package/x64/d3d11.dll"] = "layer-dll",
            ["package/x32/d3d11.dll"] = "wrong-architecture",
            ["package/x64/vulkan-1.dll"] = "not-allowed"
        });
        var target = Path.Combine(gameDirectory, "d3d11.dll");
        await File.WriteAllTextAsync(target, "original-game-dll");

        var applied = await LayerInstaller.ApplyArchiveAsync(archivePath, gamePath, "DXVK", StateRoot);
        Assert.Equal(new[] { "d3d11.dll" }, applied.Changed);
        Assert.Empty(applied.Conflicts);
        Assert.Equal("layer-dll", await File.ReadAllTextAsync(target));

        var restored = await LayerInstaller.RestoreAsync(gamePath, StateRoot);
        Assert.Equal(new[] { "d3d11.dll" }, restored.Changed);
        Assert.Empty(restored.Conflicts);
        Assert.Equal("original-game-dll", await File.ReadAllTextAsync(target));
    }

    [Fact]
    public async Task AppliesAllowedDllFromZstandardCompressedTar()
    {
        Directory.CreateDirectory(_root);
        var gameDirectory = Path.Combine(_root, "game");
        Directory.CreateDirectory(gameDirectory);
        var gamePath = Path.Combine(gameDirectory, "game.exe");
        File.WriteAllBytes(gamePath, MinimalPe(0x8664));
        var archivePath = Path.Combine(_root, "release.tar.zst");
        using (var file = File.Create(archivePath))
        using (var zstd = new CompressionStream(file, 1))
        using (var tar = new TarWriter(zstd, TarEntryFormat.Pax, leaveOpen: true))
        using (var data = new MemoryStream(Encoding.UTF8.GetBytes("zstd-layer")))
            tar.WriteEntry(new PaxTarEntry(TarEntryType.RegularFile, "package/x64/d3d11.dll") { DataStream = data });

        var result = await LayerInstaller.ApplyArchiveAsync(archivePath, gamePath, "DXVK", StateRoot);

        Assert.Equal(new[] { "d3d11.dll" }, result.Changed);
        Assert.Empty(result.Conflicts);
        Assert.Equal("zstd-layer", await File.ReadAllTextAsync(Path.Combine(gameDirectory, "d3d11.dll")));
    }

    [Fact]
    public async Task RestorePreservesDllChangedAfterApplication()
    {
        var (gamePath, archivePath, gameDirectory) = CreateGameAndArchive(new Dictionary<string, string>
        {
            ["x64/dxgi.dll"] = "launcher-installed"
        });
        var target = Path.Combine(gameDirectory, "dxgi.dll");
        await File.WriteAllTextAsync(target, "original");
        await LayerInstaller.ApplyArchiveAsync(archivePath, gamePath, "DXVK", StateRoot);
        await File.WriteAllTextAsync(target, "user-modified-after-apply");

        var restored = await LayerInstaller.RestoreAsync(gamePath, StateRoot);
        Assert.Empty(restored.Changed);
        Assert.Equal(new[] { "dxgi.dll" }, restored.Conflicts);
        Assert.Equal("user-modified-after-apply", await File.ReadAllTextAsync(target));
    }

    [Fact]
    public async Task ReapplyPreservesTrackedDllChangedByTheUser()
    {
        var (gamePath, archivePath, gameDirectory) = CreateGameAndArchive(new Dictionary<string, string>
        {
            ["x64/d3d9.dll"] = "first-layer"
        });
        var target = Path.Combine(gameDirectory, "d3d9.dll");
        var first = await LayerInstaller.ApplyArchiveAsync(archivePath, gamePath, "DXVK", StateRoot);
        Assert.Equal(new[] { "d3d9.dll" }, first.Changed);
        await File.WriteAllTextAsync(target, "user-modified-after-first-apply");

        var second = await LayerInstaller.ApplyArchiveAsync(archivePath, gamePath, "DXVK", StateRoot);
        Assert.Empty(second.Changed);
        Assert.Equal(new[] { "d3d9.dll" }, second.Conflicts);
        Assert.Equal("user-modified-after-first-apply", await File.ReadAllTextAsync(target));
    }

    private (string GamePath, string ArchivePath, string GameDirectory) CreateGameAndArchive(Dictionary<string, string> files)
    {
        Directory.CreateDirectory(_root);
        var gameDirectory = Path.Combine(_root, "game");
        Directory.CreateDirectory(gameDirectory);
        var gamePath = Path.Combine(gameDirectory, "game.exe");
        File.WriteAllBytes(gamePath, MinimalPe(0x8664));
        var archivePath = Path.Combine(_root, "release.zip");
        using var file = File.Create(archivePath);
        using var zip = new ZipArchive(file, ZipArchiveMode.Create);
        foreach (var (name, content) in files)
        {
            using var entry = zip.CreateEntry(name).Open();
            var bytes = Encoding.UTF8.GetBytes(content);
            entry.Write(bytes);
        }
        return (gamePath, archivePath, gameDirectory);
    }

    private static byte[] MinimalPe(ushort machine)
    {
        var bytes = new byte[70];
        bytes[0] = (byte)'M';
        bytes[1] = (byte)'Z';
        BitConverter.GetBytes(64).CopyTo(bytes, 0x3C);
        BitConverter.GetBytes(0x00004550u).CopyTo(bytes, 64);
        BitConverter.GetBytes(machine).CopyTo(bytes, 68);
        return bytes;
    }

    public void Dispose()
    {
        try { Directory.Delete(_root, recursive: true); } catch { }
    }
}
