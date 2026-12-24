# UNDERWATER VAULT — Project Audit (`PROJECT_AUDIT.md`)

**Audit Scope:** Full read-only inspection of the existing **UNDERWATER VAULT** HTML5/Canvas/Web Audio 2D adventure puzzle game.  
**Preservation Guarantee:** No existing game files, levels, controls, graphics, or audio systems were modified, renamed, or deleted during this audit.

---

## 1. Existing Project Structure

```text
Game2/
├── index.html                      # Single-page entry point: screens, HUD, modals, and script/CSS links
├── README.md                       # Local Windows usage instructions and 5-level summary
├── PROJECT_AUDIT.md                # This project audit document (added in Commit 2)
├── assets/
│   ├── audio/                      # 7 pre-generated offline WAV sound files
│   │   ├── click.wav
│   │   ├── coin.wav
│   │   ├── door_open.wav
│   │   ├── key.wav
│   │   ├── ocean_ambience.wav
│   │   ├── puzzle_solve.wav
│   │   └── victory.wav
│   └── images/                     # 8 custom SVG vector graphics
│       ├── artifact-relic.svg
│       ├── coin-treasure.svg
│       ├── crystal-energy.svg
│       ├── diver-badge.svg
│       ├── key-gold.svg
│       ├── logo-emblem.svg
│       ├── oxygen-tank.svg
│       └── symbol-ancient.svg
├── css/
│   ├── main.css                    # Theme palette, layout, glass panels, buttons, modals, transition curtain
│   ├── menus.css                   # Main menu, level selection grid, how-to-play cards, settings/victory/gameover modals
│   └── hud.css                     # In-game canvas stage, top HUD cards, health/oxygen meters, timer, toast & hint bars
└── js/
    ├── namespace.js                # Global `window.UnderwaterVault` namespace, palette, LEVEL_META, roundRect polyfill
    ├── storage.js                  # `localStorage` persistence (`underwater_vault_save_v1`) for progress & audio settings
    ├── audio.js                    # Web Audio API music sequencer, ocean ambience, bubble pops, and 19 SFX methods
    ├── entities.js                 # Diver factory, particle spawner, and ambient bubbles/fish/light-ray generators
    ├── levels.js                   # Tilemap parser and handcrafted definitions for Levels 1–5
    ├── renderer.js                 # 2D Canvas renderer for environments, diver, puzzles, hazards, lighting, and chest anim
    ├── engine.js                   # Core game loop, physics, collisions, puzzles, currents, oxygen/health, and win/loss
    └── ui.js                       # Menu navigation, animated menu background, HUD binding, modals, and level launcher
```

### Script Load Order & Module Connections (`index.html`)
Scripts load sequentially via classic `<script>` tags sharing `window.UnderwaterVault` (compatible with both `http://` and direct `file://` execution):
1. `namespace.js` defines `TILE_SIZE` (`48`), `COLORS`, `LEVEL_META`, and a `CanvasRenderingContext2D.prototype.roundRect` polyfill.
2. `storage.js` initializes `UV.Storage` and loads saved progress/settings from `localStorage`.
3. `audio.js` attaches `UV.Audio` (Web Audio synthesizer).
4. `entities.js` attaches `UV.Entities` (diver, particles, ambient scene factories).
5. `levels.js` attaches `UV.Levels` (`build(levelId)`).
6. `renderer.js` attaches `UV.Renderer` (`render(ctx, state, viewW, viewH)`).
7. `engine.js` attaches `UV.Engine` (simulation loop, input handling, physics, state updates).
8. `ui.js` attaches `UV.UI` and initializes everything on `DOMContentLoaded`.

---

## 2. Main Game Features

- **Screens & Navigation (`index.html`, `js/ui.js`, `css/menus.css`)**:
  - **Main Menu (`#screen-menu`)**: Animated deep-ocean background canvas (`#menu-bg-canvas` with light rays, swaying kelp, swimming fish, rising bubbles), emblem (`logo-emblem.svg`), progress pill (`Unlocked: Level X / 5 • Treasures: Y`), **Start Game**, **Level Selection**, **Settings**, **How to Play**, and quick mute button (`#btn-quick-mute`).
  - **Level Selection (`#screen-levels`)**: Dynamically renders 5 level cards showing level number, difficulty badge, description, star rating (`★`/`☆`), best score, and locked/unlocked status.
  - **How to Play (`#screen-howto`)**: Four visual guide cards using `diver-badge.svg`, `oxygen-tank.svg`, `key-gold.svg`, and `symbol-ancient.svg`.
  - **Smooth Screen Transitions**: CSS screen fade/scale transitions plus a radial `#transition-curtain` overlay during level launch and menu return.
