from __future__ import annotations

import hashlib
import io
import json
import os
import re
import tarfile
import tempfile
import urllib.parse
import urllib.request
import uuid
import zipfile
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath
from typing import Any

APP_NAME = "VKxd Launcher"
APP_VERSION = "native-python-beta.1"
UPDATE_API_URL = "https://api.github.com/repos/katakishi0/launchek/releases"
MAX_ARCHIVE_BYTES = 250 * 1024 * 1024
MAX_DLL_BYTES = 128 * 1024 * 1024
MAX_ARCHIVE_ENTRIES = 50_000
MAX_EXPANDED_BYTES = 1024 * 1024 * 1024
MAX_REDIRECTS = 6
ALLOWED_HOSTS = {
    "github.com",
    "api.github.com",
    "gitlab.com",
    "objects.githubusercontent.com",
    "release-assets.githubusercontent.com",
}
ARCHIVE_SUFFIXES = (".zip", ".tar.gz", ".tgz", ".tar.zst", ".tzst")
LAYER_DLLS = {
    "DXVK": {"d3d8.dll", "d3d9.dll", "d3d10core.dll", "d3d11.dll", "dxgi.dll"},
    "VKD3D-Proton": {"d3d12.dll", "d3d12core.dll"},
}
REQUIRED_DLLS = {"DXVK": {"d3d11.dll", "dxgi.dll"}, "VKD3D-Proton": {"d3d12.dll", "d3d12core.dll"}}
DEFAULT_SOURCES = [
    {"name": "DXVK official", "url": "https://github.com/doitsujin/DXVK"},
    {"name": "VKD3D-Proton official", "url": "https://github.com/HansKristian-Work/vkd3d-proton"},
    {"name": "DXVK GPLAsync · Ph42oN", "url": "https://gitlab.com/Ph42oN/dxvk-gplasync"},
    {"name": "DXVK async · Sporif", "url": "https://github.com/Sporif/dxvk-async"},
]


def now_stamp() -> str:
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


def data_directory() -> Path:
    root = os.environ.get("LOCALAPPDATA") or os.environ.get("XDG_DATA_HOME")
    if root:
        return Path(root) / "VKxd" / "LauncherPython"
    return Path.home() / ".local" / "share" / "VKxd" / "LauncherPython"


def fresh_store() -> dict[str, Any]:
    return {"schema": 1, "games": [], "sources": DEFAULT_SOURCES.copy()}


def load_store(path: Path) -> dict[str, Any]:
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError, UnicodeDecodeError):
        return fresh_store()
    if not isinstance(raw, dict):
        return fresh_store()
    games = raw.get("games", [])
    sources = raw.get("sources", DEFAULT_SOURCES.copy())
    if not isinstance(games, list):
        games = []
    if not isinstance(sources, list):
        sources = DEFAULT_SOURCES.copy()
    valid_games = []
    for item in games:
        if not isinstance(item, dict) or not item.get("id") or not item.get("path"):
            continue
        profile = item.get("profile") if isinstance(item.get("profile"), dict) else {}
        valid_games.append(
            {
                "id": str(item["id"]),
                "title": str(item.get("title") or Path(str(item["path"])).stem),
                "path": str(item["path"]),
                "added_at": str(item.get("added_at") or ""),
                "last_played": item.get("last_played") if isinstance(item.get("last_played"), str) else None,
                "favorite": bool(item.get("favorite", False)),
                "profile": {
                    "layer": profile.get("layer", "DXVK") if isinstance(profile.get("layer"), str) and profile.get("layer") in LAYER_DLLS else "DXVK",
                    "architecture": profile.get("architecture", "x64") if profile.get("architecture") in {"x64", "x32"} else "x64",
                    "release": str(profile.get("release", "latest")),
                    "asset_name": profile.get("asset_name"),
                    "asset_url": profile.get("asset_url"),
                    "asset_sha256": profile.get("asset_sha256"),
                    "hud": bool(profile.get("hud", False)),
                    "async_option": bool(profile.get("async_option", False)),
                    "state_cache": bool(profile.get("state_cache", True)),
                    "vkd3d_config": str(profile.get("vkd3d_config", "")),
                    "dxvk_conf": str(profile.get("dxvk_conf", "")),
                },
            }
        )
    valid_sources = [s for s in sources if isinstance(s, dict) and isinstance(s.get("url"), str) and isinstance(s.get("name"), str)]
    return {"schema": 1, "games": valid_games, "sources": valid_sources or DEFAULT_SOURCES.copy()}


