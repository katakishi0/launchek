using Microsoft.Win32;
using System.Collections.ObjectModel;
using System.Diagnostics;
using System.IO;
using System.Management;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Windows;
using System.Windows.Controls;

namespace VKxd.Launcher;

public partial class MainWindow : Window
{
    private static readonly JsonSerializerOptions JsonOptions = new() { WriteIndented = true, PropertyNameCaseInsensitive = true };
    private static readonly HttpClient Http = CreateHttpClient();
    private readonly ObservableCollection<GameEntry> _games = [];
    private readonly ObservableCollection<CommunitySource> _sources = [];
    private readonly ObservableCollection<ReleaseAsset> _releaseAssets = [];
    private readonly string _dataDirectory = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "VKxd", "Launcher");
    private string GamesFile => Path.Combine(_dataDirectory, "library.json");
    private string SourcesFile => Path.Combine(_dataDirectory, "sources.json");
    private string InstallStateRoot => Path.Combine(_dataDirectory, "installs");
    private HardwareSnapshot? _hardware;
    private bool _loading;

    public MainWindow()
    {
        InitializeComponent();
        GameList.ItemsSource = _games;
        SourceList.ItemsSource = _sources;
        AssetList.ItemsSource = _releaseAssets;
        Loaded += MainWindow_Loaded;
    }

    private async void MainWindow_Loaded(object sender, RoutedEventArgs e)
    {
        try
        {
            await LoadDataAsync();
            await DetectHardwareAsync();
            StartupDiagnostics.Write("Initial library load and hardware detection completed.");
        }
        catch (Exception ex)
        {
            StartupDiagnostics.Write("Main window initialization failed after it was shown.", ex);
            StatusText.Text = "A inicialização falhou; consulte o diagnóstico local.";
            MessageBox.Show(
                $"A janela abriu, mas a inicialização não foi concluída.\n\nDetalhes: {ex.Message}\n\nDiagnóstico: {StartupDiagnostics.LogFilePath}",
                "Falha na inicialização", MessageBoxButton.OK, MessageBoxImage.Error);
        }
    }

    private static HttpClient CreateHttpClient()
    {
        var client = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
        client.DefaultRequestHeaders.UserAgent.Add(new ProductInfoHeaderValue("VKxd-Launcher", "1.0"));
        client.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        return client;
    }

    private async Task LoadDataAsync()
    {
        _loading = true;
        try
        {
            Directory.CreateDirectory(_dataDirectory);
            if (File.Exists(GamesFile))
            {
                var data = JsonSerializer.Deserialize<LibraryData>(await File.ReadAllTextAsync(GamesFile), JsonOptions);
                foreach (var game in data?.Games ?? []) _games.Add(game);
            }
            if (File.Exists(SourcesFile))
            {
                var data = JsonSerializer.Deserialize<SourceData>(await File.ReadAllTextAsync(SourcesFile), JsonOptions);
                foreach (var source in data?.Sources ?? []) _sources.Add(source);
            }
            if (_sources.Count == 0)
            {
                _sources.Add(new CommunitySource { Name = "DXVK GPLAsync — Ph42oN", Url = "https://gitlab.com/Ph42oN/dxvk-gplasync" });
                _sources.Add(new CommunitySource { Name = "DXVK async — Sporif", Url = "https://github.com/Sporif/dxvk-async" });
                await SaveSourcesAsync();
            }
            StatusText.Text = $"{_games.Count} jogo(s) na biblioteca local";
        }
        catch (Exception ex)
        {
            StartupDiagnostics.Write("Failed to load local launcher data.", ex);
            StatusText.Text = "Não foi possível ler alguns dados locais.";
            MessageBox.Show($"Falha ao carregar a biblioteca local:\n{ex.Message}", "VKxd Launcher", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        finally { _loading = false; }
    }

    private async Task SaveGamesAsync() => await AtomicWriteAsync(GamesFile, new LibraryData { Games = _games.ToList() });
    private async Task SaveSourcesAsync() => await AtomicWriteAsync(SourcesFile, new SourceData { Sources = _sources.ToList() });

    private static async Task AtomicWriteAsync<T>(string file, T data)
    {
        var directory = Path.GetDirectoryName(file)!;
        Directory.CreateDirectory(directory);
        var temp = file + ".tmp";
        await File.WriteAllTextAsync(temp, JsonSerializer.Serialize(data, JsonOptions));
        File.Move(temp, file, true);
    }

    private void AddGame_Click(object sender, RoutedEventArgs e)
    {
        var picker = new OpenFileDialog { Title = "Adicionar jogo à biblioteca", Filter = "Executáveis Windows (*.exe)|*.exe", CheckFileExists = true };
        if (picker.ShowDialog(this) != true) return;
        var fullPath = Path.GetFullPath(picker.FileName);
        var existing = _games.FirstOrDefault(g => string.Equals(g.Path, fullPath, StringComparison.OrdinalIgnoreCase));
        if (existing is not null) { GameList.SelectedItem = existing; StatusText.Text = "Esse executável já está na biblioteca."; return; }
        var game = new GameEntry { Id = Guid.NewGuid().ToString("N"), Title = Path.GetFileNameWithoutExtension(fullPath), Path = fullPath, AddedAt = DateTimeOffset.Now };
        _games.Insert(0, game);
        GameList.SelectedItem = game;
        _ = PersistGamesWithStatusAsync();
    }

    private async Task PersistGamesWithStatusAsync()
    {
        try { await SaveGamesAsync(); StatusText.Text = $"{_games.Count} jogo(s) na biblioteca local"; }
        catch (Exception ex) { MessageBox.Show($"Não foi possível salvar a biblioteca:\n{ex.Message}", "VKxd Launcher", MessageBoxButton.OK, MessageBoxImage.Error); }
    }

    private void GameList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (_loading) return;
        if (GameList.SelectedItem is not GameEntry game)
        {
            SelectedGameTitle.Text = "Selecione ou adicione um jogo";
            GamePathText.Text = "A biblioteca inicia vazia; os jogos são adicionados localmente por você.";
            SelectedAssetText.Text = "Nenhum jogo selecionado.";
            return;
        }
        SelectedGameTitle.Text = game.Title;
        GamePathText.Text = game.Path;
        LayerBox.Text = game.Profile.Layer;
        ReleaseBox.Text = game.Profile.Release;
        HudCheck.IsChecked = game.Profile.Hud;
        AsyncCheck.IsChecked = game.Profile.Async;
        CacheCheck.IsChecked = game.Profile.Cache;
        SelectedAssetText.Text = string.IsNullOrWhiteSpace(game.Profile.AssetUrl)
            ? "Nenhum asset de release associado a este jogo. Selecione um asset no catálogo."
            : $"Asset: {game.Profile.AssetName}\nRelease: {game.Profile.Release}\nSHA-256: {game.Profile.AssetSha256 ?? "não publicado"}";
        LayerStatusText.Text = "Os arquivos serão verificados antes de cada operação.";
    }

    private async void Launch_Click(object sender, RoutedEventArgs e)
    {
        if (GameList.SelectedItem is not GameEntry game) { StatusText.Text = "Selecione um jogo primeiro."; return; }
        if (!File.Exists(game.Path)) { MessageBox.Show("O executável não está nesse caminho. Remova-o e adicione novamente.", "VKxd Launcher", MessageBoxButton.OK, MessageBoxImage.Warning); return; }
        try
        {
            var profile = CaptureProfileFromControls(game);
            game.Profile = profile;
            await SaveGamesAsync();
            var startInfo = new ProcessStartInfo { FileName = game.Path, WorkingDirectory = Path.GetDirectoryName(game.Path)!, UseShellExecute = false };
            startInfo.Environment.Remove("DXVK_HUD");
            startInfo.Environment.Remove("DXVK_ASYNC");
            startInfo.Environment.Remove("DXVK_STATE_CACHE");
            if (profile.Layer.Contains("DXVK", StringComparison.OrdinalIgnoreCase))
            {
                if (profile.Hud) startInfo.Environment["DXVK_HUD"] = "fps";
                if (profile.Async) startInfo.Environment["DXVK_ASYNC"] = "1";
                if (profile.Cache) startInfo.Environment["DXVK_STATE_CACHE"] = "1";
            }
            Process.Start(startInfo);
            game.LastPlayedAt = DateTimeOffset.Now;
            _ = PersistGamesWithStatusAsync();
            StatusText.Text = $"Iniciado: {game.Title}";
        }
        catch (Exception ex) { MessageBox.Show($"O Windows não conseguiu iniciar o executável:\n{ex.Message}", "VKxd Launcher", MessageBoxButton.OK, MessageBoxImage.Error); }
    }

    private void RemoveGame_Click(object sender, RoutedEventArgs e)
    {
        if (GameList.SelectedItem is not GameEntry game) return;
        if (MessageBox.Show($"Remover {game.Title} da biblioteca? O arquivo do jogo não será apagado.", "VKxd Launcher", MessageBoxButton.YesNo, MessageBoxImage.Question) != MessageBoxResult.Yes) return;
        _games.Remove(game);
        SelectedGameTitle.Text = "Selecione ou adicione um jogo";
        GamePathText.Text = "A biblioteca inicia vazia; os jogos são adicionados localmente por você.";
        _ = PersistGamesWithStatusAsync();
    }

    private async void SaveProfile_Click(object sender, RoutedEventArgs e)
    {
        if (GameList.SelectedItem is not GameEntry game) { StatusText.Text = "Selecione um jogo primeiro."; return; }
        game.Profile = CaptureProfileFromControls(game);
        await PersistGamesWithStatusAsync();
        StatusText.Text = "Perfil deste jogo salvo localmente.";
    }

    private GraphicsProfile CaptureProfileFromControls(GameEntry game) => new()
    {
        Layer = string.IsNullOrWhiteSpace(LayerBox.Text) ? "DXVK" : LayerBox.Text.Trim(),
        Release = string.IsNullOrWhiteSpace(ReleaseBox.Text) ? "latest" : ReleaseBox.Text.Trim(),
        Hud = HudCheck.IsChecked == true,
        Async = AsyncCheck.IsChecked == true,
        Cache = CacheCheck.IsChecked == true,
        AssetName = game.Profile.AssetName,
        AssetUrl = game.Profile.AssetUrl,
        AssetSha256 = game.Profile.AssetSha256,
        AssetSize = game.Profile.AssetSize
    };

    private async void ApplyLayer_Click(object sender, RoutedEventArgs e)
    {
        if (GameList.SelectedItem is not GameEntry game) { StatusText.Text = "Selecione um jogo primeiro."; return; }
        var profile = CaptureProfileFromControls(game);
        if (string.IsNullOrWhiteSpace(profile.AssetUrl))
        {
            MessageBox.Show("Associe primeiro um asset de release ao perfil deste jogo na aba Catálogo de forks.", "Asset necessário", MessageBoxButton.OK, MessageBoxImage.Information);
            return;
        }
        if (MessageBox.Show(
            "Aplicar DLLs de um projeto de terceiros modifica arquivos na pasta deste jogo. Isso pode impedir a inicialização, causar instabilidade ou acionar mecanismos anti-cheat; alguns jogos podem banir contas. Use somente se permitido pelo jogo/serviço. O launcher fará backup dos arquivos existentes e não substituirá DLLs que tenham sido alteradas desde a última aplicação. Deseja continuar?",
            "Risco de compatibilidade e anti-cheat", MessageBoxButton.YesNo, MessageBoxImage.Warning) != MessageBoxResult.Yes) return;
        try
        {
            game.Profile = profile;
            await SaveGamesAsync();
            StatusText.Text = "Baixando e verificando asset…";
            LayerStatusText.Text = "Download limitado a 500 MiB; validação de hash, arquitetura e DLLs permitidas em andamento.";
            var result = await LayerInstaller.DownloadAndApplyAsync(profile.AssetName, profile.AssetUrl, profile.AssetSize, profile.AssetSha256, game.Path, profile.Layer, InstallStateRoot);
            var applied = result.Changed.Count == 0 ? "Nenhuma DLL aplicada." : $"Aplicadas: {string.Join(", ", result.Changed)}.";
            var conflicts = result.Conflicts.Count == 0 ? "" : $" Conflitos (preservados, sem sobrescrever): {string.Join(", ", result.Conflicts)}.";
            LayerStatusText.Text = $"Arquitetura {result.Architecture}. {applied}{conflicts}";
            StatusText.Text = result.Conflicts.Count == 0 ? "Camada aplicada com backup." : "Aplicação parcial; conflitos preservados.";
            if (result.Conflicts.Count > 0) MessageBox.Show(LayerStatusText.Text, "Conflito de arquivos", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        catch (Exception ex)
        {
            LayerStatusText.Text = "Aplicação não concluída. Verifique a mensagem; nenhum arquivo fora da lista permitida é alterado.";
            StatusText.Text = "Falha ao aplicar a camada";
            MessageBox.Show($"Não foi possível aplicar o asset:\n{ex.Message}", "Aplicação de camada", MessageBoxButton.OK, MessageBoxImage.Error);
        }
    }

    private async void RestoreLayer_Click(object sender, RoutedEventArgs e)
    {
        if (GameList.SelectedItem is not GameEntry game) { StatusText.Text = "Selecione um jogo primeiro."; return; }
        if (MessageBox.Show("Restaurar os backups deste jogo? DLLs que tenham sido modificadas após a aplicação serão preservadas como conflito e não serão sobrescritas.", "Restaurar backups", MessageBoxButton.YesNo, MessageBoxImage.Question) != MessageBoxResult.Yes) return;
        try
        {
            var result = await LayerInstaller.RestoreAsync(game.Path, InstallStateRoot);
            var restored = result.Changed.Count == 0 ? "Nenhum backup restaurado." : $"Restaurados: {string.Join(", ", result.Changed)}.";
            var conflicts = result.Conflicts.Count == 0 ? "" : $" Mantidos sem alteração por conflito: {string.Join(", ", result.Conflicts)}.";
            LayerStatusText.Text = restored + conflicts;
            StatusText.Text = result.Conflicts.Count == 0 ? "Restauração concluída." : "Restauração parcial; arquivos alterados foram preservados.";
            if (result.Conflicts.Count > 0) MessageBox.Show(LayerStatusText.Text, "Conflito ao restaurar", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        catch (Exception ex)
        {
            StatusText.Text = "Falha ao restaurar backups";
            MessageBox.Show($"Não foi possível restaurar os backups:\n{ex.Message}", "Restauração", MessageBoxButton.OK, MessageBoxImage.Error);
        }
    }

    private async void DetectHardware_Click(object sender, RoutedEventArgs e) => await DetectHardwareAsync();

    private async Task DetectHardwareAsync()
    {
        HardwareText.Text = "Consultando WMI local…";
        try
        {
            _hardware = await Task.Run(ReadHardware);
            HardwareText.Text = FormatHardware(_hardware);
            RecommendationText.Text = BuildRecommendations(_hardware);
            StatusText.Text = "Inventário local atualizado";
        }
        catch (Exception ex)
        {
            StartupDiagnostics.Write("Local hardware detection failed.", ex);
            HardwareText.Text = "A leitura do inventário falhou. Confira permissões e os provedores WMI do Windows.\n" + ex.Message;
            RecommendationText.Text = "Nenhuma recomendação: o inventário não pôde ser lido.";
            StatusText.Text = "Falha na detecção local";
        }
    }

    private static HardwareSnapshot ReadHardware()
    {
        string cpu = FirstWmi("SELECT Name FROM Win32_Processor", "Name") ?? "Modelo não informado";
        string manufacturer = FirstWmi("SELECT Manufacturer FROM Win32_Processor", "Manufacturer") ?? "Fabricante não identificado";
        var os = FirstWmi("SELECT Caption FROM Win32_OperatingSystem", "Caption") ?? "Windows";
        ulong ramBytes = SumWmi("SELECT Capacity FROM Win32_PhysicalMemory", "Capacity");
        var gpus = ReadGpuNames();
        bool hasDiscrete = gpus.Any(g => !IsIntegrated(g));
        if (hasDiscrete) gpus = gpus.Where(g => !IsIntegrated(g)).ToList();
        var codename = cpu.Contains("N5100", StringComparison.OrdinalIgnoreCase) ? "Jasper Lake (inferido pelo modelo)" : "Não identificado com confiança";
        return new HardwareSnapshot(os, manufacturer, cpu.Trim(), codename, ramBytes, gpus, hasDiscrete);
    }

    private static string? FirstWmi(string query, string property)
    {
        using var searcher = new ManagementObjectSearcher(query);
        foreach (ManagementObject item in searcher.Get()) return item[property]?.ToString();
        return null;
    }

    private static ulong SumWmi(string query, string property)
    {
        ulong total = 0;
        using var searcher = new ManagementObjectSearcher(query);
        foreach (ManagementObject item in searcher.Get())
            if (ulong.TryParse(item[property]?.ToString(), out var value)) total += value;
        return total;
    }

    private static List<string> ReadGpuNames()
    {
        var names = new List<string>();
        using var searcher = new ManagementObjectSearcher("SELECT Name FROM Win32_VideoController");
        foreach (ManagementObject item in searcher.Get())
        {
            var name = item["Name"]?.ToString()?.Trim();
            if (!string.IsNullOrWhiteSpace(name) && !name.Contains("Microsoft Basic Display", StringComparison.OrdinalIgnoreCase) && !names.Contains(name, StringComparer.OrdinalIgnoreCase)) names.Add(name);
        }
        return names;
    }

    private static bool IsIntegrated(string model) => System.Text.RegularExpressions.Regex.IsMatch(model, @"\b(UHD|HD Graphics|Iris(?: Xe)?|Intel Graphics|Radeon\s*(?:\(TM\)\s*)?Graphics|Radeon\s*[678]\d{2}M)\b", System.Text.RegularExpressions.RegexOptions.IgnoreCase);

    private static string FormatHardware(HardwareSnapshot h)
    {
        var ram = h.RamBytes > 0 ? $"{h.RamBytes / 1024d / 1024 / 1024:0.0} GB" : "Não informado";
        var gpu = h.Gpus.Count > 0 ? string.Join("\n", h.Gpus.Select((g, i) => $"  {i + 1}. {g} · VRAM dedicada: não informada pelo WMI")) : "Não identificado";
        return $"Sistema: {h.Os}\nProcessador: {h.CpuManufacturer} · {h.Cpu}\nFamília/codinome: {h.Codename}\nMemória RAM instalada: {ram}\nGráficos: {gpu}\n\nNota: o WMI genérico pode não reportar VRAM dedicada de forma confiável. VRAM compartilhada não é apresentada como VRAM dedicada. {(h.HasDiscreteGpu ? "GPU integrada omitida por haver GPU dedicada detectada." : "")}";
    }

    private static string BuildRecommendations(HardwareSnapshot h)
    {
        var lines = new List<string> { "Estas sugestões são heurísticas baseadas em nomes e RAM; não verificam Vulkan, requisitos do jogo, estabilidade nem desempenho." };
        lines.Add(h.HasDiscreteGpu ? "• Foi identificada uma GPU não classificada como integrada; confira no driver do fabricante se Vulkan está disponível." : "• Não foi identificada GPU dedicada no inventário. DXVK/VKD3D podem exigir recursos Vulkan que este app não testa.");
        lines.Add(h.RamBytes < 8UL * 1024 * 1024 * 1024 ? "• RAM abaixo de 8 GB: considere evitar opções de cache que aumentem uso de memória." : "• RAM identificada em 8 GB ou mais: isso não garante que um jogo ou fork funcionará.");
        lines.Add("• Deixe opções experimentais de async desligadas inicialmente; forks podem alterar o comportamento e trazer riscos.");
        lines.Add("• Confirme suporte Vulkan/driver no Windows e consulte a documentação do jogo antes de selecionar uma camada.");
        return string.Join("\n\n", lines);
    }

    private void AddSource_Click(object sender, RoutedEventArgs e)
    {
        if (!TryParseRepository(RepoUrlBox.Text, out var repo, out var error)) { MessageBox.Show(error, "URL não aceita", MessageBoxButton.OK, MessageBoxImage.Warning); return; }
        if (_sources.Any(s => string.Equals(s.Url, repo.CanonicalUrl, StringComparison.OrdinalIgnoreCase))) { StatusText.Text = "Essa fonte já está cadastrada."; return; }
        _sources.Add(new CommunitySource { Name = repo.DisplayName, Url = repo.CanonicalUrl });
        SourceList.SelectedItem = _sources[^1];
        _ = SaveSourcesAsync();
        StatusText.Text = "Fonte adicionada localmente.";
    }

    private void SourceList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (SourceList.SelectedItem is CommunitySource source) RepoUrlBox.Text = source.Url;
    }

    private async void FetchReleases_Click(object sender, RoutedEventArgs e)
    {
        var url = SourceList.SelectedItem is CommunitySource selected ? selected.Url : RepoUrlBox.Text.Trim();
        if (!TryParseRepository(url, out var repo, out var error)) { MessageBox.Show(error, "URL não aceita", MessageBoxButton.OK, MessageBoxImage.Warning); return; }
        ReleaseList.Items.Clear();
        ReleaseList.Items.Add("Consultando API pública…");
        try
        {
            var releases = await FetchReleasesAsync(repo);
            ReleaseList.Items.Clear();
            AssetList.ItemsSource = null;
            _releaseAssets.Clear();
            AssetList.ItemsSource = _releaseAssets;
            if (releases.Count == 0) ReleaseList.Items.Add("Nenhuma release pública encontrada.");
            foreach (var release in releases) ReleaseList.Items.Add(release);
            StatusText.Text = $"{releases.Count} release(s) listadas. Selecione uma release e um asset para associar ao jogo.";
        }
        catch (Exception ex)
        {
            ReleaseList.Items.Clear();
            ReleaseList.Items.Add("Falha ao consultar as releases públicas.");
            StatusText.Text = "Consulta falhou";
            MessageBox.Show(ex.Message, "Catálogo de releases", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private void ReleaseList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        _releaseAssets.Clear();
        if (ReleaseList.SelectedItem is not PublicRelease release) return;
        foreach (var asset in release.Assets) _releaseAssets.Add(asset);
    }

    private async void UseReleaseAsset_Click(object sender, RoutedEventArgs e)
    {
        if (GameList.SelectedItem is not GameEntry game)
        {
            MessageBox.Show("Selecione um jogo na biblioteca antes de associar um asset.", "Jogo necessário", MessageBoxButton.OK, MessageBoxImage.Information);
            return;
        }
        if (ReleaseList.SelectedItem is not PublicRelease release || AssetList.SelectedItem is not ReleaseAsset asset)
        {
            MessageBox.Show("Selecione uma release e um asset.", "Asset necessário", MessageBoxButton.OK, MessageBoxImage.Information);
            return;
        }
        if (!IsSupportedArchiveName(asset.Name))
        {
            MessageBox.Show("Este asset não é .zip, .tar.gz, .tgz, .tar.zst, .tzst ou .tar.", "Formato não suportado", MessageBoxButton.OK, MessageBoxImage.Warning);
            return;
        }
        game.Profile = CaptureProfileFromControls(game);
        game.Profile.Release = release.Tag;
        game.Profile.AssetName = asset.Name;
        game.Profile.AssetUrl = asset.DownloadUrl;
        game.Profile.AssetSize = asset.Size;
        game.Profile.AssetSha256 = asset.Sha256;
        ReleaseBox.Text = release.Tag;
        SelectedAssetText.Text = $"Asset: {asset.Name}\nRelease: {release.Tag}\nTamanho: {(asset.Size > 0 ? $"{asset.Size:N0} bytes" : "não informado")}\nSHA-256: {asset.Sha256 ?? "não publicado"}";
        await PersistGamesWithStatusAsync();
        StatusText.Text = $"Asset {asset.Name} associado ao perfil de {game.Title}.";
    }

    private static bool IsSupportedArchiveName(string name)
    {
        var lower = name.ToLowerInvariant();
        return lower.EndsWith(".zip", StringComparison.Ordinal) || lower.EndsWith(".tar.gz", StringComparison.Ordinal) ||
               lower.EndsWith(".tgz", StringComparison.Ordinal) || lower.EndsWith(".tar", StringComparison.Ordinal) ||
               lower.EndsWith(".tar.zst", StringComparison.Ordinal) || lower.EndsWith(".tzst", StringComparison.Ordinal);
    }

    private static async Task<List<PublicRelease>> FetchReleasesAsync(ParsedRepository repo)
    {
        using var response = await Http.GetAsync(repo.ApiUrl);
        if (!response.IsSuccessStatusCode) throw new HttpRequestException($"A API respondeu HTTP {(int)response.StatusCode} ({response.ReasonPhrase}).");
        await using var stream = await response.Content.ReadAsStreamAsync();
        using var document = await JsonDocument.ParseAsync(stream);
        var result = new List<PublicRelease>();
        if (document.RootElement.ValueKind != JsonValueKind.Array) return result;
        foreach (var item in document.RootElement.EnumerateArray().Take(20))
        {
            var tag = JsonString(item, "tag_name") ?? JsonString(item, "name");
            var releaseUrl = JsonString(item, "html_url") ?? JsonString(item, "web_url");
            if (string.IsNullOrWhiteSpace(tag) || string.IsNullOrWhiteSpace(releaseUrl) || !Uri.TryCreate(releaseUrl, UriKind.Absolute, out var parsed) || parsed.Scheme != Uri.UriSchemeHttps) continue;
            var prerelease = item.TryGetProperty("prerelease", out var pre) && pre.ValueKind == JsonValueKind.True;
            var assets = ParseReleaseAssets(item);
            result.Add(new PublicRelease(tag, releaseUrl, prerelease, assets));
        }
        return result;
    }

    private static List<ReleaseAsset> ParseReleaseAssets(JsonElement release)
    {
        var assets = new List<ReleaseAsset>();
        if (!release.TryGetProperty("assets", out var container)) return assets;
        JsonElement entries;
        if (container.ValueKind == JsonValueKind.Array)
        {
            entries = container;
        }
        else if (container.ValueKind == JsonValueKind.Object && container.TryGetProperty("links", out var links) && links.ValueKind == JsonValueKind.Array)
        {
            entries = links;
        }
        else return assets;

        foreach (var item in entries.EnumerateArray().Take(100))
        {
            var name = JsonString(item, "name");
            var url = JsonString(item, "browser_download_url") ?? JsonString(item, "direct_asset_url") ?? JsonString(item, "url");
            if (string.IsNullOrWhiteSpace(name) || string.IsNullOrWhiteSpace(url) ||
                !Uri.TryCreate(url, UriKind.Absolute, out var parsed) || parsed.Scheme != Uri.UriSchemeHttps || parsed.UserInfo.Length > 0) continue;
            long size = item.TryGetProperty("size", out var sizeElement) && sizeElement.ValueKind == JsonValueKind.Number && sizeElement.TryGetInt64(out var parsedSize) && parsedSize > 0 ? parsedSize : 0;
            var hash = JsonString(item, "digest") ?? JsonString(item, "sha256");
            if (hash?.StartsWith("sha256:", StringComparison.OrdinalIgnoreCase) == true) hash = hash[7..];
            if (hash is not null && (hash.Length != 64 || !hash.All(Uri.IsHexDigit))) hash = null;
            assets.Add(new ReleaseAsset(name, url, size, hash));
        }
        return assets;
    }

    private static string? JsonString(JsonElement item, string key) => item.TryGetProperty(key, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;

    private static bool TryParseRepository(string input, out ParsedRepository repo, out string error)
    {
        repo = default!;
        error = "Informe uma URL HTTPS de projeto público GitHub ou GitLab.";
        if (!Uri.TryCreate(input?.Trim(), UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps || uri.UserInfo.Length > 0) return false;
        var host = uri.Host.ToLowerInvariant();
        var parts = uri.AbsolutePath.Split('/', StringSplitOptions.RemoveEmptyEntries).Select(Uri.UnescapeDataString).ToArray();
        if (parts.Length > 0 && parts[^1].EndsWith(".git", StringComparison.OrdinalIgnoreCase)) parts[^1] = parts[^1][..^4];
        if (host == "github.com" && parts.Length >= 2 && parts[0] != "" && parts[1] != "")
        {
            var owner = parts[0]; var project = parts[1];
            var canonical = $"https://github.com/{owner}/{project}";
            repo = new ParsedRepository($"{owner}/{project}", canonical, $"https://api.github.com/repos/{Uri.EscapeDataString(owner)}/{Uri.EscapeDataString(project)}/releases?per_page=20");
            error = ""; return true;
        }
        if (host == "gitlab.com" && parts.Length >= 2)
        {
            var path = string.Join('/', parts);
            if (path.EndsWith("/-/releases", StringComparison.OrdinalIgnoreCase)) path = path[..^10];
            var canonical = "https://gitlab.com/" + path;
            repo = new ParsedRepository(path, canonical, $"https://gitlab.com/api/v4/projects/{Uri.EscapeDataString(path)}/releases?per_page=20");
            error = ""; return true;
        }
        error = "Aceitamos apenas projeto HTTPS público em github.com/owner/repo ou gitlab.com/grupo/projeto.";
        return false;
    }
}

public sealed class LibraryData { public List<GameEntry> Games { get; set; } = []; }
public sealed class SourceData { public List<CommunitySource> Sources { get; set; } = []; }
public sealed class GameEntry
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string Title { get; set; } = "Jogo";
    public string Path { get; set; } = "";
    public DateTimeOffset AddedAt { get; set; } = DateTimeOffset.Now;
    public DateTimeOffset? LastPlayedAt { get; set; }
    public GraphicsProfile Profile { get; set; } = new();
    public override string ToString() => Title;
}
public sealed class GraphicsProfile
{
    public string Layer { get; set; } = "DXVK";
    public string Release { get; set; } = "latest";
    public bool Hud { get; set; }
    public bool Async { get; set; }
    public bool Cache { get; set; }
    public string AssetName { get; set; } = "";
    public string AssetUrl { get; set; } = "";
    public long AssetSize { get; set; }
    public string? AssetSha256 { get; set; }
}
public sealed class CommunitySource { public string Name { get; set; } = ""; public string Url { get; set; } = ""; }
public sealed record HardwareSnapshot(string Os, string CpuManufacturer, string Cpu, string Codename, ulong RamBytes, List<string> Gpus, bool HasDiscreteGpu);
public sealed record ReleaseAsset(string Name, string DownloadUrl, long Size, string? Sha256)
{
    public string DisplayName => $"{Name}  ·  {(Size > 0 ? $"{Size:N0} bytes" : "tamanho não informado")}  ·  SHA-256 {(Sha256 is null ? "indisponível" : "publicado")}";
}
public sealed record PublicRelease(string Tag, string Url, bool Prerelease, List<ReleaseAsset> Assets)
{
    public string DisplayName => $"{Tag}{(Prerelease ? "  · prerelease" : "")}  ·  {Assets.Count} asset(s)";
}
public sealed record ParsedRepository(string DisplayName, string CanonicalUrl, string ApiUrl);