- **In-Game HUD & Modals (`css/hud.css`, `js/ui.js`)**:
  - Live display of level name & difficulty, dynamic checklist of level objectives, Health & Oxygen progress bars (with low-oxygen warning pulse at `<= 25%`), elapsed or countdown timer (urgent pulse at `<= 25s`), current score, rotating bottom hint bar, and toast notifications (`#hud-toast`).
  - Quick HUD buttons for Audio Settings (`#btn-hud-audio`), Restart (`#btn-hud-restart`), and Pause (`#btn-hud-pause`).
  - **Pause Modal (`#modal-pause`)**: Resume, Restart Level, Audio Settings, Main Menu.
  - **Settings Modal (`#modal-settings`)**: Separate Music and SFX volume sliders, individual Music/SFX Mute toggles, and a two-click **Reset Saved Progress** confirmation button.
  - **Victory Modal (`#modal-victory`)**: Displays 1–3 star rating, total score (base + time bonus + health bonus + 500 completion bonus), treasures found, completion time, unlock notification, and Next Level / Replay / Main Menu buttons.
  - **Game Over Modal (`#modal-gameover`)**: Displays failure reason (oxygen depletion, hazard defeat, or timer expiration), score, treasures found, and Try Again / Main Menu buttons.
- **Gameplay Mechanics (`js/engine.js`, `js/renderer.js`)**:
  - Fluid underwater acceleration & drag physics, diver swimming animations (kick phase, arm stroke, facing flip, pitch angle, trailing swim bubbles), and smooth camera tracking.
  - Oxygen depletion over time with rapid recharge at glowing `O2` Stations; depleting oxygen drains health (`14 HP/s`).
  - Hazards: stationary Sea Urchins, patrolling Jellyfish, patrolling Electric Eels, and cyclic Thermal Geysers (warning phase followed by active jet) with knockback and `1.15s` post-hit invulnerability blink.
  - Puzzles & Mechanisms: Pushable Rune Blocks (`_tryPushBlock`), Block Reset Pedestals, Pressure Plates (with snap assist), Rune/Valve Switches (disabling water currents or barriers), directional Water Currents, sliding Vault Doors, and Energy Laser Barriers.
  - Automatic `localStorage` saving (`Storage.saveLevelResult`) for level unlocks, high scores, star ratings, total treasures, and audio settings.

---

## 3. Five-Level Overview

All five levels are defined in `js/levels.js` (`LEVELS[1]`–`LEVELS[5]`) and paired with metadata in `js/namespace.js` (`LEVEL_META`).

| Level | Name | Difficulty | Grid Size | Theme & Lighting | Time Limit | Core Objectives & Mechanics |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Sunken Entrance** | Beginner | `24 × 14` | `shallow` (light rays, turquoise/blue) | None | Collect **3 Golden Keys** (+ optional coins), avoid urchins, refill at 3 `O2` stations, unlock the Ancient Entrance Door, reach exit portal `X`. |
| **2** | **Coral Maze** | Easy | `28 × 16` | `coral` (coral pink & deep blue) | None | Navigate maze corridors, avoid 4 patrolling jellyfish, collect **8 Hidden Coins** (9 on map), refill at 2 `O2` stations, unseal the Coral Gate to exit `X`. |
| **3** | **Forgotten Temple** | Medium | `30 × 18` | `temple` (golden pillars & stone masonry) | **150s** | Push 2 Rune Blocks onto 2 Pressure Plates (with Reset Pedestals) to open inner doors, avoid eel/jellyfish/geyser, collect **4 Ancient Symbols** before timer expires, unlock exit `X`. |
| **4** | **Deep Ocean Vault** | Hard | `34 × 20` | `abyss` (darkness vignette + diver headlamp cone) | **180s** | Increased swim speed (`maxSpeed: 270`, `oxygenDrain: 2.7`), tame strong water currents with **2 Valve Switches**, push block onto plate for conduit door, avoid eels/jellyfish/2 geysers, collect **5 Energy Crystals**, unlock Deep Vault `X`. |
| **5** | **The Lost Treasure** | Final Challenge | `38 × 22` | `royal` (gold & cyan treasure chamber) | None | Explore 3 wings with 2 currents, activate **3 Rune Switches** to drop the laser barrier, solve East Reliquary block-plate puzzle, collect **4 Ancient Artifacts** (`Golden Crown`, `Abyssal Trident`, `Poseidon Compass`, `Star Pearl`) + **2 Vault Keys**, unseal the Legendary Vault, and trigger the **3-second Treasure Chest celebration** (`T`). |

