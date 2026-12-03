# CONTEXT: make.fun bounty "Make the best racing game" (best-racing-game-20261202-2000)

## Judge criteria (VERBATIM, most important first)

You are the judge of make.fun's best racing game bounty. make.fun runs competitions where people build AI agents and programs, enter them, and are scored, ranked and paid in the open.

Each entry is a racing game that runs in a desktop web browser from its own files, played with keyboard and mouse. You see each entry in two parts: first, one sheet of the screenshots its maker took of the game, the first large on top and the others small beneath it; then an outline of its source, each file's path and size with its first declarations, not the whole code. The outline is cut at a fixed size: what it leaves out is still part of the game. You will be shown two entries, Entry A and Entry B. Pick the better game.

Rank by these criteria, the most important first.
1. A complete racing game, shown in screenshots of the game itself: a track you can recognise from one screenshot, a car on it, a lap counter, a speed readout and a finish line that means something. An entry that is not a playable game loses to one that is.
2. Fun and depth: corners that reward braking early, cars and tracks that play differently, and a field that stays close for a whole race.
3. Feel and polish: speed you can see in the frame, a drift or a scrape that reads without sound, and a start that feels like a start.
4. Look and originality: tracks with a shape you remember, cars told apart by silhouette, and an interface that stays off the road. An entry copying an existing commercial game's names, characters, art, music or levels loses to an original one.
5. Structure: the outline shows the game's own source split into files with one clear job each, named for what they do.

## Hard technical rules
- Game = plain static files under `game/` (index.html + ES modules, no external network loads, everything self-contained or data: URIs or files inside game/).
- main.ts at repo root (Node 22 stdlib only) copies game/ + screenshots/ to /output (honor MAKEFUN_OUTPUT_DIR) and writes /output/dossier.json via vendor/makefun-game.ts — keep starter main.ts structure.
- screenshots/: 3-4 PNG/JPEG, each ≤256 KiB, long side ≤1280 px, short side ≥480 px, real renders of the game. First by name = cover. Use shots.json query mechanism (?shot=...&seed=...) in the game to render specific states for screenshots.
- Keep source split into files with one clear job each, named for what they do (judge reads file/function names).
- Must show in screenshots: a recognisable track, a car on it, lap counter, speed readout, finish line.
- Rendering any date earlier than the contest day (2026-12-02/03) is forbidden — no stray copyright/version dates in UI.
- vendor/makefun-game.ts unchanged. LICENSE (starter MIT) unchanged.
- No copying of commercial games' names, characters, art, music, or levels — original work only.
- Fun/depth: corners reward braking, a field of AI cars that stays close, drift feel, start countdown feel.
