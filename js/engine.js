/**
 * Core gameplay engine: loop, physics, collision, puzzles, currents, oxygen/health,
 * controls (WASD, Arrows, Mouse/Touch), and level completion / failure handling.
 */
(function (UV) {
    'use strict';

    const T = UV.TILE_SIZE;

    const Engine = {
        canvas: null,
        ctx: null,
        state: null,
        running: false,
        paused: false,
        rafId: null,
        lastTs: 0,
        keys: {},
        pointerDown: false,
        inputsBound: false,
        callbacks: {},

        init(canvas, callbacks) {
            this.canvas = canvas;
            this.ctx = canvas.getContext('2d');
            this.callbacks = callbacks || {};
            this._bindInputs();
            this.resize();
            window.addEventListener('resize', () => this.resize());
        },

        resize() {
            if (!this.canvas) return;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const rect = this.canvas.parentElement.getBoundingClientRect();
            const w = Math.max(320, Math.floor(rect.width));
            const h = Math.max(240, Math.floor(rect.height));
            this.canvas.width = w * dpr;
            this.canvas.height = h * dpr;
            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            this.viewW = w;
            this.viewH = h;
        },

        _bindInputs() {
            if (this.inputsBound) return;
            this.inputsBound = true;

            window.addEventListener('keydown', (e) => {
                const code = e.code;
                if (this.running && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
                    e.preventDefault();
                }
                if (e.repeat) return;

                this.keys[code] = true;
                if (this.running) {
                    if (code === 'Escape' || code === 'KeyP') {
                        if (this.callbacks.onTogglePause) this.callbacks.onTogglePause();
                    } else if (code === 'KeyR' && !this.paused) {
                        if (this.callbacks.onQuickRestart) this.callbacks.onQuickRestart();
                    }
                }
            });

            window.addEventListener('keyup', (e) => {
                this.keys[e.code] = false;
            });

            window.addEventListener('blur', () => {
                this.keys = {};
                this.pointerDown = false;
                if (this.state) this.state.pointerTarget.active = false;
            });

            // Mouse / Touch swim toward pointer
            const setPointer = (clientX, clientY) => {
                if (!this.state || !this.running || this.paused) return;
                const rect = this.canvas.getBoundingClientRect();
                const sx = clientX - rect.left;
                const sy = clientY - rect.top;
                this.state.pointerTarget = {
                    active: true,
                    x: sx + this.state.camera.x,
                    y: sy + this.state.camera.y
                };
            };

            this.canvas.addEventListener('pointerdown', (e) => {
                UV.Audio.unlock();
                this.pointerDown = true;
                setPointer(e.clientX, e.clientY);
            });
            this.canvas.addEventListener('pointermove', (e) => {
                if (this.pointerDown) setPointer(e.clientX, e.clientY);
            });
            window.addEventListener('pointerup', () => {
                this.pointerDown = false;
                if (this.state) this.state.pointerTarget.active = false;
            });
            window.addEventListener('pointercancel', () => {
                this.pointerDown = false;
                if (this.state) this.state.pointerTarget.active = false;
            });
        },

        startLevel(levelId) {
            const level = UV.Levels.build(levelId);
            const diver = UV.Entities.createDiver(level.spawn.x, level.spawn.y);
            const ambient = UV.Entities.createAmbientScene(level.worldW, level.worldH, level.theme, level.decorations);

            this.state = {
                level,
                diver,
                ambient,
                camera: { x: 0, y: 0 },
                time: 0,
                elapsed: 0,
                timeRemaining: level.timeLimit || null,
                score: 0,
                treasuresCollected: 0,
                counts: { keys: 0, coins: 0, symbols: 0, crystals: 0, artifacts: 0 },
                doors: level.doors.map(d => Object.assign({}, d, {
                    openProgress: 0,
                    isOpen: false,
                    mechAngle: 0,
                    mechSpeed: 0.42,
                    lockBumpTimer: 0,
                    lockFeedbackCooldown: 0,
                    nearLocked: false,
                    openGlowTimer: 0,
                    seamSparkTimer: 0,
                    ambientParticleTimer: 0.25 + Math.random() * 0.45
                })),
                collectibles: level.collectibles.map(c => Object.assign({}, c, { collected: false })),
                hazards: level.hazards.map(h => Object.assign({}, h)),
                oxygenStations: level.oxygenStations.map(o => Object.assign({}, o, { activeRefill: false, refillPulse: 0 })),
                pushBlocks: level.pushBlocks.map(b => Object.assign({}, b, { startX: b.x, startY: b.y, onPlate: false })),
                pressurePlates: level.pressurePlates.map(p => Object.assign({}, p, { activated: false })),
                switches: level.switches.map(s => Object.assign({}, s, { activated: false })),
                resetPedestals: (level.resetPedestals || []).map(r => Object.assign({}, r)),
                currents: level.currents.map(c => Object.assign({}, c, { disabled: false })),
                decorations: level.decorations,
                exitPortal: level.exitPortal,
                treasureChest: level.treasureChest || null,
                exitUnlocked: false,
                templeActivated: false,
                particles: [],
                floatingTexts: [],
                pointerTarget: { active: false, x: 0, y: 0 },
                treasureAnim: { active: false, elapsed: 0, finished: false },
                finished: false,
                objectiveToastFlags: {}
            };

            this._centerCamera(true);
            this.keys = {};
            this.pointerDown = false;
            this.paused = false;
            this.running = true;
            this.lastTs = performance.now();
            if (this.canvas && this.canvas.parentElement) {
                this.canvas.parentElement.classList.remove('is-paused');
            }

            UV.Audio.playMusic(UV.LEVEL_META[levelId - 1].musicTrack);
            this._emitHud();

            if (this.rafId) cancelAnimationFrame(this.rafId);
            const loop = (ts) => {
                if (!this.running) return;
                const rawDt = Math.max(0.001, (ts - this.lastTs) / 1000);
                const dt = Math.min(0.04, rawDt);
                this.lastTs = ts;
                if (!this.paused) {
                    // Sub-step large frame deltas so movement stays identical across 60Hz/120Hz/144Hz laptops
                    if (dt > 0.022) {
                        this.update(dt * 0.5);
                        if (this.running && !this.paused) this.update(dt * 0.5);
                    } else {
                        this.update(dt);
                    }
                }
                this.resizeIfNeeded();
                UV.Renderer.render(this.ctx, this.state, this.viewW, this.viewH);
                this.rafId = requestAnimationFrame(loop);
            };
            this.rafId = requestAnimationFrame(loop);
        },

        resizeIfNeeded() {
            const rect = this.canvas.parentElement.getBoundingClientRect();
            if (Math.abs(rect.width - this.viewW) > 2 || Math.abs(rect.height - this.viewH) > 2) {
                this.resize();
            }
        },

        stop() {
            this.running = false;
            this.paused = false;
            this.keys = {};
            this.pointerDown = false;
            if (this.canvas && this.canvas.parentElement) {
                this.canvas.parentElement.classList.remove('is-paused');
            }
            if (this.state) this.state.pointerTarget.active = false;
            if (this.rafId) {
                cancelAnimationFrame(this.rafId);
                this.rafId = null;
            }
        },

        setPaused(val) {
            this.paused = !!val;
            if (this.canvas && this.canvas.parentElement) {
                this.canvas.parentElement.classList.toggle('is-paused', this.paused);
            }
            if (this.paused) {
                this.keys = {};
                this.pointerDown = false;
                if (this.state) this.state.pointerTarget.active = false;
            } else {
                this.lastTs = performance.now();
            }
        },

        update(dt) {
            const s = this.state;
            if (!s) return;
            s.time += dt;

            if (s.treasureAnim.active) {
                this._updateTreasureCelebration(dt);
                return;
            }
            if (s.finished) return;

            s.elapsed += dt;
            if (s.timeRemaining !== null) {
                s.timeRemaining -= dt;
                if (s.timeRemaining <= 0) {
                    s.timeRemaining = 0;
                    this._triggerGameOver('Time Expired! The temple sealed shut.');
                    return;
                }
            }

            this._updateDiver(dt);
            this._updatePushBlocksAndPlates(dt);
            this._updateSwitchesAndDoors(dt);
            this._updateCollectibles();
            this._updateOxygen(dt);
            this._updateHazards(dt);
            this._updateAmbient(dt);
            this._updateParticles(dt);
            this._checkExit();
            this._centerCamera(false, dt);
            this._emitHud();
        },

        _updateDiver(dt) {
            const s = this.state;
            const d = s.diver;
            if (d.invulnTimer > 0) d.invulnTimer = Math.max(0, d.invulnTimer - dt);

            let ax = 0;
            let ay = 0;
            if (this.keys['KeyA'] || this.keys['ArrowLeft']) ax -= 1;
            if (this.keys['KeyD'] || this.keys['ArrowRight']) ax += 1;
            if (this.keys['KeyW'] || this.keys['ArrowUp']) ay -= 1;
            if (this.keys['KeyS'] || this.keys['ArrowDown']) ay += 1;

            // Pointer swim if keyboard idle
            if (ax === 0 && ay === 0 && s.pointerTarget.active) {
                const dx = s.pointerTarget.x - d.x;
                const dy = s.pointerTarget.y - d.y;
                const dist = Math.hypot(dx, dy);
                if (dist > 14) {
                    ax = dx / dist;
                    ay = dy / dist;
                } else {
                    s.pointerTarget.active = false;
                }
            }

            const mag = Math.hypot(ax, ay);
            if (mag > 1) {
                ax /= mag;
                ay /= mag;
            }

            // Smooth directional input ramping for fluid starts, turns, and stops
            const rampRate = mag > 0.1 ? 18 : 14;
            const rampAlpha = Math.min(1, dt * rampRate);
            d.inputX = (d.inputX || 0) + (ax - (d.inputX || 0)) * rampAlpha;
            d.inputY = (d.inputY || 0) + (ay - (d.inputY || 0)) * rampAlpha;
            if (Math.abs(d.inputX) < 0.01 && ax === 0) d.inputX = 0;
            if (Math.abs(d.inputY) < 0.01 && ay === 0) d.inputY = 0;

            const accel = s.level.swimAccel || 860;
            // Subtle counter-thrust responsiveness when reversing direction against momentum
            const revX = (d.inputX * d.vx < -15) ? 1.28 : 1;
            const revY = (d.inputY * d.vy < -15) ? 1.28 : 1;
            d.vx += d.inputX * accel * revX * dt;
            d.vy += d.inputY * accel * revY * dt;

            // Water currents force
            for (let i = 0; i < s.currents.length; i++) {
                const c = s.currents[i];
                if (c.disabled) continue;
                if (d.x >= c.x && d.x <= c.x + c.w && d.y >= c.y && d.y <= c.y + c.h) {
                    d.vx += c.dx * c.force * dt;
                    d.vy += c.dy * c.force * dt;
                }
            }

            // Smooth water drag (slightly stronger gentle settle when input is idle)
            const dragBase = mag > 0.1 ? 0.036 : 0.018;
            const drag = Math.pow(dragBase, dt);
            d.vx *= drag;
            d.vy *= drag;
            if (mag === 0 && Math.abs(d.vx) < 1.5) d.vx = 0;
            if (mag === 0 && Math.abs(d.vy) < 1.5) d.vy = 0;

            // Clamp max speed
            const maxSpd = s.level.maxSpeed || 245;
            const spd = Math.hypot(d.vx, d.vy);
            if (spd > maxSpd) {
                d.vx = (d.vx / spd) * maxSpd;
                d.vy = (d.vy / spd) * maxSpd;
            }

            // Smooth animation state transitions (visual only; physics/collision untouched)
            const targetIntensity = Math.min(1, spd / (maxSpd * 0.72));
            d.swimIntensity += (targetIntensity - d.swimIntensity) * Math.min(1, dt * 9);
            d.idleBobPhase += dt * 2.2;
            d.suitBreath += dt * (2.6 + d.swimIntensity * 3.4);

            if (mag > 0.1) {
                UV.Audio.playSwim();
                if (Math.abs(ax) > 0.12) d.facing = ax >= 0 ? 1 : -1;
            }
            d.kickPhase += dt * (3.2 + d.swimIntensity * 11.2);
            d.facingBlend += (d.facing - d.facingBlend) * Math.min(1, dt * 14);

            // Smooth pitch for upward, downward, and horizontal swimming
            const vRatio = Math.max(-1, Math.min(1, d.vy / (maxSpd * 0.7)));
            d.verticalBias += (vRatio - d.verticalBias) * Math.min(1, dt * 9);
            const targetAngle = mag > 0.1 || spd > 22
                ? Math.max(-0.68, Math.min(0.68, d.vy * 0.0028))
                : 0;
            d.angle += (targetAngle - d.angle) * Math.min(1, dt * 10);

            // Emit small bubbles around the diver while swimming (and occasional idle breath bubble)
            d.swimBubbleTimer -= dt;
            d.idleBubbleTimer = (d.idleBubbleTimer || 0) - dt;
            if (spd > 32 && d.swimBubbleTimer <= 0) {
                d.swimBubbleTimer = Math.max(0.08, 0.19 - d.swimIntensity * 0.09);
                const dirSign = d.facing >= 0 ? 1 : -1;
                // Flipper wake bubble
                UV.Entities.pushParticle(s.particles, UV.Entities.createParticle(
                    d.x - dirSign * (13 + Math.random() * 6),
                    d.y + 1 + (Math.random() - 0.5) * 8,
                    {
                        kind: 'bubble',
                        speed: 12 + Math.random() * 14,
                        angle: -Math.PI / 2 - dirSign * (0.25 + Math.random() * 0.45),
                        size: 1.3 + Math.random() * 2.1,
                        life: 0.8 + Math.random() * 0.55,
                        gravity: -30 - Math.random() * 14,
                        drag: 0.42,
                        wobbleSpeed: 3.6 + Math.random() * 2.4,
                        wobbleAmp: 9 + Math.random() * 10,
                        tint: Math.random() < 0.55 ? 'cyan' : 'turquoise',
                        alpha: 0.72
                    }
                ));
                // Occasional tiny regulator bubble near helmet during brisk swimming
                if (d.swimIntensity > 0.35 && Math.random() < 0.45) {
                    UV.Entities.pushParticle(s.particles, UV.Entities.createParticle(
                        d.x + dirSign * 6 + (Math.random() - 0.5) * 4,
                        d.y - 8 + (Math.random() - 0.5) * 3,
                        {
                            kind: 'bubble',
                            speed: 10 + Math.random() * 10,
                            angle: -Math.PI / 2 + (Math.random() - 0.5) * 0.45,
                            size: 1.1 + Math.random() * 1.4,
                            life: 0.7 + Math.random() * 0.45,
                            gravity: -28,
                            drag: 0.5,
                            wobbleSpeed: 4.0 + Math.random() * 2.0,
                            wobbleAmp: 7 + Math.random() * 7,
                            tint: 'aqua',
                            alpha: 0.65
                        }
                    ));
                }
            } else if (spd <= 32 && d.idleBubbleTimer <= 0) {
                d.idleBubbleTimer = 1.15 + Math.random() * 0.85;
                const dirSign = d.facing >= 0 ? 1 : -1;
                UV.Entities.pushParticle(s.particles, UV.Entities.createParticle(
                    d.x + dirSign * 6 + (Math.random() - 0.5) * 3,
                    d.y - 10,
                    {
                        kind: 'bubble',
                        speed: 9 + Math.random() * 6,
                        angle: -Math.PI / 2 + (Math.random() - 0.5) * 0.3,
                        size: 1.3 + Math.random() * 1.5,
                        life: 0.85 + Math.random() * 0.45,
                        gravity: -26,
                        drag: 0.55,
                        wobbleSpeed: 3.2 + Math.random() * 1.8,
                        wobbleAmp: 7 + Math.random() * 6,
                        tint: 'cyan',
                        alpha: 0.62
                    }
                ));
            }

            // Move & collide axis by axis (with gentle corner-slide assist in narrow corridors)
            const nextX = d.x + d.vx * dt;
            if (!this._collidesSolid(nextX, d.y, d.radius)) {
                d.x = nextX;
            } else {
                const pushedX = this._tryPushBlock(nextX, d.y, d.vx * dt, 0);
                if (!pushedX && Math.abs(ax) > 0.25 && Math.abs(ay) < 0.25) {
                    this._nudgeAroundCorner(nextX, d.y, d.radius, 'y', dt);
                }
                d.vx *= pushedX ? 0.55 : 0;
            }

            const nextY = d.y + d.vy * dt;
            if (!this._collidesSolid(d.x, nextY, d.radius)) {
                d.y = nextY;
            } else {
                const pushedY = this._tryPushBlock(d.x, nextY, 0, d.vy * dt);
                if (!pushedY && Math.abs(ay) > 0.25 && Math.abs(ax) < 0.25) {
                    this._nudgeAroundCorner(d.x, nextY, d.radius, 'x', dt);
                }
                d.vy *= pushedY ? 0.55 : 0;
            }

            // Keep inside world bounds
            d.x = Math.max(T + d.radius, Math.min(s.level.worldW - T - d.radius, d.x));
            d.y = Math.max(T + d.radius, Math.min(s.level.worldH - T - d.radius, d.y));
        },

        _nudgeAroundCorner(testX, testY, radius, slideAxis, dt) {
            const d = this.state.diver;
            const probe = 10;
            const step = Math.min(3.5, 130 * dt);
            if (slideAxis === 'y') {
                const upFree = !this._collidesSolid(testX, d.y - probe, radius);
                const downFree = !this._collidesSolid(testX, d.y + probe, radius);
                if (upFree && !downFree && !this._collidesSolid(d.x, d.y - step, radius)) {
                    d.y -= step;
                } else if (downFree && !upFree && !this._collidesSolid(d.x, d.y + step, radius)) {
                    d.y += step;
                }
            } else {
                const leftFree = !this._collidesSolid(d.x - probe, testY, radius);
                const rightFree = !this._collidesSolid(d.x + probe, testY, radius);
                if (leftFree && !rightFree && !this._collidesSolid(d.x - step, d.y, radius)) {
                    d.x -= step;
                } else if (rightFree && !leftFree && !this._collidesSolid(d.x + step, d.y, radius)) {
                    d.x += step;
                }
            }
        },

        _collidesSolid(cx, cy, radius, ignoreBlockIdx = -1) {
            const s = this.state;
            const grid = s.level.grid;
            const minC = Math.floor((cx - radius) / T);
            const maxC = Math.floor((cx + radius) / T);
            const minR = Math.floor((cy - radius) / T);
            const maxR = Math.floor((cy + radius) / T);

            for (let r = minR; r <= maxR; r++) {
                for (let c = minC; c <= maxC; c++) {
                    if (r < 0 || r >= s.level.rows || c < 0 || c >= s.level.cols) return true;
                    if (grid[r][c] === '#') {
                        if (this._circleRect(cx, cy, radius, c * T, r * T, T, T)) return true;
                    }
                }
            }

            // Closed doors
            for (let i = 0; i < s.doors.length; i++) {
                const door = s.doors[i];
                if (door.isOpen && door.openProgress > 0.7) continue;
                if (this._circleRect(cx, cy, radius, door.x, door.y, door.w, door.h)) return true;
            }

            // Push blocks
            for (let i = 0; i < s.pushBlocks.length; i++) {
                if (i === ignoreBlockIdx) continue;
                const b = s.pushBlocks[i];
                const half = b.size / 2;
                if (this._circleRect(cx, cy, radius, b.x - half, b.y - half, b.size, b.size)) return true;
            }

            return false;
        },

        _tryPushBlock(targetX, targetY, dx, dy) {
            const s = this.state;
            const d = s.diver;
            for (let i = 0; i < s.pushBlocks.length; i++) {
                const b = s.pushBlocks[i];
                const half = b.size / 2;
                if (this._circleRect(targetX, targetY, d.radius + 2, b.x - half, b.y - half, b.size, b.size)) {
                    const pushStepX = dx !== 0 ? Math.sign(dx) * Math.max(1.8, Math.min(Math.abs(dx) * 1.8, 3.6)) : 0;
                    const pushStepY = dy !== 0 ? Math.sign(dy) * Math.max(1.8, Math.min(Math.abs(dy) * 1.8, 3.6)) : 0;
                    const bx = b.x + pushStepX;
                    const by = b.y + pushStepY;
                    if (!this._collidesSolid(bx, by, half - 2, i)) {
                        b.x = bx;
                        b.y = by;
                        UV.Audio.playMechanism();
                        return true;
                    }
                }
            }
            return false;
        },

        _updatePushBlocksAndPlates() {
            const s = this.state;
            for (let i = 0; i < s.pushBlocks.length; i++) {
                s.pushBlocks[i].onPlate = false;
            }

            for (let pIdx = 0; pIdx < s.pressurePlates.length; pIdx++) {
                const plate = s.pressurePlates[pIdx];
                const prev = plate.activated;
                let active = false;

                // Check push blocks on plate (with gentle snap assist)
                for (let bIdx = 0; bIdx < s.pushBlocks.length; bIdx++) {
                    const b = s.pushBlocks[bIdx];
                    const dist = Math.hypot(b.x - plate.x, b.y - plate.y);
                    if (dist < 22) {
                        active = true;
                        b.onPlate = true;
                        b.x += (plate.x - b.x) * 0.14;
                        b.y += (plate.y - b.y) * 0.14;
                    }
                }

                // Or diver standing on non-block plate
                if (!plate.requiresBlock && Math.hypot(s.diver.x - plate.x, s.diver.y - plate.y) < 24) {
                    active = true;
                }

                plate.activated = active;
                if (active && !prev) {
                    UV.Audio.playPuzzleSolve();
                    UV.Entities.spawnPickupParticles(s.particles, plate.x, plate.y, '#34d399', 16);
                    this._addFloatingText(plate.x, plate.y - 20, 'Plate Activated!', '#34d399');
                    this._toast('Puzzle Plate Activated! A sealed passage opened.');
                }
            }

            // Reset pedestals
            for (let i = 0; i < s.resetPedestals.length; i++) {
                const rp = s.resetPedestals[i];
                if (Math.hypot(s.diver.x - rp.x, s.diver.y - rp.y) < 22) {
                    if (!rp.cooldown || s.time - rp.cooldown > 1.5) {
                        rp.cooldown = s.time;
                        for (let b = 0; b < s.pushBlocks.length; b++) {
                            if (!rp.blockIds || rp.blockIds.includes(s.pushBlocks[b].id)) {
                                s.pushBlocks[b].x = s.pushBlocks[b].startX;
                                s.pushBlocks[b].y = s.pushBlocks[b].startY;
                            }
                        }
                        UV.Audio.playMechanism();
                        this._addFloatingText(rp.x, rp.y - 18, 'Blocks Reset', '#38f2ff');
                    }
                }
            }
        },

        _updateSwitchesAndDoors(dt) {
            const s = this.state;

            // Ancient Rune Switches
            for (let i = 0; i < s.switches.length; i++) {
                const sw = s.switches[i];
                if (!sw.activated && Math.hypot(s.diver.x - sw.x, s.diver.y - sw.y) < 24) {
                    sw.activated = true;
                    UV.Audio.playMechanism();
                    UV.Entities.spawnPickupParticles(s.particles, sw.x, sw.y, '#38f2ff', 14);
                    this._addFloatingText(sw.x, sw.y - 22, sw.label || 'Mechanism Activated!', '#38f2ff');
                    if (sw.disablesCurrentId) {
                        s.currents.forEach(c => {
                            if (c.id === sw.disablesCurrentId) c.disabled = true;
                        });
                        this._toast('Valve Turned! Water current neutralized.');
                    } else {
                        this._toast('Ancient Mechanism Activated!');
                    }
                }
            }

            // Evaluate Door unlock rules & animate vault door mechanisms/particles
            const diver = s.diver;
            for (let i = 0; i < s.doors.length; i++) {
                const door = s.doors[i];
                const dcx = door.x + door.w / 2;
                const dcy = door.y + door.h / 2;

                if (!door.isOpen) {
                    let unlocked = true;
                    const req = door.requires || {};

                    if (req.plateIds) {
                        unlocked = req.plateIds.every(pid => {
                            const p = s.pressurePlates.find(pl => pl.id === pid);
                            return p && p.activated;
                        });
                    }
                    if (unlocked && req.switchIds) {
                        unlocked = req.switchIds.every(sid => {
                            const sw = s.switches.find(x => x.id === sid);
                            return sw && sw.activated;
                        });
                    }
                    if (unlocked && req.keys && s.counts.keys < req.keys) unlocked = false;
                    if (unlocked && req.coins && s.counts.coins < req.coins) unlocked = false;
                    if (unlocked && req.symbols && s.counts.symbols < req.symbols) unlocked = false;
                    if (unlocked && req.crystals && s.counts.crystals < req.crystals) unlocked = false;
                    if (unlocked && req.artifacts && s.counts.artifacts < req.artifacts) unlocked = false;

                    if (unlocked) {
                        door.isOpen = true;
                        door.nearLocked = false;
                        door.lockBumpTimer = 0;
                        door.openGlowTimer = 1.65;
                        door.mechSpeed = 7.5;
                        UV.Audio.playDoorOpen();

                        const burstColor = door.color || '#ffd166';
                        UV.Entities.spawnPickupParticles(s.particles, dcx, dcy, burstColor, 20, {
                            sparkle: true,
                            bubbles: 6,
                            glowSize: door.w > 80 ? 44 : 32
                        });
                        // Extra golden & cyan rune sparks across the door span
                        const spanCount = door.w > 80 ? 12 : 6;
                        for (let p = 0; p < spanCount; p++) {
                            const px = door.x + door.w * (0.12 + 0.76 * (p / Math.max(1, spanCount - 1)));
                            const py = dcy + (Math.random() - 0.5) * (door.h * 0.5);
                            UV.Entities.pushParticle(s.particles, UV.Entities.createParticle(px, py, {
                                angle: -Math.PI / 2 + (Math.random() - 0.5) * 2.2,
                                speed: 28 + Math.random() * 58,
                                color: p % 3 === 0 ? '#38f2ff' : (p % 2 === 0 ? '#fef08a' : '#ffd166'),
                                size: 2.1 + Math.random() * 2.2,
                                life: 0.65 + Math.random() * 0.45,
                                gravity: -16,
                                drag: 0.2,
                                shape: p % 2 === 0 ? 'glint' : 'circle',
                                alpha: 0.92
                            }));
                        }

                        this._addFloatingText(dcx, door.y - 12, door.openText || 'Door Unsealed!', '#ffd166');
                        if (door.isExitDoor) {
                            s.exitUnlocked = true;
                            UV.Audio.playObjective();
                            this._toast('Vault Door Unsealed! Swim to the glowing exit!');
                        }
                    } else {
                        // Locked door feedback & gentle rotating mechanism idle
                        door.lockBumpTimer = Math.max(0, (door.lockBumpTimer || 0) - dt);
                        door.lockFeedbackCooldown = Math.max(0, (door.lockFeedbackCooldown || 0) - dt);

                        const nearRange = Math.max(door.w, door.h) * 0.5 + 48;
                        const closestX = Math.max(door.x, Math.min(diver.x, door.x + door.w));
                        const closestY = Math.max(door.y, Math.min(diver.y, door.y + door.h));
                        const edgeDist = Math.hypot(diver.x - closestX, diver.y - closestY);
                        door.nearLocked = edgeDist <= nearRange;

                        const targetSpeed = door.lockBumpTimer > 0 ? 1.85 : (door.nearLocked ? 0.72 : 0.36);
                        door.mechSpeed += (targetSpeed - door.mechSpeed) * Math.min(1, dt * 6);
                        door.mechAngle += dt * door.mechSpeed;

                        // Detect diver pressing against locked door
                        if (this._circleRect(diver.x, diver.y, diver.radius + 3.5, door.x, door.y, door.w, door.h)) {
                            door.lockBumpTimer = 0.45;
                            if (door.lockFeedbackCooldown <= 0) {
                                door.lockFeedbackCooldown = 1.6;
                                UV.Audio.playMechanism();
                                const lockHint = this._getDoorLockedHint(door);
                                if (lockHint) {
                                    const fbY = door.y <= T * 1.4 ? door.y + door.h + 38 : door.y - 36;
                                    this._addFloatingText(dcx, fbY, lockHint, '#ffd166');
                                }
                                for (let sp = 0; sp < 6; sp++) {
                                    UV.Entities.pushParticle(s.particles, UV.Entities.createParticle(dcx, dcy, {
                                        angle: (Math.PI * 2 * sp) / 6 + Math.random() * 0.4,
                                        speed: 32 + Math.random() * 36,
                                        color: sp % 2 === 0 ? '#ffd166' : '#ff6b8b',
                                        size: 1.8 + Math.random() * 1.5,
                                        life: 0.42 + Math.random() * 0.25,
                                        gravity: -10,
                                        drag: 0.18,
                                        shape: sp % 2 === 0 ? 'glint' : 'circle',
                                        alpha: 0.9
                                    }));
                                }
                            }
                        }

                        // Subtle ambient golden motes drifting near ancient vault doors
                        if (door.kind !== 'barrier') {
                            door.ambientParticleTimer = (door.ambientParticleTimer || 0) - dt;
                            if (door.ambientParticleTimer <= 0) {
                                door.ambientParticleTimer = door.isExitDoor ? (0.28 + Math.random() * 0.32) : (0.45 + Math.random() * 0.45);
                                const px = door.x + 6 + Math.random() * Math.max(8, door.w - 12);
                                const py = door.y + 6 + Math.random() * Math.max(8, door.h - 12);
                                UV.Entities.pushParticle(s.particles, UV.Entities.createParticle(px, py, {
                                    angle: -Math.PI / 2 + (Math.random() - 0.5) * 0.55,
                                    speed: 10 + Math.random() * 12,
                                    color: Math.random() < 0.78 ? '#ffd166' : '#38f2ff',
                                    size: 1.3 + Math.random() * 1.2,
                                    life: 0.85 + Math.random() * 0.55,
                                    gravity: -6,
                                    drag: 0.75,
                                    shape: Math.random() < 0.45 ? 'glint' : 'circle',
                                    alpha: 0.62
                                }));
                            }
                        }
                    }
                }

                if (door.isOpen) {
                    door.openGlowTimer = Math.max(0, (door.openGlowTimer || 0) - dt);
                    if (door.openProgress < 1) {
                        door.openProgress = Math.min(1, door.openProgress + dt * 1.55);
                        door.mechAngle += dt * (2.6 + (1 - door.openProgress) * 6.5);

                        // Subtle golden seam sparks as the vault door slides open
                        if (door.kind !== 'barrier') {
                            door.seamSparkTimer = (door.seamSparkTimer || 0) - dt;
                            if (door.seamSparkTimer <= 0) {
                                door.seamSparkTimer = 0.065;
                                UV.Entities.pushParticle(s.particles, UV.Entities.createParticle(
                                    dcx + (Math.random() - 0.5) * Math.min(24, door.w * 0.35),
                                    dcy + (Math.random() - 0.5) * Math.min(20, door.h * 0.45),
                                    {
                                        angle: -Math.PI / 2 + (Math.random() - 0.5) * 1.6,
                                        speed: 18 + Math.random() * 34,
                                        color: Math.random() < 0.7 ? '#fef08a' : '#38f2ff',
                                        size: 1.6 + Math.random() * 1.6,
                                        life: 0.5 + Math.random() * 0.3,
                                        gravity: -14,
                                        drag: 0.3,
                                        shape: Math.random() < 0.5 ? 'glint' : 'circle',
                                        alpha: 0.85
                                    }
                                ));
                            }
                        }
                    }
                }
            }
        },

        _getDoorLockedHint(door) {
            const s = this.state;
            const req = (door && door.requires) || {};
            const missing = [];
            if (req.keys && s.counts.keys < req.keys) {
                const left = req.keys - s.counts.keys;
                missing.push(`${left} Key${left > 1 ? 's' : ''}`);
            }
            if (req.coins && s.counts.coins < req.coins) {
                const left = req.coins - s.counts.coins;
                missing.push(`${left} Coin${left > 1 ? 's' : ''}`);
            }
            if (req.symbols && s.counts.symbols < req.symbols) {
                const left = req.symbols - s.counts.symbols;
                missing.push(`${left} Symbol${left > 1 ? 's' : ''}`);
            }
            if (req.crystals && s.counts.crystals < req.crystals) {
                const left = req.crystals - s.counts.crystals;
                missing.push(`${left} Crystal${left > 1 ? 's' : ''}`);
            }
            if (req.artifacts && s.counts.artifacts < req.artifacts) {
                const left = req.artifacts - s.counts.artifacts;
                missing.push(`${left} Artifact${left > 1 ? 's' : ''}`);
            }
            if (req.plateIds) {
                const left = req.plateIds.filter(pid => {
                    const p = s.pressurePlates.find(pl => pl.id === pid);
                    return !p || !p.activated;
                }).length;
                if (left > 0) missing.push(left > 1 ? `${left} Plates` : 'Pressure Plate');
            }
            if (req.switchIds) {
                const left = req.switchIds.filter(sid => {
                    const sw = s.switches.find(x => x.id === sid);
                    return !sw || !sw.activated;
                }).length;
                if (left > 0) missing.push(`${left} Rune Switch${left > 1 ? 'es' : ''}`);
            }
            return missing.length ? `Locked: Need ${missing.join(' & ')}` : 'Locked';
        },

        _updateCollectibles() {
            const s = this.state;
            const d = s.diver;
            for (let i = 0; i < s.collectibles.length; i++) {
                const item = s.collectibles[i];
                if (item.collected) continue;
                if (Math.hypot(d.x - item.x, d.y - item.y) < d.radius + 16) {
                    item.collected = true;
                    s.treasuresCollected++;
                    if (item.type === 'coin') {
                        s.counts.coins++;
                        s.score += 100;
                        UV.Audio.playCoin();
                        UV.Entities.spawnPickupParticles(s.particles, item.x, item.y, '#ffd166', 12, { sparkle: true, bubbles: 3, glowSize: 22 });
                        this._addFloatingText(item.x, item.y - 14, '+100 Coin', '#ffd166');
                    } else if (item.type === 'key') {
                        s.counts.keys++;
                        s.score += 250;
                        UV.Audio.playKey();
                        UV.Entities.spawnPickupParticles(s.particles, item.x, item.y, '#ffd166', 16, { sparkle: true, bubbles: 4, glowSize: 26 });
                        this._addFloatingText(item.x, item.y - 14, '+250 Golden Key!', '#ffd166');
                    } else if (item.type === 'symbol') {
                        s.counts.symbols++;
                        s.score += 300;
                        UV.Audio.playSymbol();
                        UV.Entities.spawnPickupParticles(s.particles, item.x, item.y, '#ffd166', 18, { sparkle: true, bubbles: 5, glowSize: 30 });
                        this._addFloatingText(item.x, item.y - 14, '+300 Ancient Symbol!', '#38f2ff');
                        this._toast('✨ Ancient Symbol Collected! (+300)');
                    } else if (item.type === 'crystal') {
                        s.counts.crystals++;
                        s.score += 350;
                        UV.Audio.playCrystal();
                        UV.Entities.spawnPickupParticles(s.particles, item.x, item.y, '#38f2ff', 20, { sparkle: true, bubbles: 5, glowSize: 32 });
                        this._addFloatingText(item.x, item.y - 14, '+350 Energy Crystal!', '#38f2ff');
                        this._toast('💎 Energy Crystal Collected! (+350)');
                    } else if (item.type === 'artifact') {
                        s.counts.artifacts++;
                        s.score += 500;
                        UV.Audio.playArtifact();
                        UV.Entities.spawnPickupParticles(s.particles, item.x, item.y, '#fbbf24', 22, { sparkle: true, bubbles: 6, glowSize: 34 });
                        this._addFloatingText(item.x, item.y - 14, `+500 ${item.label || 'Ancient Artifact!'}`, '#fde047');
                        this._toast(`👑 ${item.label || 'Ancient Artifact'} Claimed! (+500)`);
                    }

                    // Check objective completion chime & notification
                    const req = s.level.objectives;
                    if (req.key && s.counts.keys === req.key && !s.objectiveToastFlags.keys) {
                        s.objectiveToastFlags.keys = true;
                        UV.Audio.playObjective();
                        this._toast('🔑 All Golden Keys Collected!');
                    }
                    if (req.coin && s.counts.coins === req.coin && !s.objectiveToastFlags.coins) {
                        s.objectiveToastFlags.coins = true;
                        UV.Audio.playObjective();
                        this._toast('🪙 All Treasure Coins Collected!');
                    }
                    if (req.symbol && s.counts.symbols === req.symbol && !s.objectiveToastFlags.symbols) {
                        s.objectiveToastFlags.symbols = true;
                        UV.Audio.playObjective();
                        this._toast('🔱 All Ancient Symbols Collected!');
                    }
                    if (req.crystal && s.counts.crystals === req.crystal && !s.objectiveToastFlags.crystals) {
                        s.objectiveToastFlags.crystals = true;
                        UV.Audio.playObjective();
                        this._toast('💠 All Energy Crystals Collected!');
                    }
                    if (req.artifact && s.counts.artifacts === req.artifact && !s.objectiveToastFlags.artifacts) {
                        s.objectiveToastFlags.artifacts = true;
                        UV.Audio.playObjective();
                        this._toast('👑 All Ancient Artifacts Collected!');
                    }

                    // Update score and treasure progress HUD immediately
                    this._emitHud();
                }
            }
        },

        _updateOxygen(dt) {
            const s = this.state;
            const d = s.diver;
            const prevOxygen = d.oxygen;
            let refilling = false;
            let activelyCharging = false;

            for (let i = 0; i < s.oxygenStations.length; i++) {
                const st = s.oxygenStations[i];
                const inRange = Math.hypot(d.x - st.x, d.y - st.y) < 34;
                st.activeRefill = inRange;
                const targetPulse = inRange ? (d.oxygen < d.maxOxygen - 0.5 ? 1 : 0.55) : 0;
                st.refillPulse = (st.refillPulse || 0) + (targetPulse - (st.refillPulse || 0)) * Math.min(1, dt * 8);

                if (inRange) {
                    refilling = true;
                    if (d.oxygen < d.maxOxygen - 1) {
                        activelyCharging = true;
                        if (!st.lastChime || s.time - st.lastChime > 0.7) {
                            st.lastChime = s.time;
                            UV.Audio.playOxygenRefill();
                        }
                        if (!st.lastRefillText || s.time - st.lastRefillText > 0.95) {
                            st.lastRefillText = s.time;
                            this._addFloatingText(d.x, d.y - 22, '+O2 Refill', '#38f2ff');
                            UV.Entities.pushParticle(s.particles, {
                                x: st.x,
                                y: st.y,
                                vx: 0,
                                vy: 0,
                                size: 12,
                                color: '#38f2ff',
                                life: 0.42,
                                maxLife: 0.42,
                                gravity: 0,
                                drag: 1,
                                alpha: 0.7,
                                kind: 'ring'
                            });
                        }
                        // Crisp rising O2 refill bubbles & cyan sparkles while recharging
                        st.refillBubbleTimer = (st.refillBubbleTimer || 0) - dt;
                        if (st.refillBubbleTimer <= 0) {
                            st.refillBubbleTimer = 0.1 + Math.random() * 0.06;
                            UV.Entities.pushParticle(s.particles, UV.Entities.createParticle(
                                st.x + (Math.random() - 0.5) * 20,
                                st.y - 12,
                                {
                                    kind: 'bubble',
                                    angle: -Math.PI / 2 + (Math.random() - 0.5) * 0.55,
                                    speed: 18 + Math.random() * 16,
                                    size: 1.6 + Math.random() * 2.2,
                                    life: 0.75 + Math.random() * 0.45,
                                    gravity: -34,
                                    drag: 0.5,
                                    wobbleSpeed: 4 + Math.random() * 2,
                                    wobbleAmp: 9 + Math.random() * 6,
                                    tint: Math.random() < 0.6 ? 'cyan' : 'turquoise',
                                    alpha: 0.84
                                }
                            ));
                            if (Math.random() < 0.55) {
                                UV.Entities.pushParticle(s.particles, UV.Entities.createParticle(
                                    d.x + (Math.random() - 0.5) * 18,
                                    d.y + (Math.random() - 0.5) * 12,
                                    {
                                        angle: -Math.PI / 2 + (Math.random() - 0.5) * 0.7,
                                        speed: 16 + Math.random() * 20,
                                        color: Math.random() < 0.5 ? '#7ef9ff' : '#34d399',
                                        size: 1.8 + Math.random() * 1.4,
                                        life: 0.48 + Math.random() * 0.28,
                                        gravity: -24,
                                        drag: 0.35,
                                        shape: 'glint',
                                        alpha: 0.88
                                    }
                                ));
                            }
                        }
                    }
                    d.oxygen = Math.min(d.maxOxygen, d.oxygen + 55 * dt);
                }
            }

            if (refilling && prevOxygen < d.maxOxygen - 0.5 && d.oxygen >= d.maxOxygen - 0.05) {
                this._addFloatingText(d.x, d.y - 24, 'O2 Full!', '#34d399');
                UV.Entities.spawnPickupParticles(s.particles, d.x, d.y, '#38f2ff', 10, {
                    sparkle: true,
                    bubbles: 4,
                    glowSize: 22
                });
            }

            if (!refilling) {
                const drain = s.level.oxygenDrain || 2.2;
                d.oxygen = Math.max(0, d.oxygen - drain * dt);
            }

            d.isRefillingOxygen = refilling;
            d.oxygenRefillActive = activelyCharging;

            if (d.oxygen <= 25 && !refilling && !d.lowO2Warned) {
                d.lowO2Warned = true;
                this._addFloatingText(d.x, d.y - 24, 'Low O2!', '#ff6b8b');
                this._toast('⚠️ Low Oxygen! Swim to a cyan O2 Station!');
            } else if (d.oxygen >= 35) {
                d.lowO2Warned = false;
            }

            if (d.oxygen <= 0) {
                d.health -= 14 * dt;
                if (d.health <= 0) {
                    d.health = 0;
                    this._triggerGameOver('Out of Oxygen in the deep abyss!');
                }
            }
        },

        _updateHazards(dt) {
            const s = this.state;
            const d = s.diver;
            for (let i = 0; i < s.hazards.length; i++) {
                const h = s.hazards[i];
                if (h.type === 'jellyfish' || h.type === 'eel') {
                    h.phase = (h.phase || 0) + dt * (h.speed || 1.4);
                    if (h.axis === 'x') {
                        const prevX = h.x;
                        h.x = h.originX + Math.sin(h.phase) * h.range;
                        h.vx = h.x - prevX;
                    } else {
                        h.y = h.originY + Math.sin(h.phase) * h.range;
                    }
                } else if (h.type === 'geyser') {
                    const cycle = (s.time + (h.offset || 0)) % 4.0;
                    h.warning = cycle >= 1.5 && cycle < 2.2;
                    h.active = cycle >= 2.2 && cycle < 3.6;

                    // Subtle bubbles rising from underwater thermal vents
                    h.ventBubbleTimer = (h.ventBubbleTimer || 0) - dt;
                    if (h.ventBubbleTimer <= 0) {
                        if (h.active) {
                            h.ventBubbleTimer = 0.09 + Math.random() * 0.06;
                            UV.Entities.pushParticle(s.particles, UV.Entities.createParticle(
                                h.x + (Math.random() - 0.5) * 16,
                                h.y - 6 - Math.random() * (h.jetHeight * 0.45),
                                {
                                    kind: 'bubble',
                                    angle: -Math.PI / 2 + (Math.random() - 0.5) * 0.45,
                                    speed: 38 + Math.random() * 34,
                                    size: 1.8 + Math.random() * 2.8,
                                    life: 0.65 + Math.random() * 0.45,
                                    gravity: -46,
                                    drag: 0.5,
                                    wobbleSpeed: 5 + Math.random() * 2.5,
                                    wobbleAmp: 12 + Math.random() * 8,
                                    tint: Math.random() < 0.4 ? 'warm' : 'aqua',
                                    alpha: 0.68
                                }
                            ));
                        } else if (h.warning) {
                            h.ventBubbleTimer = 0.14 + Math.random() * 0.1;
                            UV.Entities.pushParticle(s.particles, UV.Entities.createParticle(
                                h.x + (Math.random() - 0.5) * 12,
                                h.y - 6,
                                {
                                    kind: 'bubble',
                                    angle: -Math.PI / 2 + (Math.random() - 0.5) * 0.35,
                                    speed: 22 + Math.random() * 18,
                                    size: 1.5 + Math.random() * 2.3,
                                    life: 0.8 + Math.random() * 0.45,
                                    gravity: -36,
                                    drag: 0.55,
                                    wobbleSpeed: 4 + Math.random() * 2,
                                    wobbleAmp: 10 + Math.random() * 6,
                                    tint: Math.random() < 0.35 ? 'warm' : 'cyan',
                                    alpha: 0.65
                                }
                            ));
                        } else {
                            h.ventBubbleTimer = 0.65 + Math.random() * 0.7;
                            UV.Entities.pushParticle(s.particles, UV.Entities.createParticle(
                                h.x + (Math.random() - 0.5) * 10,
                                h.y - 5,
                                {
                                    kind: 'bubble',
                                    angle: -Math.PI / 2 + (Math.random() - 0.5) * 0.28,
                                    speed: 12 + Math.random() * 10,
                                    size: 1.2 + Math.random() * 1.9,
                                    life: 1.1 + Math.random() * 0.7,
                                    gravity: -22,
                                    drag: 0.65,
                                    wobbleSpeed: 2.8 + Math.random() * 1.6,
                                    wobbleAmp: 8 + Math.random() * 6,
                                    tint: 'turquoise',
                                    alpha: 0.52
                                }
                            ));
                        }
                    }
                }

                // Collision with diver
                if (d.invulnTimer > 0) continue;
                let hit = false;
                if (h.type === 'geyser') {
                    if (h.active && this._circleRect(d.x, d.y, d.radius, h.x - 10, h.y - h.jetHeight, 20, h.jetHeight)) {
                        hit = true;
                    }
                } else {
                    const hr = h.radius || 15;
                    if (Math.hypot(d.x - h.x, d.y - h.y) < d.radius + hr - 3) {
                        hit = true;
                    }
                }

                if (hit) {
                    const dmg = h.damage || 20;
                    d.health = Math.max(0, d.health - dmg);
                    d.invulnTimer = 1.15;
                    UV.Audio.playHurt();
                    UV.Entities.spawnPickupParticles(s.particles, d.x, d.y, '#ff6b8b', 12);
                    this._addFloatingText(d.x, d.y - 20, `-${dmg} HP`, '#ff6b8b');

                    // Knockback away from hazard
                    const ang = Math.atan2(d.y - h.y, d.x - h.x);
                    d.vx = Math.cos(ang) * 240;
                    d.vy = Math.sin(ang) * 240;

                    if (d.health <= 0) {
                        this._triggerGameOver('Defeated by underwater hazards!');
                        return;
                    }
                }
            }
        },

        _updateAmbient(dt) {
            const s = this.state;
            const { bubbles, clusterBubbles, seabedVents, motes, fish } = s.ambient;
            const worldW = s.level.worldW;
            const worldH = s.level.worldH;

            // Background rising bubbles (varied sizes, natural rise from bottom, slight expansion)
            for (let i = 0; i < bubbles.length; i++) {
                const b = bubbles[i];
                b.y -= b.vy * dt;
                const progress = 1 - Math.max(0, Math.min(1, b.y / worldH));
                b.r = (b.baseR || b.r) * (1 + progress * 0.18);
                if (b.y < 14) {
                    UV.Entities.resetAmbientBubble(b, worldW, worldH);
                }
            }

            // Occasional rising bubble clusters & subtle seabed vent streams
            if (clusterBubbles) {
                for (let i = clusterBubbles.length - 1; i >= 0; i--) {
                    const cb = clusterBubbles[i];
                    cb.life -= dt;
                    cb.y -= cb.vy * dt;
                    cb.x += (cb.vx || 0) * dt;
                    const progress = 1 - Math.max(0, Math.min(1, cb.y / worldH));
                    cb.r = (cb.baseR || cb.r) * (1 + progress * 0.16);
                    if (cb.life <= 0 || cb.y < 14) {
                        clusterBubbles.splice(i, 1);
                    }
                }

                s.ambient.clusterTimer -= dt;
                if (s.ambient.clusterTimer <= 0) {
                    s.ambient.clusterTimer = 3.0 + Math.random() * 2.4;
                    if (seabedVents && seabedVents.length && Math.random() < 0.7) {
                        const v = seabedVents[Math.floor(Math.random() * seabedVents.length)];
                        UV.Entities.spawnBubbleCluster(clusterBubbles, v.x, v.y, 4 + Math.floor(Math.random() * 4));
                    } else {
                        UV.Entities.spawnBubbleCluster(clusterBubbles, 60 + Math.random() * Math.max(120, worldW - 120), worldH - 24, 4 + Math.floor(Math.random() * 3));
                    }
                }

                if (seabedVents) {
                    for (let i = 0; i < seabedVents.length; i++) {
                        const v = seabedVents[i];
                        v.timer -= dt;
                        if (v.timer <= 0) {
                            v.timer = 1.15 + Math.random() * 1.4;
                            UV.Entities.spawnBubbleCluster(clusterBubbles, v.x, v.y, 1 + (Math.random() < 0.45 ? 1 : 0));
                        }
                    }
                }
            }

            // Subtle glowing floating water particles
            if (motes) {
                for (let i = 0; i < motes.length; i++) {
                    const m = motes[i];
                    m.x += (m.vx + Math.sin(s.time * 0.75 + m.phase) * 5) * dt;
                    m.y += m.vy * dt;
                    if (m.y < -8) m.y = worldH + 8;
                    if (m.x < -8) m.x = worldW + 8;
                    if (m.x > worldW + 8) m.x = -8;
                }
            }

            // Decorative fish schools (coordinated group leaders)
            const schools = s.ambient.schools;
            if (schools) {
                for (let i = 0; i < schools.length; i++) {
                    const sc = schools[i];
                    sc.turnCooldown -= dt;
                    if (sc.x < 95) {
                        sc.facing = 1;
                        sc.turnCooldown = 6 + Math.random() * 6;
                    } else if (sc.x > worldW - 95) {
                        sc.facing = -1;
                        sc.turnCooldown = 6 + Math.random() * 6;
                    } else if (sc.turnCooldown <= 0) {
                        sc.facing = -sc.facing;
                        sc.turnCooldown = 8 + Math.random() * 8;
                    }
                    const targetVx = sc.facing * sc.speed;
                    sc.vx += (targetVx - sc.vx) * Math.min(1, dt * 1.8);
                    sc.x += sc.vx * dt;
                    sc.y = Math.max(78, Math.min(worldH - 78, sc.baseY + Math.sin(s.time * sc.bobFreq + sc.phase) * sc.bobAmp));
                }
            }

            // Decorative fish (independent tropical/reef/deepfish + coordinated school members)
            const diverX = s.diver.x;
            const diverY = s.diver.y;
            for (let i = 0; i < fish.length; i++) {
                const f = fish[i];
                const dist = Math.hypot(f.x - diverX, f.y - diverY);
                const nearDiver = dist < 85;
                const prevY = f.y;

                if (f.kind === 'school' && schools && f.schoolId >= 0 && schools[f.schoolId]) {
                    const sc = schools[f.schoolId];
                    const tx = sc.x + f.offsetX * sc.facing;
                    const ty = sc.y + f.offsetY + Math.sin(s.time * f.bobFreq + f.phase) * f.bobAmp;
                    const dx = tx - f.x;
                    const dy = ty - f.y;
                    f.vx += (sc.vx + dx * 2.2 - f.vx) * Math.min(1, dt * 4.0);
                    f.x += f.vx * dt;
                    f.y += dy * Math.min(1, dt * 3.6);
                    if (nearDiver) {
                        const push = (85 - dist) * 0.45;
                        const ang = Math.atan2(f.y - diverY, f.x - diverX);
                        f.x += Math.cos(ang) * push * dt;
                        f.y += Math.sin(ang) * push * dt;
                    }
                    f.facing = sc.facing;
                } else {
                    // Independent tropical, blue/yellow reef, and deep-sea fish
                    f.turnCooldown -= dt;
                    if (f.x < 56) {
                        f.facing = 1;
                        f.turnCooldown = 4 + Math.random() * 6;
                    } else if (f.x > worldW - 56) {
                        f.facing = -1;
                        f.turnCooldown = 4 + Math.random() * 6;
                    } else if (f.turnCooldown <= 0) {
                        f.facing = -f.facing;
                        f.turnCooldown = 6 + Math.random() * 10;
                    }
                    const targetBoost = nearDiver ? 1.85 : 1.0;
                    f.dartBoost += (targetBoost - f.dartBoost) * Math.min(1, dt * 4.5);
                    const targetVx = f.facing * f.baseSpeed * f.dartBoost;
                    f.vx += (targetVx - f.vx) * Math.min(1, dt * 2.4);
                    f.x += f.vx * dt;
                    f.y = Math.max(72, Math.min(worldH - 72, f.baseY + Math.sin(s.time * f.bobFreq + f.phase) * f.bobAmp));
                }

                // Smooth directional turn blend & subtle vertical pitch
                f.facingBlend += (f.facing - f.facingBlend) * Math.min(1, dt * 5.2);
                const dyRate = (f.y - prevY) / Math.max(0.001, dt);
                f.vy = dyRate;
                const targetPitch = Math.max(-0.28, Math.min(0.28, dyRate * 0.008));
                f.pitch += (targetPitch - f.pitch) * Math.min(1, dt * 5.0);
            }

            // Larger peaceful decorative sea creatures (jellyfish, sea turtles, manta rays)
            const creatures = s.ambient.creatures;
            if (creatures) {
                for (let i = 0; i < creatures.length; i++) {
                    const c = creatures[i];
                    const prevY = c.y;
                    if (c.kind === 'jelly') {
                        // Gentle pulse-drift floating up and down with subtle horizontal sway
                        const driftX = Math.sin(s.time * 0.25 + c.phase) * c.baseSpeed;
                        c.x += driftX * dt;
                        c.y = Math.max(88, Math.min(worldH - 96, c.baseY + Math.sin(s.time * c.bobFreq + c.phase) * c.bobAmp));
                        c.facing = driftX >= 0 ? 1 : -1;
                        c.facingBlend = 1;
                    } else if (c.kind === 'turtle' || c.kind === 'manta') {
                        if (c.x < c.minX) c.facing = 1;
                        else if (c.x > c.maxX) c.facing = -1;
                        const turnRate = c.kind === 'manta' ? 1.15 : 1.5;
                        const targetVx = c.facing * c.baseSpeed;
                        c.vx += (targetVx - c.vx) * Math.min(1, dt * turnRate);
                        c.x += c.vx * dt;
                        c.y = Math.max(94, Math.min(worldH - 94, c.baseY + Math.sin(s.time * c.bobFreq + c.phase) * c.bobAmp));
                        c.facingBlend += (c.facing - c.facingBlend) * Math.min(1, dt * (c.kind === 'manta' ? 2.6 : 3.2));
                    }
                    const dyRate = (c.y - prevY) / Math.max(0.001, dt);
                    c.vy = dyRate;
                    const maxPitch = c.kind === 'manta' ? 0.24 : (c.kind === 'turtle' ? 0.16 : 0.08);
                    const targetPitch = c.kind === 'jelly'
                        ? Math.sin(s.time * c.bobFreq * 0.9 + c.phase) * 0.06
                        : Math.max(-maxPitch, Math.min(maxPitch, dyRate * 0.01));
                    c.pitch += (targetPitch - c.pitch) * Math.min(1, dt * 3.5);
                }
            }
        },

        _updateParticles(dt) {
            const s = this.state;
            for (let i = s.particles.length - 1; i >= 0; i--) {
                const p = s.particles[i];
                p.life -= dt;
                if (p.life <= 0 || (p.kind === 'bubble' && p.y < 14)) {
                    s.particles.splice(i, 1);
                    continue;
                }
                if (p.drag !== undefined && p.drag < 1) {
                    const dFactor = Math.pow(p.drag, dt);
                    p.vx *= dFactor;
                    if (p.kind !== 'bubble') p.vy *= dFactor;
                }
                p.vy += p.gravity * dt;
                if (p.kind === 'bubble' && p.wobbleAmp) {
                    p.wobble = (p.wobble || 0) + (p.wobbleSpeed || 3.5) * dt;
                    p.x += (p.vx + Math.sin(p.wobble) * p.wobbleAmp) * dt;
                } else {
                    p.x += p.vx * dt;
                }
                p.y += p.vy * dt;
            }
            for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
                const ft = s.floatingTexts[i];
                ft.life -= dt;
                ft.y -= 24 * dt;
                if (ft.life <= 0) s.floatingTexts.splice(i, 1);
            }
        },

        _checkExit() {
            const s = this.state;
            const d = s.diver;
            if (s.exitPortal && s.exitUnlocked) {
                if (Math.hypot(d.x - s.exitPortal.x, d.y - s.exitPortal.y) < 28) {
                    this._completeLevel();
                }
            } else if (s.treasureChest && s.exitUnlocked) {
                if (Math.hypot(d.x - s.treasureChest.x, d.y - s.treasureChest.y) < 36) {
                    s.treasureAnim.active = true;
                    s.treasureAnim.elapsed = 0;
                    UV.Audio.playFinalTreasure();
                    this._toast('LEGENDARY TREASURE DISCOVERED!');
                }
            }
        },

        _updateTreasureCelebration(dt) {
            const s = this.state;
            s.treasureAnim.elapsed += dt;
            if (Math.random() < 0.68) {
                const cx = s.treasureChest.x;
                const cy = s.treasureChest.y - 8;
                UV.Entities.pushParticle(s.particles, UV.Entities.createParticle(cx, cy, {
                    angle: -Math.PI / 2 + (Math.random() - 0.5) * 1.4,
                    speed: 85 + Math.random() * 130,
                    color: Math.random() < 0.7 ? '#ffd166' : '#38f2ff',
                    size: 2.6 + Math.random() * 3.0,
                    life: 1.15,
                    gravity: 95,
                    shape: Math.random() < 0.35 ? 'glint' : 'circle'
                }));
            }
            if (Math.random() < 0.22) {
                UV.Entities.pushParticle(s.particles, UV.Entities.createParticle(
                    s.treasureChest.x + (Math.random() - 0.5) * 32,
                    s.treasureChest.y - 6,
                    {
                        kind: 'bubble',
                        angle: -Math.PI / 2 + (Math.random() - 0.5) * 0.6,
                        speed: 22 + Math.random() * 20,
                        size: 2 + Math.random() * 3.2,
                        life: 1.2 + Math.random() * 0.6,
                        gravity: -30,
                        drag: 0.45,
                        wobbleSpeed: 3.4,
                        wobbleAmp: 12,
                        tint: Math.random() < 0.5 ? 'cyan' : 'turquoise',
                        alpha: 0.85
                    }
                ));
            }
            this._updateAmbient(dt);
            this._updateParticles(dt);
            if (s.treasureAnim.elapsed >= 3.0 && !s.treasureAnim.finished) {
                s.treasureAnim.finished = true;
                this._completeLevel();
            }
        },

        _completeLevel() {
            const s = this.state;
            s.finished = true;
            this.running = false;

            const timeBonus = s.timeRemaining !== null ? Math.round(s.timeRemaining * 8) : Math.max(0, Math.round((240 - s.elapsed) * 3));
            const healthBonus = Math.round(s.diver.health * 5);
            const totalScore = s.score + timeBonus + healthBonus + 500;
            const stars = totalScore >= 2400 ? 3 : (totalScore >= 1400 ? 2 : 1);

            const newlyUnlocked = UV.Storage.saveLevelResult(s.level.id, totalScore, stars, s.treasuresCollected);

            UV.Audio.playLevelWin();
            if (newlyUnlocked) {
                window.setTimeout(() => UV.Audio.playLevelUnlock(), 450);
            }
            UV.Audio.playMusic('victory');

            if (this.callbacks.onVictory) {
                this.callbacks.onVictory({
                    levelId: s.level.id,
                    levelName: s.level.name,
                    score: totalScore,
                    stars,
                    treasures: s.treasuresCollected,
                    elapsed: Math.round(s.elapsed),
                    newlyUnlocked,
                    isFinal: s.level.id === 5
                });
            }
        },

        _triggerGameOver(reason) {
            const s = this.state;
            s.finished = true;
            this.running = false;
            UV.Audio.playFail();
            window.setTimeout(() => UV.Audio.playGameOver(), 350);
            UV.Audio.playMusic('gameover');

            if (this.callbacks.onGameOver) {
                this.callbacks.onGameOver({
                    levelId: s.level.id,
                    levelName: s.level.name,
                    reason,
                    score: s.score,
                    treasures: s.treasuresCollected
                });
            }
        },

        _centerCamera(instant, dt = 0.016) {
            const s = this.state;
            const maxCamX = s.level.worldW - this.viewW;
            const maxCamY = s.level.worldH - this.viewH;
            const targetX = maxCamX <= 0
                ? maxCamX / 2
                : Math.max(0, Math.min(maxCamX, s.diver.x - this.viewW / 2));
            const targetY = maxCamY <= 0
                ? maxCamY / 2
                : Math.max(0, Math.min(maxCamY, s.diver.y - this.viewH / 2));
            if (instant) {
                s.camera.x = targetX;
                s.camera.y = targetY;
            } else {
                const camLerp = 1 - Math.pow(0.0008, Math.min(0.04, dt));
                s.camera.x += (targetX - s.camera.x) * camLerp;
                s.camera.y += (targetY - s.camera.y) * camLerp;
            }
        },

        _circleRect(cx, cy, r, rx, ry, rw, rh) {
            const closestX = Math.max(rx, Math.min(cx, rx + rw));
            const closestY = Math.max(ry, Math.min(cy, ry + rh));
            const dx = cx - closestX;
            const dy = cy - closestY;
            return dx * dx + dy * dy < r * r;
        },

        _addFloatingText(x, y, text, color) {
            this.state.floatingTexts.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
        },

        _toast(msg) {
            if (this.callbacks.onToast) this.callbacks.onToast(msg);
        },

        _emitHud() {
            if (this.callbacks.onHudUpdate) this.callbacks.onHudUpdate(this.state);
        }
    };

    UV.Engine = Engine;
})(window.UnderwaterVault);
