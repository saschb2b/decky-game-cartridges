# Contributing

Bug reports, test reports from devices other than a Bazzite PC, and pull requests are welcome. For a
larger change, open an issue first, so the approach is settled before you write the code.

## Setting up

Use Node.js 24 with pnpm, Python 3.11 or newer, and Bash.

```bash
pnpm install --frozen-lockfile
pip install -r requirements-dev.txt
```

CI runs these checks, and they should pass before you open a pull request:

```bash
pnpm run typecheck
pnpm run build
ruff check .
shellcheck -S warning defaults/cartridge/lib.sh defaults/cartridge/agent/*.sh tools/*.sh examples/*/games/*/launch.sh
pytest
```

To try a change on a real machine, build and install it as described under Building in the
[README](README.md#building).

## Testing on Steam Deck

Report the device, SteamOS version and update channel, Decky version, plugin version and result for
each step you tried. Use [the issue form](https://github.com/saschb2b/decky-game-cartridges/issues/new?template=bug_report.yml)
for problems. Remove personal information from logs before posting.

1. Install the release ZIP, open Quick Access and start the cartridge service. Check that internal
   storage and installed games appear and that a controller can reach each action.
2. Plug in an existing cartridge. Check its games and free space, restart Steam and check again.
   With a spare drive you can verify the format preview and cancel it. Only confirm formatting if
   you intend to erase that whole drive.
3. Move a small Steam game to the cartridge and back. Try copying a non-Steam game and cancelling
   mid-transfer. Verify the source is intact and no partial copy appears.
4. Close games, eject and reconnect the drive. Check that Steam updates the library and shows
   a single shortcut for each non-Steam game.
5. Verify the [removal steps](README.md#troubleshooting-and-removal) leave games and saves intact.

## Project layout and remote development

The plugin uses `main.py` and `src/`. Decky's CLI unpacks the contents of `defaults/` at the plugin
root. Keep the Python worker, cartridge runtime and templates there. A top-level `backend/` directory
would ask Decky to build a custom Docker backend.

For a development machine, `tools/install.sh` builds and copies the ZIP over SSH. It confirms the
install prompt through Steam's local debug port. Open the tunnel in one terminal and run the
installer in another.

```bash
ssh -N -L 18090:127.0.0.1:8080 user@machine
```

```bash
HOST=user@machine tools/install.sh
```

## Rules the code keeps

Follow these rules when changing how the plugin handles drives and games.

- Non-Steam launchers keep saves, settings and caches in `~/.local/share/game-cartridges/<game id>/`.
  Steam manages its own data, including Proton prefixes on the cartridge.
- Only the agent adds Steam shortcuts. The plugin asks it to look again (SIGUSR1) and never adds
  shortcuts itself.
- A drive is erased only after the user has confirmed that drive, by model and size.
- The backend runs as root. Files it writes go through `defaults/backend/cart_worker.py`, which runs as the
  user.
- Changes to the cartridge layout are documented in [FORMAT.md](FORMAT.md). Older cartridges must keep
  working, so new manifest fields are optional and the format number stays 1.

## Pull requests

Keep a pull request to one change. In the description, say what you tested and on which device and
system. For UI changes, add a screenshot from Game Mode. Add a line for users to the top section of
[CHANGELOG.md](CHANGELOG.md).