def save_store(path: Path, store: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temp_name = tempfile.mkstemp(prefix=".vkxd-store-", suffix=".tmp", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as stream:
            json.dump(store, stream, ensure_ascii=False, indent=2)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temp_name, path)
    finally:
        try:
            os.unlink(temp_name)
        except FileNotFoundError:
            pass


def check_for_updates(current_version: str = APP_VERSION) -> dict[str, Any]:
    """Return the newest native-python beta release without downloading assets."""
    with _open_url(UPDATE_API_URL, timeout=12) as response:
        if response.status != 200:
            raise RuntimeError(f"API respondeu HTTP {response.status}.")
        payload = json.loads(response.read(4 * 1024 * 1024))
    if not isinstance(payload, list):
        raise ValueError("Resposta de releases inválida.")
    candidates = []
    for release in payload:
        if not isinstance(release, dict):
            continue
        tag, url = release.get("tag_name"), release.get("html_url")
        if not isinstance(tag, str) or not re.fullmatch(r"native-python-beta\.\d+", tag):
            continue
        try:
            validate_https_url(url)
        except (ValueError, TypeError):
            continue
        candidates.append((int(tag.rsplit(".", 1)[1]), tag, url))
    if not candidates:
        return {"current": current_version, "latest": None, "url": None, "update_available": False}
    latest_number, tag, url = max(candidates)
    current_match = re.fullmatch(r"native-python-beta\.(\d+)", str(current_version))
    current_number = int(current_match.group(1)) if current_match else -1
    return {
        "current": current_version,
        "latest": tag,
        "url": url,
        "update_available": latest_number > current_number,
    }


def dxvk_config_path(data_dir: Path, game_id: str) -> Path:
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,100}", game_id):
        raise ValueError("Identificador de jogo inválido.")
    return data_dir / "dxvk-configs" / f"{game_id}.conf"


def write_dxvk_config(data_dir: Path, game_id: str, content: str) -> Path:
    """Write user-authored DXVK config only under launcher data, never game files."""
    path = dxvk_config_path(data_dir, game_id)
    _atomic_write(path, content.encode("utf-8"))
    return path


def normalize_cpu_vendor(vendor_id: str, model: str) -> str:
    vendor, cpu = vendor_id.lower(), model.lower()
    if "intel" in vendor or "intel" in cpu:
        return "Intel"
    if "amd" in vendor or "amd" in cpu or "ryzen" in cpu or "threadripper" in cpu:
        return "AMD"
    return vendor_id.strip() or "Fabricante não identificado"


def infer_codename(vendor: str, model: str) -> str:
    if vendor.casefold() == "intel" and "n5100" in model.casefold():
        return "Jasper Lake (inferido pelo modelo)"
    return "Não identificado com confiança"


def is_integrated_gpu(name: str) -> bool:
    text = name.casefold()
    return any(token in text for token in ("uhd", "hd graphics", "iris", "intel graphics", "intel arc graphics", "radeon(tm) graphics", "radeon graphics", "radeon 680m", "radeon 780m"))


def is_discrete_gpu(name: str) -> bool:
    text = name.casefold()
    if is_integrated_gpu(text):
        return False
    return any(token in text for token in ("geforce", "quadro", "nvidia rtx", "nvidia tesla", "radeon rx", "radeon pro", "radeon r9", "radeon r7", "amd radeon instinct", "arc a310", "arc a380", "arc a580", "arc a750", "arc a770", "arc b570", "arc b580", "arc pro"))


def visible_gpu_names(names: list[str]) -> tuple[list[str], bool]:
    has_discrete = any(is_discrete_gpu(name) for name in names)
    if has_discrete:
        return [name for name in names if not is_integrated_gpu(name)], True
    return list(names), False


