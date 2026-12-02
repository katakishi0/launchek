using System.Formats.Tar;
using System.IO.Compression;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text.Json;
using ZstdSharp;
using ZstdSharp.Unsafe;

namespace VKxd.Launcher;

internal static class LayerInstaller
{
    private const long MaxDownloadBytes = 500L * 1024 * 1024;
    private const long MaxExpandedBytes = 1024L * 1024 * 1024;
    private const long MaxDllBytes = 128L * 1024 * 1024;
    private const int MaxArchiveEntries = 10_000;
    private const int MaxZstdWindowLog = 27;
    private static readonly JsonSerializerOptions JsonOptions = new() { WriteIndented = true, PropertyNameCaseInsensitive = true };
    private static readonly HttpClient DownloadClient = new(new HttpClientHandler { AllowAutoRedirect = false })
    {
        Timeout = TimeSpan.FromMinutes(5)
    };

    internal static async Task<LayerOperationResult> DownloadAndApplyAsync(
        string assetName, string assetUrl, long advertisedSize, string? advertisedSha256, string executablePath, string layer,
        string installStateRoot, CancellationToken cancellationToken = default)
    {
        var extension = SupportedArchiveExtension(assetName);
        ValidateHttpsUrl(assetUrl);
        if (advertisedSize < 0 || advertisedSize > MaxDownloadBytes)
            throw new InvalidDataException("O tamanho informado para o asset excede o limite de 500 MiB.");
        var expectedHash = NormalizeSha256(advertisedSha256);
        var downloadPath = Path.Combine(Path.GetTempPath(), $"vkxd-{Guid.NewGuid():N}{extension}");
        try
        {
            var downloaded = await DownloadBoundedAsync(assetUrl, downloadPath, cancellationToken);
            if (advertisedSize > 0 && downloaded.Size != advertisedSize)
                throw new InvalidDataException($"Tamanho baixado ({downloaded.Size} bytes) difere do tamanho anunciado ({advertisedSize} bytes).");
            if (expectedHash is not null && !CryptographicOperations.FixedTimeEquals(Convert.FromHexString(expectedHash), Convert.FromHexString(downloaded.Sha256)))
                throw new InvalidDataException("O SHA-256 do asset não corresponde ao valor publicado; nenhum arquivo do jogo foi alterado.");
            return await ApplyArchiveAsync(downloadPath, executablePath, layer, installStateRoot, cancellationToken);
        }
        finally
        {
            try { File.Delete(downloadPath); } catch { }
        }
    }

    internal static async Task<LayerOperationResult> ApplyArchiveAsync(
        string archivePath, string executablePath, string layer, string installStateRoot,
        CancellationToken cancellationToken = default)
    {
        if (!File.Exists(executablePath)) throw new FileNotFoundException("Executável do jogo não encontrado.", executablePath);
        var architecture = ReadPeArchitecture(executablePath);
        var gameDirectory = Path.GetDirectoryName(Path.GetFullPath(executablePath))!;
        var stateDirectory = GetGameStateDirectory(executablePath, installStateRoot);
        Directory.CreateDirectory(stateDirectory);
        var stagedDirectory = Path.Combine(Path.GetTempPath(), $"vkxd-stage-{Guid.NewGuid():N}");
        Directory.CreateDirectory(stagedDirectory);
        try
        {
            var staged = await Task.Run(() => ExtractAllowedFiles(archivePath, stagedDirectory, layer, architecture), cancellationToken);
            if (staged.Count == 0)
                throw new InvalidDataException($"O arquivo não contém DLLs permitidas para {layer} na arquitetura {architecture}. Nenhum arquivo do jogo foi alterado.");

            var state = await ReadStateAsync(stateDirectory, cancellationToken);
            var applied = new List<string>();
            var conflicts = new List<string>();
            foreach (var item in staged.OrderBy(x => x.Key, StringComparer.OrdinalIgnoreCase))
            {
                cancellationToken.ThrowIfCancellationRequested();
                var target = Path.Combine(gameDirectory, item.Key);
                if (Directory.Exists(target))
                {
                    conflicts.Add(item.Key);
                    continue;
                }
                var targetExists = File.Exists(target);
                var currentHash = targetExists ? await HashFileAsync(target, cancellationToken) : null;
                state.Files.TryGetValue(item.Key, out var prior);

                if (prior is not null)
                {
                    if (!string.Equals(prior.Name, item.Key, StringComparison.OrdinalIgnoreCase) || prior.Pending ||
                        string.IsNullOrWhiteSpace(prior.InstalledSha256) || !targetExists || !HashesEqual(currentHash, prior.InstalledSha256))
                    {
                        conflicts.Add(item.Key);
                        continue;
                    }
                }
                else if (targetExists)
                {
                    var backupPath = Path.Combine(stateDirectory, "backups", item.Key);
                    Directory.CreateDirectory(Path.GetDirectoryName(backupPath)!);
                    await CopyFileAtomicallyAsync(target, backupPath, cancellationToken);
                    prior = new InstalledDllState { Name = item.Key, OriginalExisted = true, BackupPath = backupPath, OriginalSha256 = currentHash };
                    state.Files.Add(item.Key, prior);
                    await WriteStateAsync(stateDirectory, state, cancellationToken);
                }
                else
                {
                    prior = new InstalledDllState { Name = item.Key, OriginalExisted = false };
                    state.Files.Add(item.Key, prior);
                }

                var stagedHash = await HashFileAsync(item.Value, cancellationToken);
                prior.Pending = true;
                prior.InstalledSha256 = stagedHash;
                await WriteStateAsync(stateDirectory, state, cancellationToken);
                await CopyFileAtomicallyAsync(item.Value, target, cancellationToken);
                prior.Pending = false;
                await WriteStateAsync(stateDirectory, state, cancellationToken);
                applied.Add(item.Key);
            }

            return new LayerOperationResult(applied, conflicts, architecture.ToString());
        }
        finally
        {
            try { Directory.Delete(stagedDirectory, recursive: true); } catch { }
        }
    }

