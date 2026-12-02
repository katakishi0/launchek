#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]

mod installer;

use directories::ProjectDirs;
use eframe::egui::{self, Align, Color32, CornerRadius, FontId, Layout, RichText, Stroke, Vec2};
use serde::{Deserialize, Serialize};
use std::fs;
use std::fs::OpenOptions;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::mpsc::{self, Receiver, Sender};
use std::thread;
use std::time::Duration;

const ACCENT: Color32 = Color32::from_rgb(55, 190, 235);
const PANEL: Color32 = Color32::from_rgb(16, 26, 42);
const MUTED: Color32 = Color32::from_rgb(148, 166, 190);
const WARN: Color32 = Color32::from_rgb(238, 199, 117);

fn main() {
    install_crash_reporting();
    if let Err(error) = run_app() {
        log_startup_error(&error.to_string());
        #[cfg(windows)]
        let _ = rfd::MessageDialog::new()
            .set_title("VKxd Launcher — falha ao abrir")
            .set_description(format!("Não foi possível iniciar a janela do launcher.\n\n{error}\n\nO diagnóstico foi salvo na pasta de dados local do app."))
            .set_level(rfd::MessageLevel::Error)
            .show();
    }
}

fn run_app() -> eframe::Result {
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_inner_size([1280.0, 820.0])
            .with_min_inner_size([980.0, 650.0])
            .with_title("VKxd Launcher — Rust nativo"),
        ..Default::default()
    };
    eframe::run_native(
        "VKxd Launcher — Rust nativo",
        options,
        Box::new(|cc| Ok(Box::new(LauncherApp::new(cc)))),
    )
}

fn install_crash_reporting() {
    let log_path = data_file().with_file_name("launcher.log");
    std::panic::set_hook(Box::new(move |info| {
        let message = format!("O launcher encontrou uma falha inesperada: {info}");
        append_log(&log_path, &message);
        #[cfg(windows)]
        let _ = rfd::MessageDialog::new()
            .set_title("VKxd Launcher — erro")
            .set_description(format!(
                "{message}\n\nUm registro foi salvo em launcher.log."
            ))
            .set_level(rfd::MessageLevel::Error)
            .show();
    }));
}

fn log_startup_error(error: &str) {
    append_log(
        &data_file().with_file_name("launcher.log"),
        &format!("Falha ao abrir a interface: {error}"),
    );
}

