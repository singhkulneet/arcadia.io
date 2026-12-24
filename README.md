# Arcadia

Original browser games that play offline, behind one menu: racing, fighting, open cities, two-player duels on one touchscreen,
classics and more. The menu lists them all, by type and by who's playing. A game still being built says "Soon".

## Play

- **Windows, Mac, Linux:** clone or download this repo and double-click **`games.html`** in the top folder. That's all:
  nothing to install or build, and no internet needed. Use Chrome or Chromium. If another browser opens, right-click the file and choose Open with.
- **iPhone (iOS 16.4 or later):** while online, open the site in Chrome, tap Share, then Add to Home Screen. Open the new icon once
  and tap the plane sign: when it says every game says Ready, you can go offline. It also lists each game and the space it uses.
- **Android:** open the site in Chrome and follow the install steps it shows on the first visit. They stay under "Install" in the menu.

Saves are kept on the device: an autosave plus three slots per game. To move between devices, connect a separate GitHub repo
(private is best) under Settings, or export a save as a file.

## Build

    npm install
    npm run build    # games.html and docs/ (the site GitHub Pages serves)
    npm test         # needs Chromium: npx playwright install chromium

    npm run new-game my-game "My Game"   # adds a game to the menu

[INTERFACES.md](INTERFACES.md) describes how a game plugs in.

## Third-party

The B612 typeface is bundled under the SIL Open Font License 1.1. three.js (MIT) is available to games. Everything else is original.