def visible_games(games: list[dict[str, Any]], page: str, query: str, sort_alpha: bool) -> list[dict[str, Any]]:
    needle = query.strip().casefold()
    rows = [g for g in games if (page != "favorites" or g.get("favorite")) and (page != "history" or g.get("last_played"))]
    if needle:
        rows = [g for g in rows if needle in str(g.get("title", "")).casefold() or needle in str(g.get("path", "")).casefold()]
    if sort_alpha:
        rows.sort(key=lambda g: str(g.get("title", "")).casefold())
    else:
        rows.sort(key=lambda g: (str(g.get("last_played") or ""), str(g.get("added_at") or "")), reverse=True)
    return rows


def validate_https_url(value: str, *, asset: bool = False) -> urllib.parse.ParseResult:
    parsed = urllib.parse.urlparse(value.strip())
    host = (parsed.hostname or "").lower()
    if parsed.scheme != "https" or host not in ALLOWED_HOSTS or parsed.username or parsed.password or parsed.port not in (None, 443):
        raise ValueError("Somente URLs HTTPS dos hosts GitHub/GitLab autorizados são aceitas.")
    if asset and not any(parsed.path.lower().endswith(suffix) for suffix in ARCHIVE_SUFFIXES):
        raise ValueError("O asset não é um arquivo de release reconhecido.")
    return parsed


def parse_repository(value: str) -> dict[str, str]:
    parsed = validate_https_url(value)
    parts = [urllib.parse.unquote(p) for p in parsed.path.split("/") if p]
    if parsed.hostname == "github.com":
        if len(parts) < 2:
            raise ValueError("Use uma URL GitHub no formato https://github.com/owner/repository.")
        owner, repo = parts[0], parts[1]
        if repo.endswith(".git"):
            repo = repo[:-4]
        if not re.fullmatch(r"[A-Za-z0-9_.-]+", owner) or not re.fullmatch(r"[A-Za-z0-9_.-]+", repo):
            raise ValueError("Caminho do repositório GitHub inválido.")
        return {"name": f"{owner}/{repo}", "url": f"https://github.com/{owner}/{repo}", "api_url": f"https://api.github.com/repos/{owner}/{repo}/releases?per_page=20"}
    if parsed.hostname == "gitlab.com":
        if "-" in parts:
            parts = parts[: parts.index("-")]
        if len(parts) < 2 or any(p in {".", ".."} for p in parts):
            raise ValueError("Use uma URL GitLab de projeto público válida.")
        project = "/".join(parts)
        encoded = urllib.parse.quote(project, safe="")
        return {"name": project, "url": f"https://gitlab.com/{project}", "api_url": f"https://gitlab.com/api/v4/projects/{encoded}/releases?per_page=20"}
    raise ValueError("Somente projetos públicos de github.com ou gitlab.com são aceitos.")


class _SafeRedirect(urllib.request.HTTPRedirectHandler):
    max_redirections = MAX_REDIRECTS

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        validate_https_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def _open_url(url: str, timeout: int = 20):
    validate_https_url(url)
    opener = urllib.request.build_opener(_SafeRedirect())
    request = urllib.request.Request(url, headers={"User-Agent": "VKxd-Launcher-Python/1.0", "Accept": "application/json, application/octet-stream"})
    return opener.open(request, timeout=timeout)