fn append_log(path: &Path, message: &str) {
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(path) {
        let _ = writeln!(file, "{} {message}", now_stamp());
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
struct Store {
    #[serde(default)]
    games: Vec<GameEntry>,
    #[serde(default)]
    sources: Vec<CommunitySource>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct GameEntry {
    id: String,
    title: String,
    path: PathBuf,
    added_at: String,
    last_played: Option<String>,
    #[serde(default)]
    profile: GraphicsProfile,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct GraphicsProfile {
    layer: String,
    release: String,
    hud: bool,
    async_option: bool,
    state_cache: bool,
    #[serde(default = "default_architecture")]
    architecture: String,
    #[serde(default)]
    asset_url: Option<String>,
    #[serde(default)]
    asset_name: Option<String>,
    #[serde(default)]
    asset_sha256: Option<String>,
    #[serde(default)]
    vkd3d_config: String,
}

impl Default for GraphicsProfile {
    fn default() -> Self {
        Self {
            layer: "DXVK".into(),
            release: "latest".into(),
            hud: false,
            async_option: false,
            state_cache: true,
            architecture: default_architecture(),
            asset_url: None,
            asset_name: None,
            asset_sha256: None,
            vkd3d_config: String::new(),
        }
    }
}

fn default_architecture() -> String {
    "x64".into()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct CommunitySource {
    name: String,
    url: String,
}

#[derive(Debug, Clone)]
struct HardwareInfo {
    os: String,
    cpu_vendor: String,
    cpu_model: String,
    codename: String,
    ram_total: u64,
    ram_available: u64,
    gpus: Vec<String>,
    has_discrete_gpu: bool,
}

#[derive(Debug, Clone)]
struct Release {
    tag: String,
    url: String,
    prerelease: bool,
    asset_name: Option<String>,
    asset_url: Option<String>,
    asset_sha256: Option<String>,
}

#[derive(Debug, Clone)]
struct Repository {
    name: String,
    url: String,
    api_url: String,
}

enum WorkerMessage {
    Hardware(Result<HardwareInfo, String>),
    Releases(String, Result<Vec<Release>, String>),
    Installer(Result<String, String>),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Page {
    Library,
    System,
    Catalog,
}

struct LauncherApp {
    store_path: PathBuf,
    store: Store,
    selected_game: Option<String>,
    page: Page,
    hardware: Option<HardwareInfo>,
    hardware_pending: bool,
    source_url: String,
    selected_source: Option<usize>,
    releases: Vec<Release>,
    selected_release: Option<String>,
    release_repo: Option<String>,
    release_pending: bool,
    installer_pending: bool,
    tx: Sender<WorkerMessage>,
    rx: Receiver<WorkerMessage>,
    status: String,
    status_error: bool,
}

impl LauncherApp {
    fn new(cc: &eframe::CreationContext<'_>) -> Self {
        set_visuals(&cc.egui_ctx);
        let (tx, rx) = mpsc::channel();
        let store_path = data_file();
        let mut store: Store = fs::read(&store_path)
            .ok()
            .and_then(|bytes| serde_json::from_slice(&bytes).ok())
            .unwrap_or_default();
        if store.sources.is_empty() {
            store.sources = vec![
                CommunitySource {
                    name: "DXVK GPLAsync — Ph42oN".into(),
                    url: "https://gitlab.com/Ph42oN/dxvk-gplasync".into(),
                },
                CommunitySource {
                    name: "DXVK async — Sporif".into(),
                    url: "https://github.com/Sporif/dxvk-async".into(),
                },
            ];
        }
        let mut app = Self {
            store_path,
            store,
            selected_game: None,
            page: Page::Library,
            hardware: None,
            hardware_pending: false,
            source_url: "https://github.com/Sporif/dxvk-async".into(),
            selected_source: None,
            releases: Vec::new(),
            selected_release: None,
            release_repo: None,
            release_pending: false,
            installer_pending: false,
            tx,
            rx,
            status: "Pronto — seus jogos permanecem neste computador".into(),
            status_error: false,
        };
        app.save_store();
        app.request_hardware();
        app
    }

    fn save_store(&mut self) {
        let result = (|| -> Result<(), String> {
            let parent = self.store_path.parent().ok_or("Pasta local indisponível")?;
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
            let bytes = serde_json::to_vec_pretty(&self.store).map_err(|e| e.to_string())?;
            let temp = self.store_path.with_extension("json.tmp");
            fs::write(&temp, bytes).map_err(|e| e.to_string())?;
            installer::replace_file(&temp, &self.store_path).map_err(|e| e.to_string())?;
            Ok(())
        })();
        match result {
            Ok(()) => self.set_status("Alterações salvas localmente.", false),
            Err(error) => self.set_status(format!("Falha ao salvar dados locais: {error}"), true),
        }
    }

    fn set_status(&mut self, text: impl Into<String>, error: bool) {
        self.status = text.into();
        self.status_error = error;
    }

    fn request_hardware(&mut self) {
        self.hardware_pending = true;
        self.set_status("Lendo inventário local do Windows…", false);
        let sender = self.tx.clone();
        thread::spawn(move || {
            let _ = sender.send(WorkerMessage::Hardware(read_hardware()));
        });
    }

    fn request_releases(&mut self, repo: Repository) {
        self.releases.clear();
        self.release_pending = true;
        self.release_repo = Some(repo.url.clone());
        self.selected_release = None;
        self.set_status(
            format!("Consultando releases públicas de {}…", repo.name),
            false,
        );
        let sender = self.tx.clone();
        thread::spawn(move || {
            let result = fetch_releases(&repo);
            let _ = sender.send(WorkerMessage::Releases(repo.url, result));
        });
    }

    fn poll_workers(&mut self) {
        while let Ok(message) = self.rx.try_recv() {
            match message {
                WorkerMessage::Hardware(result) => {
                    self.hardware_pending = false;
                    match result {
                        Ok(info) => {
                            self.hardware = Some(info);
                            self.set_status("Inventário local atualizado.", false);
                        }
                        Err(error) => {
                            self.set_status(format!("Detecção de hardware falhou: {error}"), true)
                        }
                    }
                }
                WorkerMessage::Releases(url, result) => {
                    if self.release_repo.as_deref() != Some(url.as_str()) {
                        continue;
                    }
                    self.release_pending = false;
                    match result {
                        Ok(releases) => {
                            let count = releases.len();
                            self.releases = releases;
                            self.set_status(
                                format!("{count} release(s) públicas encontradas."),
                                false,
                            );
                        }
                        Err(error) => {
                            self.releases.clear();
                            self.set_status(
                                format!("Falha na consulta de releases: {error}"),
                                true,
                            );
                        }
                    }
                }
                WorkerMessage::Installer(result) => {
                    self.installer_pending = false;
                    match result {
                        Ok(message) => self.set_status(message, false),
                        Err(error) => {
                            self.set_status(format!("Operação de DLL não concluída: {error}"), true)
                        }
                    }
                }
            }
        }
    }

    fn selected_game_index(&self) -> Option<usize> {
        let id = self.selected_game.as_ref()?;
        self.store.games.iter().position(|game| &game.id == id)
    }

    fn add_game(&mut self) {
        let Some(path) = rfd::FileDialog::new()
            .add_filter("Executáveis Windows", &["exe"])
            .pick_file()
        else {
            return;
        };
        let path = path.canonicalize().unwrap_or(path);
        if let Some(game) = self.store.games.iter().find(|g| g.path == path) {
            self.selected_game = Some(game.id.clone());
            self.set_status("Esse executável já está na biblioteca.", false);
            return;
        }
        let title = path
            .file_stem()
            .and_then(|name| name.to_str())
            .unwrap_or("Jogo")
            .to_string();
        let id = format!("{}-{}", std::process::id(), now_stamp());
        self.store.games.insert(
            0,
            GameEntry {
                id: id.clone(),
                title,
                path,
                added_at: now_stamp(),
                last_played: None,
                profile: GraphicsProfile::default(),
            },
        );
        self.selected_game = Some(id);
        self.save_store();
    }

    fn launch_selected(&mut self) {
        let Some(index) = self.selected_game_index() else {
            self.set_status("Selecione um jogo da biblioteca primeiro.", true);
            return;
        };
        let game = &self.store.games[index];
        if !game.path.is_file() {
            self.set_status(
                "O executável não existe mais nesse caminho; remova e adicione novamente.",
                true,
            );
            return;
        }
        let executable = game.path.clone();
        let title = game.title.clone();
        let profile = game.profile.clone();
        let Some(working_dir) = executable.parent().map(Path::to_path_buf) else {
            self.set_status("Não foi possível obter a pasta de trabalho do jogo.", true);
            return;
        };
        let mut command = Command::new(&executable);
        command.current_dir(working_dir);
        if profile.layer.starts_with("DXVK") {
            if profile.hud {
                command.env("DXVK_HUD", "fps,frametimes,devinfo");
            } else {
                command.env_remove("DXVK_HUD");
            }
            if profile.async_option && profile.layer.to_ascii_lowercase().contains("fork") {
                command.env("DXVK_ASYNC", "1");
            } else {
                command.env_remove("DXVK_ASYNC");
            }
            if profile.state_cache {
                command.env_remove("DXVK_STATE_CACHE");
            } else {
                command.env("DXVK_STATE_CACHE", "0");
            }
            command.env_remove("VKD3D_CONFIG");
        } else {
            command.env_remove("DXVK_HUD").env_remove("DXVK_ASYNC");
            command.env_remove("DXVK_STATE_CACHE");
            if profile.vkd3d_config.trim().is_empty() {
                command.env_remove("VKD3D_CONFIG");
            } else {
                command.env("VKD3D_CONFIG", profile.vkd3d_config.trim());
            }
        }
        match command.spawn() {
            Ok(_child) => {
                self.store.games[index].last_played = Some(now_stamp());
                self.save_store();
                self.set_status(
                    format!("Executável iniciado: {title}. Variáveis do perfil foram aplicadas ao processo; a camada precisa estar instalada e ser compatível."),
                    false,
                );
            }
            Err(error) => {
                self.set_status(format!("Não foi possível iniciar o jogo: {error}"), true)
            }
        }
    }

    fn remove_selected(&mut self) {
        let Some(index) = self.selected_game_index() else {
            return;
        };
        let (manifest_path, _) = self.integration_paths(&self.store.games[index].id);
        if installer::manifest_exists(&manifest_path) {
            self.set_status(
                "Restaure primeiro as DLLs deste jogo; não vou remover a entrada enquanto houver um backup pendente.",
                true,
            );
            return;
        }
        let title = self.store.games.remove(index).title;
        self.selected_game = None;
        self.save_store();
        self.set_status(
            format!("{title} removido da biblioteca. O arquivo original não foi apagado."),
            false,
        );
    }

    fn integration_paths(&self, game_id: &str) -> (PathBuf, PathBuf) {
        let safe_id: String = game_id
            .chars()
            .filter(|character| character.is_ascii_alphanumeric() || *character == '-')
            .collect();
        let root = self.store_path.parent().unwrap_or_else(|| Path::new("."));
        let profile_directory = root.join("integrations").join(safe_id);
        (
            profile_directory.join("install.json"),
            profile_directory.join("backups"),
        )
    }

    fn apply_selected_release(&mut self) {
        if self.installer_pending {
            self.set_status("Aguarde a operação de DLL em andamento.", true);
            return;
        }
        let Some(index) = self.selected_game_index() else {
            self.set_status("Selecione um jogo primeiro.", true);
            return;
        };
        let game = self.store.games[index].clone();
        let profile = game.profile;
        let (Some(asset_url), Some(asset_name)) =
            (profile.asset_url.clone(), profile.asset_name.clone())
        else {
            self.set_status(
                "Consulte uma release com pacote compatível e use-a no perfil antes de instalar.",
                true,
            );
            return;
        };
        if !game.path.is_file() {
            self.set_status("O executável deste jogo não foi encontrado.", true);
            return;
        }
        let layer = if profile.layer.starts_with("VKD3D") {
            installer::Layer::Vkd3d
        } else {
            installer::Layer::Dxvk
        };
        let prompt = format!(
            "Aplicar o pacote {asset_name} ({}) na pasta do jogo?\n\n{}\n\nIsso grava DLLs no diretório do jogo, pode sobrescrever DLLs homônimas após criar backup e pode acionar o anti-cheat. Use apenas com jogos compatíveis e feche o jogo antes de continuar.",
            profile.architecture,
            game.path.parent().unwrap_or(&game.path).display()
        );
        let approved = rfd::MessageDialog::new()
            .set_title("VKxd Launcher — confirmar aplicação de DLLs")
            .set_description(prompt)
            .set_level(rfd::MessageLevel::Warning)
            .set_buttons(rfd::MessageButtons::YesNo)
            .show()
            == rfd::MessageDialogResult::Yes;
        if !approved {
            return;
        }

        let (manifest_path, backup_directory) = self.integration_paths(&game.id);
        let sender = self.tx.clone();
        self.installer_pending = true;
        self.set_status("Baixando e validando o pacote; nenhum arquivo do jogo será alterado até a extração passar nas verificações…", false);
        thread::spawn(move || {
            let result = installer::apply_release(
                &asset_url,
                &asset_name,
                profile.asset_sha256.as_deref(),
                &profile.architecture,
                layer,
                &game.path,
                &manifest_path,
                &backup_directory,
            )
            .map(|report| report.message);
            let _ = sender.send(WorkerMessage::Installer(result));
        });
    }

    fn restore_selected_game(&mut self) {
        if self.installer_pending {
            self.set_status("Aguarde a operação de DLL em andamento.", true);
            return;
        }
        let Some(index) = self.selected_game_index() else {
            return;
        };
        let game = self.store.games[index].clone();
        let (manifest_path, _) = self.integration_paths(&game.id);
        if !installer::manifest_exists(&manifest_path) {
            self.set_status("Não há backup local registrado para este jogo.", false);
            return;
        }
        let approved = rfd::MessageDialog::new()
            .set_title("VKxd Launcher — confirmar restauração")
            .set_description(format!("Restaurar as DLLs originais para {}? Arquivos alterados depois da instalação serão preservados e reportados como conflito.", game.title))
            .set_level(rfd::MessageLevel::Warning)
            .set_buttons(rfd::MessageButtons::YesNo)
            .show() == rfd::MessageDialogResult::Yes;
        if !approved {
            return;
        }
        let sender = self.tx.clone();
        self.installer_pending = true;
        self.set_status("Restaurando arquivos originais do jogo…", false);
        let game_directory = game.path.parent().unwrap_or(&game.path).to_path_buf();
        thread::spawn(move || {
            let result = installer::restore_originals(&manifest_path, &game_directory);
            let _ = sender.send(WorkerMessage::Installer(result));
        });
    }
}

impl eframe::App for LauncherApp {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        self.poll_workers();
        egui::TopBottomPanel::top("topbar")
            .frame(
                egui::Frame::default()
                    .fill(Color32::from_rgb(9, 15, 27))
                    .inner_margin(egui::Margin::symmetric(22, 16)),
            )
            .show(ctx, |ui| {
                ui.horizontal(|ui| {
                    ui.vertical(|ui| {
                        ui.label(
                            RichText::new("VKxd Launcher")
                                .font(FontId::proportional(25.0))
                                .strong()
                                .color(Color32::WHITE),
                        );
                        ui.label(
                            RichText::new("APLICATIVO DESKTOP NATIVO · RUST + EGUI · SEM WEBVIEW")
                                .size(10.0)
                                .color(ACCENT),
                        );
                    });
                    ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                        let color = if self.status_error {
                            Color32::from_rgb(255, 151, 161)
                        } else {
                            MUTED
                        };
                        ui.label(RichText::new(&self.status).size(11.0).color(color));
                    });
                });
            });
        egui::TopBottomPanel::bottom("bottom").frame(egui::Frame::default().fill(Color32::from_rgb(9, 15, 27)).inner_margin(egui::Margin::symmetric(22, 9))).show(ctx, |ui| {
            ui.label(RichText::new("Aplicação de DLLs é explícita por jogo, com confirmação e backup; anti-cheat pode bloquear ou banir.").size(10.0).color(MUTED));
        });
        egui::SidePanel::left("navigation").resizable(false).exact_width(190.0).frame(egui::Frame::default().fill(Color32::from_rgb(11, 19, 32)).inner_margin(egui::Margin::same(12))).show(ctx, |ui| {
            ui.add_space(10.0);
            ui.label(RichText::new("MENU").size(10.0).strong().color(MUTED));
            ui.add_space(8.0);
            nav_button(ui, &mut self.page, Page::Library, "▦   Minha biblioteca");
            nav_button(ui, &mut self.page, Page::System, "◉   Meu sistema");
            nav_button(ui, &mut self.page, Page::Catalog, "⌘   Catálogo de forks");
            ui.add_space(22.0);
            ui.separator();
            ui.add_space(8.0);
            ui.label(RichText::new("SOBRE ESTA VERSÃO").size(9.0).strong().color(ACCENT));
            ui.add_space(5.0);
            ui.label(RichText::new("Interface nativa Rust. Sem Electron, HTML, JavaScript ou navegador embutido.").size(10.0).color(MUTED));
        });
        egui::CentralPanel::default()
            .frame(
                egui::Frame::default()
                    .fill(Color32::from_rgb(9, 15, 27))
                    .inner_margin(egui::Margin::symmetric(18, 16)),
            )
            .show(ctx, |ui| match self.page {
                Page::Library => self.draw_library(ui),
                Page::System => self.draw_system(ui),
                Page::Catalog => self.draw_catalog(ui),
            });
        if self.hardware_pending || self.release_pending || self.installer_pending {
            ctx.request_repaint_after(Duration::from_millis(150));
        }
    }
}

impl LauncherApp {
    fn draw_library(&mut self, ui: &mut egui::Ui) {
        ui.horizontal(|ui| {
            ui.vertical(|ui| {
                ui.heading("Minha biblioteca");
                ui.label(
                    RichText::new("Só aparecem aqui os executáveis que você adicionou.")
                        .size(11.0)
                        .color(MUTED),
                );
            });
            ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                if primary_button(ui, "＋  Adicionar jogo .exe").clicked() {
                    self.add_game();
                }
            });
        });
        ui.add_space(14.0);
        ui.columns(2, |columns| {
            columns[0].set_min_width(275.0);
            panel(&mut columns[0], |ui| {
                ui.label(RichText::new(format!("JOGOS ADICIONADOS  ·  {}", self.store.games.len())).size(10.0).strong().color(ACCENT));
                ui.add_space(8.0);
                if self.store.games.is_empty() {
                    ui.add_space(18.0);
                    ui.label(RichText::new("Sua biblioteca está vazia.").strong());
                    ui.label(RichText::new("Use “Adicionar jogo .exe” para escolher o executável no seu computador.").size(11.0).color(MUTED));
                } else {
                    egui::ScrollArea::vertical().max_height(560.0).show(ui, |ui| {
                        for game in &self.store.games {
                            let selected = self.selected_game.as_deref() == Some(&game.id);
                            let response = ui.selectable_label(selected, RichText::new(&game.title).size(13.0));
                            if response.clicked() { self.selected_game = Some(game.id.clone()); }
                        }
                    });
                }
            });
            panel(&mut columns[1], |ui| {
                let Some(index) = self.selected_game_index() else {
                    ui.label(RichText::new("Selecione um jogo").size(20.0).strong());
                    ui.add_space(7.0);
                    ui.label(RichText::new("Adicione um executável para manter jogos e perfis nesta biblioteca local.").color(MUTED));
                    return;
                };
                let game = &self.store.games[index];
                ui.label(RichText::new(&game.title).size(21.0).strong());
                ui.add_space(5.0);
                ui.label(RichText::new(game.path.display().to_string()).size(10.0).color(MUTED));
                ui.add_space(13.0);
                ui.horizontal(|ui| {
                    if primary_button(ui, "▶  Iniciar executável").clicked() { self.launch_selected(); }
                    if ui.button("Remover da biblioteca").clicked() { self.remove_selected(); }
                });
                ui.add_space(10.0);
                ui.separator();
                ui.add_space(9.0);
                ui.label(RichText::new("PERFIL GRÁFICO DESTE JOGO").size(10.0).strong().color(ACCENT));
                let game_id = self.store.games[index].id.clone();
                let (manifest_path, _) = self.integration_paths(&game_id);
                let has_backup = installer::manifest_exists(&manifest_path);
                let selected_release = self.selected_release.as_ref().and_then(|tag| self.releases.iter().find(|release| &release.tag == tag)).cloned();
                let mut changed = false;
                let mut use_release = false;
                let mut apply_clicked = false;
                let mut restore_clicked = false;
                let game = &mut self.store.games[index];
                egui::ComboBox::from_label("Camada / projeto")
                    .selected_text(&game.profile.layer)
                    .show_ui(ui, |ui| {
                        for layer in ["DXVK", "VKD3D-Proton", "DXVK fork", "VKD3D-Proton fork"] {
                            changed |= ui.selectable_value(&mut game.profile.layer, layer.into(), layer).changed();
                        }
                    });
                egui::ComboBox::from_label("Arquitetura das DLLs")
                    .selected_text(&game.profile.architecture)
                    .show_ui(ui, |ui| {
                        for architecture in ["x64", "x32"] {
                            changed |= ui.selectable_value(&mut game.profile.architecture, architecture.into(), architecture).changed();
                        }
                    });
                ui.horizontal(|ui| {
                    ui.label("Release/tag:");
                    let release_changed = ui.text_edit_singleline(&mut game.profile.release).changed();
                    if release_changed {
                        game.profile.asset_url = None;
                        game.profile.asset_name = None;
                        game.profile.asset_sha256 = None;
                        changed = true;
                    }
                });
                if game.profile.layer.starts_with("VKD3D") {
                    ui.horizontal(|ui| {
                        ui.label("VKD3D_CONFIG:");
                        changed |= ui.text_edit_singleline(&mut game.profile.vkd3d_config).changed();
                    });
                    ui.label(RichText::new("Opções aceitas variam por versão; deixe vazio para usar o padrão upstream.").size(10.0).color(MUTED));
                } else {
                    changed |= ui.checkbox(&mut game.profile.hud, "HUD DXVK: FPS, frametimes e dispositivo").changed();
                    changed |= ui.checkbox(&mut game.profile.async_option, "DXVK_ASYNC=1 (somente fork que documenta suporte)").changed();
                    changed |= ui.checkbox(&mut game.profile.state_cache, "Manter cache de estado DXVK").changed();
                }
                if let Some(asset) = &game.profile.asset_name {
                    ui.label(RichText::new(format!("Pacote selecionado: {asset} · {}", if game.profile.asset_sha256.is_some() { "hash publicado" } else { "sem hash publicado" })).size(10.0).color(ACCENT));
                } else {
                    ui.label(RichText::new("Nenhum pacote instalável selecionado.").size(10.0).color(WARN));
                }
                if let Some(release) = &selected_release {
                    if ui.small_button(format!("Usar release: {}", release.tag)).clicked() { use_release = true; }
                }
                ui.horizontal(|ui| {
                    apply_clicked = ui.add_enabled(game.profile.asset_url.is_some() && !self.installer_pending, egui::Button::new("Aplicar pacote no jogo…")).clicked();
                    restore_clicked = ui.add_enabled(has_backup && !self.installer_pending, egui::Button::new("Restaurar backup…")).clicked();
                });
                ui.label(RichText::new("A aplicação grava DLLs no diretório do jogo. Use apenas se o jogo e o driver suportarem a camada; anti-cheat pode bloquear ou banir.").size(10.0).color(WARN));
                if changed { self.save_store(); }
                if use_release {
                    if let Some(release) = selected_release {
                        let profile = &mut self.store.games[index].profile;
                        profile.release = release.tag;
                        profile.asset_url = release.asset_url;
                        profile.asset_name = release.asset_name;
                        profile.asset_sha256 = release.asset_sha256;
                        self.save_store();
                    }
                }
                if apply_clicked { self.apply_selected_release(); }
                if restore_clicked { self.restore_selected_game(); }
            });
        });
    }

    fn draw_system(&mut self, ui: &mut egui::Ui) {
        ui.horizontal(|ui| {
            ui.vertical(|ui| {
                ui.heading("Meu sistema");
                ui.label(
                    RichText::new("Inventário lido localmente; não é enviado para a nuvem.")
                        .size(11.0)
                        .color(MUTED),
                );
            });
            ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                if ui.button("↻  Detectar novamente").clicked() {
                    self.request_hardware();
                }
            });
        });
        ui.add_space(14.0);
        panel(ui, |ui| {
            if self.hardware_pending && self.hardware.is_none() {
                ui.spinner();
                ui.label("Lendo informações locais do Windows…");
            } else if let Some(hw) = &self.hardware {
                let ram = format_bytes(hw.ram_total);
                let available = format_bytes(hw.ram_available);
                let graphics = if hw.gpus.is_empty() {
                    "Não identificado".to_string()
                } else {
                    hw.gpus.join("\n")
                };
                info_row(ui, "Sistema", &hw.os);
                info_row(
                    ui,
                    "Processador",
                    &format!("{} · {}", hw.cpu_vendor, hw.cpu_model),
                );
                info_row(ui, "Família/codinome", &hw.codename);
                info_row(
                    ui,
                    "RAM",
                    &format!("{ram} instalados · {available} disponíveis"),
                );
                info_row(ui, "Gráficos", &graphics);
                info_row(
                    ui,
                    "VRAM",
                    "Não informada: não é estimada a partir de memória compartilhada",
                );
                if hw.has_discrete_gpu {
                    ui.label(RichText::new("A lista omite adaptadores identificados como integrados porque também foi detectado outro adaptador gráfico.").size(10.0).color(MUTED));
                }
            } else {
                ui.label(
                    RichText::new("A detecção de hardware ainda não está disponível.").color(MUTED),
                );
            }
        });
        ui.add_space(17.0);
        ui.heading("Recomendações heurísticas");
        ui.label(
            RichText::new(
                "Não são testes de compatibilidade, suporte Vulkan, estabilidade ou desempenho.",
            )
            .size(11.0)
            .color(WARN),
        );
        ui.add_space(8.0);
        panel(ui, |ui| {
            if let Some(hw) = &self.hardware {
                let mut suggestions = Vec::new();
                if hw.has_discrete_gpu {
                    suggestions.push("• Há um adaptador não classificado como integrado. Verifique no driver do fabricante se Vulkan está disponível.");
                } else {
                    suggestions.push("• Não foi identificada GPU dedicada. DXVK e VKD3D-Proton precisam de recursos Vulkan que o launcher não testa.");
                }
                if hw.ram_total < 8 * 1024 * 1024 * 1024 {
                    suggestions.push("• RAM detectada abaixo de 8 GB: considere evitar opções que aumentem o uso de memória.");
                } else {
                    suggestions.push("• RAM detectada igual ou superior a 8 GB; isso não assegura compatibilidade com jogos ou forks.");
                }
                suggestions.push("• Mantenha opções Async experimentais desligadas inicialmente; a implementação depende do fork selecionado.");
                suggestions.push("• Confira a documentação do jogo e do driver antes de usar qualquer camada de tradução.");
                for suggestion in suggestions {
                    ui.label(RichText::new(suggestion).size(12.0));
                }
            } else {
                ui.label("As recomendações aparecem após a leitura do hardware.");
            }
        });
    }

    fn draw_catalog(&mut self, ui: &mut egui::Ui) {
        ui.heading("Catálogo de forks e releases");
        ui.label(RichText::new("Cadastre um repositório público GitHub/GitLab por URL; são consultados somente metadados de releases.").size(11.0).color(MUTED));
        ui.add_space(12.0);
        ui.columns(2, |columns| {
            panel(&mut columns[0], |ui| {
                ui.label(RichText::new("FONTES COMUNITÁRIAS").size(10.0).strong().color(ACCENT));
                ui.add_space(8.0);
                ui.horizontal(|ui| {
                    ui.add(egui::TextEdit::singleline(&mut self.source_url).desired_width(330.0).hint_text("https://github.com/owner/repo"));
                    if ui.button("＋ Adicionar").clicked() { self.add_source(); }
                });
                ui.label(RichText::new("Exemplo preenchido: https://github.com/Sporif/dxvk-async").size(10.0).color(MUTED));
                ui.add_space(7.0);
                egui::ScrollArea::vertical().max_height(200.0).show(ui, |ui| {
                    for (index, source) in self.store.sources.iter().enumerate() {
                        let selected = self.selected_source == Some(index);
                        if ui.selectable_label(selected, format!("{}\n{}", source.name, source.url)).clicked() {
                            self.selected_source = Some(index);
                            self.source_url = source.url.clone();
                        }
                    }
                });
                ui.horizontal(|ui| {
                    if primary_button(ui, "Consultar releases").clicked() { self.fetch_selected_source(); }
                    if ui.button("Remover fonte").clicked() { self.remove_source(); }
                });
                ui.add_space(8.0);
                ui.label(RichText::new("Exemplos: DXVK GPLAsync de Ph42oN (GitLab) e DXVK async de Sporif (GitHub). Projetos terceiros podem ter riscos próprios.").size(10.0).color(WARN));
            });
            panel(&mut columns[1], |ui| {
                ui.label(RichText::new("RELEASES PÚBLICAS").size(10.0).strong().color(ACCENT));
                ui.add_space(8.0);
                if self.release_pending { ui.horizontal(|ui| { ui.spinner(); ui.label("Consultando a API pública…"); }); }
                if self.releases.is_empty() && !self.release_pending {
                    ui.label(RichText::new("Selecione uma fonte e consulte suas releases. Nenhum binário será baixado.").color(MUTED));
                }
                egui::ScrollArea::vertical().max_height(360.0).show(ui, |ui| {
                    for release in &self.releases {
                        let label = format!("{}{}", release.tag, if release.prerelease { "  · prerelease" } else { "" });
                        let selected = self.selected_release.as_deref() == Some(release.tag.as_str());
                        if ui.selectable_label(selected, label).clicked() { self.selected_release = Some(release.tag.clone()); }
                        ui.label(RichText::new(release.asset_name.as_deref().map(|name| format!("Pacote: {name}{}", if release.asset_sha256.is_some() { " · SHA-256 publicado" } else { " · sem hash publicado" })).unwrap_or_else(|| "Sem asset instalável reconhecido; release apenas informativa.".into())).size(9.0).color(if release.asset_url.is_some() { MUTED } else { WARN }));
                        ui.horizontal(|ui| {
                            ui.label(RichText::new(&release.url).size(9.0).color(MUTED));
                            if ui.small_button("Abrir página").clicked() { let _ = open::that(&release.url); }
                        });
                    }
                });
                if let Some(tag) = &self.selected_release {
                    let has_asset = self.releases.iter().find(|release| &release.tag == tag).is_some_and(|release| release.asset_url.is_some());
                    ui.label(RichText::new(format!("Release selecionada: {tag}. {}", if has_asset { "Na biblioteca, escolha “Usar release” e confirme a aplicação por jogo." } else { "Esta release não contém um pacote reconhecido para instalar." })).size(10.0).color(ACCENT));
                }
                ui.label(RichText::new("A seleção não baixa nada. O download e a aplicação só começam após confirmação na biblioteca.").size(10.0).color(WARN));
            });
        });
    }

    fn add_source(&mut self) {
        let repo = match parse_repository(&self.source_url) {
            Ok(repo) => repo,
            Err(error) => {
                self.set_status(error, true);
                return;
            }
        };
        if self
            .store
            .sources
            .iter()
            .any(|source| source.url.eq_ignore_ascii_case(&repo.url))
        {
            self.set_status("Essa fonte já está cadastrada.", false);
            return;
        }
        self.store.sources.push(CommunitySource {
            name: repo.name,
            url: repo.url.clone(),
        });
        self.selected_source = Some(self.store.sources.len() - 1);
        self.source_url = repo.url;
        self.save_store();
    }

    fn fetch_selected_source(&mut self) {
        let url = self
            .selected_source
            .and_then(|index| self.store.sources.get(index))
            .map(|source| source.url.clone())
            .unwrap_or_else(|| self.source_url.clone());
        match parse_repository(&url) {
            Ok(repo) => self.request_releases(repo),
            Err(error) => self.set_status(error, true),
        }
    }

    fn remove_source(&mut self) {
        let Some(index) = self.selected_source.take() else {
            return;
        };
        if index < self.store.sources.len() {
            self.store.sources.remove(index);
            self.save_store();
        }
        self.source_url.clear();
    }
}

