# Changelog

## 0.1.2

This update makes Game Cartridges easier to read and navigate in Game Mode.

- Quick Access fits game covers to the collection size and gives transfer details more room.
- The Manage and New Cartridge dialogs group artwork controls with the preview. A checkmark
  identifies the selected shell colour separately from controller focus.
- Game titles and drive names wrap inside dialogs. Copy and Move stay together on narrow screens.
- Games and cartridges without artwork now have an illustrated cover.

[Install or update in Decky](https://github.com/saschb2b/decky-game-cartridges#install-in-decky)
with the same release URL or the attached ZIP. SteamOS hardware testing is still pending.

## 0.1.1

Turn a USB SSD into a portable game library from Decky's Quick Access menu.

**[Install in Decky](https://github.com/saschb2b/decky-game-cartridges#install-in-decky)** using
[the plugin ZIP](https://github.com/saschb2b/decky-game-cartridges/releases/download/v0.1.1/game-cartridges.zip)
or paste the following URL into **Install Plugin from URL**.

```text
https://github.com/saschb2b/decky-game-cartridges/releases/latest/download/game-cartridges.zip
```

- Includes the cartridge service, file worker and drive instructions in both the Decky CLI and GitHub builds.
- Shows the service setup result, including when to restart Steam.
- Warns before formatting and checks the drive again after a queued job starts and after unmounting.

Hardware testing so far covers a Bazzite PC. SteamOS and Steam Deck support is experimental.
The plugin requires root access for drive operations. **Making a cartridge erases the entire drive.**

## 0.1.0

Initial feature set.

- The Quick Access panel shows every plugged-in cartridge and the machine's own storage (This PC or
  This Deck) with label, free space and games.
- Make a cartridge from an empty USB drive. The drive is erased only after you confirm it.
- Copy, move and remove games between cartridges and This PC, with speed, time left and Cancel.
- Manage a cartridge: rename it, set label art and shell colour, add a Steam library, eject it.
  Eject lists programs that still use the drive.
- Steam games are listed with the other games, on cartridges and on This PC. They move with Steam's
  own "Move install folder", and the cartridge service adds a cartridge's Steam library to Steam while
  it is plugged in.
- Each cartridge gets a Steam collection with its name.
- **Game cartridge…** in a game's menu in the Steam library.
- The cartridge service adds a cartridge's games to Steam when it is plugged in and hides them when
  it is unplugged.
- A warning when a cartridge runs at USB 2 speed.