def fetch_releases(repository: dict[str, str]) -> list[dict[str, Any]]:
    with _open_url(repository["api_url"], timeout=15) as response:
        if response.status != 200:
            raise RuntimeError(f"API respondeu HTTP {response.status}.")
        payload = json.loads(response.read(8 * 1024 * 1024))
    if not isinstance(payload, list):
        raise ValueError("Resposta de releases inválida.")
    releases = []
    for release in payload[:20]:
        if not isinstance(release, dict):
            continue
        tag = release.get("tag_name") or release.get("name")
        page_url = release.get("html_url") or release.get("web_url")
        if not tag or not isinstance(page_url, str):
            continue
        try:
            validate_https_url(page_url)
        except ValueError:
            continue
        assets = release.get("assets", {})
        candidates = assets.get("links", []) if isinstance(assets, dict) else []
        if not candidates and isinstance(assets, dict):
            candidates = assets.get("sources", [])
        if not candidates and isinstance(assets, list):
            candidates = assets
        asset = None
        for candidate in candidates:
            if not isinstance(candidate, dict):
                continue
            name = candidate.get("name") or candidate.get("direct_asset_url", "").rsplit("/", 1)[-1]
            url = candidate.get("browser_download_url") or candidate.get("direct_asset_url") or candidate.get("url")
            if isinstance(name, str) and isinstance(url, str) and name.lower().endswith(ARCHIVE_SUFFIXES):
                try:
                    validate_https_url(url, asset=True)
                except ValueError:
                    continue
                asset = {"name": name, "url": url, "sha256": candidate.get("digest") or candidate.get("sha256")}
                break
        releases.append({"tag": str(tag), "url": page_url, "prerelease": bool(release.get("prerelease", False) or release.get("upcoming_release", False)), "asset": asset})
    return releases


def _read_limited(response, limit: int) -> bytes:
    chunks, total = [], 0
    while True:
        chunk = response.read(min(1024 * 1024, limit + 1 - total))
        if not chunk:
            break
        total += len(chunk)
        if total > limit:
            raise ValueError("O pacote excede o limite de download de 250 MiB.")
        chunks.append(chunk)
    return b"".join(chunks)


def download_asset(url: str) -> bytes:
    validate_https_url(url, asset=True)
    with _open_url(url, timeout=60) as response:
        length = response.headers.get("Content-Length")
        if length and int(length) > MAX_ARCHIVE_BYTES:
            raise ValueError("O pacote excede o limite de download de 250 MiB.")
        return _read_limited(response, MAX_ARCHIVE_BYTES)


def _wanted_dll(path: str, architecture: str, layer: str) -> str | None:
    clean = path.replace("\\", "/")
    pure = PurePosixPath(clean)
    if pure.is_absolute() or ".." in pure.parts or architecture not in pure.parts:
        return None
    name = pure.name.lower()
    return name if name in LAYER_DLLS[layer] else None


def read_pe_architecture(executable: Path) -> str:
    with executable.open("rb") as stream:
        header = stream.read(64)
        if len(header) < 64 or header[:2] != b"MZ":
            raise ValueError("O arquivo selecionado não parece ser um executável PE do Windows.")
        pe_offset = int.from_bytes(header[0x3C:0x40], "little")
        if pe_offset > 16 * 1024 * 1024:
            raise ValueError("Cabeçalho PE inválido.")
        stream.seek(pe_offset)
        signature = stream.read(6)
    if len(signature) != 6 or signature[:4] != b"PE\0\0":
        raise ValueError("Assinatura PE ausente ou inválida.")
    machine = int.from_bytes(signature[4:6], "little")
    if machine == 0x8664:
        return "x64"
    if machine == 0x014C:
        return "x32"
    raise ValueError(f"Arquitetura PE não suportada: 0x{machine:04x}.")


