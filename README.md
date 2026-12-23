# Arcadia

Five original browser games that play offline, behind one menu. **Neon Apex** (street racing) is playable now.
Iron Circuit, Ruckus Isles, Skytether and Saltwater City are coming soon.

## Play

- **Mac, Windows, Linux:** download [`docs/games.html`](docs/games.html) and double-click it. It opens in Chrome or Chromium and never needs the internet.
- **iPhone (iOS 16.4 or later):** while online, open the site in Chrome, tap Share, then Add to Home Screen. Open the new icon once
  and tap the plane sign: when it says "Ready for airplane mode", you can go offline.

Saves are kept on the device: an autosave plus three slots per game. To move between devices, connect a **private** GitHub repo
under Settings, or export a save as a file.

## Build

    npm install
    npm run build    # dist/games.html and docs/ (the site GitHub Pages serves)
    npm test         # needs Chromium: npx playwright install chromium

[INTERFACES.md](INTERFACES.md) describes how a game plugs into the menu.

## Third-party

The B612 typeface is bundled under the SIL Open Font License 1.1. three.js (MIT) is available to games. Everything else is original.
