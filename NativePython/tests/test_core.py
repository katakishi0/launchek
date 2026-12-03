from __future__ import annotations

import hashlib
import io
import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

from vkxd_launcher import core


class CoreTests(unittest.TestCase):
    def test_library_defaults_to_empty_and_migrates_old_game_records(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "library.json"
            self.assertEqual(core.load_store(path)["games"], [])
            path.write_text(json.dumps({"games": [{"id": "old", "title": "Old game", "path": "C:/Games/old.exe"}]}), encoding="utf-8")
            game = core.load_store(path)["games"][0]
            self.assertFalse(game["favorite"])
            self.assertIsNone(game["last_played"])
            self.assertEqual(game["profile"]["layer"], "DXVK")

    def test_save_store_atomically_round_trips_utf8(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "nested" / "store.json"
            store = core.fresh_store()
            store["games"] = [{"id": "abc", "title": "Ação", "path": "C:/Games/acao.exe"}]
            core.save_store(path, store)
            self.assertEqual(json.loads(path.read_text(encoding="utf-8"))["games"][0]["title"], "Ação")
            self.assertEqual(list(path.parent.glob("*.tmp")), [])

    def test_dxvk_config_is_written_atomically_under_launcher_data(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            content = "# comentário\ndxgi.maxFrameRate = 60\n"
            path = core.write_dxvk_config(root, "game-123", content)
            self.assertEqual(path, root / "dxvk-configs" / "game-123.conf")
            self.assertEqual(path.read_text(encoding="utf-8"), content)
            self.assertEqual(list(path.parent.glob("*.tmp")), [])

    def test_dxvk_config_rejects_path_traversal_game_ids(self):
        with tempfile.TemporaryDirectory() as directory:
            with self.assertRaises(ValueError):
                core.write_dxvk_config(Path(directory), "../outside", "dxgi.maxFrameRate = 60")

    def test_update_check_compares_beta_numbers_instead_of_string_equality(self):
        payload = json.dumps([{
            "tag_name": "native-python-beta.2",
            "html_url": "https://github.com/katakishi0/launchek/releases/tag/native-python-beta.2",
        }]).encode("utf-8")
        response = io.BytesIO(payload)
        response.status = 200
        with patch.object(core, "_open_url", return_value=response):
            self.assertFalse(core.check_for_updates("native-python-beta.3")["update_available"])
        payload = json.dumps([{
            "tag_name": "native-python-beta.3",
            "html_url": "https://github.com/katakishi0/launchek/releases/tag/native-python-beta.3",
        }]).encode("utf-8")
        response = io.BytesIO(payload)
        response.status = 200
        with patch.object(core, "_open_url", return_value=response):
            self.assertTrue(core.check_for_updates("native-python-beta.2")["update_available"])

    def test_favorites_history_search_and_sorting(self):
        games = [
            {"id": "b", "title": "Bravo", "path": "D:/Games/Bravo.exe", "favorite": False, "added_at": "2", "last_played": "2026-01-02T10:00:00+00:00"},
            {"id": "c", "title": "Charlie", "path": "C:/Games/Charlie.exe", "favorite": True, "added_at": "3", "last_played": None},
            {"id": "a", "title": "Alpha", "path": "C:/Games/Alpha.exe", "favorite": True, "added_at": "1", "last_played": "2026-01-01T10:00:00+00:00"},
        ]
        self.assertEqual([g["id"] for g in core.visible_games(games, "favorites", "", True)], ["a", "c"])
        self.assertEqual(core.visible_games(games, "favorites", "bravo", True), [])
        self.assertEqual([g["id"] for g in core.visible_games(games, "library", "d:/games/bravo", True)], ["b"])
        self.assertEqual([g["id"] for g in core.visible_games(games, "history", "", False)], ["b", "a"])
        self.assertEqual([g["id"] for g in core.visible_games(games, "library", "", True)], ["a", "b", "c"])

    def test_cpu_vendor_codename_and_integrated_gpu_rules_are_conservative(self):
        self.assertEqual(core.normalize_cpu_vendor("GenuineIntel", "Celeron N5100"), "Intel")
        self.assertEqual(core.normalize_cpu_vendor("AuthenticAMD", "Ryzen 5"), "AMD")
        self.assertEqual(core.infer_codename("Intel", "Intel Celeron N5100"), "Jasper Lake (inferido pelo modelo)")
        self.assertEqual(core.infer_codename("AMD", "Ryzen 5"), "Não identificado com confiança")
        self.assertTrue(core.is_integrated_gpu("Intel UHD Graphics"))
        self.assertTrue(core.is_integrated_gpu("Intel Arc Graphics"))
        self.assertFalse(core.is_integrated_gpu("NVIDIA GeForce RTX 4060"))
        self.assertTrue(core.is_discrete_gpu("Intel Arc A770 Graphics"))
        visible, has_discrete = core.visible_gpu_names(["Intel UHD Graphics", "NVIDIA GeForce RTX 4060"])
        self.assertEqual(visible, ["NVIDIA GeForce RTX 4060"])
        self.assertTrue(has_discrete)
        visible, has_discrete = core.visible_gpu_names(["Intel UHD Graphics", "Microsoft Basic Display Adapter"])
        self.assertEqual(visible, ["Intel UHD Graphics", "Microsoft Basic Display Adapter"])
        self.assertFalse(has_discrete)
        visible, has_discrete = core.visible_gpu_names(["Intel Arc Graphics", "Intel Arc A770 Graphics"])
        self.assertEqual(visible, ["Intel Arc A770 Graphics"])
        self.assertTrue(has_discrete)

    def test_repository_parser_accepts_public_github_and_nested_gitlab_https(self):
        github = core.parse_repository("https://github.com/Sporif/dxvk-async/releases")
        self.assertEqual(github["name"], "Sporif/dxvk-async")
        self.assertIn("api.github.com/repos/Sporif/dxvk-async", github["api_url"])
        gitlab = core.parse_repository("https://gitlab.com/Ph42oN/dxvk-gplasync/-/releases")
        self.assertEqual(gitlab["name"], "Ph42oN/dxvk-gplasync")
        self.assertIn("Ph42oN%2Fdxvk-gplasync", gitlab["api_url"])

    def test_repository_parser_rejects_http_credentials_ports_and_other_hosts(self):
        for url in ("http://github.com/owner/repo", "https://user:pass@github.com/owner/repo", "https://github.com:8443/owner/repo", "https://example.org/owner/repo"):
            with self.subTest(url=url), self.assertRaises(ValueError):
                core.parse_repository(url)

    def test_asset_validation_rejects_unsafe_url_and_archive_suffix(self):
        for url in ("http://github.com/a/b.zip", "https://example.org/a.zip", "https://github.com:8443/a.zip", "https://github.com/a/b.exe"):
            with self.subTest(url=url), self.assertRaises(ValueError):
                core.validate_https_url(url, asset=True)

    def test_archive_extraction_selects_only_requested_architecture_and_layer(self):
        payload = io.BytesIO()
        with zipfile.ZipFile(payload, "w") as archive:
            archive.writestr("release/x64/d3d11.dll", b"64-bit d3d11")
            archive.writestr("release/x64/dxgi.dll", b"64-bit dxgi")
            archive.writestr("release/x32/d3d11.dll", b"32-bit d3d11")
            archive.writestr("release/x64/d3d12.dll", b"unrelated layer")
        dlls = core.extract_layer_dlls(payload.getvalue(), "release.zip", "x64", "DXVK")
        self.assertEqual(set(dlls), {"d3d11.dll", "dxgi.dll"})
        self.assertEqual(dlls["d3d11.dll"], b"64-bit d3d11")

    def test_archive_rejects_duplicates_missing_required_files_and_bad_format(self):
        duplicate = io.BytesIO()
        with zipfile.ZipFile(duplicate, "w") as archive:
            archive.writestr("x64/d3d11.dll", b"one")
            archive.writestr("other/x64/d3d11.dll", b"two")
            archive.writestr("x64/dxgi.dll", b"dxgi")
        with self.assertRaisesRegex(ValueError, "duplicada"):
            core.extract_layer_dlls(duplicate.getvalue(), "bad.zip", "x64", "DXVK")
        missing = io.BytesIO()
        with zipfile.ZipFile(missing, "w") as archive:
            archive.writestr("x64/d3d11.dll", b"only one required dll")
        with self.assertRaisesRegex(ValueError, "obrigatórios"):
            core.extract_layer_dlls(missing.getvalue(), "missing.zip", "x64", "DXVK")
        with self.assertRaisesRegex(ValueError, "Formato"):
            core.extract_layer_dlls(b"bad", "archive.exe", "x64", "DXVK")

    def test_pe_architecture_is_read_from_the_selected_game_executable(self):
        with tempfile.TemporaryDirectory() as directory:
            exe = Path(directory) / "game.exe"
            pe = bytearray(134)
            pe[:2] = b"MZ"
            pe[0x3C:0x40] = (128).to_bytes(4, "little")
            pe[128:132] = b"PE\0\0"
            pe[132:134] = (0x8664).to_bytes(2, "little")
            exe.write_bytes(pe)
            self.assertEqual(core.read_pe_architecture(exe), "x64")
            pe[132:134] = (0x014C).to_bytes(2, "little")
            exe.write_bytes(pe)
            self.assertEqual(core.read_pe_architecture(exe), "x32")

    def test_install_checks_digest_backs_up_and_restores_original_files(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            game_dir = root / "game"
            game_dir.mkdir()
            exe = game_dir / "game.exe"
            pe = bytearray(134)
            pe[:2] = b"MZ"
            pe[0x3C:0x40] = (128).to_bytes(4, "little")
            pe[128:132] = b"PE\0\0"
            pe[132:134] = (0x8664).to_bytes(2, "little")
            exe.write_bytes(pe)
            (game_dir / "d3d11.dll").write_bytes(b"original system-layer dll")
            package = io.BytesIO()
            with zipfile.ZipFile(package, "w") as archive:
                archive.writestr("x64/d3d11.dll", b"new d3d11")
                archive.writestr("x64/dxgi.dll", b"new dxgi")
            contents = package.getvalue()
            url = "https://github.com/owner/repo/releases/download/v1/package.zip"
            with patch.object(core, "download_asset", return_value=contents):
                result = core.apply_package("game-id", exe, "package.zip", url, hashlib.sha256(contents).hexdigest(), "DXVK", "x64", root / "backups")
            self.assertIn("SHA-256 publicado verificado", result)
            self.assertEqual((game_dir / "d3d11.dll").read_bytes(), b"new d3d11")
            self.assertTrue(core.backup_exists("game-id", root / "backups"))
            message, conflicts = core.restore_package("game-id", exe, root / "backups")
            self.assertFalse(conflicts)
            self.assertIn("Restauração concluída", message)
            self.assertEqual((game_dir / "d3d11.dll").read_bytes(), b"original system-layer dll")
            self.assertFalse((game_dir / "dxgi.dll").exists())
            self.assertFalse(core.backup_exists("game-id", root / "backups"))

    def test_restore_preserves_post_install_conflicts_and_keeps_manifest(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            game_dir = root / "game"
            game_dir.mkdir()
            exe = game_dir / "game.exe"
            pe = bytearray(134)
            pe[:2] = b"MZ"
            pe[0x3C:0x40] = (128).to_bytes(4, "little")
            pe[128:132] = b"PE\0\0"
            pe[132:134] = (0x8664).to_bytes(2, "little")
            exe.write_bytes(pe)
            package = io.BytesIO()
            with zipfile.ZipFile(package, "w") as archive:
                archive.writestr("x64/d3d11.dll", b"new d3d11")
                archive.writestr("x64/dxgi.dll", b"new dxgi")
            contents = package.getvalue()
            with patch.object(core, "download_asset", return_value=contents):
                core.apply_package("game-id", exe, "package.zip", "https://github.com/owner/repo/package.zip", None, "DXVK", "x64", root / "backups")
            (game_dir / "d3d11.dll").write_bytes(b"modified by another installer")
            message, conflicts = core.restore_package("game-id", exe, root / "backups")
            self.assertIn("conflito", message)
            self.assertTrue(conflicts)
            self.assertEqual((game_dir / "d3d11.dll").read_bytes(), b"modified by another installer")
            self.assertFalse((game_dir / "dxgi.dll").exists())
            self.assertTrue(core.backup_exists("game-id", root / "backups"))

    def test_install_rejects_architecture_mismatch_before_download(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            exe = root / "game.exe"
            pe = bytearray(134)
            pe[:2] = b"MZ"
            pe[0x3C:0x40] = (128).to_bytes(4, "little")
            pe[128:132] = b"PE\0\0"
            pe[132:134] = (0x014C).to_bytes(2, "little")
            exe.write_bytes(pe)
            with patch.object(core, "download_asset") as download:
                with self.assertRaisesRegex(ValueError, "arquitetura"):
                    core.apply_package("id", exe, "x.zip", "https://github.com/o/r/x.zip", None, "DXVK", "x64", root / "backups")
                download.assert_not_called()


if __name__ == "__main__":
    unittest.main()
