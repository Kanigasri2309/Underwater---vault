/**
 * Game entity factories, ambient life, particles, and diver state.
 */
(function (UV) {
    'use strict';

    const Entities = {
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
            return {
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed + (opts.vyBias || 0),
                size: opts.size || (2 + Math.random() * 3.5),
                color: opts.color || UV.COLORS.gold,
                life: opts.life || (0.5 + Math.random() * 0.5),
                maxLife: opts.life || 0.8,
                gravity: opts.gravity !== undefined ? opts.gravity : -15,
                kind: opts.kind || 'spark' // 'spark', 'bubble', 'ring', 'coinBurst'
            };
        },

        spawnPickupParticles(particles, x, y, color, count = 14) {
            particles.push({
                x,
                y,
                vx: 0,
                vy: 0,
                size: 8,
                color,
                life: 0.45,
                maxLife: 0.45,
                gravity: 0,
                kind: 'ring'
            });
            for (let i = 0; i < count; i++) {
                particles.push(this.createParticle(x, y, {
                    color,
                    speed: 45 + Math.random() * 115,
                    life: 0.45 + Math.random() * 0.45,
                    size: 2.2 + Math.random() * 3.2
                }));
            }
        },

        createAmbientScene(worldW, worldH, theme) {
            const bubbles = [];
            const bubbleCount = 65;
            for (let i = 0; i < bubbleCount; i++) {
                bubbles.push({
                    x: Math.random() * worldW,
                    y: Math.random() * worldH,
                    r: 1.6 + Math.random() * 4.4,
                    vy: 16 + Math.random() * 30,
                    wobble: Math.random() * Math.PI * 2,
                    wobbleSpeed: 1.4 + Math.random() * 1.4,
                    wobbleAmp: 3.5 + Math.random() * 4.5,
                    alpha: 0.16 + Math.random() * 0.32
                });
            }

            // Small floating water particles (marine snow / bioluminescent plankton)
            const motes = [];
            const moteCount = 48;
            const motePalette = theme === 'abyss'
                ? ['56, 242, 255', '45, 212, 191', '167, 139, 250']
                : ['56, 242, 255', '0, 212, 200', '126, 249, 255', '255, 209, 102'];
            for (let i = 0; i < moteCount; i++) {
                motes.push({
                    x: Math.random() * worldW,
                    y: Math.random() * worldH,
                    r: 1.0 + Math.random() * 1.8,
                    vx: (Math.random() - 0.5) * 10,
                    vy: -3 - Math.random() * 8,
                    phase: Math.random() * Math.PI * 2,
                    colorRgb: motePalette[i % motePalette.length],
                    alpha: 0.18 + Math.random() * 0.28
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

            return { bubbles, motes, deepGlows, fish, lightRays };
        }
    };

    UV.Entities = Entities;
})(window.UnderwaterVault);