def extract_layer_dlls(archive: bytes, asset_name: str, architecture: str, layer: str) -> dict[str, bytes]:
    if len(archive) > MAX_ARCHIVE_BYTES:
        raise ValueError("O pacote excede o limite de download de 250 MiB.")
    if architecture not in {"x64", "x32"} or layer not in LAYER_DLLS:
        raise ValueError("Arquitetura ou camada inválida.")
    output: dict[str, bytes] = {}
    expanded = 0
    lower_name = asset_name.lower()
    try:
        if lower_name.endswith(".zip"):
            with zipfile.ZipFile(io.BytesIO(archive)) as zf:
                infos = zf.infolist()
                if len(infos) > MAX_ARCHIVE_ENTRIES:
                    raise ValueError("O pacote contém itens demais.")
                for info in infos:
                    expanded += info.file_size
                    if expanded > MAX_EXPANDED_BYTES:
                        raise ValueError("O conteúdo expandido excede 1 GiB.")
                    name = _wanted_dll(info.filename, architecture, layer)
                    if name is None or info.is_dir():
                        continue
                    if info.file_size > MAX_DLL_BYTES:
                        raise ValueError(f"{name} excede o limite permitido por DLL.")
                    if name in output:
                        raise ValueError(f"O pacote contém DLL duplicada: {name}.")
                    with zf.open(info) as stream:
                        content = stream.read(MAX_DLL_BYTES + 1)
                    if len(content) > MAX_DLL_BYTES:
                        raise ValueError(f"{name} excede o limite permitido por DLL.")
                    output[name] = content
        else:
            stream = io.BytesIO(archive)
            if lower_name.endswith((".tar.zst", ".tzst")):
                try:
                    import zstandard
                except ImportError as exc:
                    raise ValueError("Para arquivos tar.zst instale o pacote zstandard incluído nas dependências.") from exc
                reader = zstandard.ZstdDecompressor(max_window_size=128 * 1024).stream_reader(stream)
                tar = tarfile.open(fileobj=reader, mode="r|")
            elif lower_name.endswith((".tar.gz", ".tgz")):
                tar = tarfile.open(fileobj=stream, mode="r|gz")
            else:
                raise ValueError("Formato de pacote não suportado.")
            with tar:
                count = 0
                for member in tar:
                    count += 1
                    expanded += max(0, member.size)
                    if count > MAX_ARCHIVE_ENTRIES:
                        raise ValueError("O pacote contém itens demais.")
                    if expanded > MAX_EXPANDED_BYTES:
                        raise ValueError("O conteúdo expandido excede 1 GiB.")
                    name = _wanted_dll(member.name, architecture, layer)
                    if name is None or not member.isfile():
                        continue
                    if member.size > MAX_DLL_BYTES:
                        raise ValueError(f"{name} excede o limite permitido por DLL.")
                    if name in output:
                        raise ValueError(f"O pacote contém DLL duplicada: {name}.")
                    member_stream = tar.extractfile(member)
                    if member_stream is None:
                        continue
                    content = member_stream.read(MAX_DLL_BYTES + 1)
                    if len(content) > MAX_DLL_BYTES:
                        raise ValueError(f"{name} excede o limite permitido por DLL.")
                    output[name] = content
    except (zipfile.BadZipFile, tarfile.TarError, OSError) as exc:
        raise ValueError(f"Não foi possível ler o pacote: {exc}") from exc
    required = REQUIRED_DLLS[layer]
    if not required.issubset(output):
        missing = ", ".join(sorted(required - output.keys()))
        raise ValueError(f"O pacote não contém os arquivos obrigatórios para {layer} {architecture}: {missing}.")
    return output


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def _atomic_write(path: Path, content: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temp_name = tempfile.mkstemp(prefix=f".{path.name}-", suffix=".tmp", dir=path.parent)
    try:
        with os.fdopen(fd, "wb") as stream:
            stream.write(content)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temp_name, path)
    finally:
        try:
            os.unlink(temp_name)
        except FileNotFoundError:
            pass


def _save_manifest(path: Path, manifest: dict[str, Any]) -> None:
    _atomic_write(path, json.dumps(manifest, ensure_ascii=False, indent=2).encode("utf-8"))


def _load_manifest(path: Path, backup_dir: Path, target_dir: Path) -> dict[str, Any]:
    manifest = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(manifest, dict) or Path(manifest.get("target_directory", "")).resolve() != target_dir.resolve():
        raise ValueError("O backup não corresponde à pasta deste jogo.")
    files = manifest.get("files")
    layer = manifest.get("layer")
    if layer not in LAYER_DLLS or not isinstance(files, dict):
        raise ValueError("Manifesto de instalação inválido.")
    for name, record in files.items():
        if name not in LAYER_DLLS[layer] or not isinstance(record, dict):
            raise ValueError("O manifesto contém um caminho de DLL não permitido.")
        backup = record.get("backup")
        if backup:
            backup_path = (backup_dir / backup).resolve()
            if backup_path.parent != backup_dir.resolve() or not backup_path.is_file() or backup_path.is_symlink():
                raise ValueError("O arquivo de backup está ausente ou fora da pasta segura.")
            if _file_sha256(backup_path) != record.get("original_sha256"):
                raise ValueError("O hash do backup original não confere; nenhum arquivo será restaurado.")
    return manifest


