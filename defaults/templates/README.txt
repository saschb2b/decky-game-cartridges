@NAME@ - GAME CARTRIDGE
=======================

Connect this drive to a machine running the Game Cartridges service to see its games in Steam.
Use a USB 3 port and cable. Close games, wait for transfers to finish and eject before unplugging.

Only use a trusted cartridge. The installer and non-Steam game launchers run under your account.


SET UP A MACHINE
----------------
In Decky Loader, open Game Cartridges in Quick Access and choose "Install service" if prompted.
For the plugin and installation guide, visit https://github.com/saschb2b/decky-game-cartridges

Without Decky, open a terminal in this drive's top folder in Desktop Mode and run

    bash ./cartridge/agent/install.sh

Restart Steam if prompted. The service starts at login, watches for cartridges and manages
shortcuts and Steam libraries through Steam's local debug port (127.0.0.1:8080).

To remove the service, run

    bash ~/.local/share/game-cartridges/agent/uninstall.sh


FILES AND SAVES
---------------
cartridge.json       cartridge name, artwork and non-Steam games
games/<game>/        game files, launchers, artwork and default settings
cartridge/           launcher helpers and the service installer
SteamLibrary/        optional library managed by Steam

Non-Steam launchers using the supplied helpers keep saves and settings on each machine in
~/.local/share/game-cartridges/<game>/. Steam games can keep Proton data and saves on this drive.
Check each game's Steam Cloud status before switching machines.
