use flate2::read::GzDecoder;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;
use std::fs::{self, OpenOptions};
use std::io::{self, Cursor, Read, Write};
use std::path::{Component, Path, PathBuf};
use std::time::Duration;
use tar::Archive;
use url::Url;
use zip::ZipArchive;

const MAX_ARCHIVE_BYTES: usize = 250 * 1024 * 1024;
const MAX_DLL_BYTES: usize = 128 * 1024 * 1024;
const MAX_ARCHIVE_ENTRIES: usize = 50_000;
const MAX_EXPANDED_ARCHIVE_BYTES: u64 = 1024 * 1024 * 1024;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Layer {
    Dxvk,
    Vkd3d,
}

impl Layer {
    fn expected_names(self) -> &'static [&'static str] {
        match self {
            Self::Dxvk => &[
                "d3d8.dll",
                "d3d9.dll",
                "d3d10core.dll",
                "d3d11.dll",
                "dxgi.dll",
            ],
            Self::Vkd3d => &["d3d12.dll", "d3d12core.dll"],
        }
    }

    fn required_names(self) -> &'static [&'static str] {
        match self {
            Self::Dxvk => &["d3d11.dll", "dxgi.dll"],
            Self::Vkd3d => &["d3d12.dll", "d3d12core.dll"],
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct InstallManifest {
    target_directory: PathBuf,
    #[serde(default)]
    files: BTreeMap<String, InstalledFile>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct InstalledFile {
    existed_before: bool,
    original_backup: Option<PathBuf>,
    #[serde(default)]
    original_sha256: Option<String>,
    installed_sha256: String,
    #[serde(default)]
    pending: bool,
}

#[derive(Debug, Clone)]
pub struct InstallReport {
    pub message: String,
}

pub fn apply_release(
    asset_url: &str,
    asset_name: &str,
    expected_sha256: Option<&str>,
    architecture: &str,
    layer: Layer,
    game_executable: &Path,
    manifest_path: &Path,
    backup_directory: &Path,
) -> Result<InstallReport, String> {
    validate_asset_url(asset_url)?;
    if !matches!(architecture, "x64" | "x32") {
        return Err("Escolha uma arquitetura válida: x64 ou x32.".into());
    }
    let game_executable = game_executable
        .canonicalize()
        .map_err(|e| format!("Não consegui localizar o executável do jogo: {e}"))?;
    let target_directory = game_executable
        .parent()
        .ok_or("O executável não tem uma pasta válida")?
        .to_path_buf();
    let archive = download_asset(asset_url)?;
    if archive.len() > MAX_ARCHIVE_BYTES {
        return Err("O arquivo de release excede o limite de 250 MiB.".into());
    }
    let digest = hex_sha256(&archive);
    let verified_sha256 = if let Some(expected) =
        expected_sha256.filter(|value| !value.trim().is_empty())
    {
        let normalized = expected
            .trim()
            .trim_start_matches("sha256:")
            .to_ascii_lowercase();
        if normalized != digest {
            return Err("O SHA-256 da release não corresponde aos metadados publicados; instalação cancelada.".into());
        }
        true
    } else {
        false
    };
    let binaries = extract_dlls(&archive, asset_name, architecture, layer)?;
    for required in layer.required_names() {
        if !binaries.contains_key(*required) {
            return Err(format!(
                "O pacote não contém {} na pasta {architecture}; nada foi instalado.",
                required
            ));
        }
    }
    ensure_directory_not_link(backup_directory)?;
    fs::create_dir_all(backup_directory).map_err(|e| format!("Não consegui criar backups: {e}"))?;
    ensure_directory_not_link(backup_directory)?;
    let mut manifest = if ensure_regular_file_if_present(manifest_path, "registro de backup")? {
        let bytes = fs::read(manifest_path).map_err(|e| e.to_string())?;
        serde_json::from_slice::<InstallManifest>(&bytes)
            .map_err(|e| format!("Backup local inválido: {e}"))?
    } else {
        InstallManifest {
            target_directory: target_directory.clone(),
            files: BTreeMap::new(),
        }
    };
    if manifest.target_directory != target_directory {
        return Err("O backup salvo pertence a outra pasta de jogo. Restaure ou remova o backup antigo primeiro.".into());
    }
    validate_manifest(&manifest, backup_directory)?;
    for record in manifest
        .files
        .values()
        .filter(|record| record.existed_before)
    {
        verify_original_backup(record).map_err(|_| {
            "Uma cópia original está ausente, insegura ou corrompida; instalação cancelada."
                .to_string()
        })?;
    }

    let mut completed = Vec::new();
    for (name, contents) in binaries {
        let destination = target_directory.join(&name);
        let destination_exists = ensure_regular_file_if_present(&destination, &name)?;
        if let Some(record) = manifest.files.get(&name) {
            if destination_exists && file_sha256(&destination)? != record.installed_sha256 {
                return Err(format!(
                    "{} foi alterado desde a última aplicação; não vou sobrescrevê-lo. Restaure ou revise o arquivo manualmente.",
                    name
                ));
            }
        } else {
            let had_original = destination_exists;
            let (original_backup, original_sha256) = if had_original {
                let backup = backup_directory.join(format!("{name}.original"));
                let original = fs::read(&destination)
                    .map_err(|e| format!("Falha ao ler o DLL original {name}: {e}"))?;
                let original_hash = hex_sha256(&original);
                if ensure_regular_file_if_present(&backup, &format!("backup de {name}"))? {
                    if file_sha256(&backup)? != original_hash {
                        return Err(format!(
                            "Já existe uma cópia original diferente para {name}; operação cancelada para preservar o backup."
                        ));
                    }
                } else {
                    write_new_file(&backup, &original)
                        .map_err(|e| format!("Falha ao guardar o DLL original {name}: {e}"))?;
                }
                (Some(backup), Some(original_hash))
            } else {
                (None, None)
            };
            manifest.files.insert(
                name.clone(),
                InstalledFile {
                    existed_before: had_original,
                    original_backup,
                    original_sha256,
                    installed_sha256: hex_sha256(&contents),
                    pending: true,
                },
            );
        }

        let temp = unique_sibling(&destination, "install-tmp");
        write_new_file(&temp, &contents).map_err(|e| format!("Falha ao preparar {name}: {e}"))?;
        if let Some(record) = manifest.files.get_mut(&name) {
            record.installed_sha256 = hex_sha256(&contents);
            record.pending = true;
        }
        if let Err(error) = write_manifest(manifest_path, &manifest) {
            let _ = fs::remove_file(&temp);
            return Err(error);
        }
        ensure_regular_file_if_present(&destination, &name)?;
        if let Err(error) = replace_file(&temp, &destination) {
            let _ = fs::remove_file(&temp);
            return Err(format!(
                "Windows não permitiu substituir {name}: {error}. Feche o jogo e tente novamente."
            ));
        }
        if let Some(record) = manifest.files.get_mut(&name) {
            record.pending = false;
        }
        write_manifest(manifest_path, &manifest)?;
        completed.push(name);
    }
    Ok(InstallReport {
        message: format!(
            "{} DLL(s) aplicadas em {}. Original(is) preservado(s) em backup local.{}",
            completed.len(),
            target_directory.display(),
            if verified_sha256 {
                " SHA-256 conferido."
            } else {
                " A release não publicou hash verificável; confira a origem antes de confiar no binário."
            }
        ),
    })
}

pub fn restore_originals(
    manifest_path: &Path,
    expected_game_directory: &Path,
) -> Result<String, String> {
    if !ensure_regular_file_if_present(manifest_path, "registro de backup")? {
        return Err("Não há um backup VKxd para este jogo.".into());
    }
    let bytes = fs::read(manifest_path).map_err(|e| e.to_string())?;
    let manifest: InstallManifest = serde_json::from_slice(&bytes).map_err(|e| e.to_string())?;
    let expected_game_directory = expected_game_directory
        .canonicalize()
        .map_err(|e| format!("Pasta do jogo não está acessível: {e}"))?;
    if manifest.target_directory != expected_game_directory {
        return Err(
            "O registro de backup pertence a outra pasta de jogo; nada foi restaurado.".into(),
        );
    }
    let backup_directory = manifest_path
        .parent()
        .ok_or("Pasta local de backup inválida")?
        .join("backups");
    validate_manifest(&manifest, &backup_directory)?;
    ensure_directory_not_link(&backup_directory)?;
    let mut conflicts = Vec::new();
    for (name, record) in &manifest.files {
        let destination = manifest.target_directory.join(name);
        let destination_exists = match ensure_regular_file_if_present(&destination, name) {
            Ok(value) => value,
            Err(_) => {
                conflicts.push(format!("{name} (arquivo inseguro)"));
                continue;
            }
        };
        if destination_exists {
            let current_hash = file_sha256(&destination)?;
            let is_installed = current_hash == record.installed_sha256;
            let is_pre_install = record.pending
                && record.existed_before
                && record.original_sha256.as_deref() == Some(current_hash.as_str());
            if !is_installed && !is_pre_install {
                conflicts.push(name.clone());
            }
        }
        if record.existed_before {
            match verify_original_backup(record) {
                Ok(()) => {}
                Err(_) => conflicts.push(format!("{name} (cópia original ausente ou corrompida)")),
            }
        }
    }
    if !conflicts.is_empty() {
        return Err(format!(
            "Nenhum arquivo foi revertido porque há conflitos ou backups ausentes: {}",
            conflicts.join(", ")
        ));
    }
    let mut restored = 0usize;
    for (name, record) in &manifest.files {
        let destination = manifest.target_directory.join(name);
        if record.existed_before {
            let backup = record
                .original_backup
                .as_ref()
                .ok_or("Metadados do backup original estão incompletos")?;
            verify_original_backup(record)
                .map_err(|_| format!("Cópia original de {name} está ausente ou foi alterada."))?;
            let original = fs::read(backup)
                .map_err(|e| format!("Falha ao ler a cópia original de {name}: {e}"))?;
            let temp = unique_sibling(&destination, "restore-tmp");
            write_new_file(&temp, &original)
                .map_err(|e| format!("Falha ao preparar a restauração de {name}: {e}"))?;
            ensure_regular_file_if_present(&destination, name)?;
            replace_file(&temp, &destination)
                .map_err(|e| format!("Falha ao substituir {name}: {e}"))?;
        } else if ensure_regular_file_if_present(&destination, name)? {
            fs::remove_file(&destination).map_err(|e| format!("Falha ao remover {name}: {e}"))?;
        }
        restored += 1;
    }
    fs::remove_file(manifest_path).map_err(|e| {
        format!("Arquivos restaurados, mas não consegui remover o registro do backup: {e}")
    })?;
    Ok(format!(
        "{} DLL(s) revertidas; os arquivos originais foram restaurados.",
        restored
    ))
}

pub fn manifest_exists(manifest_path: &Path) -> bool {
    ensure_regular_file_if_present(manifest_path, "registro de backup").is_ok_and(|exists| exists)
}

pub fn replace_file(source: &Path, destination: &Path) -> io::Result<()> {
    #[cfg(windows)]
    {
        use std::os::windows::ffi::OsStrExt;
        use windows_sys::Win32::Storage::FileSystem::{
            MOVEFILE_REPLACE_EXISTING, MOVEFILE_WRITE_THROUGH, MoveFileExW,
        };
        let source: Vec<u16> = source.as_os_str().encode_wide().chain(Some(0)).collect();
        let destination: Vec<u16> = destination
            .as_os_str()
            .encode_wide()
            .chain(Some(0))
            .collect();
        let result = unsafe {
            MoveFileExW(
                source.as_ptr(),
                destination.as_ptr(),
                MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH,
            )
        };
        if result == 0 {
            Err(io::Error::last_os_error())
        } else {
            Ok(())
        }
    }
    #[cfg(not(windows))]
    {
        fs::rename(source, destination)
    }
}

pub fn validate_asset_url(value: &str) -> Result<(), String> {
    let url = Url::parse(value).map_err(|_| "URL do pacote de release inválida.".to_string())?;
    let allowed = matches!(
        url.host_str()
            .unwrap_or_default()
            .to_ascii_lowercase()
            .as_str(),
        "github.com"
            | "gitlab.com"
            | "api.github.com"
            | "objects.githubusercontent.com"
            | "release-assets.githubusercontent.com"
    );
    if url.scheme() != "https"
        || url.port_or_known_default() != Some(443)
        || !allowed
        || !url.username().is_empty()
        || url.password().is_some()
    {
        return Err(
            "Download bloqueado: aceito apenas assets HTTPS originados no GitHub ou GitLab.".into(),
        );
    }
    Ok(())
}

fn download_asset(asset_url: &str) -> Result<Vec<u8>, String> {
    let redirect_policy = reqwest::redirect::Policy::custom(|attempt| {
        if attempt.previous().len() >= 6 {
            return attempt.error("limite de redirecionamentos excedido");
        }
        if validate_asset_url(attempt.url().as_str()).is_err() {
            return attempt.error("redirecionamento para host não aprovado");
        }
        attempt.follow()
    });
    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(90))
        .user_agent("VKxd-Launcher-Rust/1.0")
        .redirect(redirect_policy)
        .build()
        .map_err(|e| e.to_string())?;
    let response = client
        .get(asset_url)
        .send()
        .map_err(|e| format!("Falha no download da release: {e}"))?;
    if !response.status().is_success() {
        return Err(format!(
            "Download da release respondeu HTTP {}.",
            response.status()
        ));
    }
    if response
        .content_length()
        .is_some_and(|length| length > MAX_ARCHIVE_BYTES as u64)
    {
        return Err("O pacote excede o limite de download de 250 MiB.".into());
    }
    let mut bytes = Vec::new();
    response
        .take(MAX_ARCHIVE_BYTES as u64 + 1)
        .read_to_end(&mut bytes)
        .map_err(|e| format!("Falha ao ler o pacote baixado: {e}"))?;
    if bytes.len() > MAX_ARCHIVE_BYTES {
        return Err("O pacote excede o limite de download de 250 MiB.".into());
    }
    Ok(bytes.to_vec())
}

fn extract_dlls(
    bytes: &[u8],
    asset_name: &str,
    architecture: &str,
    layer: Layer,
) -> Result<BTreeMap<String, Vec<u8>>, String> {
    let lower = asset_name.to_ascii_lowercase();
    let mut output = BTreeMap::new();
    if lower.ends_with(".tar.gz") || lower.ends_with(".tgz") {
        let decoder = GzDecoder::new(Cursor::new(bytes));
        collect_tar(Archive::new(decoder), architecture, layer, &mut output)?;
    } else if lower.ends_with(".tar.zst") || lower.ends_with(".tzst") {
        let decoder = zstd::stream::read::Decoder::new(Cursor::new(bytes))
            .map_err(|e| format!("Arquivo Zstandard inválido: {e}"))?;
        collect_tar(Archive::new(decoder), architecture, layer, &mut output)?;
    } else if lower.ends_with(".zip") {
        let mut archive = ZipArchive::new(Cursor::new(bytes))
            .map_err(|e| format!("Arquivo ZIP inválido: {e}"))?;
        if archive.len() > MAX_ARCHIVE_ENTRIES {
            return Err("O pacote contém quantidade excessiva de entradas.".into());
        }
        for index in 0..archive.len() {
            let entry = archive.by_index(index).map_err(|e| e.to_string())?;
            if !matches_arch_and_dll(entry.name(), architecture, layer) || !entry.is_file() {
                continue;
            }
            let basename = safe_dll_basename(entry.name())?;
            if entry.size() > MAX_DLL_BYTES as u64 {
                return Err(format!("DLL {basename} excede o limite seguro de tamanho."));
            }
            let mut contents = Vec::new();
            entry
                .take((MAX_DLL_BYTES + 1) as u64)
                .read_to_end(&mut contents)
                .map_err(|e| e.to_string())?;
            if contents.len() > MAX_DLL_BYTES {
                return Err(format!("DLL {basename} excede o limite seguro de tamanho."));
            }
            if output.contains_key(&basename) {
                return Err(format!(
                    "O pacote contém mais de uma DLL candidata chamada {basename}; instalação cancelada."
                ));
            }
            output.insert(basename, contents);
        }
    } else {
        return Err("Formato não suportado. Aceito somente .zip, .tar.gz, .tgz e .tar.zst.".into());
    }
    if output.is_empty() {
        return Err(format!(
            "Nenhuma DLL de {} para {architecture} foi encontrada no pacote.",
            if layer == Layer::Dxvk {
                "DXVK"
            } else {
                "VKD3D-Proton"
            }
        ));
    }
    Ok(output)
}

fn collect_tar<R: Read>(
    mut archive: Archive<R>,
    architecture: &str,
    layer: Layer,
    output: &mut BTreeMap<String, Vec<u8>>,
) -> Result<(), String> {
    let entries = archive
        .entries()
        .map_err(|e| format!("Pacote TAR inválido: {e}"))?;
    let mut count = 0usize;
    let mut expanded = 0u64;
    for entry in entries {
        let entry = entry.map_err(|e| e.to_string())?;
        count += 1;
        if count > MAX_ARCHIVE_ENTRIES {
            return Err("O pacote contém quantidade excessiva de entradas.".into());
        }
        expanded = expanded.saturating_add(entry.size());
        if expanded > MAX_EXPANDED_ARCHIVE_BYTES {
            return Err("O tamanho descompactado do pacote excede 1 GiB.".into());
        }
        if !entry.header().entry_type().is_file() {
            continue;
        }
        let entry_path = entry.path().map_err(|e| e.to_string())?.into_owned();
        let entry_name = entry_path.to_string_lossy();
        if !matches_arch_and_dll(&entry_name, architecture, layer) {
            continue;
        }
        let basename = safe_dll_basename(&entry_name)?;
        let mut contents = Vec::new();
        entry
            .take((MAX_DLL_BYTES + 1) as u64)
            .read_to_end(&mut contents)
            .map_err(|e| e.to_string())?;
        if contents.len() > MAX_DLL_BYTES {
            return Err(format!("DLL {basename} excede o limite seguro de tamanho."));
        }
        if output.contains_key(&basename) {
            return Err(format!(
                "O pacote contém mais de uma DLL candidata chamada {basename}; instalação cancelada."
            ));
        }
        output.insert(basename, contents);
    }
    Ok(())
}

fn matches_arch_and_dll(path: &str, architecture: &str, layer: Layer) -> bool {
    let normalized = path.replace('\\', "/");
    let components: Vec<&str> = normalized
        .split('/')
        .filter(|part| !part.is_empty())
        .collect();
    let arch_matches = components.iter().any(|part| {
        if architecture == "x64" {
            matches!(part.to_ascii_lowercase().as_str(), "x64" | "x86_64")
        } else {
            matches!(part.to_ascii_lowercase().as_str(), "x32" | "x86" | "i386")
        }
    });
    let Some(filename) = components.last() else {
        return false;
    };
    arch_matches
        && layer
            .expected_names()
            .iter()
            .any(|name| filename.eq_ignore_ascii_case(name))
}

fn safe_dll_basename(path: &str) -> Result<String, String> {
    let path = Path::new(path);
    if path.components().any(|component| {
        matches!(
            component,
            Component::ParentDir | Component::RootDir | Component::Prefix(_)
        )
    }) {
        return Err("Caminho inseguro dentro do arquivo de release.".into());
    }
    let basename = path
        .file_name()
        .and_then(|name| name.to_str())
        .ok_or("Nome DLL inválido")?;
    if !basename.to_ascii_lowercase().ends_with(".dll") || basename.contains(['/', '\\', ':']) {
        return Err("Nome de arquivo inseguro dentro do pacote.".into());
    }
    Ok(basename.to_ascii_lowercase())
}

fn write_manifest(path: &Path, manifest: &InstallManifest) -> Result<(), String> {
    let parent = path.parent().ok_or("Pasta local de backup inválida")?;
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    let temp = unique_sibling(path, "manifest-tmp");
    let bytes = serde_json::to_vec_pretty(manifest).map_err(|e| e.to_string())?;
    write_new_file(&temp, &bytes).map_err(|e| e.to_string())?;
    replace_file(&temp, path).map_err(|e| e.to_string())
}

fn validate_manifest(manifest: &InstallManifest, backup_directory: &Path) -> Result<(), String> {
    let allowed: Vec<&str> = Layer::Dxvk
        .expected_names()
        .iter()
        .chain(Layer::Vkd3d.expected_names().iter())
        .copied()
        .collect();
    for (name, record) in &manifest.files {
        if !allowed.iter().any(|valid| name.eq_ignore_ascii_case(valid))
            || name.contains(['/', '\\', ':'])
        {
            return Err("O registro de backup contém um nome de DLL inseguro.".into());
        }
        if let Some(path) = &record.original_backup {
            let expected = backup_directory.join(format!("{name}.original"));
            if path != &expected {
                return Err(
                    "O registro de backup aponta para um arquivo fora da pasta local esperada."
                        .into(),
                );
            }
        } else if record.existed_before {
            return Err("O registro de backup original está incompleto.".into());
        }
        if record.existed_before && record.original_sha256.as_deref().is_none_or(str::is_empty) {
            return Err(
                "O registro não contém hash verificável do DLL original; restauração segura impossível."
                    .into(),
            );
        }
        if record.installed_sha256.is_empty() {
            return Err("O registro não contém hash verificável do DLL instalado.".into());
        }
    }
    Ok(())
}

fn file_sha256(path: &Path) -> Result<String, String> {
    ensure_regular_file_if_present(path, &path.display().to_string())?
        .then_some(())
        .ok_or_else(|| format!("O arquivo {} não existe.", path.display()))?;
    let bytes = fs::read(path).map_err(|e| format!("Não consegui ler {}: {e}", path.display()))?;
    Ok(hex_sha256(&bytes))
}

fn verify_original_backup(record: &InstalledFile) -> Result<(), String> {
    let backup = record
        .original_backup
        .as_ref()
        .ok_or_else(|| "Cópia original ausente.".to_string())?;
    let expected = record
        .original_sha256
        .as_deref()
        .ok_or_else(|| "Hash da cópia original ausente.".to_string())?;
    if file_sha256(backup)? != expected {
        return Err("A cópia original não corresponde ao hash registrado.".into());
    }
    Ok(())
}

fn ensure_regular_file_if_present(path: &Path, label: &str) -> Result<bool, String> {
    match fs::symlink_metadata(path) {
        Ok(metadata) => {
            if metadata_is_link_or_reparse(&metadata) || !metadata.file_type().is_file() {
                return Err(format!(
                    "{label} é um link, ponto de reanálise ou não é um arquivo regular; operação bloqueada."
                ));
            }
            Ok(true)
        }
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(false),
        Err(error) => Err(format!("Não consegui verificar {label}: {error}")),
    }
}

fn metadata_is_link_or_reparse(metadata: &fs::Metadata) -> bool {
    if metadata.file_type().is_symlink() {
        return true;
    }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        const FILE_ATTRIBUTE_REPARSE_POINT: u32 = 0x400;
        return metadata.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0;
    }
    #[cfg(not(windows))]
    false
}

fn ensure_directory_not_link(path: &Path) -> Result<(), String> {
    match fs::symlink_metadata(path) {
        Ok(metadata) if metadata_is_link_or_reparse(&metadata) || !metadata.is_dir() => {
            Err("A pasta de backup é um link, ponto de reanálise ou não é uma pasta segura.".into())
        }
        Ok(_) => Ok(()),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(format!("Não consegui verificar a pasta de backup: {error}")),
    }
}

fn write_new_file(path: &Path, contents: &[u8]) -> io::Result<()> {
    let mut file = OpenOptions::new().write(true).create_new(true).open(path)?;
    file.write_all(contents)?;
    file.sync_all()
}

fn unique_sibling(path: &Path, suffix: &str) -> PathBuf {
    let nonce = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    let file_name = path.file_name().unwrap_or_default().to_string_lossy();
    path.with_file_name(format!(
        ".{file_name}.vkxd-{suffix}-{}-{nonce}",
        std::process::id()
    ))
}

fn hex_sha256(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn permits_only_official_hosts_over_https() {
        assert!(
            validate_asset_url("https://github.com/owner/repo/releases/download/tag/file.tar.gz")
                .is_ok()
        );
        assert!(
            validate_asset_url("https://gitlab.com/group/repo/-/releases/tag/file.zip").is_ok()
        );
        assert!(validate_asset_url("http://github.com/owner/repo/file.zip").is_err());
        assert!(validate_asset_url("https://github.com:8443/file.zip").is_err());
        assert!(validate_asset_url("https://example.com/file.zip").is_err());
    }

    #[test]
    fn only_selects_dlls_from_requested_architecture_and_api() {
        assert!(matches_arch_and_dll(
            "dxvk/x64/d3d11.dll",
            "x64",
            Layer::Dxvk
        ));
        assert!(!matches_arch_and_dll(
            "dxvk/x32/d3d11.dll",
            "x64",
            Layer::Dxvk
        ));
        assert!(!matches_arch_and_dll(
            "dxvk/x64/d3d12.dll",
            "x64",
            Layer::Dxvk
        ));
        assert!(matches_arch_and_dll(
            "vkd3d/x64/d3d12core.dll",
            "x64",
            Layer::Vkd3d
        ));
    }

    #[test]
    fn only_allows_safe_dll_basenames() {
        assert_eq!(
            safe_dll_basename("package/x64/D3D11.DLL").unwrap(),
            "d3d11.dll"
        );
        assert!(safe_dll_basename("../x64/d3d11.dll").is_err());
        assert!(safe_dll_basename("x64/readme.txt").is_err());
    }

    #[test]
    fn extracts_only_requested_architecture_from_zip() {
        let mut output = Cursor::new(Vec::new());
        {
            let mut writer = zip::ZipWriter::new(&mut output);
            let options = zip::write::SimpleFileOptions::default();
            writer.start_file("dxvk-3/x64/d3d11.dll", options).unwrap();
            writer.write_all(b"x64 binary").unwrap();
            writer.start_file("dxvk-3/x64/dxgi.dll", options).unwrap();
            writer.write_all(b"x64 dxgi").unwrap();
            writer.start_file("dxvk-3/x32/d3d11.dll", options).unwrap();
            writer.write_all(b"x32 binary").unwrap();
            writer.finish().unwrap();
        }
        let extracted = extract_dlls(&output.into_inner(), "dxvk.zip", "x64", Layer::Dxvk).unwrap();
        assert_eq!(extracted.len(), 2);
        assert_eq!(extracted.get("d3d11.dll").unwrap(), b"x64 binary");
        assert!(!extracted.contains_key("d3d12.dll"));
    }

    #[test]
    fn rejects_duplicate_dll_candidates_in_zip() {
        let mut output = Cursor::new(Vec::new());
        {
            let mut writer = zip::ZipWriter::new(&mut output);
            let options = zip::write::SimpleFileOptions::default();
            writer
                .start_file("release-a/x64/d3d11.dll", options)
                .unwrap();
            writer.write_all(b"candidate one").unwrap();
            writer
                .start_file("release-b/x64/d3d11.dll", options)
                .unwrap();
            writer.write_all(b"candidate two").unwrap();
            writer.finish().unwrap();
        }
        let error = extract_dlls(&output.into_inner(), "dxvk.zip", "x64", Layer::Dxvk).unwrap_err();
        assert!(error.contains("mais de uma DLL candidata"));
    }

    #[test]
    fn rejects_duplicate_dll_candidates_in_tar() {
        let mut tar_bytes = Vec::new();
        {
            let mut builder = tar::Builder::new(&mut tar_bytes);
            for (path, contents) in [
                ("release-a/x64/d3d11.dll", b"candidate one".as_slice()),
                ("release-b/x64/d3d11.dll", b"candidate two".as_slice()),
            ] {
                let mut header = tar::Header::new_gnu();
                header.set_size(contents.len() as u64);
                header.set_mode(0o644);
                header.set_cksum();
                builder.append_data(&mut header, path, contents).unwrap();
            }
            builder.finish().unwrap();
        }
        let compressed = zstd::stream::encode_all(Cursor::new(tar_bytes), 0).unwrap();
        let error = extract_dlls(&compressed, "dxvk.tar.zst", "x64", Layer::Dxvk).unwrap_err();
        assert!(error.contains("mais de uma DLL candidata"));
    }

    #[test]
    fn extracts_vkd3d_dlls_from_zstandard_tar_archive() {
        let mut tar_bytes = Vec::new();
        {
            let mut builder = tar::Builder::new(&mut tar_bytes);
            for (path, contents) in [
                ("vkd3d-proton/x64/d3d12.dll", b"x64 d3d12".as_slice()),
                ("vkd3d-proton/x64/d3d12core.dll", b"x64 core".as_slice()),
                ("vkd3d-proton/x32/d3d12.dll", b"x32 d3d12".as_slice()),
            ] {
                let mut header = tar::Header::new_gnu();
                header.set_size(contents.len() as u64);
                header.set_mode(0o644);
                header.set_cksum();
                builder.append_data(&mut header, path, contents).unwrap();
            }
            builder.finish().unwrap();
        }
        let compressed = zstd::stream::encode_all(Cursor::new(tar_bytes), 0).unwrap();
        let extracted =
            extract_dlls(&compressed, "vkd3d-proton-3.1.tar.zst", "x64", Layer::Vkd3d).unwrap();
        assert_eq!(extracted.len(), 2);
        assert_eq!(extracted.get("d3d12.dll").unwrap(), b"x64 d3d12");
        assert_eq!(extracted.get("d3d12core.dll").unwrap(), b"x64 core");
    }

    #[test]
    fn refuses_manifests_with_unsafe_names_or_backup_paths() {
        let root = std::env::temp_dir().join(format!("vkxd-{}", std::process::id()));
        let manifest = InstallManifest {
            target_directory: root.clone(),
            files: BTreeMap::from([(
                "../../important.dll".into(),
                InstalledFile {
                    existed_before: false,
                    original_backup: None,
                    original_sha256: None,
                    installed_sha256: "abc".into(),
                    pending: false,
                },
            )]),
        };
        assert!(validate_manifest(&manifest, &root.join("backups")).is_err());
    }

    #[test]
    fn atomically_replaces_an_existing_file() {
        let root = test_directory("replace");
        fs::create_dir_all(&root).unwrap();
        let source = root.join("replacement.tmp");
        let destination = root.join("target.dll");
        fs::write(&source, b"new bytes").unwrap();
        fs::write(&destination, b"old bytes").unwrap();
        replace_file(&source, &destination).unwrap();
        assert_eq!(fs::read(&destination).unwrap(), b"new bytes");
        assert!(!source.exists());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn restores_original_and_removes_only_unchanged_installed_files() {
        let root = test_directory("restore");
        let game = root.join("game");
        let backups = root.join("profiles").join("one").join("backups");
        let manifest_path = root.join("profiles").join("one").join("install.json");
        fs::create_dir_all(&game).unwrap();
        fs::create_dir_all(&backups).unwrap();
        let installed = game.join("d3d11.dll");
        let original_backup = backups.join("d3d11.dll.original");
        fs::write(&installed, b"launcher dll").unwrap();
        fs::write(&original_backup, b"original dll").unwrap();
        let manifest = InstallManifest {
            target_directory: game.canonicalize().unwrap(),
            files: BTreeMap::from([(
                "d3d11.dll".into(),
                InstalledFile {
                    existed_before: true,
                    original_backup: Some(original_backup),
                    original_sha256: Some(hex_sha256(b"original dll")),
                    installed_sha256: hex_sha256(b"launcher dll"),
                    pending: false,
                },
            )]),
        };
        write_manifest(&manifest_path, &manifest).unwrap();
        assert!(restore_originals(&manifest_path, &root).is_err());
        assert!(
            restore_originals(&manifest_path, &game)
                .unwrap()
                .contains("1 DLL")
        );
        assert_eq!(fs::read(&installed).unwrap(), b"original dll");
        assert!(!manifest_path.exists());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn preserves_files_changed_after_installation() {
        let root = test_directory("conflict");
        let game = root.join("game");
        let profile = root.join("profiles").join("one");
        fs::create_dir_all(&game).unwrap();
        fs::create_dir_all(profile.join("backups")).unwrap();
        let installed = game.join("d3d11.dll");
        fs::write(&installed, b"user modified").unwrap();
        let manifest_path = profile.join("install.json");
        let manifest = InstallManifest {
            target_directory: game.canonicalize().unwrap(),
            files: BTreeMap::from([(
                "d3d11.dll".into(),
                InstalledFile {
                    existed_before: false,
                    original_backup: None,
                    original_sha256: None,
                    installed_sha256: hex_sha256(b"launcher dll"),
                    pending: false,
                },
            )]),
        };
        write_manifest(&manifest_path, &manifest).unwrap();
        assert!(
            restore_originals(&manifest_path, &game)
                .unwrap_err()
                .contains("conflitos")
        );
        assert_eq!(fs::read(&installed).unwrap(), b"user modified");
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn restores_safely_after_interruption_before_or_after_file_replacement() {
        for (case, current_contents) in [
            ("before-replace", b"original dll".as_slice()),
            ("after-replace", b"launcher dll".as_slice()),
        ] {
            let root = test_directory(case);
            let game = root.join("game");
            let profile = root.join("profiles").join("one");
            let backups = profile.join("backups");
            let manifest_path = profile.join("install.json");
            fs::create_dir_all(&game).unwrap();
            fs::create_dir_all(&backups).unwrap();
            let installed = game.join("d3d11.dll");
            let original_backup = backups.join("d3d11.dll.original");
            fs::write(&installed, current_contents).unwrap();
            fs::write(&original_backup, b"original dll").unwrap();
            let manifest = InstallManifest {
                target_directory: game.canonicalize().unwrap(),
                files: BTreeMap::from([(
                    "d3d11.dll".into(),
                    InstalledFile {
                        existed_before: true,
                        original_backup: Some(original_backup),
                        original_sha256: Some(hex_sha256(b"original dll")),
                        installed_sha256: hex_sha256(b"launcher dll"),
                        pending: true,
                    },
                )]),
            };
            write_manifest(&manifest_path, &manifest).unwrap();
            assert!(restore_originals(&manifest_path, &game).is_ok(), "{case}");
            assert_eq!(fs::read(&installed).unwrap(), b"original dll");
            assert!(!manifest_path.exists());
            fs::remove_dir_all(root).unwrap();
        }
    }

    #[test]
    fn refuses_corrupted_original_backup_without_restoring_any_file() {
        let root = test_directory("corrupt-backup");
        let game = root.join("game");
        let profile = root.join("profiles").join("one");
        let backups = profile.join("backups");
        let manifest_path = profile.join("install.json");
        fs::create_dir_all(&game).unwrap();
        fs::create_dir_all(&backups).unwrap();
        let installed = game.join("d3d11.dll");
        let original_backup = backups.join("d3d11.dll.original");
        fs::write(&installed, b"launcher dll").unwrap();
        fs::write(&original_backup, b"corrupted original").unwrap();
        let manifest = InstallManifest {
            target_directory: game.canonicalize().unwrap(),
            files: BTreeMap::from([(
                "d3d11.dll".into(),
                InstalledFile {
                    existed_before: true,
                    original_backup: Some(original_backup),
                    original_sha256: Some(hex_sha256(b"original dll")),
                    installed_sha256: hex_sha256(b"launcher dll"),
                    pending: false,
                },
            )]),
        };
        write_manifest(&manifest_path, &manifest).unwrap();
        let error = restore_originals(&manifest_path, &game).unwrap_err();
        assert!(error.contains("cópia original ausente ou corrompida"));
        assert_eq!(fs::read(&installed).unwrap(), b"launcher dll");
        assert!(manifest_path.exists());
        fs::remove_dir_all(root).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn rejects_symlinked_game_dll_target() {
        let root = test_directory("symlink-target");
        fs::create_dir_all(&root).unwrap();
        let actual = root.join("actual.dll");
        let link = root.join("d3d11.dll");
        fs::write(&actual, b"do not replace through link").unwrap();
        std::os::unix::fs::symlink(&actual, &link).unwrap();
        assert!(ensure_regular_file_if_present(&link, "d3d11.dll").is_err());
        assert!(file_sha256(&link).is_err());
        assert_eq!(fs::read(&actual).unwrap(), b"do not replace through link");
        fs::remove_dir_all(root).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn refuses_symlinked_original_backup_without_touching_installed_dll() {
        let root = test_directory("symlink-backup");
        let game = root.join("game");
        let profile = root.join("profiles").join("one");
        let backups = profile.join("backups");
        let manifest_path = profile.join("install.json");
        fs::create_dir_all(&game).unwrap();
        fs::create_dir_all(&backups).unwrap();
        let installed = game.join("d3d11.dll");
        let backup_link = backups.join("d3d11.dll.original");
        let outside_backup = root.join("outside-original.dll");
        fs::write(&installed, b"launcher dll").unwrap();
        fs::write(&outside_backup, b"original dll").unwrap();
        std::os::unix::fs::symlink(&outside_backup, &backup_link).unwrap();
        let manifest = InstallManifest {
            target_directory: game.clone(),
            files: BTreeMap::from([(
                "d3d11.dll".into(),
                InstalledFile {
                    existed_before: true,
                    original_backup: Some(backup_link),
                    original_sha256: Some(hex_sha256(b"original dll")),
                    installed_sha256: hex_sha256(b"launcher dll"),
                    pending: false,
                },
            )]),
        };
        write_manifest(&manifest_path, &manifest).unwrap();
        assert!(restore_originals(&manifest_path, &game).is_err());
        assert_eq!(fs::read(&installed).unwrap(), b"launcher dll");
        assert!(manifest_path.exists());
        fs::remove_dir_all(root).unwrap();
    }

    fn test_directory(name: &str) -> PathBuf {
        std::env::temp_dir().join(format!(
            "vkxd-{name}-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ))
    }
}