def apply_package(game_id: str, game_exe: Path, asset_name: str, asset_url: str, expected_sha256: str | None, layer: str, architecture: str, backup_root: Path) -> str:
    validate_https_url(asset_url, asset=True)
    actual_architecture = read_pe_architecture(game_exe)
    if actual_architecture != architecture:
        raise ValueError(f"A arquitetura do executável é {actual_architecture}, mas o perfil selecionou {architecture}. Selecione a arquitetura correta.")
    archive = download_asset(asset_url)
    digest = _sha256(archive)
    verified = False
    if expected_sha256:
        expected = expected_sha256.lower().removeprefix("sha256:").strip()
        if not re.fullmatch(r"[0-9a-f]{64}", expected) or digest != expected:
            raise ValueError("O SHA-256 do pacote não corresponde ao valor publicado.")
        verified = True
    dlls = extract_layer_dlls(archive, asset_name, architecture, layer)
    game_dir = game_exe.resolve().parent
    if not game_exe.is_file():
        raise ValueError("O executável do jogo não está disponível.")
    backup_dir = backup_root / game_id
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,100}", game_id):
        raise ValueError("Identificador de jogo inválido.")
    backup_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = backup_dir / "manifest.json"
    if manifest_path.exists():
        manifest = _load_manifest(manifest_path, backup_dir, game_dir)
        if manifest["layer"] != layer:
            raise ValueError("Restaure o perfil atual antes de trocar para outra camada.")
    else:
        manifest = {"version": 1, "game_id": game_id, "target_directory": str(game_dir), "layer": layer, "architecture": architecture, "files": {}}
    if manifest.get("architecture") != architecture:
        raise ValueError("A arquitetura difere do backup existente; restaure-o primeiro.")
    for name, data in dlls.items():
        destination = game_dir / name
        if destination.is_symlink():
            raise ValueError(f"O alvo {name} é um link simbólico; nenhum arquivo será substituído.")
        current = destination.exists()
        existing_record = manifest["files"].get(name)
        if current and not destination.is_file():
            raise ValueError(f"O alvo {name} não é um arquivo regular.")
        if existing_record and current and _file_sha256(destination) != existing_record.get("installed_sha256"):
            raise ValueError(f"O arquivo {name} foi alterado desde a última instalação; restaure ou resolva o conflito antes de aplicar novamente.")
        record = existing_record or {"existed_before": current, "backup": None, "original_sha256": None}
        if current and not record.get("backup"):
            original = destination.read_bytes()
            backup_name = f"original-{name}"
            _atomic_write(backup_dir / backup_name, original)
            record["backup"] = backup_name
            record["original_sha256"] = _sha256(original)
        record["installed_sha256"] = _sha256(data)
        manifest["files"][name] = record
        _save_manifest(manifest_path, manifest)
        _atomic_write(destination, data)
        if _file_sha256(destination) != record["installed_sha256"]:
            raise ValueError(f"A verificação pós-gravação falhou para {name}; mantenha o backup e restaure-o.")
    suffix = "; SHA-256 publicado verificado" if verified else "; o provedor não publicou hash verificável"
    return f"Pacote aplicado com backup por jogo{suffix}."