fn set_visuals(ctx: &egui::Context) {
    let mut visuals = egui::Visuals::dark();
    visuals.panel_fill = Color32::from_rgb(9, 15, 27);
    visuals.window_fill = PANEL;
    visuals.extreme_bg_color = Color32::from_rgb(10, 18, 30);
    visuals.faint_bg_color = Color32::from_rgb(23, 36, 55);
    visuals.selection.bg_fill = Color32::from_rgb(20, 91, 129);
    visuals.selection.stroke = Stroke::new(1.0_f32, ACCENT);
    visuals.widgets.noninteractive.bg_fill = PANEL;
    visuals.widgets.noninteractive.fg_stroke =
        Stroke::new(1.0_f32, Color32::from_rgb(220, 231, 244));
    visuals.widgets.inactive.bg_fill = Color32::from_rgb(20, 32, 50);
    visuals.widgets.hovered.bg_fill = Color32::from_rgb(28, 49, 73);
    visuals.widgets.active.bg_fill = Color32::from_rgb(11, 111, 159);
    ctx.set_visuals(visuals);
    ctx.style_mut(|style| {
        style.spacing.item_spacing = Vec2::new(9.0, 9.0);
        style.visuals.widgets.inactive.corner_radius = CornerRadius::same(7);
        style.visuals.widgets.hovered.corner_radius = CornerRadius::same(7);
        style.visuals.widgets.active.corner_radius = CornerRadius::same(7);
    });
}