    internal static async Task<LayerOperationResult> RestoreAsync(
        string executablePath, string installStateRoot, CancellationToken cancellationToken = default)
    {
        var gameDirectory = Path.GetDirectoryName(Path.GetFullPath(executablePath))!;
        var stateDirectory = GetGameStateDirectory(executablePath, installStateRoot);
        var state = await ReadStateAsync(stateDirectory, cancellationToken);
        var restored = new List<string>();
        var conflicts = new List<string>();
        foreach (var item in state.Files.Values.OrderBy(x => x.Name, StringComparer.OrdinalIgnoreCase).ToArray())
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (!IsManagedDllName(item.Name) || !string.Equals(Path.GetFileName(item.Name), item.Name, StringComparison.Ordinal))
            {
                conflicts.Add("entrada de manifesto inválida");
                continue;
            }
            var target = Path.Combine(gameDirectory, item.Name);
            if (item.Pending || string.IsNullOrWhiteSpace(item.InstalledSha256) || !File.Exists(target) ||
                !HashesEqual(await HashFileAsync(target, cancellationToken), item.InstalledSha256))
            {
                conflicts.Add(item.Name);
                continue;
            }

            if (item.OriginalExisted)
            {
                var backupPath = Path.Combine(stateDirectory, "backups", item.Name);
                if (!File.Exists(backupPath) || !HashesEqual(await HashFileAsync(backupPath, cancellationToken), item.OriginalSha256))
                {
                    conflicts.Add(item.Name);
                    continue;
                }
                await CopyFileAtomicallyAsync(backupPath, target, cancellationToken);
            }
            else
            {
                File.Delete(target);
            }
            state.Files.Remove(item.Name);
            restored.Add(item.Name);
            await WriteStateAsync(stateDirectory, state, cancellationToken);
        }
        return new LayerOperationResult(restored, conflicts, "");
    }

    private static bool IsManagedDllName(string name) =>
        new[] { "d3d8.dll", "d3d9.dll", "d3d10core.dll", "d3d11.dll", "dxgi.dll", "d3d12.dll", "d3d12core.dll" }
            .Contains(name, StringComparer.OrdinalIgnoreCase);

    internal static GameArchitecture ReadPeArchitecture(string executablePath)
    {
        using var stream = File.OpenRead(executablePath);
        using var reader = new BinaryReader(stream);
        if (stream.Length < 64 || reader.ReadUInt16() != 0x5A4D) throw new InvalidDataException("O arquivo selecionado não é um executável PE válido (assinatura MZ ausente).");
        stream.Position = 0x3C;
        var peOffset = reader.ReadInt32();
        if (peOffset < 64 || peOffset > stream.Length - 6) throw new InvalidDataException("Cabeçalho PE inválido.");
        stream.Position = peOffset;
        if (reader.ReadUInt32() != 0x00004550) throw new InvalidDataException("Assinatura PE inválida.");
        return reader.ReadUInt16() switch
        {
            0x014c => GameArchitecture.X86,
            0x8664 => GameArchitecture.X64,
            0xAA64 => GameArchitecture.Arm64,
            var machine => throw new InvalidDataException($"Arquitetura PE não suportada (0x{machine:X4}).")
        };
    }

    internal static string? MapAllowedDllName(string layer, GameArchitecture architecture, string archivePath)
    {
        if (string.IsNullOrEmpty(archivePath) || archivePath.StartsWith('/') || archivePath.Contains('\\') || archivePath.Contains(':')) return null;
        var parts = archivePath.Split('/');
        if (parts.Any(p => p.Length == 0 || p is "." or "..")) return null;
        var basename = parts[^1];
        if (!basename.EndsWith(".dll", StringComparison.OrdinalIgnoreCase)) return null;
        var requiredArchitecture = architecture switch
        {
            GameArchitecture.X86 => new[] { "x32", "x86", "i386", "i686", "win32" },
            GameArchitecture.X64 => new[] { "x64", "x86_64", "amd64", "win64" },
            GameArchitecture.Arm64 => new[] { "arm64", "aarch64", "winarm64" },
            _ => Array.Empty<string>()
        };
        if (!parts.Take(parts.Length - 1).Any(p => requiredArchitecture.Contains(p, StringComparer.OrdinalIgnoreCase))) return null;

        var allowed = layer.Contains("VKD3D", StringComparison.OrdinalIgnoreCase)
            ? new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "d3d12.dll", "d3d12core.dll" }
            : layer.Contains("DXVK", StringComparison.OrdinalIgnoreCase)
                ? new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "d3d8.dll", "d3d9.dll", "d3d10core.dll", "d3d11.dll", "dxgi.dll" }
                : null;
        return allowed?.Contains(basename) == true ? basename.ToLowerInvariant() : null;
    }

    private static Dictionary<string, string> ExtractAllowedFiles(string archivePath, string stagingDirectory, string layer, GameArchitecture architecture)
    {
        var extension = Path.GetFileName(archivePath).ToLowerInvariant();
        var found = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        long expanded = 0;
        int entries = 0;
        void SaveEntry(string name, long length, Stream source)
        {
            if (length < 0 || length > MaxExpandedBytes || expanded > MaxExpandedBytes - length)
                throw new InvalidDataException("O conteúdo descompactado excede o limite seguro de 1 GiB.");
            expanded += length;
            var mapped = MapAllowedDllName(layer, architecture, name);
            if (mapped is null) return;
            if (length > MaxDllBytes) throw new InvalidDataException($"A DLL {mapped} excede o limite de 128 MiB.");
            if (found.ContainsKey(mapped)) throw new InvalidDataException($"O arquivo contém mais de uma cópia candidata de {mapped}; escolha um asset inequívoco.");
            var destination = Path.Combine(stagingDirectory, mapped);
            using (var output = new FileStream(destination, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                CopyBounded(source, output, MaxDllBytes, length);
            found.Add(mapped, destination);
        }

        if (extension.EndsWith(".zip", StringComparison.Ordinal))
        {
            using var file = File.OpenRead(archivePath);
            using var zip = new ZipArchive(file, ZipArchiveMode.Read, leaveOpen: false);
            foreach (var entry in zip.Entries)
            {
                if (++entries > MaxArchiveEntries) throw new InvalidDataException("O arquivo contém entradas demais.");
                if (entry.FullName.EndsWith('/')) continue;
                if (((entry.ExternalAttributes >> 16) & 0xF000) == 0xA000)
                    throw new InvalidDataException("O arquivo contém um link simbólico ZIP; links não são aceitos.");
                using var source = entry.Open();
                SaveEntry(entry.FullName, entry.Length, source);
            }
        }
        else if (extension.EndsWith(".tar.gz", StringComparison.Ordinal) || extension.EndsWith(".tgz", StringComparison.Ordinal))
        {
            using var file = File.OpenRead(archivePath);
            using var gzip = new GZipStream(file, CompressionMode.Decompress, leaveOpen: false);
            ReadTar(gzip, SaveEntry);
        }
        else if (extension.EndsWith(".tar", StringComparison.Ordinal))
        {
            using var file = File.OpenRead(archivePath);
            ReadTar(file, SaveEntry);
        }
        else if (extension.EndsWith(".tar.zst", StringComparison.Ordinal) || extension.EndsWith(".tzst", StringComparison.Ordinal))
        {
            using var file = File.OpenRead(archivePath);
            using var zstd = new DecompressionStream(file);
            zstd.SetParameter(ZSTD_dParameter.ZSTD_d_windowLogMax, MaxZstdWindowLog);
            ReadTar(zstd, SaveEntry);
        }
        else
        {
            throw new NotSupportedException("Formato não suportado. Use .zip, .tar.gz, .tgz, .tar.zst, .tzst ou .tar.");
        }
        return found;
    }

    private static string SupportedArchiveExtension(string assetName)
    {
        var lower = assetName.ToLowerInvariant();
        if (lower.EndsWith(".tar.gz", StringComparison.Ordinal)) return ".tar.gz";
        if (lower.EndsWith(".tgz", StringComparison.Ordinal)) return ".tgz";
        if (lower.EndsWith(".tar", StringComparison.Ordinal)) return ".tar";
        if (lower.EndsWith(".zip", StringComparison.Ordinal)) return ".zip";
        if (lower.EndsWith(".tar.zst", StringComparison.Ordinal) || lower.EndsWith(".tzst", StringComparison.Ordinal))
            return lower.EndsWith(".tar.zst", StringComparison.Ordinal) ? ".tar.zst" : ".tzst";
        throw new NotSupportedException("Formato não suportado. Use .zip, .tar.gz, .tgz, .tar.zst, .tzst ou .tar.");
    }

    private static void ReadTar(Stream stream, Action<string, long, Stream> saveEntry)
    {
        using var reader = new TarReader(stream, leaveOpen: true);
        TarEntry? entry;
        var count = 0;
        long expanded = 0;
        while ((entry = reader.GetNextEntry(copyData: false)) is not null)
        {
            if (++count > MaxArchiveEntries) throw new InvalidDataException("O arquivo contém entradas demais.");
            if (entry.Length < 0 || entry.Length > MaxExpandedBytes || expanded > MaxExpandedBytes - entry.Length)
                throw new InvalidDataException("O conteúdo descompactado excede o limite seguro de 1 GiB.");
            expanded += entry.Length;
            if (entry.EntryType is not (TarEntryType.RegularFile or TarEntryType.V7RegularFile) || entry.DataStream is null) continue;
            saveEntry(entry.Name, entry.Length, entry.DataStream);
        }
    }

    private static async Task<(long Size, string Sha256)> DownloadBoundedAsync(string initialUrl, string destination, CancellationToken cancellationToken)
    {
        var uri = new Uri(initialUrl);
        for (var redirect = 0; redirect <= 5; redirect++)
        {
            ValidateHttpsUrl(uri.AbsoluteUri);
            using var request = new HttpRequestMessage(HttpMethod.Get, uri);
            using var response = await DownloadClient.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
            if ((int)response.StatusCode is >= 300 and < 400)
            {
                if (redirect == 5 || response.Headers.Location is null) throw new HttpRequestException("Redirecionamento de download inválido ou excessivo.");
                uri = response.Headers.Location.IsAbsoluteUri ? response.Headers.Location : new Uri(uri, response.Headers.Location);
                continue;
            }
            response.EnsureSuccessStatusCode();
            if (response.Content.Headers.ContentLength is long length && length > MaxDownloadBytes)
                throw new InvalidDataException("O download excede o limite de 500 MiB.");
            await using var input = await response.Content.ReadAsStreamAsync(cancellationToken);
            await using var output = new FileStream(destination, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, useAsync: true);
            using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
            var buffer = new byte[81920];
            long total = 0;
            int read;
            while ((read = await input.ReadAsync(buffer, cancellationToken)) != 0)
            {
                if (total > MaxDownloadBytes - read) throw new InvalidDataException("O download excede o limite de 500 MiB.");
                total += read;
                hash.AppendData(buffer, 0, read);
                await output.WriteAsync(buffer.AsMemory(0, read), cancellationToken);
            }
            await output.FlushAsync(cancellationToken);
            return (total, Convert.ToHexString(hash.GetHashAndReset()).ToLowerInvariant());
        }
        throw new HttpRequestException("Não foi possível concluir o redirecionamento do download.");
    }

    private static void ValidateHttpsUrl(string value)
    {
        if (!Uri.TryCreate(value, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps || uri.UserInfo.Length != 0 ||
            string.IsNullOrWhiteSpace(uri.Host) || uri.IsLoopback || uri.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase) ||
            uri.Host.EndsWith(".local", StringComparison.OrdinalIgnoreCase) || uri.Host.EndsWith(".internal", StringComparison.OrdinalIgnoreCase) ||
            IPAddress.TryParse(uri.Host, out _))
            throw new InvalidDataException("A URL do asset deve ser HTTPS e não pode apontar para localhost ou um endereço IP literal.");
    }

    private static string? NormalizeSha256(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var normalized = value.Trim();
        if (normalized.StartsWith("sha256:", StringComparison.OrdinalIgnoreCase)) normalized = normalized[7..];
        if (normalized.Length != 64 || !normalized.All(Uri.IsHexDigit)) throw new InvalidDataException("O SHA-256 informado não tem formato válido.");
        return normalized.ToLowerInvariant();
    }

    private static string GetGameStateDirectory(string executablePath, string root)
    {
        var identity = Path.GetFullPath(executablePath).ToUpperInvariant();
        var key = Convert.ToHexString(SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(identity))).ToLowerInvariant();
        return Path.Combine(root, key);
    }

    private static async Task<InstallState> ReadStateAsync(string directory, CancellationToken cancellationToken)
    {
        var path = Path.Combine(directory, "state.json");
        if (!File.Exists(path)) return new InstallState();
        await using var stream = File.OpenRead(path);
        var state = await JsonSerializer.DeserializeAsync<InstallState>(stream, JsonOptions, cancellationToken) ?? new InstallState();
        var normalized = new Dictionary<string, InstalledDllState>(StringComparer.OrdinalIgnoreCase);
        foreach (var pair in state.Files ?? new Dictionary<string, InstalledDllState>())
            if (!normalized.TryAdd(pair.Key, pair.Value)) throw new InvalidDataException("Manifesto de instalação contém nomes de DLL duplicados.");
        state.Files = normalized;
        return state;
    }

    private static async Task WriteStateAsync(string directory, InstallState state, CancellationToken cancellationToken)
    {
        Directory.CreateDirectory(directory);
        var path = Path.Combine(directory, "state.json");
        var temp = path + ".tmp";
        await using (var stream = new FileStream(temp, FileMode.Create, FileAccess.Write, FileShare.None, 4096, useAsync: true))
            await JsonSerializer.SerializeAsync(stream, state, JsonOptions, cancellationToken);
        File.Move(temp, path, overwrite: true);
    }

    private static async Task CopyFileAtomicallyAsync(string source, string destination, CancellationToken cancellationToken)
    {
        var directory = Path.GetDirectoryName(destination)!;
        Directory.CreateDirectory(directory);
        var temp = Path.Combine(directory, $".{Path.GetFileName(destination)}.{Guid.NewGuid():N}.vkxd-tmp");
        try
        {
            await using (var input = new FileStream(source, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, useAsync: true))
            await using (var output = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, useAsync: true))
                await input.CopyToAsync(output, cancellationToken);
            File.Move(temp, destination, overwrite: true);
        }
        finally { try { File.Delete(temp); } catch { } }
    }

    private static async Task<string> HashFileAsync(string path, CancellationToken cancellationToken)
    {
        await using var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, useAsync: true);
        return Convert.ToHexString(await SHA256.HashDataAsync(stream, cancellationToken)).ToLowerInvariant();
    }

    private static bool HashesEqual(string? left, string? right) => left is not null && right is not null &&
        string.Equals(left, right, StringComparison.OrdinalIgnoreCase);

    private static void CopyBounded(Stream source, Stream destination, long maximum, long expectedLength)
    {
        var buffer = new byte[81920];
        long copied = 0;
        int read;
        while ((read = source.Read(buffer, 0, buffer.Length)) != 0)
        {
            if (copied > maximum - read) throw new InvalidDataException("Uma entrada descompactada excedeu o limite seguro.");
            copied += read;
            destination.Write(buffer, 0, read);
        }
        if (copied != expectedLength) throw new InvalidDataException("O tamanho de uma entrada do arquivo não corresponde aos metadados.");
    }
}

internal enum GameArchitecture { X86, X64, Arm64 }
internal sealed class LayerOperationResult(List<string> changed, List<string> conflicts, string architecture)
{
    internal List<string> Changed { get; } = changed;
    internal List<string> Conflicts { get; } = conflicts;
    internal string Architecture { get; } = architecture;
}
internal sealed class InstallState
{
    public Dictionary<string, InstalledDllState> Files { get; set; } = new(StringComparer.OrdinalIgnoreCase);
}
internal sealed class InstalledDllState
{
    public string Name { get; set; } = "";
    public bool OriginalExisted { get; set; }
    public string? BackupPath { get; set; }
    public string? OriginalSha256 { get; set; }
    public string? InstalledSha256 { get; set; }
    public bool Pending { get; set; }
}
