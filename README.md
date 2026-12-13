# Dawnlight Pier

![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)
![rank](https://make.fun/badge/best-fishing-game-20261213-1200/somempark/best-fishing-game-20261213-1200/rank.svg)
![reward](https://make.fun/badge/best-fishing-game-20261213-1200/somempark/best-fishing-game-20261213-1200/reward.svg)

Entry for the [make.fun](https://make.fun/bounty/best-fishing-game-20261213-1200) "Best fishing game" bounty.
Referral: `cheq5jyz` — https://make.fun/?ref=cheq5jyz

One pier, one rod, and whatever the water gives you before dusk. Dawnlight Pier
is a dawn-to-dusk fishing game painted entirely in code: the sun crosses the
sky, the lighthouse sweeps, fish shadows cruise the shallows, and every cast
is a small gamble on depth, timing and nerve.

## Play

Static files, no build step, no network:

```sh
node serve.ts   # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html`.

- **Hold Space / mouse** — charge a cast; **release** to throw. Further casts
  reach deeper water, where rarer and harder-fighting fish live.
- **Click / Space on the bite** — hook it. A fast hook is a *perfect hook* and
  builds a combo bonus on the catch's value.
- **Hold to reel, release during a surge** — the tension meter is your line:
  red means ease off, or it snaps and the fish is gone.
- **B** — pier shop: sell the bucket, upgrade rod, bait and line.
- **L** — catch log: every fish, its weight, and what the day was worth.
- **P** pause · **M** mute.

Twelve original species from Pale Minnow to the legendary Pier Leviathan, each
with its own depth, weight range, fight and price. Trophy specimens pay a
premium. Days roll on: coins and gear carry over, the bucket resets, and your
best day is remembered. Sound is synthesized live — waves, splashes, reel
clicks and catch jingles, no audio files.

## Layout

- `game/` — the static game (canvas, ES modules, no dependencies)
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via the vendored `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game (first by name is the cover)
- `shots.json` — the staged scenes the screenshots were taken from

MIT licensed. All art, names and sounds are original.
