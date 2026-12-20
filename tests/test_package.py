"""Check the layout used by Decky's ZIP installer without a Steam or Decky installation."""

import asyncio
import json
import shutil
import zipfile

from conftest import ROOT, load


def test_installed_plugin_finds_runtime(plugin, tmp_path, monkeypatch):
    package = load("package_plugin", "tools/package.py")
    monkeypatch.setattr(package, "ROOT", tmp_path)
    for name in ("plugin.json", "package.json", "main.py", "LICENSE", "README.md", "FORMAT.md"):
        shutil.copy(ROOT / name, tmp_path)
    shutil.copytree(ROOT / "defaults", tmp_path / "defaults")
    (tmp_path / "dist").mkdir()
    (tmp_path / "dist/index.js").write_text("// frontend")
    package.main()

    with zipfile.ZipFile(tmp_path / "out/game-cartridges.zip") as archive:
        assert all(name.startswith("game-cartridges/") and "__pycache__" not in name for name in archive.namelist())
        archive.extractall(tmp_path / "installed")

    root = tmp_path / "installed/game-cartridges"
    assert (root / "dist/index.js").read_text() == "// frontend"
    assert json.loads((root / "plugin.json").read_text())["name"] == "Game Cartridges"
    assert not (root / "defaults").exists()
    assert not (ROOT / "backend").exists()  # Decky's builder reserves this path for Docker backends.
    monkeypatch.setattr(plugin.decky, "DECKY_PLUGIN_DIR", str(root))
    installed = load("installed_plugin", root / "main.py")
    monkeypatch.setattr(installed, "HOME_CART", tmp_path / "HomeCartridge")
    asyncio.run(installed.ensure_home_cartridge())
    asyncio.run(installed.write_readme(installed.HOME_CART, "Test Cart"))
    assert "Test Cart" in (installed.HOME_CART / "README.txt").read_text()
    for path in ("lib.sh", "agent/cartridge-agent.py", "agent/install.sh", "agent/uninstall.sh"):
        assert (installed.HOME_CART / "cartridge" / path).read_bytes() == (ROOT / "defaults/cartridge" / path).read_bytes()
