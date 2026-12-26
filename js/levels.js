/**
 * Handcrafted level definitions for all 5 levels of UNDERWATER VAULT.
 * Each level returns a complete world definition with tilemap, collectibles,
 * puzzles, currents, hazards, oxygen stations, doors, and decorations.
 */
(function (UV) {
    'use strict';

    const T = UV.TILE_SIZE;

    function tc(col, row) {
        return { x: col * T + T / 2, y: row * T + T / 2 };
    }

    function tr(col, row, wCols = 1, hRows = 1) {
        return { x: col * T, y: row * T, w: wCols * T, h: hRows * T };
    }

    function parseLevel(id, cfg) {
        const rows = cfg.map.length;
        const cols = cfg.map[0].length;
        const grid = cfg.map.map(r => r.split(''));

        let spawn = tc(1, 1);
        let exitPortal = null;
        let treasureChest = null;
        const collectibles = [];
        const oxygenStations = [];
        const hazards = [];
        const decorations = [];

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const ch = grid[r][c];
                const pos = tc(c, r);

                if (ch === 'S') {
                    spawn = pos;
                } else if (ch === 'O') {
                    oxygenStations.push({ x: pos.x, y: pos.y });
                } else if (ch === 'c') {
                    collectibles.push({ type: 'coin', x: pos.x, y: pos.y });
                } else if (ch === 'k') {
                    collectibles.push({ type: 'key', x: pos.x, y: pos.y });
                } else if (ch === 'y') {
                    collectibles.push({ type: 'symbol', x: pos.x, y: pos.y });
                } else if (ch === 'e') {
                    collectibles.push({ type: 'crystal', x: pos.x, y: pos.y });
                } else if (ch === 'a') {
                    collectibles.push({ type: 'artifact', x: pos.x, y: pos.y });
                } else if (ch === 'u') {
                    hazards.push({ type: 'urchin', x: pos.x, y: pos.y, radius: 15, damage: cfg.urchinDamage || 18 });
                } else if (ch === 'X') {
                    exitPortal = pos;
                } else if (ch === 'T') {
                    treasureChest = pos;
                }
            }
        }

        // Helper to avoid placing tall/dense vegetation over interactive objects
        const interactiveZones = [];
        const addZone = (x, y, pad) => interactiveZones.push({ x, y, pad });
        addZone(spawn.x, spawn.y, T * 0.9);
        if (exitPortal) addZone(exitPortal.x, exitPortal.y, T * 1.1);
        if (treasureChest) addZone(treasureChest.x, treasureChest.y, T * 1.2);
        oxygenStations.forEach(o => addZone(o.x, o.y, T * 0.9));
        collectibles.forEach(it => addZone(it.x, it.y, T * 0.75));
        hazards.forEach(h => addZone(h.x, h.y, T * 0.8));
        (cfg.extraHazards || []).forEach(h => addZone(h.x, h.y, T * 0.8));
        (cfg.pushBlocks || []).forEach(b => addZone(b.x, b.y, T * 0.9));
        (cfg.pressurePlates || []).forEach(p => addZone(p.x, p.y, T * 0.9));
        (cfg.switches || []).forEach(sw => addZone(sw.x, sw.y, T * 0.9));
        (cfg.resetPedestals || []).forEach(rp => addZone(rp.x, rp.y, T * 0.9));
        (cfg.doors || []).forEach(d => addZone(d.x + d.w * 0.5, d.y + d.h * 0.5, Math.max(d.w, d.h) * 0.65 + 16));
        (cfg.currents || []).forEach(cu => addZone(cu.x + cu.w * 0.5, cu.y + cu.h * 0.5, Math.max(cu.w, cu.h) * 0.5));

        function isClearForFlora(wx, wy) {
            for (let i = 0; i < interactiveZones.length; i++) {
                const z = interactiveZones[i];
                if (Math.abs(wx - z.x) < z.pad && Math.abs(wy - z.y) < z.pad) {
                    return false;
                }
            }
            return true;
        }

        const THEME_PALETTES = {
            shallow: {
                corals: ['#00d4c8', '#ff6b8b', '#fb923c', '#38f2ff', '#a78bfa'],
                plants: ['#10b981', '#2dd4bf', '#34d399', '#06b6d4'],
                glow: false
            },
            coral: {
                corals: ['#ff6b8b', '#00d4c8', '#c084fc', '#fb923c', '#38bdf8'],
                plants: ['#2dd4bf', '#10b981', '#38f2ff', '#a78bfa'],
                glow: false
            },
            temple: {
                corals: ['#2dd4bf', '#f59e0b', '#a78bfa', '#ff6b8b', '#38bdf8'],
                plants: ['#059669', '#10b981', '#0d9488', '#34d399'],
                glow: false
            },
            abyss: {
                corals: ['#38f2ff', '#a78bfa', '#14b8a6', '#38bdf8', '#f472b6'],
                plants: ['#0d9488', '#14b8a6', '#0ea5e9', '#6366f1'],
                glow: true
            },
            royal: {
                corals: ['#00d4c8', '#ff6b8b', '#a78bfa', '#fb923c', '#38f2ff'],
                plants: ['#10b981', '#2dd4bf', '#34d399', '#38bdf8'],
                glow: true
            }
        };
        const floraPal = THEME_PALETTES[cfg.theme] || THEME_PALETTES.shallow;

        // Auto-place level-specific corals, swaying sea plants, and hanging vines
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const ch = grid[r][c];
                if (ch === '#') continue;

                const hash = (r * 73 + c * 37 + id * 19) % 100;
                const hash2 = (r * 29 + c * 53 + id * 11) % 100;
                const coralColor = floraPal.corals[(r + c * 3 + id) % floraPal.corals.length];
                const accentColor = floraPal.corals[(r * 2 + c + id + 2) % floraPal.corals.length];
                const plantColor = floraPal.plants[(r * 3 + c + id) % floraPal.plants.length];
                const phase = (r * 0.73 + c * 1.17) % (Math.PI * 2);

                // Floor decorations (directly above solid wall tiles)
                if (r + 1 < rows && grid[r + 1][c] === '#') {
                    const fx = c * T + 12 + (hash % 24);
                    const fy = (r + 1) * T;
                    const clear = ch === '.' && isClearForFlora(c * T + T * 0.5, r * T + T * 0.5);

                    if (!clear) continue;

                    if (cfg.theme === 'shallow') {
                        // Level 1 – Sunken Entrance: Beautiful coral formations and small sea grass
                        if (hash < 18) {
                            decorations.push({ kind: 'seaGrass', x: fx, y: fy, height: 22 + (hash % 12), blades: 4 + (hash2 % 3), phase, color: plantColor, glow: false });
                        } else if (hash < 34) {
                            const coralKind = hash2 < 40 ? 'branchingCoral' : (hash2 < 75 ? 'fanCoral' : 'reefCluster');
                            decorations.push({ kind: coralKind, x: c * T + 24, y: fy, scale: 0.85 + (hash2 % 30) / 100, phase, color: coralColor, accentColor, glow: false });
                        } else if (hash < 44) {
                            decorations.push({ kind: 'smallFlora', x: fx, y: fy, phase, color: plantColor, accentColor: coralColor, glow: false });
                        } else if (hash < 50) {
                            decorations.push({ kind: 'tallSeaweed', x: fx, y: fy, height: 34 + (hash2 % 14), phase, color: plantColor, glow: false });
                        }
                    } else if (cfg.theme === 'coral') {
                        // Level 2 – Coral Maze: Dense colourful coral formations and tall sea plants
                        if (hash < 34) {
                            const coralKinds = ['branchingCoral', 'fanCoral', 'tubeCoral', 'softCoral', 'reefCluster'];
                            const coralKind = coralKinds[hash2 % coralKinds.length];
                            decorations.push({ kind: coralKind, x: c * T + 16 + (hash % 16), y: fy, scale: 0.9 + (hash2 % 32) / 100, phase, color: coralColor, accentColor, glow: false });
                        } else if (hash < 54) {
                            const plantKind = hash2 < 55 ? 'tallSeaweed' : (hash2 < 85 ? 'seaGrass' : 'floatingPlant');
                            decorations.push({ kind: plantKind, x: fx, y: fy, height: 34 + (hash2 % 20), blades: 5, phase, color: plantColor, accentColor: coralColor, glow: false });
                        } else if (hash < 64) {
                            decorations.push({ kind: 'smallFlora', x: fx, y: fy, phase, color: plantColor, accentColor: coralColor, glow: false });
                        }
                    } else if (cfg.theme === 'temple') {
                        // Level 3 – Forgotten Temple: Ancient temple vegetation with subtle seaweed and overgrown coral
                        if (hash < 12) {
                            decorations.push({ kind: 'pillar', x: c * T + 24, y: fy });
                        } else if (hash < 28) {
                            const plantKind = hash2 < 55 ? 'tallSeaweed' : 'seaGrass';
                            decorations.push({ kind: plantKind, x: fx, y: fy, height: 30 + (hash2 % 16), blades: 4, phase, color: plantColor, glow: false });
                        } else if (hash < 44) {
                            const coralKind = hash2 < 50 ? 'softCoral' : (hash2 < 80 ? 'reefCluster' : 'branchingCoral');
                            decorations.push({ kind: coralKind, x: c * T + 24, y: fy, scale: 0.85 + (hash2 % 25) / 100, phase, color: coralColor, accentColor, glow: false });
                        } else if (hash < 52) {
                            decorations.push({ kind: 'smallFlora', x: fx, y: fy, phase, color: plantColor, accentColor: coralColor, glow: false });
                        }
                    } else if (cfg.theme === 'abyss') {
                        // Level 4 – Deep Ocean Vault: Dark deep-sea vegetation with subtle glowing details
                        if (hash < 24) {
                            const coralKind = hash2 < 45 ? 'tubeCoral' : (hash2 < 80 ? 'softCoral' : 'fanCoral');
                            decorations.push({ kind: coralKind, x: c * T + 24, y: fy, scale: 0.85 + (hash2 % 25) / 100, phase, color: coralColor, accentColor, glow: true });
                        } else if (hash < 40) {
                            const plantKind = hash2 < 55 ? 'tallSeaweed' : 'floatingPlant';
                            decorations.push({ kind: plantKind, x: fx, y: fy, height: 32 + (hash2 % 18), blades: 4, phase, color: plantColor, accentColor: coralColor, glow: true });
                        } else if (hash < 50) {
                            decorations.push({ kind: 'smallFlora', x: fx, y: fy, phase, color: plantColor, accentColor: coralColor, glow: true });
                        }
                    } else if (cfg.theme === 'royal') {
                        // Level 5 – The Lost Treasure: Beautiful colourful coral formations and elegant aquatic plants
                        if (hash < 28) {
                            const coralKinds = ['branchingCoral', 'fanCoral', 'tubeCoral', 'softCoral', 'reefCluster'];
                            const coralKind = coralKinds[hash2 % coralKinds.length];
                            decorations.push({ kind: coralKind, x: c * T + 24, y: fy, scale: 0.9 + (hash2 % 28) / 100, phase, color: coralColor, accentColor, glow: true });
                        } else if (hash < 48) {
                            const plantKind = hash2 < 40 ? 'floatingPlant' : (hash2 < 75 ? 'tallSeaweed' : 'seaGrass');
                            decorations.push({ kind: plantKind, x: fx, y: fy, height: 34 + (hash2 % 18), blades: 5, phase, color: plantColor, accentColor: coralColor, glow: true });
                        } else if (hash < 58) {
                            decorations.push({ kind: 'smallFlora', x: fx, y: fy, phase, color: plantColor, accentColor: coralColor, glow: true });
                        }
                    }
                }

                // Ceiling decorations: decorative underwater vines hanging from overhangs
                if (r - 1 >= 0 && grid[r - 1][c] === '#' && (r + 1 >= rows || grid[r + 1][c] !== '#')) {
                    const clearTop = ch === '.' && isClearForFlora(c * T + T * 0.5, r * T + T * 0.5);
                    const vineChance = (cfg.theme === 'temple' || cfg.theme === 'royal') ? 16 : (cfg.theme === 'coral' || cfg.theme === 'abyss' ? 12 : 7);
                    if (clearTop && hash < vineChance) {
                        decorations.push({
                            kind: 'vine',
                            x: c * T + 14 + (hash2 % 20),
                            y: r * T,
                            height: 22 + (hash2 % 18),
                            phase,
                            color: plantColor,
                            accentColor: coralColor,
                            glow: floraPal.glow
                        });
                    }
                }
            }
        }

        // Label artifacts in Level 5
        if (cfg.artifactLabels) {
            let aIdx = 0;
            collectibles.forEach(it => {
                if (it.type === 'artifact') {
                    it.label = cfg.artifactLabels[aIdx % cfg.artifactLabels.length];
                    aIdx++;
                }
            });
        }

        return {
            id,
            name: UV.LEVEL_META[id - 1].name,
            difficulty: UV.LEVEL_META[id - 1].difficulty,
            theme: cfg.theme,
            cols,
            rows,
            worldW: cols * T,
            worldH: rows * T,
            grid,
            spawn,
            exitPortal,
            treasureChest,
            collectibles,
            oxygenStations,
            hazards: hazards.concat(cfg.extraHazards || []),
            doors: cfg.doors || [],
            pushBlocks: cfg.pushBlocks || [],
            pressurePlates: cfg.pressurePlates || [],
            switches: cfg.switches || [],
            resetPedestals: cfg.resetPedestals || [],
            currents: cfg.currents || [],
            decorations,
            timeLimit: cfg.timeLimit || null,
            oxygenDrain: cfg.oxygenDrain || 2.0,
            swimAccel: cfg.swimAccel || 860,
            maxSpeed: cfg.maxSpeed || 245,
            objectives: cfg.objectives,
            hints: cfg.hints || []
        };
    }

    const LEVELS = {
        // ============================================================
        // LEVEL 1: SUNKEN ENTRANCE (Beginner)
        // ============================================================
        1: () => parseLevel(1, {
            theme: 'shallow',
            oxygenDrain: 1.6,
            urchinDamage: 15,
            objectives: { key: 3, door: true },
            hints: [
                'Use WASD, Arrow Keys, or click/drag to swim.',
                'Refill oxygen at glowing cyan O2 Stations.',
                'Collect 3 Golden Keys to open the Ancient Door.'
            ],
            map: [
                '########################',
                '#S..c......#..k..c...O.#',
                '#......##..#.....##....#',
                '#..O...#...#..u..#.....#',
                '####.###.........###.###',
                '#k.....c....u......c...#',
                '#..u......####.........#',
                '#.........#..#....u....#',
                '#....c....#..#.........#',
                '###.###...####...#######',
                '#..k..#..........#..c..#',
                '#.....#...O............#',
                '#..c.............#..X..#',
                '########################'
            ],
            doors: [
                Object.assign(tr(17, 11, 1, 1), {
                    id: 'exit1',
                    isExitDoor: true,
                    color: '#ffd166',
                    openText: 'Ancient Entrance Unsealed!',
                    requires: { keys: 3 }
                })
            ]
        }),

        // ============================================================
        // LEVEL 2: CORAL MAZE (Easy)
        // ============================================================
        2: () => parseLevel(2, {
            theme: 'coral',
            oxygenDrain: 1.9,
            urchinDamage: 18,
            objectives: { coin: 8, door: true },
            hints: [
                'Explore the Coral Maze and collect 8 Hidden Coins.',
                'Avoid patrolling Jellyfish and spiky Urchins.'
            ],
            map: [
                '############################',
                '#S...c..#.....c....#...c...#',
                '###.###.#.#######..#.###.#.#',
                '#...#...#.#..O..#..#...#.#.#',
                '#.###.###.#.###.#.####.#.#.#',
                '#c..#.....#...#.#....#.#c..#',
                '###.#.#######.#.####.#.###.#',
                '#...#...c.....#....#.#.....#',
                '#.#####.##########.#.#####.#',
                '#.....#..........#.#.....#.#',
                '#.###.####.#####.#.#####.#.#',
                '#...#....#.#c..#.#.....#...#',
                '#c..####.#.#.###.#####.###.#',
                '#...#..O.#.#.........#...#.#',
                '#........#.....c.........X.#',
                '############################'
            ],
            doors: [
                Object.assign(tr(21, 14, 1, 1), {
                    id: 'exit2',
                    isExitDoor: true,
                    color: '#ff6b8b',
                    openText: 'Coral Gate Unsealed!',
                    requires: { coins: 8 }
                })
            ],
            extraHazards: [
                { type: 'jellyfish', x: tc(6, 5).x, y: tc(6, 5).y, originX: tc(6, 5).x, originY: tc(6, 5).y, axis: 'x', range: 48, speed: 1.5, radius: 14, damage: 20 },
                { type: 'jellyfish', x: tc(13, 9).x, y: tc(13, 9).y, originX: tc(13, 9).x, originY: tc(13, 9).y, axis: 'x', range: 95, speed: 1.6, radius: 14, damage: 20 },
                { type: 'jellyfish', x: tc(24, 9).x, y: tc(24, 9).y, originX: tc(24, 9).x, originY: tc(24, 9).y, axis: 'y', range: 70, speed: 1.4, radius: 14, damage: 20 },
                { type: 'jellyfish', x: tc(16, 14).x, y: tc(16, 14).y, originX: tc(16, 14).x, originY: tc(16, 14).y, axis: 'x', range: 70, speed: 1.7, radius: 14, damage: 20 }
            ]
        }),

        // ============================================================
        // LEVEL 3: FORGOTTEN TEMPLE (Medium)
        // ============================================================
        3: () => parseLevel(3, {
            theme: 'temple',
            timeLimit: 150,
            oxygenDrain: 2.2,
            urchinDamage: 20,
            objectives: { symbol: 4, puzzle: 2, door: true },
            hints: [
                'Push stone rune blocks onto glowing Pressure Plates.',
                'Collect 4 Ancient Symbols before the timer expires!'
            ],
            map: [
                '##############################',
                '#S..c.......#.......#...y..c.#',
                '#...........#................#',
                '#..y...##........O..#.########',
                '#......##...#.......#........#',
                '####..#######.......####.#####',
                '#...........#................#',
                '#...........#..###..#........#',
                '#...O.......#..#y#..#.....O..#',
                '#...........#..#.#..#........#',
                '####.#####..#.......####..####',
                '#........#..#................#',
                '#..c.....#..........#....y...#',
                '#........#..######..#........#',
                '#..u........#..c.#..##########',
                '#...........#....#......#....#',
                '#......O.........#..c.....X..#',
                '##############################'
            ],
            pushBlocks: [
                { id: 'b1', x: tc(4, 7).x, y: tc(4, 7).y, size: 34 },
                { id: 'b2', x: tc(23, 7).x, y: tc(23, 7).y, size: 34 }
            ],
            pressurePlates: [
                { id: 'p1', x: tc(8, 7).x, y: tc(8, 7).y, requiresBlock: true },
                { id: 'p2', x: tc(26, 7).x, y: tc(26, 7).y, requiresBlock: true }
            ],
            resetPedestals: [
                { x: tc(2, 9).x, y: tc(2, 9).y, blockIds: ['b1'] },
                { x: tc(22, 9).x, y: tc(22, 9).y, blockIds: ['b2'] }
            ],
            doors: [
                // North-East chamber door opened by Plate 1
                Object.assign(tr(20, 2, 1, 1), {
                    id: 'templeDoor1',
                    color: '#34d399',
                    openText: 'North Sanctuary Opened!',
                    requires: { plateIds: ['p1'] }
                }),
                // Center symbol chamber door opened by Plate 2
                Object.assign(tr(16, 9, 1, 1), {
                    id: 'templeDoor2',
                    color: '#34d399',
                    openText: 'Inner Shrine Opened!',
                    requires: { plateIds: ['p2'] }
                }),
                // Final Hidden Temple Chamber Door opened by 4 Ancient Symbols
                Object.assign(tr(24, 16, 1, 1), {
                    id: 'exit3',
                    isExitDoor: true,
                    color: '#ffd166',
                    openText: 'Temple Vault Unsealed!',
                    requires: { symbols: 4 }
                })
            ],
            extraHazards: [
                { type: 'eel', x: tc(15, 5).x, y: tc(15, 5).y, originX: tc(15, 5).x, originY: tc(15, 5).y, axis: 'x', range: 70, speed: 2.0, radius: 15, damage: 22 },
                { type: 'jellyfish', x: tc(5, 13).x, y: tc(5, 13).y, originX: tc(5, 13).x, originY: tc(5, 13).y, axis: 'x', range: 60, speed: 1.8, radius: 14, damage: 20 },
                { type: 'geyser', x: tc(15, 12).x, y: tc(15, 12).y, jetHeight: 68, offset: 0.4, damage: 22 }
            ]
        }),

        // ============================================================
        // LEVEL 4: DEEP OCEAN VAULT (Hard)
        // ============================================================
        4: () => parseLevel(4, {
            theme: 'abyss',
            timeLimit: 180,
            oxygenDrain: 2.7,
            swimAccel: 940,
            maxSpeed: 270,
            urchinDamage: 22,
            objectives: { crystal: 5, mechanism: 2, door: true },
            hints: [
                'Use your headlamp in the dark abyss.',
                'Flip Valve Switches to tame strong currents.',
                'Collect 5 Energy Crystals & open the Deep Vault.'
            ],
            map: [
                '##################################',
                '#S..c.......#.......#.......e...O#',
                '#...........#.......#............#',
                '#..#####....#..e....#....#####...#',
                '#...........#.......#............#',
                '###..########..###..#######..#####',
                '#...........#.......#............#',
                '#..e....O...#.......#..O.........#',
                '#...........#.......#............#',
                '######..#####..###..#####..#######',
                '#...........#.......#............#',
                '#...........#...e................#',
                '#...#####...#.......#....#####...#',
                '#...........#.......#............#',
                '###..########..###..#######..#####',
                '#..O........#.......#............#',
                '#......c....#.......#.....e......#',
                '#...........#.......#........#####',
                '#.................c...........X..#',
                '##################################'
            ],
            currents: [
                { id: 'cur1', x: 3 * T, y: 2 * T, w: 6 * T, h: 2 * T, dx: -1, dy: 0, force: 520 },
                { id: 'cur2', x: 14 * T, y: 7 * T, w: 5 * T, h: 2 * T, dx: 0, dy: 1, force: 440 },
                { id: 'cur3', x: 23 * T, y: 6 * T, w: 7 * T, h: 2 * T, dx: -1, dy: 0, force: 560 }
            ],
            switches: [
                { id: 'sw1', x: tc(9, 4).x, y: tc(9, 4).y, disablesCurrentId: 'cur1', label: 'West Valve' },
                { id: 'sw2', x: tc(24, 4).x, y: tc(24, 4).y, disablesCurrentId: 'cur3', label: 'East Valve' }
            ],
            pushBlocks: [
                { id: 'vb1', x: tc(5, 11).x, y: tc(5, 11).y, size: 34 }
            ],
            pressurePlates: [
                { id: 'vp1', x: tc(9, 11).x, y: tc(9, 11).y, requiresBlock: true }
            ],
            resetPedestals: [
                { x: tc(2, 13).x, y: tc(2, 13).y, blockIds: ['vb1'] }
            ],
            doors: [
                Object.assign(tr(20, 11, 1, 1), {
                    id: 'vaultMid',
                    color: '#38f2ff',
                    openText: 'Vault Conduit Open!',
                    requires: { plateIds: ['vp1'] }
                }),
                Object.assign(tr(29, 18, 1, 1), {
                    id: 'exit4',
                    isExitDoor: true,
                    color: '#38f2ff',
                    openText: 'Deep Ocean Vault Unsealed!',
                    requires: { crystals: 5, switchIds: ['sw1', 'sw2'] }
                })
            ],
            extraHazards: [
                { type: 'eel', x: tc(16, 4).x, y: tc(16, 4).y, originX: tc(16, 4).x, originY: tc(16, 4).y, axis: 'x', range: 65, speed: 2.4, radius: 15, damage: 24 },
                { type: 'eel', x: tc(27, 11).x, y: tc(27, 11).y, originX: tc(27, 11).x, originY: tc(27, 11).y, axis: 'x', range: 90, speed: 2.5, radius: 15, damage: 24 },
                { type: 'jellyfish', x: tc(16, 16).x, y: tc(16, 16).y, originX: tc(16, 16).x, originY: tc(16, 16).y, axis: 'y', range: 70, speed: 2.0, radius: 14, damage: 22 },
                { type: 'geyser', x: tc(7, 18).x, y: tc(7, 18).y, jetHeight: 76, offset: 0.2, damage: 24 },
                { type: 'geyser', x: tc(24, 18).x, y: tc(24, 18).y, jetHeight: 76, offset: 1.9, damage: 24 }
            ]
        }),

        // ============================================================
        // LEVEL 5: THE LOST TREASURE (Final Challenge)
        // ============================================================
        5: () => parseLevel(5, {
            theme: 'royal',
            oxygenDrain: 2.5,
            swimAccel: 930,
            maxSpeed: 265,
            urchinDamage: 22,
            objectives: { artifact: 4, key: 2, puzzle: 4, door: true },
            artifactLabels: ['Golden Crown', 'Abyssal Trident', 'Poseidon Compass', 'Star Pearl'],
            hints: [
                'Explore all 3 wings to claim 4 Ancient Artifacts & 2 Vault Keys.',
                'Activate 3 Rune Switches in the North Sanctuary to drop the laser barrier.',
                'Unlock the Central Legendary Vault to claim the Lost Treasure!'
            ],
            map: [
                '######################################',
                '#a....c....#..............#....c....a#',
                '#..........#..............#..........#',
                '#...O......#....######....#......O...#',
                '#..........#....#a..a#....#..........#',
                '####..######....##..##....######..####',
                '#....................................#',
                '#..k.......#..............#.......k..#',
                '#..........################..........#',
                '#..........#..............#..........#',
                '#..........#......T.......#..........#',
                '#.....O....#..............#....O.....#',
                '#..........######....######..........#',
                '#..........#..............#..........#',
                '####..######......S.......######..####',
                '#..........#..............#..........#',
                '#..........#..............#..........#',
                '#...u......#..............#......u...#',
                '#..........#..c........c..#..........#',
                '#..c.......#..............#.......c..#',
                '#.................O..................#',
                '######################################'
            ],
            currents: [
                { id: 'c5w', x: 2 * T, y: 15 * T, w: 6 * T, h: 2 * T, dx: 0, dy: 1, force: 420 },
                { id: 'c5e', x: 30 * T, y: 15 * T, w: 6 * T, h: 2 * T, dx: 0, dy: -1, force: 420 }
            ],
            switches: [
                { id: 'rs1', x: tc(13, 2).x, y: tc(13, 2).y, label: 'Sun Rune' },
                { id: 'rs2', x: tc(19, 1).x, y: tc(19, 1).y, label: 'Tide Rune' },
                { id: 'rs3', x: tc(24, 2).x, y: tc(24, 2).y, label: 'Star Rune' }
            ],
            pushBlocks: [
                { id: 'rb1', x: tc(31, 7).x, y: tc(31, 7).y, size: 34 }
            ],
            pressurePlates: [
                { id: 'rp1', x: tc(28, 7).x, y: tc(28, 7).y, requiresBlock: true }
            ],
            resetPedestals: [
                { x: tc(34, 7).x, y: tc(34, 7).y, blockIds: ['rb1'] }
            ],
            doors: [
                // Laser barrier protecting the 2 North Sanctuary artifacts (row 5 cols 17..18)
                Object.assign(tr(18, 5, 2, 1), {
                    id: 'northBarrier',
                    kind: 'barrier',
                    color: '#ff4d6d',
                    openText: 'Rune Barrier Disabled!',
                    requires: { switchIds: ['rs1', 'rs2', 'rs3'] }
                }),
                // East Reliquary door (row 5 cols 32..33) opened by East Pressure Plate
                Object.assign(tr(32, 5, 2, 1), {
                    id: 'eastVaultDoor',
                    color: '#34d399',
                    openText: 'East Reliquary Open!',
                    requires: { plateIds: ['rp1'] }
                }),
                // Central Legendary Vault Door (row 12 cols 15..22 — let's put solid walls on 15..17 & 20..22 or cover 15..22? Wait: map row 12 is `#..........####........####..........#` -> cols 15..22 are open `.`! Let's make the vault door span cols 17..20 or narrow the opening in map!)
                Object.assign(tr(17, 12, 4, 1), {
                    id: 'legendaryVault',
                    isExitDoor: true,
                    color: '#ffd166',
                    openText: 'LEGENDARY VAULT UNLOCKED!',
                    requires: { artifacts: 4, keys: 2 }
                })
            ],
            extraHazards: [
                { type: 'jellyfish', x: tc(5, 10).x, y: tc(5, 10).y, originX: tc(5, 10).x, originY: tc(5, 10).y, axis: 'x', range: 65, speed: 1.9, radius: 14, damage: 22 },
                { type: 'eel', x: tc(19, 7).x, y: tc(19, 7).y, originX: tc(19, 7).x, originY: tc(19, 7).y, axis: 'x', range: 110, speed: 2.3, radius: 15, damage: 24 },
                { type: 'eel', x: tc(32, 11).x, y: tc(32, 11).y, originX: tc(32, 11).x, originY: tc(32, 11).y, axis: 'x', range: 70, speed: 2.2, radius: 15, damage: 24 },
                { type: 'geyser', x: tc(14, 20).x, y: tc(14, 20).y, jetHeight: 74, offset: 0.3, damage: 22 },
                { type: 'geyser', x: tc(23, 20).x, y: tc(23, 20).y, jetHeight: 74, offset: 1.8, damage: 22 }
            ]
        })
    };

    UV.Levels = {
        build(levelId) {
            const builder = LEVELS[levelId] || LEVELS[1];
            return builder();
        }
    };
})(window.UnderwaterVault);
