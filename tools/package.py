#!/usr/bin/env python3
"""Build out/game-cartridges.zip in the layout Decky Loader installs."""

import hashlib
import json
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parent.parent
FOLDER = "game-cartridges"
FILES = [
    "plugin.json", "package.json", "main.py", "LICENSE", "README.md", "FORMAT.md", "dist/index.js",
    "defaults/backend/cart_worker.py", "defaults/templates/README.txt", "defaults/cartridge/lib.sh",
    "defaults/cartridge/agent/cartridge-agent.py", "defaults/cartridge/agent/install.sh",
    "defaults/cartridge/agent/uninstall.sh", "defaults/licenses/LGPL-2.1.txt", "defaults/licenses/NOTICES.txt",
]


def main():
    out = ROOT / "out" / f"{FOLDER}.zip"
    out.parent.mkdir(exist_ok=True)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as archive:
        for name in FILES:
            # Decky's CLI installs the contents of defaults/ at the plugin root.
            target = name.removeprefix("defaults/")
            # Use a fixed timestamp so builds from identical files have the same digest.
            info = zipfile.ZipInfo(f"{FOLDER}/{target}")
            mode = 0o755 if name.endswith((".sh", "cartridge-agent.py", "cart_worker.py")) else 0o644
            info.external_attr = (0o100000 | mode) << 16
            info.compress_type = zipfile.ZIP_DEFLATED
            archive.writestr(info, (ROOT / name).read_bytes())
    version = json.loads((ROOT / "package.json").read_text())["version"]
    print(json.dumps({"zip": str(out), "version": version,
                      "sha256": hashlib.sha256(out.read_bytes()).hexdigest()}))


if __name__ == "__main__":
    main()