def restore_package(game_id: str, game_exe: Path, backup_root: Path) -> tuple[str, list[str]]:
    backup_dir = backup_root / game_id
    manifest_path = backup_dir / "manifest.json"
    if not manifest_path.is_file():
        raise ValueError("Não há backup local registrado para este jogo.")
    game_dir = game_exe.resolve().parent
    manifest = _load_manifest(manifest_path, backup_dir, game_dir)
    conflicts: list[str] = []
    restored = 0
    for name, record in list(manifest["files"].items()):
        destination = game_dir / name
        if destination.is_symlink():
            conflicts.append(f"{name}: o destino é um link simbólico e foi preservado")
            continue
        installed_hash = record.get("installed_sha256")
        original_hash = record.get("original_sha256")
        if destination.exists():
            if not destination.is_file():
                conflicts.append(f"{name}: o destino não é arquivo regular e foi preservado")
                continue
            current_hash = _file_sha256(destination)
        else:
            current_hash = None
        if current_hash == installed_hash:
            if record.get("existed_before"):
                backup_path = backup_dir / record["backup"]
                _atomic_write(destination, backup_path.read_bytes())
            else:
                destination.unlink()
            restored += 1
            manifest["files"].pop(name, None)
            _save_manifest(manifest_path, manifest)
        elif record.get("existed_before") and current_hash == original_hash:
            restored += 1
            manifest["files"].pop(name, None)
            _save_manifest(manifest_path, manifest)
        else:
            conflicts.append(f"{name}: arquivo alterado após instalação; preservado")
    if manifest["files"]:
        _save_manifest(manifest_path, manifest)
        return f"Restauração parcial: {restored} arquivo(s) restaurado(s); conflitos preservados.", conflicts
    manifest_path.unlink(missing_ok=True)
    try:
        backup_dir.rmdir()
    except OSError:
        pass
    return f"Restauração concluída: {restored} arquivo(s) restaurado(s)/removido(s).", conflicts


def backup_exists(game_id: str, backup_root: Path) -> bool:
    return (backup_root / game_id / "manifest.json").is_file()


def collect_hardware() -> dict[str, Any]:
    import platform
    import subprocess

    cpu_model, gpu_names = "Modelo não informado", []
    if os.name == "nt":
        try:
            import winreg
            key = winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"HARDWARE\DESCRIPTION\System\CentralProcessor\0")
            cpu_model = str(winreg.QueryValueEx(key, "ProcessorNameString")[0]).strip()
        except (ImportError, OSError, PermissionError):
            pass
        script = "$ErrorActionPreference='SilentlyContinue'; Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name | ConvertTo-Json -Compress"
        try:
            output = subprocess.check_output(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", script], timeout=8, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0), text=True, encoding="utf-8", errors="replace")
            parsed = json.loads(output or "[]")
            gpu_names = [parsed] if isinstance(parsed, str) else [str(item) for item in parsed if item]
        except (OSError, subprocess.SubprocessError, json.JSONDecodeError):
            gpu_names = []
    vendor = normalize_cpu_vendor("", cpu_model)
    gpu_names, has_discrete = visible_gpu_names(gpu_names)
    total_ram, available_ram = 0, 0
    if os.name == "nt":
        class MEMORYSTATUSEX(__import__("ctypes").Structure):
            _fields_ = [("dwLength", __import__("ctypes").c_ulong), ("dwMemoryLoad", __import__("ctypes").c_ulong), ("ullTotalPhys", __import__("ctypes").c_ulonglong), ("ullAvailPhys", __import__("ctypes").c_ulonglong), ("ullTotalPageFile", __import__("ctypes").c_ulonglong), ("ullAvailPageFile", __import__("ctypes").c_ulonglong), ("ullTotalVirtual", __import__("ctypes").c_ulonglong), ("ullAvailVirtual", __import__("ctypes").c_ulonglong), ("ullAvailExtendedVirtual", __import__("ctypes").c_ulonglong)]
        status = MEMORYSTATUSEX()
        status.dwLength = __import__("ctypes").sizeof(status)
        if __import__("ctypes").windll.kernel32.GlobalMemoryStatusEx(__import__("ctypes").byref(status)):
            total_ram, available_ram = int(status.ullTotalPhys), int(status.ullAvailPhys)
    return {"os": f"{platform.system()} {platform.release()}", "vendor": vendor, "cpu": cpu_model, "codename": infer_codename(vendor, cpu_model), "ram_total": total_ram, "ram_available": available_ram, "gpus": gpu_names, "integrated_omitted": has_discrete}


def format_bytes(value: int) -> str:
    if value <= 0:
        return "Indisponível"
    return f"{value / (1024 ** 3):.1f} GiB"
