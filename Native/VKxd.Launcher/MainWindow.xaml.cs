using Microsoft.Win32;
using System.Collections.ObjectModel;
using System.Diagnostics;
using System.IO;
using System.Management;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Windows.Automation;
using System.Windows;
using System.Windows.Controls;

namespace VKxd.Launcher;

public partial class MainWindow : Window
{
    private static readonly JsonSerializerOptions JsonOptions = new() { WriteIndented = true, PropertyNameCaseInsensitive = true };
    private static readonly HttpClient Http = CreateHttpClient();
    private readonly ObservableCollection<GameEntry> _games = [];
    private readonly ObservableCollection<GameEntry> _visibleGames = [];
    private readonly ObservableCollection<GameEntry> _favorites = [];
    private readonly ObservableCollection<GameEntry> _history = [];
    private readonly ObservableCollection<GameEntry> _recentGames = [];
    private readonly ObservableCollection<CommunitySource> _sources = [];
    private readonly ObservableCollection<ReleaseAsset> _releaseAssets = [];
    private readonly string _dataDirectory = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "VKxd", "Launcher");
    private string GamesFile => Path.Combine(_dataDirectory, "library.json");
    private string SourcesFile => Path.Combine(_dataDirectory, "sources.json");
    private string InstallStateRoot => Path.Combine(_dataDirectory, "installs");
    private string DxvkConfigRoot => Path.Combine(_dataDirectory, "dxvk-config");
    private string? _availableReleaseUrl;
    private HardwareSnapshot? _hardware;
    private bool _loading;
    private string _currentView = "Home";

    public MainWindow()
    {
        InitializeComponent();
        GameList.ItemsSource = _visibleGames;
        FavoritesList.ItemsSource = _favorites;
        HistoryList.ItemsSource = _history;
        RecentGamesList.ItemsSource = _recentGames;
        SourceList.ItemsSource = _sources;
        AssetList.ItemsSource = _releaseAssets;
        Loaded += MainWindow_Loaded;
        UpdateViewCollections();
    }

    private async void MainWindow_Loaded(object sender, RoutedEventArgs e)
    {
        try
        {
            await LoadDataAsync();
            await DetectHardwareAsync();
            _ = CheckForUpdatesAsync(false);
            AutomationProperties.SetHelpText(StatusText, "VKxdLauncherStartupComplete");
            StartupDiagnostics.Write("Initial library load and hardware detection completed.");
        }
        catch (Exception ex)
        {
            StartupDiagnostics.Write("Main window initialization failed after it was shown.", ex);
            AutomationProperties.SetHelpText(StatusText, "VKxdLauncherStartupFailed");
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
            AddBuiltInSources();
            await SaveSourcesAsync();
            UpdateViewCollections();
            NavigateTo("Home");
            StatusText.Text = $"{_games.Count} jogo(s) na biblioteca local";
        }
        catch (Exception ex)
        {
            StartupDiagnostics.Write("Failed to load local launcher data.", ex);
            StatusText.Text = "Não foi possível ler alguns dados locais.";
            throw;
        }
        finally { _loading = false; }
    }

    private async Task SaveGamesAsync() => await AtomicWriteAsync(GamesFile, new LibraryData { Games = _games.ToList() });
    private async Task SaveSourcesAsync() => await AtomicWriteAsync(SourcesFile, new SourceData { Sources = _sources.ToList() });

    private void AddBuiltInSources()
    {
        var builtIns = new[]
        {
            new CommunitySource { Name = "DXVK oficial · doitsujin", Url = "https://github.com/doitsujin/dxvk", IsBuiltIn = true, Description = "Projeto oficial DXVK" },
            new CommunitySource { Name = "VKD3D-Proton oficial · HansKristian-Work", Url = "https://github.com/HansKristian-Work/vkd3d-proton", IsBuiltIn = true, Description = "Projeto oficial VKD3D-Proton" },
            new CommunitySource { Name = "DXVK GPLAsync · Ph42oN", Url = "https://gitlab.com/Ph42oN/dxvk-gplasync", IsBuiltIn = true, Description = "Exemplo comunitário" },
            new CommunitySource { Name = "DXVK async · Sporif", Url = "https://github.com/Sporif/dxvk-async", IsBuiltIn = true, Description = "Exemplo comunitário" }
        };
        foreach (var source in builtIns)
        {
            var existing = _sources.FirstOrDefault(s => string.Equals(s.Url.TrimEnd('/'), source.Url, StringComparison.OrdinalIgnoreCase));
            if (existing is null) _sources.Add(source);
            else { existing.IsBuiltIn = true; existing.Name = source.Name; existing.Description = source.Description; }
        }
    }

    private void Navigate_Click(object sender, RoutedEventArgs e)
    {
        if (sender is Button { Tag: string view }) NavigateTo(view);
    }

    private void NavigateTo(string view)
    {
        _currentView = view;
        HomeView.Visibility = view == "Home" ? Visibility.Visible : Visibility.Collapsed;
        GamesView.Visibility = view == "Games" ? Visibility.Visible : Visibility.Collapsed;
        FavoritesView.Visibility = view == "Favorites" ? Visibility.Visible : Visibility.Collapsed;
        HistoryView.Visibility = view == "History" ? Visibility.Visible : Visibility.Collapsed;
        CatalogView.Visibility = view == "Catalog" ? Visibility.Visible : Visibility.Collapsed;
        SystemView.Visibility = view == "System" ? Visibility.Visible : Visibility.Collapsed;
        AboutView.Visibility = view == "About" ? Visibility.Visible : Visibility.Collapsed;
        (PageTitle.Text, PageSubtitle.Text) = view switch
        {
            "Games" => ("Meus jogos", "Sua biblioteca local, adicionada e gerenciada por você."),
            "Favorites" => ("Favoritos", "Atalhos locais para os jogos que você marcou."),
            "History" => ("Histórico", "Jogos iniciados recentemente neste launcher."),
            "Catalog" => ("Catálogo", "Fontes públicas, releases e assets de camadas gráficas."),
            "System" => ("Meu sistema", "Inventário local e sugestões heurísticas."),
            "About" => ("Sobre e ajuda", "Como usar o VKxd Launcher com segurança."),
            _ => ("Início", "Sua biblioteca local, organizada do seu jeito.")
        };
        UpdateViewCollections();
    }

    private void SearchBox_TextChanged(object sender, TextChangedEventArgs e)
    {
        if (_loading || GameList is null) return;
        if (!string.IsNullOrWhiteSpace(SearchBox.Text) && _currentView != "Games") NavigateTo("Games");
        UpdateViewCollections();
    }

    private void SortBox_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (GameList is not null) UpdateViewCollections();
    }

    private void UpdateViewCollections()
    {
        if (GameList is null) return;
        var query = SearchBox?.Text?.Trim() ?? "";
        IEnumerable<GameEntry> items = _games;
        if (_currentView == "Favorites") items = items.Where(g => g.IsFavorite);
        else if (_currentView == "History") items = items.Where(g => g.LastPlayedAt.HasValue);
        if (query.Length > 0) items = items.Where(g => g.Title.Contains(query, StringComparison.OrdinalIgnoreCase) || g.Path.Contains(query, StringComparison.OrdinalIgnoreCase));
        var sort = (SortBox?.SelectedIndex ?? 0);
        items = sort switch
        {
            1 => items.OrderByDescending(g => g.AddedAt),
            2 => items.OrderByDescending(g => g.LastPlayedAt ?? DateTimeOffset.MinValue).ThenBy(g => g.Title),
            _ => items.OrderBy(g => g.Title, StringComparer.CurrentCultureIgnoreCase)
        };
        var selectedGame = GameList.SelectedItem as GameEntry;
        Replace(_visibleGames, items);
        if (selectedGame is not null && _visibleGames.Contains(selectedGame)) GameList.SelectedItem = selectedGame;
        Replace(_favorites, _games.Where(g => g.IsFavorite && MatchesSearch(g, query)).OrderBy(g => g.Title, StringComparer.CurrentCultureIgnoreCase));
        Replace(_history, _games.Where(g => g.LastPlayedAt.HasValue && MatchesSearch(g, query)).OrderByDescending(g => g.LastPlayedAt));
        Replace(_recentGames, _games.Where(g => g.LastPlayedAt.HasValue).OrderByDescending(g => g.LastPlayedAt).Take(5));
        HomeGameCount.Text = _games.Count.ToString();
        HomeFavoriteCount.Text = _games.Count(g => g.IsFavorite).ToString();
        HomeRecentCount.Text = _games.Count(g => g.LastPlayedAt.HasValue).ToString();
        LibraryEmptyText.Text = query.Length > 0 ? "Nenhum jogo corresponde à busca. Tente outro nome ou caminho." : "Sua biblioteca está vazia. Adicione um executável para começar.";
        LibraryEmptyText.Visibility = _visibleGames.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
        FavoritesEmptyText.Visibility = _favorites.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
        HistoryEmptyText.Visibility = _history.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
    }

    private static bool MatchesSearch(GameEntry game, string query) => query.Length == 0 ||
        game.Title.Contains(query, StringComparison.OrdinalIgnoreCase) || game.Path.Contains(query, StringComparison.OrdinalIgnoreCase);

    private static void Replace(ObservableCollection<GameEntry> target, IEnumerable<GameEntry> items)
    {
        target.Clear();
        foreach (var item in items) target.Add(item);
    }

    private void ToggleFavorite_Click(object sender, RoutedEventArgs e)
    {
        if (GameList.SelectedItem is not GameEntry game) { StatusText.Text = "Selecione um jogo primeiro."; return; }
        game.IsFavorite = !game.IsFavorite;
        FavoriteButton.Content = game.IsFavorite ? "★ Favorito" : "☆ Favoritar";
        UpdateViewCollections();
        _ = PersistGamesWithStatusAsync();
    }

    private void FavoritesList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (FavoritesList.SelectedItem is GameEntry game) SelectGameAndOpen(game);
    }

    private void HistoryList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (HistoryList.SelectedItem is GameEntry game) SelectGameAndOpen(game);
    }

    private void RecentGamesList_MouseDoubleClick(object sender, System.Windows.Input.MouseButtonEventArgs e)
    {
        if (RecentGamesList.SelectedItem is GameEntry game) { SelectGameAndOpen(game); Launch_Click(this, new RoutedEventArgs()); }
    }

    private void SelectGameAndOpen(GameEntry game)
    {
        NavigateTo("Games");
        GameList.SelectedItem = game;
    }

    private void LayerBox_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (LayerBox is null || HudCheck is null || AsyncCheck is null || CacheCheck is null || DxvkConfigEnabledCheck is null || DxvkConfigText is null) return;
        UpdateProfileOptionStates();
    }

    private void DxvkConfigEnabledCheck_Changed(object sender, RoutedEventArgs e)
    {
        if (DxvkConfigText is not null && DxvkConfigEnabledCheck is not null)
            DxvkConfigText.IsEnabled = DxvkConfigEnabledCheck.IsEnabled && DxvkConfigEnabledCheck.IsChecked == true;
    }

    private void UpdateProfileOptionStates()
    {
        var layer = (LayerBox.SelectedItem as ComboBoxItem)?.Content?.ToString() ?? "";
        var dxvk = layer.Contains("DXVK", StringComparison.OrdinalIgnoreCase);
        var asyncFork = layer.Contains("GPLAsync", StringComparison.OrdinalIgnoreCase) || layer.Contains("async", StringComparison.OrdinalIgnoreCase);
        HudCheck.IsEnabled = dxvk;
        AsyncCheck.IsEnabled = asyncFork;
        CacheCheck.IsEnabled = dxvk;
        DxvkConfigEnabledCheck.IsEnabled = dxvk;
        DxvkConfigText.IsEnabled = dxvk && DxvkConfigEnabledCheck.IsChecked == true;
        if (!dxvk) { HudCheck.IsChecked = false; AsyncCheck.IsChecked = false; CacheCheck.IsChecked = false; DxvkConfigEnabledCheck.IsChecked = false; DxvkConfigText.IsEnabled = false; }
        else if (!asyncFork) AsyncCheck.IsChecked = false;
    }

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
        NavigateTo("Games");
        GameList.SelectedItem = game;
        UpdateViewCollections();
        _ = PersistGamesWithStatusAsync();
    }

    private async Task<bool> PersistGamesWithStatusAsync()
    {
        try
        {
            await SaveGamesAsync();
            StatusText.Text = $"{_games.Count} jogo(s) na biblioteca local";
            return true;
        }
        catch (Exception ex)
        {
            StatusText.Text = "Falha ao salvar a biblioteca";
            MessageBox.Show($"Não foi possível salvar a biblioteca:\n{ex.Message}", "VKxd Launcher", MessageBoxButton.OK, MessageBoxImage.Error);
            return false;
        }
    }

    private void GameList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (_loading) return;
        if (GameList.SelectedItem is not GameEntry game)
        {
            SelectedGameTitle.Text = "Selecione ou adicione um jogo";
            GamePathText.Text = "A biblioteca inicia vazia; os jogos são adicionados localmente por você.";
            SelectedAssetText.Text = "Nenhum jogo selecionado.";
            FavoriteButton.Content = "☆ Favoritar";
            return;
        }
        SelectedGameTitle.Text = game.Title;
        GamePathText.Text = game.Path;
        FavoriteButton.Content = game.IsFavorite ? "★ Favorito" : "☆ Favoritar";
        var layerItem = LayerBox.Items.OfType<ComboBoxItem>().FirstOrDefault(i => string.Equals(i.Content?.ToString(), game.Profile.Layer, StringComparison.OrdinalIgnoreCase));
        LayerBox.SelectedItem = layerItem ?? LayerBox.Items.OfType<ComboBoxItem>().FirstOrDefault(i => i.Content?.ToString()?.StartsWith("DXVK (", StringComparison.OrdinalIgnoreCase) == true);
        ReleaseBox.Text = string.IsNullOrWhiteSpace(game.Profile.Release) ? "Nenhuma release selecionada" : game.Profile.Release;
        HudCheck.IsChecked = game.Profile.Hud;
        AsyncCheck.IsChecked = game.Profile.Async;
        CacheCheck.IsChecked = game.Profile.Cache;
        DxvkConfigEnabledCheck.IsChecked = game.Profile.DxvkConfigEnabled;
        DxvkConfigText.Text = game.Profile.DxvkConfig ?? "";
        UpdateProfileOptionStates();
        SelectedAssetText.Text = string.IsNullOrWhiteSpace(game.Profile.AssetUrl)
            ? "Nenhum asset de release associado a este jogo. Selecione um asset no catálogo."
            : string.Equals(game.Profile.AssetLayer, game.Profile.Layer, StringComparison.OrdinalIgnoreCase)
                ? $"Asset: {game.Profile.AssetName}\nRelease: {game.Profile.Release}\nSHA-256: {game.Profile.AssetSha256 ?? "não publicado"}"
                : $"Asset {game.Profile.AssetName} associado a outra camada ou a um perfil anterior. Associe novamente um asset para {game.Profile.Layer}.";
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
            startInfo.Environment.Remove("DXVK_CONFIG_FILE");
            if (profile.Layer.Contains("DXVK", StringComparison.OrdinalIgnoreCase))
            {
                if (profile.Hud) startInfo.Environment["DXVK_HUD"] = "fps";
                if (profile.Async) startInfo.Environment["DXVK_ASYNC"] = "1";
                if (profile.Cache) startInfo.Environment["DXVK_STATE_CACHE"] = "1";
                if (profile.DxvkConfigEnabled && !string.IsNullOrWhiteSpace(profile.DxvkConfig))
                {
                    Directory.CreateDirectory(DxvkConfigRoot);
                    var key = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(game.Id + "\n" + game.Path))).ToLowerInvariant();
                    var configPath = Path.Combine(DxvkConfigRoot, key + ".conf");
                    await File.WriteAllTextAsync(configPath, profile.DxvkConfig, new UTF8Encoding(false));
                    startInfo.Environment["DXVK_CONFIG_FILE"] = configPath;
                }
            }
            Process.Start(startInfo);
            game.LastPlayedAt = DateTimeOffset.Now;
            UpdateViewCollections();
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
        UpdateViewCollections();
        _ = PersistGamesWithStatusAsync();
    }

    private async void SaveProfile_Click(object sender, RoutedEventArgs e)
    {
        if (GameList.SelectedItem is not GameEntry game) { StatusText.Text = "Selecione um jogo primeiro."; return; }
        game.Profile = CaptureProfileFromControls(game);
        if (await PersistGamesWithStatusAsync()) StatusText.Text = "Perfil deste jogo salvo localmente.";
    }

    private GraphicsProfile CaptureProfileFromControls(GameEntry game) => new()
    {
        Layer = (LayerBox.SelectedItem as ComboBoxItem)?.Content?.ToString() ?? "DXVK (oficial)",
        Release = string.IsNullOrWhiteSpace(game.Profile.Release) ? "" : game.Profile.Release,
        Hud = HudCheck.IsChecked == true,
        Async = AsyncCheck.IsChecked == true,
        Cache = CacheCheck.IsChecked == true,
        DxvkConfigEnabled = DxvkConfigEnabledCheck.IsChecked == true,
        DxvkConfig = DxvkConfigText.Text ?? "",
        AssetName = game.Profile.AssetName,
        AssetUrl = game.Profile.AssetUrl,
        AssetLayer = game.Profile.AssetLayer,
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
        if (!string.Equals(profile.AssetLayer, profile.Layer, StringComparison.OrdinalIgnoreCase))
        {
            MessageBox.Show("O asset selecionado foi associado a outra camada ou a um perfil anterior. Selecione novamente um asset no Catálogo com a camada atual antes de aplicar.", "Camada e asset não correspondem", MessageBoxButton.OK, MessageBoxImage.Warning);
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

    private async void CheckForUpdates_Click(object sender, RoutedEventArgs e) => await CheckForUpdatesAsync(true);

    private async Task CheckForUpdatesAsync(bool userInitiated)
    {
        if (UpdateStatusText is null) return;
        UpdateStatusText.Text = "Verificando releases nativas…";
        if (userInitiated) StatusText.Text = "Consultando atualizações…";
        try
        {
            var current = GetLocalNativeVersion();
            using var response = await Http.GetAsync("https://api.github.com/repos/katakishi0/launchek/releases?per_page=100");
            response.EnsureSuccessStatusCode();
            await using var stream = await response.Content.ReadAsStreamAsync();
            using var doc = await JsonDocument.ParseAsync(stream);
            var releases = new List<(Version Version, string Tag, string Url)>();
            if (doc.RootElement.ValueKind == JsonValueKind.Array)
            foreach (var item in doc.RootElement.EnumerateArray())
            {
                var tag = JsonString(item, "tag_name");
                var url = JsonString(item, "html_url");
                if (tag is null || !Regex.IsMatch(tag, "^native-windows-beta\\.(?:0|[1-9][0-9]*)(?:\\.(?:0|[1-9][0-9]*)){0,3}$") ||
                    !Uri.TryCreate(url, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps || uri.Host != "github.com") continue;
                var suffix = tag["native-windows-beta.".Length..];
                if (!TryParseFlexibleVersion(suffix, out var version)) continue;
                releases.Add((version, tag, url!));
            }
            var latest = releases.OrderByDescending(r => r.Version).FirstOrDefault();
            if (latest.Url is null || latest.Version <= current)
            {
                _availableReleaseUrl = null;
                UpdateReleaseButton.IsEnabled = false;
                UpdateStatusText.Text = $"Em dia. Versão local: {current}; nenhuma release native-windows-beta.* mais nova encontrada.";
            }
            else
            {
                _availableReleaseUrl = latest.Url;
                UpdateReleaseButton.IsEnabled = true;
                UpdateStatusText.Text = $"Nova versão disponível: {latest.Tag} (instalada: {current}). Abra a página oficial para baixar manualmente.";
            }
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException or IOException)
        {
            UpdateReleaseButton.IsEnabled = false;
            _availableReleaseUrl = null;
            UpdateStatusText.Text = "Não foi possível verificar atualizações (sem conexão, timeout ou API indisponível). Tente novamente mais tarde.";
            StartupDiagnostics.Write("Native release update check failed; continuing offline.", ex);
        }
    }

    private static Version GetLocalNativeVersion()
    {
        var assembly = Assembly.GetExecutingAssembly();
        var info = assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion;
        var match = info is null ? null : Regex.Match(info, "^native-windows-beta\\.(\\d+)(?:\\+.*)?$");
        if (match?.Success == true && TryParseFlexibleVersion(match.Groups[1].Value, out var tagged)) return tagged;
        var v = assembly.GetName().Version ?? new Version(1, 0, 0);
        return new Version(Math.Max(0, v.Major), Math.Max(0, v.Minor), Math.Max(0, v.Build), Math.Max(0, v.Revision));
    }

    private static bool TryParseFlexibleVersion(string text, out Version version)
    {
        var parts = text.Split('.');
        if (parts.Length is < 1 or > 4) { version = new Version(0, 0); return false; }
        var values = new int[4];
        for (var i = 0; i < parts.Length; i++)
        {
            if (!int.TryParse(parts[i], out values[i])) { version = new Version(0, 0); return false; }
        }
        version = new Version(values[0], values[1], values[2], values[3]);
        return true;
    }

    private void OpenUpdateRelease_Click(object sender, RoutedEventArgs e)
    {
        if (_availableReleaseUrl is null || !Uri.TryCreate(_availableReleaseUrl, UriKind.Absolute, out var uri) || uri.Host != "github.com") return;
        Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true });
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
        string manufacturerRaw = FirstWmi("SELECT Manufacturer FROM Win32_Processor", "Manufacturer") ?? "Fabricante não identificado";
        string manufacturer = NormalizeCpuManufacturer(manufacturerRaw);
        var os = FirstWmi("SELECT Caption FROM Win32_OperatingSystem", "Caption") ?? "Windows";
        ulong ramBytes = SumWmi("SELECT Capacity FROM Win32_PhysicalMemory", "Capacity");
        var availableKbText = FirstWmi("SELECT FreePhysicalMemory FROM Win32_OperatingSystem", "FreePhysicalMemory");
        ulong availableRamBytes = ulong.TryParse(availableKbText, out var availableKb) && availableKb <= ulong.MaxValue / 1024 ? availableKb * 1024 : 0;
        var gpus = ReadGpuNames();
        bool hasDiscrete = gpus.Any(g => !IsIntegrated(g));
        if (hasDiscrete) gpus = gpus.Where(g => !IsIntegrated(g)).ToList();
        var codename = InferCpuCodename(manufacturer, cpu);
        return new HardwareSnapshot(os, manufacturer, cpu.Trim(), codename, ramBytes, availableRamBytes, gpus, hasDiscrete);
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

    private static string NormalizeCpuManufacturer(string manufacturer)
    {
        if (manufacturer.Contains("Intel", StringComparison.OrdinalIgnoreCase)) return "Intel";
        if (manufacturer.Contains("AMD", StringComparison.OrdinalIgnoreCase)) return "AMD";
        return string.IsNullOrWhiteSpace(manufacturer) ? "Fabricante não identificado" : manufacturer.Trim();
    }

    private static string InferCpuCodename(string manufacturer, string model) =>
        string.Equals(manufacturer, "Intel", StringComparison.OrdinalIgnoreCase) &&
        System.Text.RegularExpressions.Regex.IsMatch(model, @"\bN5100\b", System.Text.RegularExpressions.RegexOptions.IgnoreCase)
            ? "Jasper Lake (inferido pelo modelo)"
            : "Não identificado com confiança";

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
        var availableRam = h.AvailableRamBytes > 0 ? $"{h.AvailableRamBytes / 1024d / 1024 / 1024:0.0} GB" : "Não informado";
        var gpu = h.Gpus.Count > 0 ? string.Join("\n", h.Gpus.Select((g, i) => $"  {i + 1}. {g} · VRAM dedicada: indisponível neste inventário")) : "Não identificado";
        return $"Sistema: {h.Os}\nProcessador: {h.CpuManufacturer} · {h.Cpu}\nFamília/codinome: {h.Codename}\nMemória RAM instalada: {ram}\nRAM disponível: {availableRam}\nGráficos: {gpu}\n\nNota: esta leitura WMI não disponibiliza VRAM dedicada; memória compartilhada não é tratada como VRAM. {(h.HasDiscreteGpu ? "GPU integrada omitida da lista principal porque há uma GPU discreta detectada." : "")}";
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

    private async void RemoveSource_Click(object sender, RoutedEventArgs e)
    {
        if (SourceList.SelectedItem is not CommunitySource source) { StatusText.Text = "Selecione uma fonte primeiro."; return; }
        if (source.IsBuiltIn) { MessageBox.Show("As fontes oficiais e exemplos integrados não podem ser removidos. Remova apenas fontes pessoais.", "Fonte integrada", MessageBoxButton.OK, MessageBoxImage.Information); return; }
        if (MessageBox.Show($"Remover a fonte pessoal {source.Name}?", "Remover fonte", MessageBoxButton.YesNo, MessageBoxImage.Question) != MessageBoxResult.Yes) return;
        _sources.Remove(source);
        await SaveSourcesAsync();
        StatusText.Text = "Fonte pessoal removida.";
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
        game.Profile.AssetLayer = (LayerBox.SelectedItem as ComboBoxItem)?.Content?.ToString() ?? "";
        game.Profile.AssetSize = asset.Size;
        game.Profile.AssetSha256 = asset.Sha256;
        ReleaseBox.Text = release.Tag;
        SelectedAssetText.Text = $"Asset: {asset.Name}\nRelease: {release.Tag}\nTamanho: {(asset.Size > 0 ? $"{asset.Size:N0} bytes" : "não informado")}\nSHA-256: {asset.Sha256 ?? "não publicado"}";
        if (await PersistGamesWithStatusAsync()) StatusText.Text = $"Asset {asset.Name} associado ao perfil de {game.Title}.";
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
    public bool IsFavorite { get; set; }
    public GraphicsProfile Profile { get; set; } = new();
    [JsonIgnore] public string ShortPath => Path;
    [JsonIgnore] public string FavoriteMark => IsFavorite ? "★" : "";
    [JsonIgnore] public string RecentLabel => LastPlayedAt is DateTimeOffset played ? $"Última vez: {played.ToLocalTime():g}" : "Ainda não iniciado";
    public override string ToString() => Title;
}
public sealed class GraphicsProfile
{
    public string Layer { get; set; } = "DXVK (oficial)";
    public string Release { get; set; } = "";
    public bool Hud { get; set; }
    public bool Async { get; set; }
    public bool Cache { get; set; }
    public bool DxvkConfigEnabled { get; set; }
    public string DxvkConfig { get; set; } = "";
    public string AssetName { get; set; } = "";
    public string AssetUrl { get; set; } = "";
    public string AssetLayer { get; set; } = "";
    public long AssetSize { get; set; }
    public string? AssetSha256 { get; set; }
}
public sealed class CommunitySource
{
    public string Name { get; set; } = "";
    public string Url { get; set; } = "";
    public bool IsBuiltIn { get; set; }
    public string Description { get; set; } = "Fonte pessoal";
    [JsonIgnore] public string DisplayName => $"{Name}  ·  {(IsBuiltIn ? Description : "pessoal")}";
}
public sealed record HardwareSnapshot(string Os, string CpuManufacturer, string Cpu, string Codename, ulong RamBytes, ulong AvailableRamBytes, List<string> Gpus, bool HasDiscreteGpu);
public sealed record ReleaseAsset(string Name, string DownloadUrl, long Size, string? Sha256)
{
    public string DisplayName => $"{Name}  ·  {(Size > 0 ? $"{Size:N0} bytes" : "tamanho não informado")}  ·  SHA-256 {(Sha256 is null ? "indisponível" : "publicado")}";
}
public sealed record PublicRelease(string Tag, string Url, bool Prerelease, List<ReleaseAsset> Assets)
{
    public string DisplayName => $"{Tag}{(Prerelease ? "  · prerelease" : "")}  ·  {Assets.Count} asset(s)";
}
public sealed record ParsedRepository(string DisplayName, string CanonicalUrl, string ApiUrl);
