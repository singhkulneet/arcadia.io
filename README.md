# Arcadia

Five original browser games that play offline, behind one menu. A game still being built says "Soon" in the menu.

- **Neon Apex:** street racing
- **Iron Circuit:** one-on-one fighter
- **Ruckus Isles:** platform brawler
- **Skytether:** swinging hero
- **Saltwater City:** open-world crime

## Play

- **Windows, Mac, Linux:** clone or download this repo and double-click **`games.html`** in the top folder. That's all:
  nothing to install or build, and no internet needed. Use Chrome or Chromium. If another browser opens, right-click the file and choose Open with.
- **iPhone (iOS 16.4 or later):** while online, open the site in Chrome, tap Share, then Add to Home Screen. Open the new icon once
  and tap the plane sign: when it says "Ready for airplane mode", you can go offline.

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
