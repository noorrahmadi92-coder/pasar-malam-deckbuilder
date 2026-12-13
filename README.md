# Pasar Malam — Night Market Deckbuilder

[![make.fun bounty](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/noorrahmadi92-coder/pasar-malam-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/noorrahmadi92-coder/pasar-malam-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

Entry for the make.fun bounty **Make the best roguelike deckbuilder game**:
https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600

New to make.fun? Join with my referral link: https://make.fun/r/ch0mnr4w

![Pasar Malam combat](screenshots/1-combat-pasar-malam.jpg)

## The game

You are a street-food vendor fighting stall to stall through an endless
Indonesian **night market** that the Juragan (market boss) has taken over.
Your weapons are recipe cards — Sate Tusuk, Sambal Splash, Bakso Meteor,
Mercon Barrage — and your enemies are market ghosts and crooks: Pocong,
Kuntilanak, pickpockets, fake shamans, elite thugs, and finally the Juragan
himself at the top of the map.

- **Branching map** of 8 rows + boss: stall fights, elites, rest warungs,
  shops, mystery events and treasure stashes — you choose the route
- **Full deckbuilder combat**: deck, hand, draw/discard piles, 3-energy turns,
  Block, Strength/Dexterity, Weak/Vulnerable/Poison, enemy **intent badges**
  that show exactly what each enemy will do next
- **Drafting**: pick 1 of 3 recipe cards after every fight (24 cards, three
  rarities, every card upgradeable at rest stops)
- **8 spice relics** (Cobek Batu, Lampu Petromak, Dompet Kulit…) and
  **4 bottled-jamu potions** on your belt
- Shop with card removal, random events with real trade-offs, gold economy,
  synthesized WebAudio sound, string-light night-market art — no external
  assets, no network requests

## How to play

| Input | Action |
| --- | --- |
| Click a card | Play it (attacks then ask for a target) |
| `1`–`9` | Play the card in that hand slot |
| `Enter` | End turn |
| `Tab` | View the map |
| `Esc` | Cancel targeting |
| `M` | Mute |

Tip: `game/index.html?shot=combat` (also `map`, `draft`, `boss`) loads the
built-in demo states — that is how the screenshots were taken.

## Run it

Static files, no build step. Serve the `game/` folder with any static server:

```sh
python3 -m http.server --directory game
# open http://localhost:8000
```

For the make.fun hand-in, `main.ts` copies `game/` and `screenshots/` to the
output directory and writes `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html`, `game/style.css` — page shell and night-market theme
- `game/src/data.js` — cards, enemies, relics, potions, events
- `game/src/game.js` — map generation, combat engine, screens, input
- `screenshots/` — real renders of the game (demo states above)
- `main.ts`, `vendor/makefun-game.ts` — make.fun hand-in program