fn nav_button(ui: &mut egui::Ui, page: &mut Page, target: Page, title: &str) {
    let selected = *page == target;
    let fill = if selected {
        Color32::from_rgb(19, 51, 76)
    } else {
        Color32::TRANSPARENT
    };
    let response = ui.add_sized(
        [ui.available_width(), 36.0],
        egui::Button::new(RichText::new(title).size(12.0).color(if selected {
            ACCENT
        } else {
            Color32::from_rgb(207, 219, 235)
        }))
        .fill(fill)
        .stroke(Stroke::new(0.0_f32, Color32::TRANSPARENT)),
    );
    if response.clicked() {
        *page = target;
    }
}

fn panel(ui: &mut egui::Ui, add_contents: impl FnOnce(&mut egui::Ui)) {
    egui::Frame::group(ui.style())
        .fill(PANEL)
        .stroke(Stroke::new(1.0_f32, Color32::from_rgb(37, 53, 74)))
        .corner_radius(CornerRadius::same(10))
        .inner_margin(egui::Margin::same(14))
        .show(ui, add_contents);
}

fn primary_button(ui: &mut egui::Ui, text: &str) -> egui::Response {
    ui.add(
        egui::Button::new(RichText::new(text).strong().color(Color32::WHITE))
            .fill(Color32::from_rgb(8, 113, 177))
            .stroke(Stroke::new(1.0_f32, ACCENT)),
    )
}