### Level Accessibility Check
- Level 1 is unlocked by default (`unlockedLevel: 1`), and completing Level `N` unlocks Level `N + 1` in `Storage.saveLevelResult` (`js/storage.js`).
- Grid connectivity and placement checks confirm every collectible, `O2` station, switch, pressure plate, push block, door, and exit (`X`/`T`) across all 5 levels is placed on open tiles with unobstructed paths from `S`.

---

## 4. Existing Controls

Implemented in `js/engine.js` (`_bindInputs`, `_updateDiver`) and `js/ui.js`:

- **Keyboard Movement**:
  - `W` / `ArrowUp`: Swim Up
  - `S` / `ArrowDown`: Swim Down
  - `A` / `ArrowLeft`: Swim Left
  - `D` / `ArrowRight`: Swim Right
  - Arrow keys and `Space` prevent default browser scrolling while gameplay is active.
- **Keyboard Shortcuts**:
  - `Escape` or `P`: Toggle Pause modal (also closes Settings modal if open).
  - `R`: Quick-restart the current level (when not paused).
- **Mouse / Touch Controls**:
  - Pointer down & pointer drag on `#game-canvas` sets a world-space waypoint (`pointerTarget`), smoothly swimming the diver toward the cursor/finger when keyboard movement keys are idle; releasing pointer clears `pointerTarget`.
- **Window Focus Safety**:
  - `window` `blur` clears active `keys` state to prevent stuck movement keys when switching windows.

---

## 5. Existing Audio Features

Implemented in `js/audio.js` (`UV.Audio`) using the Web Audio API (no external dependencies):

- **Background Music (8 Looping 16-Step Synth Tracks)**:
  - `menu` — Calm underwater ocean ambience (`360ms` step, sine lead + pads)
  - `level1` — Peaceful underwater exploration (`280ms` step, triangle lead)
  - `level2` — Mysterious coral adventure (`240ms` step, triangle lead)
  - `level3` — Ancient temple mystery (`250ms` step, sine lead)
  - `level4` — Dark & suspenseful abyssal theme (`230ms` step, sawtooth lead, low-pass pad)
  - `level5` — Exciting final adventure (`185ms` step, triangle lead)
  - `victory` — Achievement fanfare loop (`220ms` step)
  - `gameover` — Soft mysterious defeat theme (`380ms` step)
- **Underwater Ambience**:
  - Continuous filtered brown-noise ocean current loop (`_startAmbientOcean`) plus periodic randomized rising bubble pops (`_playAmbientBubble` every `1900ms`).
- **Sound Effects (19 Methods Verified)**:
  - `playClick`, `playSwim` (throttled to `280ms` cooldown), `playCoin`, `playKey`, `playCrystal`, `playSymbol`, `playArtifact`, `playDoorOpen`, `playPuzzleSolve`, `playMechanism`, `playHurt`, `playOxygenRefill`, `playObjective`, `playLevelWin`, `playFail`, `playLevelUnlock`, `playFinalTreasure`, `playGameOver`, plus `_playAmbientBubble`.
- **Volume, Mute & Persistence**:
  - Separate `musicGain` and `sfxGain` buses controlled by `musicVolume` (default `0.65`), `sfxVolume` (default `0.80`), `musicMuted`, and `sfxMuted`, saved automatically in `localStorage` and adjustable at any time from the menu corner button, Main Menu Settings, HUD audio button, or Pause menu.

---

## 6. Potential Issues Discovered

1. **Duplicate IIFE & Missing `rows` Declaration in `js/levels.js` (High-Priority Code Hygiene Issue)**:
   - `js/levels.js` contains **two** complete `(function (UV) { ... })(window.UnderwaterVault);` blocks (`lines 1–476` and `lines 477–952`).
   - In the first block, line `20` is blank where `const rows = cfg.map.length;` was omitted, yet lines `32` and `60` reference `rows`. Currently the second block (`lines 477–952`) overwrites `UV.Levels` with valid code so the game runs without throwing, leaving the first 476 lines as dead/buggy duplicate code.
2. **Unused Audio & Image Assets in `assets/` (10 Unreferenced Files)**:
   - All 7 `.wav` files in `assets/audio/` (`click.wav`, `coin.wav`, `door_open.wav`, `key.wav`, `ocean_ambience.wav`, `puzzle_solve.wav`, `victory.wav`) are never loaded or played because `js/audio.js` generates all audio via Web Audio API oscillators/noise buffers.
   - Three SVG files in `assets/images/` (`artifact-relic.svg`, `coin-treasure.svg`, `crystal-energy.svg`) are not referenced in `index.html`, CSS, or JS (canvas items are drawn via procedural Canvas paths in `js/renderer.js`).
