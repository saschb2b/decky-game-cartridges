# Game Cartridges

[![CI](https://github.com/saschb2b/decky-game-cartridges/actions/workflows/ci.yml/badge.svg)](https://github.com/saschb2b/decky-game-cartridges/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/saschb2b/decky-game-cartridges)](https://github.com/saschb2b/decky-game-cartridges/releases/latest)

Turn a USB SSD into a portable game library with [Decky Loader](https://github.com/SteamDeckHomebrew/decky-loader).
Plug it in and its games appear in Steam. Move games between drives, change the cartridge label and
eject it from Quick Access, all in Game Mode.

**[Download the plugin ZIP](https://github.com/saschb2b/decky-game-cartridges/releases/latest/download/game-cartridges.zip)** ·
[Install in Decky](#install-in-decky) · [Make a cartridge](#make-a-cartridge) · [Release notes](CHANGELOG.md)

![A cartridge named Zelda appears as a collection in the Steam library](docs/screenshots/library.jpg)

## Install in Decky

Game Cartridges is distributed through GitHub Releases. It has been tested on a Bazzite PC.
**Steam Deck and SteamOS support is experimental.** [Device reports](CONTRIBUTING.md#testing-on-steam-deck) are welcome.

1. Open **Decky → Settings → General** and turn on **Developer mode**.
2. Open **Developer → Install Plugin from URL**. Paste the following URL, select **Install** and review Decky's prompt.

   ```text
   https://github.com/saschb2b/decky-game-cartridges/releases/latest/download/game-cartridges.zip
   ```

3. Open **Game Cartridges** in Quick Access. Choose **Install service** if prompted. Restart Steam if the installer asks.

You can also download the ZIP above and choose **Install Plugin from ZIP File**. Use the same URL
to update the plugin. If the panel offers **Update service**, select it once on that machine.

The plugin uses root access to format and unmount drives. The cartridge service runs under your
account, starts at login and uses Steam's local debug port to manage shortcuts and libraries.
It stays active independently of Decky. Only use cartridges you trust. A non-Steam game's launcher
runs under your account when you press Play.

## Make a cartridge

> [!WARNING]
> **Formatting erases every partition on the selected drive.** Back it up first. If you already
> have a cartridge, plug it in and skip formatting.

1. Connect a spare USB SSD. A USB 3 port and cable work best.
2. Select **Make cartridge…**, give it a name and optionally choose artwork and a shell colour.
3. Check the drive model, capacity and contents before confirming. Wait for the new cartridge to appear.
4. Choose a game on **This PC** or **This Deck** and select **Move** beside the cartridge.
   To install games directly on the drive, choose **Manage → Add Steam library**.
5. Close any running games and wait for transfers to finish. Choose **Eject** and wait for confirmation
   before disconnecting. If a program is using the drive, the plugin shows you which one.

<p>
  <img src="docs/screenshots/panel.jpg" width="49%" alt="Games on the Zelda cartridge and This PC in Quick Access">
  <img src="docs/screenshots/copying.jpg" width="49%" alt="A copy in progress with transfer speed, time remaining and a Cancel button">
</p>

## Manage games

Select a game in Quick Access or choose **Game cartridge…** in its Steam library menu.
Each attached cartridge gets a Steam collection. Without custom label art, the cartridge cycles
through its games' artwork.

| | Steam games | Non-Steam games |
| --- | --- | --- |
| Add games | Move an installed game or install it to the cartridge in Steam. | Set up a game folder and launcher using the [format guide](FORMAT.md) and [examples](examples/zelda). |
| Transfer | Steam moves the installation and handles updates. It keeps one install per machine. | Copy or move between cartridges and local storage. Cancelling a copy removes the partial files. |
| After ejecting | Steam shows the games as uninstalled until you reconnect the drive. | The service hides shortcuts until a copy is available again. Play time and controller layouts stay with the shortcut. |
| Saves | Check Steam Cloud for each game. Proton data can live on the drive, including local saves. | Launchers using the supplied helpers keep saves and settings on each machine in `~/.local/share/game-cartridges/<id>/`. |

<p>
  <img src="docs/screenshots/game.jpg" width="49%" alt="A game's Copy, Move and Remove controls">
  <img src="docs/screenshots/manage.jpg" width="49%" alt="Cartridge name, artwork, shell colour, library and eject controls">
</p>

### Use the drive on another machine

Install the service once on each machine. Steam games still require an account with access to the game.
Without Decky, you can install the service from a trusted cartridge in Desktop Mode. Substitute the
actual mount path for the example below.

```bash
bash "/run/media/$USER/<cartridge name>/cartridge/agent/install.sh"
```

### Troubleshooting and removal

- **Games missing?** Check the service notice in Quick Access. If you just enabled Steam's debug
  port, restart Steam once. See service logs with `journalctl --user -u game-cartridges -b`.
- **Drive missing?** Check that the OS mounted it. Cartridges use ext4. Plugin logs are in
  `~/homebrew/logs/game-cartridges/`.
- **Removing the plugin?** Uninstall it in Decky's plugin settings. To also remove the separate
  service, run `bash ~/.local/share/game-cartridges/agent/uninstall.sh` as your normal user.
  Games, saves and existing Steam shortcuts remain.

## Building

Use Node.js 24, pnpm and Python 3.11 or newer.

```bash
pnpm install --frozen-lockfile
pnpm run build
python3 tools/package.py
```

Install `out/game-cartridges.zip` using Decky's ZIP option. See [Contributing](CONTRIBUTING.md)
for checks and remote development, and [Releasing](RELEASING.md) for the release workflow.

## License

[MIT](LICENSE). The same file includes the Decky plugin template's BSD notice.
See [third-party notices](defaults/licenses/NOTICES.txt) for the libraries and icons.