fn info_row(ui: &mut egui::Ui, label: &str, value: &str) {
    ui.horizontal_top(|ui| {
        ui.add_sized(
            [145.0, 22.0],
            egui::Label::new(RichText::new(label).size(11.0).color(MUTED)),
        );
        ui.label(RichText::new(value).size(12.0));
    });
    ui.separator();
}

fn data_file() -> PathBuf {
    ProjectDirs::from("com", "VKxd", "LauncherRust")
        .map(|dirs| dirs.data_local_dir().join("library.json"))
        .unwrap_or_else(|| {
            std::env::current_dir()
                .unwrap_or_default()
                .join("vkxd-library.json")
        })
}

fn now_stamp() -> String {
    // Timestamp is informational and only used to make per-library IDs unique enough locally.
    format!(
        "{}",
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis()
    )
}

fn format_bytes(bytes: u64) -> String {
    if bytes >= 1024 * 1024 * 1024 {
        format!("{:.1} GB", bytes as f64 / (1024.0 * 1024.0 * 1024.0))
    } else {
        format!("{:.0} MB", bytes as f64 / (1024.0 * 1024.0))
    }
}

fn is_integrated_gpu(model: &str) -> bool {
    let model = model.to_ascii_lowercase();
    model.contains("uhd")
        || model.contains("hd graphics")
        || model.contains("iris")
        || model.contains("intel graphics")
        || model.contains("radeon graphics")
        || model.contains("radeon(tm) graphics")
        || model.contains("radeon 680m")
        || model.contains("radeon 780m")
}

