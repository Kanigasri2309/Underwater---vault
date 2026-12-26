/**
 * Game entity factories, ambient life, particles, and diver state.
 */
(function (UV) {
    'use strict';

    const MAX_PARTICLES = 180;
    const MAX_CLUSTER_BUBBLES = 28;
    const BUBBLE_TINTS = ['cyan', 'turquoise', 'aqua'];

    function pickBubbleSpec(forceTier) {
        const roll = forceTier !== undefined ? forceTier : Math.random();
        if (roll < 0.38) {
            // Micro bubbles: subtle, lingering
            return {
                r: 1.1 + Math.random() * 0.9,
                vy: 12 + Math.random() * 10,
                wobbleSpeed: 1.8 + Math.random() * 1.4,
                wobbleAmp: 2.0 + Math.random() * 2.5,
                alpha: 0.14 + Math.random() * 0.18
            };
        }
        if (roll < 0.74) {
            // Small bubbles
            return {
                r: 2.1 + Math.random() * 1.6,
                vy: 17 + Math.random() * 14,
                wobbleSpeed: 1.5 + Math.random() * 1.2,
                wobbleAmp: 3.2 + Math.random() * 3.8,
                alpha: 0.18 + Math.random() * 0.22
            };
        }
        if (roll < 0.93) {
            // Medium bubbles
            return {
                r: 3.8 + Math.random() * 1.8,
                vy: 23 + Math.random() * 15,
                wobbleSpeed: 1.25 + Math.random() * 1.0,
                wobbleAmp: 4.5 + Math.random() * 4.5,
                alpha: 0.2 + Math.random() * 0.22
            };
        }
        // Occasional large translucent bubbles
        return {
            r: 5.7 + Math.random() * 2.5,
            vy: 28 + Math.random() * 16,
            wobbleSpeed: 1.0 + Math.random() * 0.75,
            wobbleAmp: 5.5 + Math.random() * 5.0,
            alpha: 0.18 + Math.random() * 0.2
        };
    }

    const Entities = {
        MAX_PARTICLES,
        MAX_CLUSTER_BUBBLES,

        createDiver(x, y) {
            return {
                x,
                y,
                vx: 0,
                vy: 0,
                radius: 15,
                facing: 1,         // 1 = right, -1 = left
                facingBlend: 1,    // smooth turn transition -1..1
                angle: 0,          // pitch while swimming up/down
                kickPhase: 0,
                swimIntensity: 0,  // 0 (idle) .. 1 (full swim)
                idleBobPhase: 0,
                suitBreath: 0,
                verticalBias: 0,   // -1 (up) .. +1 (down)
                health: 100,
                maxHealth: 100,
                oxygen: 100,
                maxOxygen: 100,
                invulnTimer: 0,
                swimBubbleTimer: 0,
                idleBubbleTimer: 0.9,
                glowPulse: 0
            };
        },

        createParticle(x, y, opts = {}) {
            const angle = opts.angle !== undefined ? opts.angle : Math.random() * Math.PI * 2;
            const speed = opts.speed !== undefined ? opts.speed : (30 + Math.random() * 90);
            const life = opts.life !== undefined ? opts.life : (0.5 + Math.random() * 0.5);
            return {
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed + (opts.vyBias || 0),
                size: opts.size !== undefined ? opts.size : (2 + Math.random() * 3.5),
                color: opts.color || UV.COLORS.gold,
                life,
                maxLife: life,
                gravity: opts.gravity !== undefined ? opts.gravity : -15,
                drag: opts.drag !== undefined ? opts.drag : 1,
                wobble: opts.wobble !== undefined ? opts.wobble : Math.random() * Math.PI * 2,
                wobbleSpeed: opts.wobbleSpeed !== undefined ? opts.wobbleSpeed : (4 + Math.random() * 3),
                wobbleAmp: opts.wobbleAmp !== undefined ? opts.wobbleAmp : 0,
                tint: opts.tint || BUBBLE_TINTS[Math.floor(Math.random() * BUBBLE_TINTS.length)],
                shape: opts.shape || 'circle',
                alpha: opts.alpha !== undefined ? opts.alpha : 1,
                kind: opts.kind || 'spark' // 'spark', 'bubble', 'ring', 'coinBurst'
            };
        },

        pushParticle(particles, p) {
            if (!particles || !p) return false;
            if (particles.length >= MAX_PARTICLES) {
                // Skip non-essential ambient bubbles when saturated; otherwise evict oldest particle
                if (p.kind === 'bubble' && p.alpha < 0.7) return false;
                particles.shift();
            }
            particles.push(p);
            return true;
        },

        spawnPickupParticles(particles, x, y, color, count = 14, opts = {}) {
            this.pushParticle(particles, {
                x,
                y,
                vx: 0,
                vy: 0,
                size: opts.glowSize || 24,
                color,
                life: 0.36,
                maxLife: 0.36,
                gravity: 0,
                drag: 1,
                alpha: 0.72,
                kind: 'glowFlash'
            });
            this.pushParticle(particles, {
                x,
                y,
                vx: 0,
                vy: 0,
                size: 7,
                color,
                life: 0.48,
                maxLife: 0.48,
                gravity: 0,
                drag: 1,
                alpha: 0.9,
                kind: 'ring'
            });
            for (let i = 0; i < count; i++) {
                const isGlint = opts.sparkle && i % 3 === 0;
                const spread = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
                this.pushParticle(particles, this.createParticle(x, y, {
                    angle: spread,
                    color: isGlint ? '#e0ffff' : color,
                    speed: isGlint ? (32 + Math.random() * 72) : (40 + Math.random() * 98),
                    life: isGlint ? (0.55 + Math.random() * 0.35) : (0.42 + Math.random() * 0.38),
                    size: isGlint ? (2.6 + Math.random() * 2.2) : (1.8 + Math.random() * 2.6),
                    gravity: opts.sparkle ? -22 : -15,
                    drag: 0.16,
                    shape: isGlint ? 'glint' : 'circle',
                    alpha: isGlint ? 0.95 : 0.88
                }));
            }
            const bubbleCount = opts.bubbles || 0;
            for (let b = 0; b < bubbleCount; b++) {
                this.pushParticle(particles, this.createParticle(
                    x + (Math.random() - 0.5) * 18,
                    y + (Math.random() - 0.5) * 14,
                    {
                        kind: 'bubble',
                        angle: -Math.PI / 2 + (Math.random() - 0.5) * 0.9,
                        speed: 18 + Math.random() * 24,
                        size: 1.5 + Math.random() * 2.8,
                        life: 0.85 + Math.random() * 0.65,
                        gravity: -30 - Math.random() * 14,
                        drag: 0.4,
                        wobbleSpeed: 3.4 + Math.random() * 2.6,
                        wobbleAmp: 10 + Math.random() * 12,
                        tint: b % 2 === 0 ? 'cyan' : 'turquoise',
                        alpha: 0.85
                    }
                ));
            }
        },

        createAmbientBubble(worldW, worldH, fromBottom = false) {
            const spec = pickBubbleSpec();
            return {
                x: Math.random() * worldW,
                y: fromBottom ? (worldH + spec.r + Math.random() * 28) : (Math.random() * worldH),
                r: spec.r,
                baseR: spec.r,
                vy: spec.vy,
                wobble: Math.random() * Math.PI * 2,
                wobbleSpeed: spec.wobbleSpeed,
                wobbleAmp: spec.wobbleAmp,
                alpha: spec.alpha,
                tint: BUBBLE_TINTS[Math.floor(Math.random() * BUBBLE_TINTS.length)]
            };
        },

        resetAmbientBubble(bubble, worldW, worldH) {
            const spec = pickBubbleSpec();
            bubble.x = Math.random() * worldW;
            bubble.y = worldH + spec.r + 6 + Math.random() * 24;
            bubble.r = spec.r;
            bubble.baseR = spec.r;
            bubble.vy = spec.vy;
            bubble.wobble = Math.random() * Math.PI * 2;
            bubble.wobbleSpeed = spec.wobbleSpeed;
            bubble.wobbleAmp = spec.wobbleAmp;
            bubble.alpha = spec.alpha;
            bubble.tint = BUBBLE_TINTS[Math.floor(Math.random() * BUBBLE_TINTS.length)];
        },

        spawnBubbleCluster(clusterBubbles, x, y, count) {
            if (!clusterBubbles) return;
            const n = count || (4 + Math.floor(Math.random() * 4));
            if (clusterBubbles.length >= MAX_CLUSTER_BUBBLES) return;
            const allowed = Math.min(n, MAX_CLUSTER_BUBBLES - clusterBubbles.length);
            for (let i = 0; i < allowed; i++) {
                // First bubble in a cluster is slightly larger lead bubble; rest trail behind
                const tier = i === 0 ? 0.88 : (i < 3 ? 0.52 : 0.2);
                const spec = pickBubbleSpec(tier);
                const spreadX = (Math.random() - 0.5) * (10 + i * 3.5);
                const spreadY = i * (5 + Math.random() * 5);
                clusterBubbles.push({
                    x: x + spreadX,
                    y: y + spreadY,
                    r: spec.r,
                    baseR: spec.r,
                    vy: spec.vy * (0.95 + Math.random() * 0.18),
                    vx: (Math.random() - 0.5) * 6,
                    wobble: Math.random() * Math.PI * 2,
                    wobbleSpeed: spec.wobbleSpeed * 1.15,
                    wobbleAmp: spec.wobbleAmp * 0.9,
                    alpha: Math.min(0.46, spec.alpha * 1.15),
                    tint: i % 2 === 0 ? 'cyan' : 'turquoise',
                    life: 5.5 + Math.random() * 3.5,
                    maxLife: 9.0
                });
            }
        },

        createAmbientScene(worldW, worldH, theme, decorations) {
            const bubbles = [];
            const bubbleCount = Math.min(82, Math.max(58, Math.round(worldW / 20)));
            for (let i = 0; i < bubbleCount; i++) {
                bubbles.push(this.createAmbientBubble(worldW, worldH, false));
            }

            // Pick decorative coral & sea plant spots as subtle visual bubble vents in every level
            const seabedVents = [];
            if (decorations && decorations.length) {
                const step = Math.max(1, Math.floor(decorations.length / 6));
                for (let i = Math.floor(step / 2); i < decorations.length && seabedVents.length < 6; i += step) {
                    const dec = decorations[i];
                    if (dec.kind === 'coral' || dec.kind === 'kelp' ||
                        dec.kind === 'branchingCoral' || dec.kind === 'fanCoral' ||
                        dec.kind === 'tubeCoral' || dec.kind === 'softCoral' ||
                        dec.kind === 'tallSeaweed') {
                        seabedVents.push({
                            x: dec.x,
                            y: dec.y - 8,
                            timer: 0.4 + Math.random() * 1.4
                        });
                    }
                }
            }
            if (seabedVents.length === 0) {
                const fallbackCount = 3;
                for (let i = 0; i < fallbackCount; i++) {
                    seabedVents.push({
                        x: (worldW / (fallbackCount + 1)) * (i + 1),
                        y: worldH - UV.TILE_SIZE - 6,
                        timer: 0.6 + Math.random() * 1.4
                    });
                }
            }

            // Occasional rising bubble clusters (pre-seed 2 gentle clusters so visible immediately)
            const clusterBubbles = [];
            for (let i = 0; i < Math.min(2, seabedVents.length); i++) {
                const v = seabedVents[i];
                this.spawnBubbleCluster(clusterBubbles, v.x, v.y - 40 - Math.random() * (worldH * 0.45), 5);
            }

            // Small subtle glowing water particles (marine snow / bioluminescent plankton)
            const motes = [];
            const moteCount = Math.min(64, Math.max(46, Math.round(worldW / 26)));
            const motePalette = theme === 'abyss'
                ? ['56, 242, 255', '45, 212, 191', '126, 249, 255', '167, 139, 250']
                : ['56, 242, 255', '0, 212, 200', '126, 249, 255', '255, 209, 102'];
            for (let i = 0; i < moteCount; i++) {
                const r = 0.9 + Math.random() * 1.9;
                motes.push({
                    x: Math.random() * worldW,
                    y: Math.random() * worldH,
                    r,
                    glowR: r * (2.6 + Math.random() * 1.4),
                    vx: (Math.random() - 0.5) * 9,
                    vy: -2.5 - Math.random() * 7.5,
                    phase: Math.random() * Math.PI * 2,
                    twinkleSpeed: 1.6 + Math.random() * 1.6,
                    colorRgb: motePalette[i % motePalette.length],
                    alpha: theme === 'abyss' ? (0.2 + Math.random() * 0.28) : (0.16 + Math.random() * 0.26)
                });
            }

            // Gentle deep-ocean background glow pockets
            const deepGlows = [];
            const glowCount = 7;
            for (let i = 0; i < glowCount; i++) {
                deepGlows.push({
                    x: (worldW / glowCount) * (i + 0.5) + (Math.random() - 0.5) * 90,
                    y: 90 + Math.random() * Math.max(120, worldH - 180),
                    radius: 130 + Math.random() * 110,
                    phase: Math.random() * Math.PI * 2,
                    colorRgb: i % 2 === 0 ? '0, 212, 200' : '56, 242, 255',
                    alpha: theme === 'abyss' ? 0.055 : 0.085
                });
            }

            const fish = [];
            const schools = [];
            const creatures = [];
            const safeW = Math.max(240, worldW - 140);
            const safeH = Math.max(160, worldH - 180);
            const randX = (pad = 70) => pad + Math.random() * Math.max(80, worldW - pad * 2);
            const randY = (pad = 84) => pad + Math.random() * Math.max(80, worldH - pad * 2);

            const makeFish = (opts) => {
                const dir = opts.dir !== undefined ? opts.dir : (Math.random() < 0.5 ? 1 : -1);
                const depth = opts.depth !== undefined ? opts.depth : (0.68 + Math.random() * 0.32);
                const speed = opts.speed * (0.78 + depth * 0.28);
                const y = opts.y !== undefined ? opts.y : randY();
                return {
                    kind: opts.kind, // 'tropical' | 'reef' | 'school' | 'deepfish'
                    x: opts.x !== undefined ? opts.x : randX(),
                    y,
                    baseY: y,
                    vx: dir * speed,
                    vy: 0,
                    baseSpeed: speed,
                    size: opts.size * (0.82 + depth * 0.22),
                    color: opts.color,
                    accentColor: opts.accentColor || '#e0f7ff',
                    finColor: opts.finColor || opts.accentColor || opts.color,
                    phase: Math.random() * Math.PI * 2,
                    wagSpeed: opts.wagSpeed || (7 + Math.random() * 3.5),
                    bobAmp: opts.bobAmp !== undefined ? opts.bobAmp : (6 + Math.random() * 10),
                    bobFreq: opts.bobFreq || (0.8 + Math.random() * 0.65),
                    depth,
                    facing: dir,
                    facingBlend: dir,
                    pitch: 0,
                    dartBoost: 1,
                    turnCooldown: 5 + Math.random() * 9,
                    schoolId: opts.schoolId !== undefined ? opts.schoolId : -1,
                    offsetX: opts.offsetX || 0,
                    offsetY: opts.offsetY || 0
                };
            };

            const addSchool = (count, palette, sizeRange, speedRange, yRatio, depth) => {
                const id = schools.length;
                const dir = Math.random() < 0.5 ? 1 : -1;
                const baseY = 95 + safeH * (yRatio !== undefined ? yRatio : (0.2 + Math.random() * 0.6));
                const speed = speedRange[0] + Math.random() * (speedRange[1] - speedRange[0]);
                schools.push({
                    id,
                    x: randX(110),
                    y: baseY,
                    baseY,
                    vx: dir * speed,
                    speed,
                    facing: dir,
                    bobAmp: 18 + Math.random() * 16,
                    bobFreq: 0.45 + Math.random() * 0.25,
                    phase: Math.random() * Math.PI * 2,
                    turnCooldown: 7 + Math.random() * 8
                });
                const offsets = [
                    [0, 0], [-18, -11], [-19, 12], [-36, -6], [-38, 10], [-52, 2]
                ];
                for (let i = 0; i < count; i++) {
                    const off = offsets[i % offsets.length];
                    const pal = palette[i % palette.length];
                    fish.push(makeFish({
                        kind: 'school',
                        schoolId: id,
                        offsetX: off[0] + (Math.random() - 0.5) * 6,
                        offsetY: off[1] + (Math.random() - 0.5) * 5,
                        x: schools[id].x + off[0] * dir,
                        y: baseY + off[1],
                        dir,
                        speed,
                        size: sizeRange[0] + Math.random() * (sizeRange[1] - sizeRange[0]),
                        color: pal[0],
                        accentColor: pal[1],
                        finColor: pal[2],
                        wagSpeed: 10.5 + Math.random() * 2.5,
                        bobAmp: 3 + Math.random() * 3,
                        bobFreq: 1.9 + Math.random() * 0.6,
                        depth
                    }));
                }
            };

            const addCreature = (opts) => {
                const dir = opts.dir !== undefined ? opts.dir : (Math.random() < 0.5 ? 1 : -1);
                const y = opts.y !== undefined ? opts.y : randY(110);
                creatures.push({
                    kind: opts.kind, // 'jelly' | 'turtle' | 'manta'
                    x: opts.x !== undefined ? opts.x : randX(110),
                    y,
                    baseY: y,
                    minX: opts.minX !== undefined ? opts.minX : 85,
                    maxX: opts.maxX !== undefined ? opts.maxX : Math.max(160, worldW - 85),
                    vx: dir * (opts.speed || 16),
                    vy: 0,
                    baseSpeed: opts.speed || 16,
                    size: opts.size || 20,
                    color: opts.color,
                    accentColor: opts.accentColor,
                    glowRgb: opts.glowRgb || '103, 232, 249',
                    phase: Math.random() * Math.PI * 2,
                    bobAmp: opts.bobAmp || 22,
                    bobFreq: opts.bobFreq || 0.75,
                    pulseSpeed: opts.pulseSpeed || 2.2,
                    depth: opts.depth !== undefined ? opts.depth : 0.72,
                    facing: dir,
                    facingBlend: dir,
                    pitch: 0
                });
            };

            if (theme === 'shallow') {
                // Level 1 – Sunken Entrance: Small tropical fish, blue & yellow reef fish, 1 school, 1 peaceful sea turtle
                const tropColors = [
                    ['#fb923c', '#fef3c7', '#fdba74'],
                    ['#2dd4bf', '#ccfbf1', '#5eead4'],
                    ['#38bdf8', '#e0f2fe', '#7dd3fc'],
                    ['#f472b6', '#fce7f3', '#f9a8d4']
                ];
                const reefColors = [
                    ['#2563eb', '#facc15', '#fde047'],
                    ['#0284c7', '#ffd166', '#fef08a']
                ];
                for (let i = 0; i < 6; i++) {
                    const p = tropColors[i % tropColors.length];
                    fish.push(makeFish({
                        kind: 'tropical',
                        speed: 24 + Math.random() * 18,
                        size: 9 + Math.random() * 4.5,
                        color: p[0], accentColor: p[1], finColor: p[2]
                    }));
                }
                for (let i = 0; i < 5; i++) {
                    const p = reefColors[i % reefColors.length];
                    fish.push(makeFish({
                        kind: 'reef',
                        speed: 26 + Math.random() * 16,
                        size: 10 + Math.random() * 3.5,
                        color: p[0], accentColor: p[1], finColor: p[2]
                    }));
                }
                addSchool(5, [['#67e8f9', '#e0f7ff', '#a5f3fc'], ['#5eead4', '#f0fdfa', '#99f6e4']], [5.5, 7], [36, 46], 0.42, 0.72);
                addCreature({
                    kind: 'turtle',
                    size: 20,
                    speed: 17,
                    color: '#0f766e',
                    accentColor: '#5eead4',
                    bobAmp: 16,
                    bobFreq: 0.42,
                    y: 120 + safeH * 0.56,
                    depth: 0.78
                });
            } else if (theme === 'coral') {
                // Level 2 – Coral Maze: Colorful fish groups & small reef creatures
                addSchool(5, [['#38f2ff', '#e0ffff', '#7ef9ff'], ['#22d3ee', '#cffafe', '#67e8f9']], [5.5, 7], [38, 48], 0.28, 0.72);
                addSchool(5, [['#fbbf24', '#fef9c3', '#fde68a'], ['#fb923c', '#ffedd5', '#fdba74']], [5.2, 6.8], [34, 44], 0.68, 0.68);
                const reefPal = [
                    ['#2563eb', '#ffd166', '#fde047'],
                    ['#0ea5e9', '#fde047', '#fef08a'],
                    ['#fb7185', '#ffe4e6', '#fda4af'],
                    ['#14b8a6', '#ccfbf1', '#5eead4']
                ];
                for (let i = 0; i < 8; i++) {
                    const p = reefPal[i % reefPal.length];
                    fish.push(makeFish({
                        kind: i % 2 === 0 ? 'reef' : 'tropical',
                        speed: 24 + Math.random() * 18,
                        size: 8.5 + Math.random() * 4,
                        color: p[0], accentColor: p[1], finColor: p[2]
                    }));
                }
                addCreature({
                    kind: 'turtle',
                    size: 18,
                    speed: 15,
                    color: '#115e59',
                    accentColor: '#99f6e4',
                    bobAmp: 14,
                    bobFreq: 0.38,
                    y: 110 + safeH * 0.45,
                    depth: 0.7
                });
            } else if (theme === 'temple') {
                // Level 3 – Forgotten Temple: Subtle temple fish & occasional floating peaceful moon jellyfish
                const templePal = [
                    ['#38bdf8', '#bae6fd', '#7dd3fc'],
                    ['#2dd4bf', '#fef3c7', '#5eead4'],
                    ['#d4a373', '#fef3c7', '#fde68a']
                ];
                for (let i = 0; i < 6; i++) {
                    const p = templePal[i % templePal.length];
                    fish.push(makeFish({
                        kind: 'tropical',
                        speed: 18 + Math.random() * 12,
                        size: 8.5 + Math.random() * 3.5,
                        color: p[0], accentColor: p[1], finColor: p[2],
                        depth: 0.62 + Math.random() * 0.28
                    }));
                }
                addSchool(4, [['#7dd3fc', '#f0f9ff', '#bae6fd']], [5.2, 6.5], [30, 38], 0.35, 0.64);
                for (let i = 0; i < 3; i++) {
                    addCreature({
                        kind: 'jelly',
                        x: (worldW / 4) * (i + 1) + (Math.random() - 0.5) * 80,
                        y: 140 + (i % 2) * (safeH * 0.42),
                        size: 11 + Math.random() * 3.5,
                        speed: 4 + Math.random() * 3.5,
                        color: i % 2 === 0 ? '#67e8f9' : '#93c5fd',
                        accentColor: '#e0f2fe',
                        glowRgb: i % 2 === 0 ? '103, 232, 249' : '147, 197, 253',
                        bobAmp: 22 + Math.random() * 12,
                        bobFreq: 0.65 + Math.random() * 0.3,
                        pulseSpeed: 1.9 + Math.random() * 0.6,
                        depth: 0.62 + (i % 2) * 0.14
                    });
                }
            } else if (theme === 'abyss') {
                // Level 4 – Deep Ocean Vault: Rare deep-sea bioluminescent fish & softly glowing peaceful jellyfish
                const deepPal = [
                    ['#164e63', '#38f2ff', '#22d3ee'],
                    ['#1e3a5f', '#5eead4', '#2dd4bf'],
                    ['#312e81', '#a5b4fc', '#818cf8']
                ];
                for (let i = 0; i < 7; i++) {
                    const p = deepPal[i % deepPal.length];
                    fish.push(makeFish({
                        kind: 'deepfish',
                        speed: 17 + Math.random() * 14,
                        size: 9 + Math.random() * 4.5,
                        color: p[0], accentColor: p[1], finColor: p[2],
                        bobAmp: 10 + Math.random() * 10,
                        depth: 0.68 + Math.random() * 0.28
                    }));
                }
                for (let i = 0; i < 4; i++) {
                    addCreature({
                        kind: 'jelly',
                        x: (worldW / 5) * (i + 1) + (Math.random() - 0.5) * 90,
                        y: 120 + (i % 3) * (safeH * 0.32),
                        size: 11.5 + Math.random() * 4,
                        speed: 3.5 + Math.random() * 3.5,
                        color: i % 2 === 0 ? '#22d3ee' : '#818cf8',
                        accentColor: '#cffafe',
                        glowRgb: i % 2 === 0 ? '56, 242, 255' : '165, 180, 252',
                        bobAmp: 26 + Math.random() * 14,
                        bobFreq: 0.58 + Math.random() * 0.3,
                        pulseSpeed: 1.7 + Math.random() * 0.55,
                        depth: 0.7 + (i % 2) * 0.16
                    });
                }
            } else {
                // Level 5 – The Lost Treasure: Tropical fish, blue/yellow reef fish, graceful school, sea turtle & elegant manta rays
                const royalTrop = [
                    ['#38f2ff', '#fef08a', '#7ef9ff'],
                    ['#fb923c', '#fef3c7', '#fdba74'],
                    ['#f472b6', '#fce7f3', '#f9a8d4'],
                    ['#2dd4bf', '#ccfbf1', '#5eead4']
                ];
                const royalReef = [
                    ['#2563eb', '#ffd166', '#fde047'],
                    ['#0284c7', '#facc15', '#fef08a']
                ];
                for (let i = 0; i < 7; i++) {
                    const p = royalTrop[i % royalTrop.length];
                    fish.push(makeFish({
                        kind: 'tropical',
                        speed: 25 + Math.random() * 18,
                        size: 9.5 + Math.random() * 4.5,
                        color: p[0], accentColor: p[1], finColor: p[2]
                    }));
                }
                for (let i = 0; i < 4; i++) {
                    const p = royalReef[i % royalReef.length];
                    fish.push(makeFish({
                        kind: 'reef',
                        speed: 27 + Math.random() * 16,
                        size: 10.5 + Math.random() * 3.5,
                        color: p[0], accentColor: p[1], finColor: p[2]
                    }));
                }
                addSchool(5, [['#5eead4', '#fef9c3', '#99f6e4'], ['#38f2ff', '#e0ffff', '#7ef9ff']], [5.6, 7.2], [38, 48], 0.34, 0.74);
                // 2 elegant gliding manta rays in open royal chamber lanes
                addCreature({
                    kind: 'manta',
                    x: worldW * 0.35,
                    y: worldH * 0.68,
                    size: 28,
                    speed: 28,
                    dir: 1,
                    color: '#1e3a5f',
                    accentColor: '#7ef9ff',
                    glowRgb: '56, 242, 255',
                    bobAmp: 26,
                    bobFreq: 0.42,
                    pulseSpeed: 1.8,
                    depth: 0.8
                });
                addCreature({
                    kind: 'manta',
                    x: worldW * 0.68,
                    y: worldH * 0.32,
                    size: 24,
                    speed: 24,
                    dir: -1,
                    color: '#172554',
                    accentColor: '#5eead4',
                    glowRgb: '94, 234, 212',
                    bobAmp: 22,
                    bobFreq: 0.36,
                    pulseSpeed: 1.65,
                    depth: 0.66
                });
                addCreature({
                    kind: 'turtle',
                    size: 19,
                    speed: 16,
                    color: '#0f766e',
                    accentColor: '#fde68a',
                    bobAmp: 15,
                    bobFreq: 0.4,
                    y: worldH * 0.56,
                    depth: 0.68
                });
            }

            // Hard safety cap for performance across ordinary laptops
            if (fish.length > 32) fish.length = 32;
            if (creatures.length > 10) creatures.length = 10;

            const lightRays = [];
            const rayCount = theme === 'abyss' ? 4 : 6;
            for (let i = 0; i < rayCount; i++) {
                lightRays.push({
                    x: (worldW / rayCount) * i + Math.random() * 110,
                    width: 65 + Math.random() * 90,
                    skew: 0.16 + Math.random() * 0.14,
                    phase: Math.random() * Math.PI * 2,
                    alpha: theme === 'abyss' ? 0.025 : (theme === 'temple' ? 0.055 : 0.085)
                });
            }

            return {
                bubbles,
                clusterBubbles,
                clusterTimer: 2.2 + Math.random() * 1.8,
                seabedVents,
                motes,
                deepGlows,
                fish,
                schools,
                creatures,
                lightRays
            };
        }
    };

    UV.Entities = Entities;
})(window.UnderwaterVault);
