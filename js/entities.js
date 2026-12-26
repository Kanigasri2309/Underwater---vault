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

            // Pick a few decorative seabed flora spots as subtle visual bubble vents in every level
            const seabedVents = [];
            if (decorations && decorations.length) {
                const step = Math.max(1, Math.floor(decorations.length / 4));
                for (let i = Math.floor(step / 2); i < decorations.length && seabedVents.length < 4; i += step) {
                    const dec = decorations[i];
                    if (dec.kind === 'coral' || dec.kind === 'kelp') {
                        seabedVents.push({
                            x: dec.x,
                            y: dec.y - 6,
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
            const fishCount = theme === 'abyss' ? 10 : 18;
            const fishPalette = theme === 'abyss'
                ? ['#38f2ff', '#a78bfa', '#2dd4bf']
                : ['#38f2ff', '#ffd166', '#ff7aa2', '#5eead4', '#fb923c'];
            for (let i = 0; i < fishCount; i++) {
                const dir = Math.random() < 0.5 ? 1 : -1;
                fish.push({
                    x: Math.random() * worldW,
                    y: 70 + Math.random() * (worldH - 140),
                    vx: dir * (22 + Math.random() * 34),
                    size: 7 + Math.random() * 8,
                    color: fishPalette[i % fishPalette.length],
                    phase: Math.random() * Math.PI * 2
                });
            }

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
                lightRays
            };
        }
    };

    UV.Entities = Entities;
})(window.UnderwaterVault);