fn infer_codename(model: &str) -> String {
    if model.to_ascii_lowercase().contains("n5100") {
        "Jasper Lake (inferido pelo modelo)".into()
    } else {
        "Não identificado com confiança".into()
    }
}

fn read_hardware() -> Result<HardwareInfo, String> {
    let mut system = sysinfo::System::new_all();
    system.refresh_all();
    let cpu = system.cpus().first();
    let cpu_model = cpu
        .map(|cpu| cpu.brand().trim().to_string())
        .filter(|name| !name.is_empty())
        .unwrap_or_else(|| "Modelo não informado".into());
    let cpu_vendor = cpu
        .map(|cpu| cpu.vendor_id().trim().to_string())
        .filter(|name| !name.is_empty())
        .unwrap_or_else(|| "Fabricante não identificado".into());
    let total_memory = system.total_memory();
    let available_memory = system.available_memory();
    let os = [
        sysinfo::System::name().unwrap_or_else(|| "Windows".into()),
        sysinfo::System::os_version().unwrap_or_default(),
    ]
    .join(" ");
    let mut gpus = read_gpu_names()?;
    let has_discrete_gpu = gpus.iter().any(|model| !is_integrated_gpu(model));
    if has_discrete_gpu {
        gpus.retain(|model| !is_integrated_gpu(model));
    }
    Ok(HardwareInfo {
        os,
        cpu_vendor,
        codename: infer_codename(&cpu_model),
        cpu_model,
        ram_total: total_memory,
        ram_available: available_memory,
        gpus,
        has_discrete_gpu,
    })
}