3. **Cumulative `totalTreasures` Counter Inflation (`js/storage.js` line 74)**:
   - `saveLevelResult` adds `treasuresCount` directly onto `this.state.totalTreasures` every time a level is completed, so replaying already-completed levels keeps incrementing `totalTreasures` indefinitely instead of tracking per-level bests or unique treasures.
4. **Unused Settings & State Fields**:
   - `js/storage.js` (`line 21`) stores `particlesQuality: 'high'`, which has no UI toggle and is never read by `entities.js` or `renderer.js`.
   - `js/engine.js` (`line 124`) initializes `templeActivated: false`, which is never referenced again.
5. **Ambient Life Pauses During Final Treasure Celebration (`js/engine.js` lines 182–186)**:
   - During `treasureAnim.active`, `Engine.update` calls `_updateTreasureCelebration(dt)` and returns early, skipping `_updateAmbient(dt)` and `_emitHud()`, so background fish and ambient bubbles briefly freeze for the 3-second chest animation.
6. **Music Sequencer & Ambient Bubble Timers Use `setInterval` (`js/audio.js`)**:
   - `playMusic` (`line 242`) and `_startAmbientOcean` (`line 169`) rely on `window.setInterval`. When a browser tab is backgrounded, timer throttling can cause irregular step timing upon returning, and `bubbleTimerId` has no cleanup/stop method.
   - Additionally, `playSwim()` (`line 310`) exits early if `this.ctx.state !== 'running'`, so the first keyboard movement frame before `AudioContext.resume()` resolves may skip a swim sound.
7. **Responsive Viewport & Canvas Clamping (`js/engine.js`, `css/hud.css`)**:
   - `Engine.resize()` (`lines 34–35`) clamps canvas dimensions to at least `640 × 400`, which can overflow horizontally/vertically on very small windows (`< 640px`).
   - Below `900px` width, `css/hud.css` hides `.hud-hint-bar` and wraps `.hud-top`, which increases HUD height over the top portion of the playfield.
8. **Minor Documentation & Comment Mismatches**:
   - `README.md` (`line 15`) describes Level 2 as having 8 coins, while the map contains 9 coins (8 required to open the Coral Gate).
   - `js/levels.js` (`line 912`) comments `(row 5 cols 17..18)` for `northBarrier`, while the actual `tr(18, 5, 2, 1)` call correctly spans cols `18..19`.
9. **Live Browser End-to-End Verification Status**:
   - Static checks (all 17 HTML references, 57 DOM IDs, 19 `UV.Audio` calls, balanced braces, and level map reachability) all pass with `0` errors, while full interactive browser playthrough verification remains to be run cleanly in a live browser session.

---

## 7. Suggestions for Future Improvements

*(Documented for future commits only — none implemented in this audit.)*

1. **Clean Up `js/levels.js`**: Remove the duplicate first IIFE block (`lines 1–476`) so only the single clean level module remains, and align the `northBarrier` comment.
2. **Integrate or Clean Up Unused Assets**: Either use `artifact-relic.svg`, `coin-treasure.svg`, and `crystal-energy.svg` in the Level Selection / Victory / How-to-Play UI (or as cached canvas sprites), and decide whether to remove unused `.wav` files or offer them as fallback audio.
3. **Fix `totalTreasures` Tracking & Expose `particlesQuality`**: Track best treasures per level in `Storage` (summing per-level bests for `totalTreasures`), and wire `particlesQuality` (`Low` / `High`) into Settings and particle spawning, or remove unused keys (`templeActivated`).
4. **Polish Audio Timing & Lifecycle**: Replace `setInterval` step scheduling in `js/audio.js` with Web Audio lookahead scheduling (`ctx.currentTime`) and pause/resume handling on `document.visibilitychange`.
5. **Keep Ambient Motion Alive During Level 5 Finale**: Run `_updateAmbient(dt)` during `_updateTreasureCelebration(dt)` so fish and ambient bubbles continue drifting while the treasure chest opens.
6. **Add Optional Minimap / Level Unlock Toggle for Testing & Accessibility**: Provide a subtle corner minimap (especially helpful in Level 2's maze and Level 5's 3-wing chamber) and ensure mobile/narrow viewports scale cleanly without `640px` minimum clamping.
