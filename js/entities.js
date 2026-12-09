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
                facing: 1,       // 1 = right, -1 = left
                angle: 0,        // subtle pitch while swimming
                kickPhase: 0,
                health: 100,
                maxHealth: 100,
                oxygen: 100,
                maxOxygen: 100,
                invulnTimer: 0,
                swimBubbleTimer: 0,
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
            const bubbleCount = 55;
            for (let i = 0; i < bubbleCount; i++) {
                bubbles.push({
                    x: Math.random() * worldW,
                    y: Math.random() * worldH,
                    r: 1.8 + Math.random() * 4.5,
                    vy: 18 + Math.random() * 32,
                    wobble: Math.random() * Math.PI * 2,
                    alpha: 0.18 + Math.random() * 0.35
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
            if (theme !== 'abyss') {
                for (let i = 0; i < 6; i++) {
                    lightRays.push({
                        x: (worldW / 6) * i + Math.random() * 120,
                        width: 70 + Math.random() * 90,
                        skew: 0.18 + Math.random() * 0.14,
                        phase: Math.random() * Math.PI * 2,
                        alpha: theme === 'temple' ? 0.055 : 0.085
                    });
                }
            }

            return { bubbles, fish, lightRays };
        }
    };

    UV.Entities = Entities;
})(window.UnderwaterVault);