#[cfg(windows)]
fn read_gpu_names() -> Result<Vec<String>, String> {
    use serde::Deserialize;
    use wmi::{COMLibrary, WMIConnection};
    #[derive(Deserialize)]
    #[allow(non_snake_case)]
    struct VideoController {
        Name: Option<String>,
    }
    let com = COMLibrary::new().map_err(|error| error.to_string())?;
    let connection = WMIConnection::new(com.into()).map_err(|error| error.to_string())?;
    let controllers: Vec<VideoController> =
        connection.query().map_err(|error| error.to_string())?;
    Ok(controllers
        .into_iter()
        .filter_map(|item| item.Name)
        .map(|name| name.trim().to_string())
        .filter(|name| {
            !name.is_empty()
                && !name
                    .to_ascii_lowercase()
                    .contains("microsoft basic display")
        })
        .collect())
}

#[cfg(not(windows))]
fn read_gpu_names() -> Result<Vec<String>, String> {
    Ok(Vec::new())
}

fn parse_repository(input: &str) -> Result<Repository, String> {
    let url = url::Url::parse(input.trim())
        .map_err(|_| "Informe uma URL válida de GitHub ou GitLab.".to_string())?;
    if url.scheme() != "https" || url.username() != "" || url.password().is_some() {
        return Err(
            "Por segurança, somente URLs públicas HTTPS do GitHub/GitLab são aceitas.".into(),
        );
    }
    let host = url.host_str().unwrap_or_default().to_ascii_lowercase();
    let mut parts: Vec<String> = url
        .path_segments()
        .ok_or("URL sem caminho de projeto")?
        .map(str::to_string)
        .filter(|part| !part.is_empty())
        .collect();
    if let Some(last) = parts.last_mut() {
        if last.ends_with(".git") {
            last.truncate(last.len() - 4);
        }
    }
    match host.as_str() {
        "github.com" => {
            if parts.len() < 2 {
                return Err("Use uma URL GitHub no formato https://github.com/owner/repo.".into());
            }
            let owner = &parts[0];
            let project = &parts[1];
            let canonical = format!("https://github.com/{owner}/{project}");
            Ok(Repository {
                name: format!("{owner}/{project}"),
                url: canonical,
                api_url: format!(
                    "https://api.github.com/repos/{owner}/{project}/releases?per_page=20"
                ),
            })
        }
        "gitlab.com" => {
            if parts.len() < 2 {
                return Err(
                    "Use uma URL GitLab no formato https://gitlab.com/grupo/projeto.".into(),
                );
            }
            if let Some(marker) = parts.iter().position(|part| part == "-") {
                parts.truncate(marker);
            }
            if parts.len() < 2 {
                return Err("O caminho do projeto GitLab está incompleto.".into());
            }
            let project_path = parts.join("/");
            let canonical = format!("https://gitlab.com/{project_path}");
            let encoded =
                url::form_urlencoded::byte_serialize(project_path.as_bytes()).collect::<String>();
            Ok(Repository {
                name: project_path,
                url: canonical,
                api_url: format!(
                    "https://gitlab.com/api/v4/projects/{encoded}/releases?per_page=20"
                ),
            })
        }
        _ => Err("Somente GitHub.com e GitLab.com são aceitos.".into()),
    }
}

fn fetch_releases(repo: &Repository) -> Result<Vec<Release>, String> {
    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(12))
        .user_agent("VKxd-Launcher-Rust/1.0")
        .build()
        .map_err(|error| error.to_string())?;
    let response = client
        .get(&repo.api_url)
        .send()
        .map_err(|error| error.to_string())?;
    if !response.status().is_success() {
        return Err(format!("API pública respondeu HTTP {}.", response.status()));
    }
    let payload: serde_json::Value = response.json().map_err(|error| error.to_string())?;
    let items = payload.as_array().ok_or("Resposta de releases inválida")?;
    let mut releases = Vec::new();
    for item in items.iter().take(20) {
        let tag = item
            .get("tag_name")
            .and_then(|v| v.as_str())
            .or_else(|| item.get("name").and_then(|v| v.as_str()))
            .unwrap_or_default();
        let url = item
            .get("html_url")
            .and_then(|v| v.as_str())
            .or_else(|| item.get("web_url").and_then(|v| v.as_str()))
            .unwrap_or_default();
        if tag.is_empty() || !url.starts_with("https://") {
            continue;
        }
        let prerelease = item
            .get("prerelease")
            .and_then(|v| v.as_bool())
            .unwrap_or(false)
            || item
                .get("upcoming_release")
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
        let asset = item
            .get("assets")
            .and_then(|assets| assets.get("links"))
            .and_then(serde_json::Value::as_array)
            .or_else(|| item.get("assets").and_then(serde_json::Value::as_array))
            .and_then(|assets| assets.iter().find_map(parse_release_asset));
        releases.push(Release {
            tag: tag.to_string(),
            url: url.to_string(),
            prerelease,
            asset_name: asset.as_ref().map(|asset| asset.0.clone()),
            asset_url: asset.as_ref().map(|asset| asset.1.clone()),
            asset_sha256: asset.and_then(|asset| asset.2),
        });
    }
    Ok(releases)
}

fn parse_release_asset(asset: &serde_json::Value) -> Option<(String, String, Option<String>)> {
    let name = asset.get("name")?.as_str()?.to_string();
    let lower = name.to_ascii_lowercase();
    if ![".zip", ".tar.gz", ".tgz", ".tar.zst", ".tzst"]
        .iter()
        .any(|suffix| lower.ends_with(suffix))
    {
        return None;
    }
    let url = asset
        .get("browser_download_url")
        .and_then(serde_json::Value::as_str)
        .or_else(|| {
            asset
                .get("direct_asset_url")
                .and_then(serde_json::Value::as_str)
        })
        .or_else(|| asset.get("url").and_then(serde_json::Value::as_str))?;
    if installer::validate_asset_url(url).is_err() {
        return None;
    }
    let sha256 = asset
        .get("digest")
        .and_then(serde_json::Value::as_str)
        .or_else(|| asset.get("sha256").and_then(serde_json::Value::as_str))
        .map(str::to_string);
    Some((name, url.to_string(), sha256))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_github_release_page_as_repository() {
        let repo = parse_repository("https://github.com/Sporif/dxvk-async/releases").unwrap();
        assert_eq!(repo.name, "Sporif/dxvk-async");
        assert_eq!(repo.url, "https://github.com/Sporif/dxvk-async");
        assert!(
            repo.api_url
                .contains("api.github.com/repos/Sporif/dxvk-async/releases")
        );
    }

    #[test]
    fn parses_nested_gitlab_repository_release_url() {
        let repo = parse_repository("https://gitlab.com/Ph42oN/dxvk-gplasync/-/releases").unwrap();
        assert_eq!(repo.name, "Ph42oN/dxvk-gplasync");
        assert!(repo.api_url.contains("Ph42oN%2Fdxvk-gplasync"));
    }

    #[test]
    fn rejects_non_https_and_unapproved_hosts() {
        assert!(parse_repository("http://github.com/owner/repo").is_err());
        assert!(parse_repository("https://example.org/owner/repo").is_err());
        assert!(parse_repository("https://user:pass@github.com/owner/repo").is_err());
    }

    #[test]
    fn parses_only_https_release_archives_from_approved_hosts() {
        let github = serde_json::json!({
            "name": "dxvk-3.2.tar.gz",
            "browser_download_url": "https://github.com/owner/repo/releases/download/v3.2/dxvk-3.2.tar.gz",
            "digest": "sha256:abc123"
        });
        let asset = parse_release_asset(&github).unwrap();
        assert_eq!(asset.0, "dxvk-3.2.tar.gz");
        assert_eq!(asset.2.as_deref(), Some("sha256:abc123"));

        let gitlab = serde_json::json!({
            "name": "gplasync.zip",
            "direct_asset_url": "https://gitlab.com/group/repo/-/releases/v3/downloads/gplasync.zip"
        });
        assert!(parse_release_asset(&gitlab).is_some());

        let unsafe_asset = serde_json::json!({
            "name": "package.zip",
            "browser_download_url": "https://example.org/package.zip"
        });
        assert!(parse_release_asset(&unsafe_asset).is_none());
        let source_archive = serde_json::json!({
            "name": "source.tar.xz",
            "browser_download_url": "https://github.com/owner/repo/source.tar.xz"
        });
        assert!(parse_release_asset(&source_archive).is_none());
    }

    #[test]
    fn only_maps_the_explicit_n5100_codename() {
        assert!(infer_codename("Intel Celeron N5100").contains("Jasper Lake"));
        assert_eq!(
            infer_codename("AMD Ryzen 5"),
            "Não identificado com confiança"
        );
    }

    #[test]
    fn identifies_common_integrated_graphics_names() {
        assert!(is_integrated_gpu("Intel UHD Graphics"));
        assert!(is_integrated_gpu("AMD Radeon(TM) Graphics"));
        assert!(!is_integrated_gpu("NVIDIA GeForce RTX 4060"));
    }
}
