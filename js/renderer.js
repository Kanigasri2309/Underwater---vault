/**
 * High-craft 2D Canvas renderer for UNDERWATER VAULT.
 * Renders underwater environments, volumetric light rays, swaying plants,
 * corals, animated diver, creatures, puzzles, vault doors, and treasure celebration.
 */
(function (UV) {
    'use strict';

    const T = UV.TILE_SIZE;

    const THEME_PALETTES = {
        shallow: {
            top: '#083b66',
            mid: '#052748',
            bottom: '#02152b',
            wallFill: '#0b3559',
            wallTop: '#166088',
            wallStroke: '#2dd4bf',
            floorAccent: 'rgba(56, 242, 255, 0.055)'
        },
        coral: {
            top: '#072f56',
            mid: '#051f3e',
            bottom: '#031126',
            wallFill: '#12294d',
            wallTop: '#1d4b75',
            wallStroke: '#ff6b8b',
            floorAccent: 'rgba(0, 212, 200, 0.048)'
        },
        temple: {
            top: '#072a40',
            mid: '#041c2d',
            bottom: '#020f1c',
            wallFill: '#17323f',
            wallTop: '#264d59',
            wallStroke: '#ffd166',
            floorAccent: 'rgba(56, 242, 255, 0.045)'
        },
        abyss: {
            top: '#020b1a',
            mid: '#010712',
            bottom: '#01040a',
            wallFill: '#0b162c',
            wallTop: '#17294d',
            wallStroke: '#38f2ff',
            floorAccent: 'rgba(0, 212, 200, 0.038)'
        },
        royal: {
            top: '#06284a',
            mid: '#041830',
            bottom: '#020b18',
            wallFill: '#142b4d',
            wallTop: '#224773',
            wallStroke: '#ffd166',
            floorAccent: 'rgba(56, 242, 255, 0.05)'
        }
    };

    const TUBE_CORAL_SHAPES = [
        { ox: -9, w: 5.5, h: 20, tilt: -2.5 },
        { ox: -2, w: 6.5, h: 29, tilt: -0.5 },
        { ox: 6, w: 6, h: 24, tilt: 2.2 },
        { ox: 12, w: 4.8, h: 16, tilt: 3.5 }
    ];

    const Renderer = {
        render(ctx, state, viewW, viewH) {
            const { level, diver, camera, time, ambient, particles, decorations, treasureAnim } = state;
            const pal = THEME_PALETTES[level.theme] || THEME_PALETTES.shallow;

            // 1. Deep ocean background gradient
            const bgGrad = ctx.createLinearGradient(0, 0, 0, viewH);
            bgGrad.addColorStop(0, pal.top);
            bgGrad.addColorStop(0.55, pal.mid || pal.top);
            bgGrad.addColorStop(1, pal.bottom);
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, viewW, viewH);

            // 2. Subtle caustic grid in screen space
            this._drawCaustics(ctx, viewW, viewH, camera, time, pal.floorAccent);

            ctx.save();
            ctx.translate(-Math.round(camera.x), -Math.round(camera.y));

            // 3. Gentle deep-ocean ambient glows & volumetric light rays
            this._drawDeepGlows(ctx, ambient.deepGlows, time, camera, viewW, viewH);
            this._drawLightRays(ctx, ambient.lightRays, level.worldH, time, camera, viewW);
            this._drawWaterMotes(ctx, ambient.motes, time, camera, viewW, viewH, level.worldH);

            // 4. Water Currents (floor stream zones)
            this._drawCurrents(ctx, state.currents, time);

            // 5. Tilemap (solid stone/coral walls)
            this._drawTiles(ctx, level, pal, camera, viewW, viewH);

            // 6. Sea plants & corals (decorative swaying flora)
            this._drawDecorations(ctx, decorations, time, camera, viewW, viewH);

            // 7. Decorative underwater wildlife (depth-layered behind gameplay objects)
            this._drawFish(ctx, ambient, time, camera, viewW, viewH, level.theme);

            // 8. Pressure plates, reset pedestals & ancient mechanism altar
            this._drawMechanisms(ctx, state, time);

            // 9. Oxygen refill stations
            this._drawOxygenStations(ctx, state.oxygenStations, time, level.worldH);

            // 10. Locked Doors & Energy Barriers
            this._drawDoors(ctx, state.doors, time, state);

            // 11. Exit Portal or Legendary Treasure Chest
            if (state.exitPortal) {
                this._drawExitPortal(ctx, state.exitPortal, state.exitUnlocked, time);
            }
            if (state.treasureChest) {
                this._drawTreasureChest(ctx, state.treasureChest, treasureAnim, time);
            }

            // 12. Pushable Blocks
            this._drawPushBlocks(ctx, state.pushBlocks, time);

            // 13. Collectibles & subtle floating treasure sparkles
            this._drawTreasureSparkles(ctx, state.collectibles, state.treasureChest, time, camera, viewW, viewH);
            this._drawCollectibles(ctx, state.collectibles, time);

            // 14. Hazards (urchins, jellyfish, eels, geysers)
            this._drawHazards(ctx, state.hazards, time);

            // 15. Diver Character
            this._drawDiver(ctx, diver, level.theme, time);

            // 16. Waypoint indicator for mouse/touch swim
            if (state.pointerTarget && state.pointerTarget.active) {
                this._drawWaypoint(ctx, state.pointerTarget, time);
            }

            // 17. Ambient bubbles, bubble clusters & active particles
            this._drawBubbles(ctx, ambient, time, camera, viewW, viewH, level.worldH, level.theme);
            this._drawParticles(ctx, particles, level.worldH, level.theme);

            // 18. Locked-door proximity badges & floating world-space feedback texts
            this._drawDoorFeedbackBadges(ctx, state.doors, state, time);
            this._drawFloatingTexts(ctx, state.floatingTexts);

            ctx.restore();

            // 19. Level 4 Abyssal darkness & diver spotlight vignette
            if (level.theme === 'abyss') {
                this._drawAbyssLighting(ctx, state, viewW, viewH);
            }

            // 20. Final Treasure celebration screen glow
            if (treasureAnim && treasureAnim.active) {
                this._drawTreasureOverlay(ctx, treasureAnim, viewW, viewH);
            }
        },

        _drawCaustics(ctx, viewW, viewH, camera, time, color) {
            ctx.save();
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            const spacing = 90;
            const ox = -(camera.x * 0.4) % spacing;
            const oy = -(camera.y * 0.4) % spacing;
            for (let x = ox - spacing; x < viewW + spacing; x += spacing) {
                ctx.beginPath();
                for (let y = 0; y <= viewH; y += 30) {
                    const wave = Math.sin(y * 0.02 + time * 1.4 + x * 0.01) * 14;
                    if (y === 0) ctx.moveTo(x + wave, y);
                    else ctx.lineTo(x + wave, y);
                }
                ctx.stroke();
            }
            for (let y = oy - spacing; y < viewH + spacing; y += spacing) {
                ctx.beginPath();
                for (let x = 0; x <= viewW; x += 40) {
                    const wave = Math.cos(x * 0.018 + time * 1.1 + y * 0.01) * 10;
                    if (x === 0) ctx.moveTo(x, y + wave);
                    else ctx.lineTo(x, y + wave);
                }
                ctx.stroke();
            }
            ctx.restore();
        },

        _drawDeepGlows(ctx, glows, time, camera, viewW, viewH) {
            if (!glows || !glows.length) return;
            ctx.save();
            for (let i = 0; i < glows.length; i++) {
                const g = glows[i];
                if (g.x + g.radius < camera.x || g.x - g.radius > camera.x + viewW ||
                    g.y + g.radius < camera.y || g.y - g.radius > camera.y + viewH) {
                    continue;
                }
                const pulse = 0.78 + Math.sin(time * 0.9 + g.phase) * 0.22;
                const grad = ctx.createRadialGradient(g.x, g.y, 10, g.x, g.y, g.radius);
                grad.addColorStop(0, `rgba(${g.colorRgb}, ${g.alpha * pulse})`);
                grad.addColorStop(1, `rgba(${g.colorRgb}, 0)`);
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(g.x, g.y, g.radius, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        },

        _drawWaterMotes(ctx, motes, time, camera, viewW, viewH, worldH) {
            if (!motes || !motes.length) return;
            ctx.save();
            for (let i = 0; i < motes.length; i++) {
                const m = motes[i];
                if (m.x < camera.x - 16 || m.x > camera.x + viewW + 16 ||
                    m.y < camera.y - 16 || m.y > camera.y + viewH + 16) {
                    continue;
                }
                const fade = this._getSurfaceFade(m.y, worldH);
                if (fade <= 0.01) continue;
                const twinkle = 0.55 + Math.sin(time * (m.twinkleSpeed || 2.2) + m.phase) * 0.45;
                const a = m.alpha * twinkle * fade;
                // Soft outer bioluminescent halo (lightweight layered circle, no shadowBlur)
                ctx.fillStyle = `rgba(${m.colorRgb}, ${(a * 0.28).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(m.x, m.y, m.glowR || m.r * 2.8, 0, Math.PI * 2);
                ctx.fill();
                // Crisp glowing core
                ctx.fillStyle = `rgba(${m.colorRgb}, ${Math.min(0.85, a * 1.1).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        },

        _drawLightRays(ctx, rays, worldH, time, camera, viewW) {
            if (!rays || !rays.length) return;
            ctx.save();
            for (let i = 0; i < rays.length; i++) {
                const r = rays[i];
                const sway = Math.sin(time * 0.45 + r.phase) * 35;
                const topX = r.x + sway;
                if (topX + r.width + 300 < camera.x || topX - 100 > camera.x + viewW) continue;

                const shimmer = 0.8 + Math.sin(time * 0.8 + r.phase) * 0.2;
                const a = r.alpha * shimmer;
                const grad = ctx.createLinearGradient(topX, 0, topX + r.skew * worldH, worldH * 0.88);
                grad.addColorStop(0, `rgba(126, 249, 255, ${a})`);
                grad.addColorStop(0.55, `rgba(0, 212, 200, ${a * 0.45})`);
                grad.addColorStop(1, 'rgba(0, 212, 200, 0)');

                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.moveTo(topX, 0);
                ctx.lineTo(topX + r.width, 0);
                ctx.lineTo(topX + r.width + r.skew * worldH * 1.3, worldH * 0.9);
                ctx.lineTo(topX + r.skew * worldH * 0.7, worldH * 0.9);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();
        },

        _drawCurrents(ctx, currents, time) {
            if (!currents) return;
            ctx.save();
            for (let i = 0; i < currents.length; i++) {
                const c = currents[i];
                const disabled = c.disabled;
                ctx.fillStyle = disabled ? 'rgba(56, 242, 255, 0.04)' : 'rgba(56, 242, 255, 0.13)';
                ctx.strokeStyle = disabled ? 'rgba(56, 242, 255, 0.15)' : 'rgba(56, 242, 255, 0.45)';
                ctx.lineWidth = 1.5;
                ctx.fillRect(c.x, c.y, c.w, c.h);
                ctx.strokeRect(c.x, c.y, c.w, c.h);
                if (disabled) continue;

                // Animated stream chevrons
                const dirAngle = Math.atan2(c.dy, c.dx);
                const cx = c.x + c.w / 2;
                const cy = c.y + c.h / 2;
                const span = Math.max(c.w, c.h);
                const step = 36;
                const offset = (time * 85) % step;

                ctx.strokeStyle = 'rgba(126, 249, 255, 0.65)';
                ctx.lineWidth = 2.2;
                for (let d = -span / 2; d < span / 2; d += step) {
                    const dist = d + offset;
                    if (Math.abs(dist) > span * 0.45) continue;
                    const px = cx + Math.cos(dirAngle) * dist;
                    const py = cy + Math.sin(dirAngle) * dist;
                    ctx.save();
                    ctx.translate(px, py);
                    ctx.rotate(dirAngle);
                    ctx.beginPath();
                    ctx.moveTo(-7, -8);
                    ctx.lineTo(3, 0);
                    ctx.lineTo(-7, 8);
                    ctx.stroke();
                    ctx.restore();
                }
            }
            ctx.restore();
        },

        _drawTiles(ctx, level, pal, camera, viewW, viewH) {
            const startCol = Math.max(0, Math.floor(camera.x / T) - 1);
            const endCol = Math.min(level.cols - 1, Math.ceil((camera.x + viewW) / T) + 1);
            const startRow = Math.max(0, Math.floor(camera.y / T) - 1);
            const endRow = Math.min(level.rows - 1, Math.ceil((camera.y + viewH) / T) + 1);

            for (let r = startRow; r <= endRow; r++) {
                for (let c = startCol; c <= endCol; c++) {
                    const ch = level.grid[r][c];
                    if (ch !== '#') continue;

                    const x = c * T;
                    const y = r * T;

                    ctx.fillStyle = pal.wallFill;
                    ctx.fillRect(x, y, T, T);

                    // Top highlight if open above
                    const openAbove = r > 0 && level.grid[r - 1][c] !== '#';
                    if (openAbove) {
                        ctx.fillStyle = pal.wallTop;
                        ctx.fillRect(x, y, T, 10);
                        ctx.fillStyle = pal.wallStroke;
                        ctx.globalAlpha = 0.45;
                        ctx.fillRect(x, y, T, 2.5);
                        ctx.globalAlpha = 1;
                    }

                    // Subtle masonry / reef texture
                    ctx.strokeStyle = 'rgba(0, 212, 200, 0.14)';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
                    if ((r + c) % 3 === 0) {
                        ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
                        ctx.fillRect(x + 8, y + 14, T - 16, T - 24);
                    }
                }
            }
        },

        _drawDecorations(ctx, decorations, time, camera, viewW, viewH) {
            if (!decorations) return;
            const minX = camera.x - 80;
            const maxX = camera.x + viewW + 80;
            const minY = camera.y - 90;
            const maxY = camera.y + viewH + 80;

            for (let i = 0; i < decorations.length; i++) {
                const d = decorations[i];
                if (d.x < minX || d.x > maxX || d.y < minY || d.y > maxY) {
                    continue;
                }

                const kind = d.kind;
                const phase = d.phase || 0;
                const scale = d.scale || 1;

                if (kind === 'tallSeaweed' || kind === 'kelp') {
                    this._drawTallSeaweed(ctx, d, time, phase);
                } else if (kind === 'seaGrass') {
                    this._drawSeaGrass(ctx, d, time, phase);
                } else if (kind === 'floatingPlant') {
                    this._drawFloatingPlant(ctx, d, time, phase);
                } else if (kind === 'vine') {
                    this._drawUnderwaterVine(ctx, d, time, phase);
                } else if (kind === 'smallFlora') {
                    this._drawSmallFlora(ctx, d, time, phase);
                } else if (kind === 'branchingCoral' || kind === 'coral') {
                    this._drawBranchingCoral(ctx, d, time, phase, scale);
                } else if (kind === 'fanCoral') {
                    this._drawFanCoral(ctx, d, time, phase, scale);
                } else if (kind === 'tubeCoral') {
                    this._drawTubeCoral(ctx, d, time, phase, scale);
                } else if (kind === 'softCoral') {
                    this._drawSoftCoral(ctx, d, time, phase, scale);
                } else if (kind === 'reefCluster') {
                    this._drawReefCluster(ctx, d, time, phase, scale);
                } else if (kind === 'pillar') {
                    ctx.save();
                    ctx.fillStyle = 'rgba(255, 209, 102, 0.12)';
                    ctx.fillRect(d.x - 10, d.y - 36, 20, 36);
                    ctx.strokeStyle = 'rgba(255, 209, 102, 0.35)';
                    ctx.lineWidth = 1.5;
                    ctx.strokeRect(d.x - 10, d.y - 36, 20, 36);
                    // Subtle overgrown moss at pillar base
                    ctx.fillStyle = 'rgba(16, 185, 129, 0.45)';
                    ctx.beginPath();
                    ctx.ellipse(d.x - 5, d.y - 2, 7, 3, 0, Math.PI, Math.PI * 2);
                    ctx.ellipse(d.x + 6, d.y - 2, 6, 2.5, 0, Math.PI, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                }
            }
        },

        _drawTallSeaweed(ctx, d, time, phase) {
            const h = d.height || 38;
            const sway1 = Math.sin(time * 1.45 + phase) * 6;
            const sway2 = Math.sin(time * 1.45 + phase - 0.9) * 11;
            const sway3 = Math.sin(time * 1.45 + phase - 1.8) * 14;

            ctx.save();
            if (d.glow) {
                ctx.fillStyle = d.color;
                ctx.globalAlpha = 0.08;
                ctx.beginPath();
                ctx.arc(d.x + sway2 * 0.6, d.y - h * 0.65, 18, 0, Math.PI * 2);
                ctx.fill();
            }

            // Secondary shorter stalk
            ctx.strokeStyle = d.color;
            ctx.globalAlpha = 0.65;
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(d.x - 4, d.y);
            ctx.quadraticCurveTo(d.x - 4 + sway1 * 0.7, d.y - h * 0.35, d.x - 5 + sway2 * 0.8, d.y - h * 0.72);
            ctx.stroke();

            // Primary undulating ribbon stalk
            ctx.globalAlpha = 0.88;
            ctx.lineWidth = 3.6;
            ctx.beginPath();
            ctx.moveTo(d.x, d.y);
            ctx.bezierCurveTo(
                d.x + sway1, d.y - h * 0.33,
                d.x + sway2, d.y - h * 0.66,
                d.x + sway3, d.y - h
            );
            ctx.stroke();

            // Alternating leaf blades along stalk
            ctx.fillStyle = d.color;
            ctx.globalAlpha = 0.72;
            const leafCount = 4;
            for (let j = 1; j <= leafCount; j++) {
                const t = j / (leafCount + 0.5);
                const lx = d.x + sway1 * (1 - t) + sway3 * t;
                const ly = d.y - h * t;
                const dir = j % 2 === 0 ? 1 : -1;
                ctx.beginPath();
                ctx.ellipse(lx + dir * 5.5, ly, 6.2, 2.6, dir * 0.45 + sway2 * 0.02, 0, Math.PI * 2);
                ctx.fill();
            }

            if (d.glow) {
                ctx.fillStyle = d.accentColor || '#38f2ff';
                ctx.globalAlpha = 0.55 + Math.sin(time * 2.2 + phase) * 0.25;
                ctx.beginPath();
                ctx.arc(d.x + sway3, d.y - h, 2.2, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        },

        _drawSeaGrass(ctx, d, time, phase) {
            const h = d.height || 26;
            const blades = d.blades || 5;
            ctx.save();
            ctx.strokeStyle = d.color;
            ctx.lineCap = 'round';
            ctx.lineWidth = 2.4;

            for (let b = 0; b < blades; b++) {
                const offset = (b - (blades - 1) * 0.5) * 4.2;
                const bh = h * (0.72 + ((b * 37) % 10) * 0.032);
                const sway = Math.sin(time * 1.7 + phase + b * 0.55) * (6 + b * 0.8);
                ctx.globalAlpha = 0.68 + (b % 2) * 0.16;
                ctx.beginPath();
                ctx.moveTo(d.x + offset, d.y);
                ctx.quadraticCurveTo(
                    d.x + offset + sway * 0.4, d.y - bh * 0.55,
                    d.x + offset + sway, d.y - bh
                );
                ctx.stroke();
            }
            ctx.restore();
        },

        _drawFloatingPlant(ctx, d, time, phase) {
            const h = d.height || 36;
            const sway = Math.sin(time * 1.3 + phase) * 8;
            const bob = Math.sin(time * 2.1 + phase) * 2.2;

            ctx.save();
            // Tethered buoyant stems
            ctx.strokeStyle = d.color;
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.globalAlpha = 0.78;

            for (let s = -1; s <= 1; s += 2) {
                const topX = d.x + s * 7 + sway * (0.8 + s * 0.15);
                const topY = d.y - h * (s < 0 ? 0.78 : 1) + bob;
                ctx.beginPath();
                ctx.moveTo(d.x + s * 2, d.y);
                ctx.quadraticCurveTo(d.x + s * 5 + sway * 0.4, d.y - h * 0.5, topX, topY);
                ctx.stroke();

                // Buoyant floating frond
                ctx.fillStyle = d.color;
                ctx.beginPath();
                ctx.ellipse(topX, topY, 6.5, 3.2, sway * 0.03 + s * 0.25, 0, Math.PI * 2);
                ctx.fill();

                // Tiny air-bladder pearl
                ctx.fillStyle = d.accentColor || '#7ef9ff';
                ctx.globalAlpha = d.glow ? 0.75 : 0.55;
                ctx.beginPath();
                ctx.arc(topX + s * 2, topY - 3, 2, 0, Math.PI * 2);
                ctx.fill();
                ctx.globalAlpha = 0.78;
            }
            ctx.restore();
        },

        _drawUnderwaterVine(ctx, d, time, phase) {
            const h = d.height || 28;
            const sway1 = Math.sin(time * 1.35 + phase) * 5;
            const sway2 = Math.sin(time * 1.35 + phase - 1.1) * 9;

            ctx.save();
            ctx.strokeStyle = d.color;
            ctx.lineWidth = 2.4;
            ctx.lineCap = 'round';
            ctx.globalAlpha = 0.78;
            ctx.beginPath();
            ctx.moveTo(d.x, d.y);
            ctx.quadraticCurveTo(d.x + sway1, d.y + h * 0.5, d.x + sway2, d.y + h);
            ctx.stroke();

            // Hanging leaves along vine
            ctx.fillStyle = d.color;
            for (let j = 1; j <= 3; j++) {
                const t = j / 3.5;
                const lx = d.x + sway1 * (1 - t) + sway2 * t;
                const ly = d.y + h * t;
                const dir = j % 2 === 0 ? 1 : -1;
                ctx.beginPath();
                ctx.ellipse(lx + dir * 4, ly, 4.5, 2.1, dir * 0.5, 0, Math.PI * 2);
                ctx.fill();
            }

            if (d.glow) {
                ctx.fillStyle = d.accentColor || '#38f2ff';
                ctx.globalAlpha = 0.55 + Math.sin(time * 2.0 + phase) * 0.25;
                ctx.beginPath();
                ctx.arc(d.x + sway2, d.y + h, 2.2, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        },

        _drawSmallFlora(ctx, d, time, phase) {
            const sway = Math.sin(time * 1.9 + phase) * 2.5;
            ctx.save();
            // Seabed moss cushion
            ctx.fillStyle = d.color;
            ctx.globalAlpha = 0.65;
            ctx.beginPath();
            ctx.ellipse(d.x, d.y - 2, 10, 4, 0, Math.PI, Math.PI * 2);
            ctx.fill();

            // Small swaying shoots
            ctx.strokeStyle = d.color;
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.globalAlpha = 0.82;
            ctx.beginPath();
            ctx.moveTo(d.x - 4, d.y - 2);
            ctx.lineTo(d.x - 5 + sway, d.y - 11);
            ctx.moveTo(d.x + 3, d.y - 2);
            ctx.lineTo(d.x + 4 + sway * 0.8, d.y - 13);
            ctx.stroke();

            // Tiny polyp buds
            ctx.fillStyle = d.accentColor || '#ffd166';
            ctx.globalAlpha = d.glow ? (0.7 + Math.sin(time * 2.4 + phase) * 0.25) : 0.78;
            ctx.beginPath();
            ctx.arc(d.x - 5 + sway, d.y - 12, 2, 0, Math.PI * 2);
            ctx.arc(d.x + 4 + sway * 0.8, d.y - 14, 2.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        },

        _drawBranchingCoral(ctx, d, time, phase, scale) {
            const sway = Math.sin(time * 1.15 + phase) * 1.8;
            ctx.save();
            ctx.translate(d.x, d.y);
            ctx.scale(scale, scale);

            if (d.glow) {
                ctx.fillStyle = d.color;
                ctx.globalAlpha = 0.1;
                ctx.beginPath();
                ctx.arc(0, -18, 22, 0, Math.PI * 2);
                ctx.fill();
            }

            // Small reef base
            ctx.fillStyle = 'rgba(15, 45, 70, 0.7)';
            ctx.beginPath();
            ctx.ellipse(0, -1, 11, 4, 0, Math.PI, Math.PI * 2);
            ctx.fill();

            // Main branching skeleton
            ctx.strokeStyle = d.color;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.globalAlpha = 0.88;
            ctx.lineWidth = 4.5;
            ctx.beginPath();
            ctx.moveTo(0, -2);
            ctx.lineTo(sway * 0.4, -15);
            ctx.stroke();

            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(sway * 0.3, -10);
            ctx.lineTo(-10 + sway * 0.7, -22);
            ctx.lineTo(-14 + sway, -30);
            ctx.moveTo(-7 + sway * 0.6, -19);
            ctx.lineTo(-4 + sway * 0.9, -29);
            ctx.moveTo(sway * 0.35, -13);
            ctx.lineTo(9 + sway * 0.7, -23);
            ctx.lineTo(13 + sway, -31);
            ctx.moveTo(6 + sway * 0.6, -20);
            ctx.lineTo(4 + sway * 0.9, -28);
            ctx.stroke();

            // Bright coral tips
            ctx.fillStyle = d.glow ? (d.accentColor || '#7ef9ff') : '#fff5f8';
            ctx.globalAlpha = d.glow ? (0.75 + Math.sin(time * 2.2 + phase) * 0.2) : 0.85;
            ctx.beginPath();
            ctx.arc(-14 + sway, -30, 2.2, 0, Math.PI * 2);
            ctx.arc(-4 + sway * 0.9, -29, 2.0, 0, Math.PI * 2);
            ctx.arc(13 + sway, -31, 2.2, 0, Math.PI * 2);
            ctx.arc(4 + sway * 0.9, -28, 2.0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        },

        _drawFanCoral(ctx, d, time, phase, scale) {
            const sway = Math.sin(time * 1.25 + phase) * 2.4;
            ctx.save();
            ctx.translate(d.x, d.y);
            ctx.scale(scale, scale);

            if (d.glow) {
                ctx.fillStyle = d.color;
                ctx.globalAlpha = 0.09;
                ctx.beginPath();
                ctx.arc(sway * 0.5, -18, 21, 0, Math.PI * 2);
                ctx.fill();
            }

            // Translucent fan membrane
            ctx.fillStyle = d.color;
            ctx.globalAlpha = 0.24;
            ctx.beginPath();
            ctx.moveTo(0, -6);
            ctx.quadraticCurveTo(-18 + sway * 0.5, -16, -14 + sway, -30);
            ctx.quadraticCurveTo(sway, -36, 14 + sway, -30);
            ctx.quadraticCurveTo(18 + sway * 0.5, -16, 0, -6);
            ctx.fill();

            // Radiating lacy ribs
            ctx.strokeStyle = d.color;
            ctx.lineCap = 'round';
            ctx.globalAlpha = 0.86;
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -8);
            ctx.stroke();

            ctx.lineWidth = 1.6;
            ctx.beginPath();
            for (let r = -3; r <= 3; r++) {
                const tx = r * 4.4 + sway;
                const ty = -29 + Math.abs(r) * 1.5;
                ctx.moveTo(0, -7);
                ctx.quadraticCurveTo(r * 2.2 + sway * 0.4, -18, tx, ty);
            }
            ctx.stroke();

            // Delicate outer rim arc
            ctx.strokeStyle = d.accentColor || '#fff5f8';
            ctx.globalAlpha = 0.55;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(sway * 0.6, -10, 20, -Math.PI * 0.82, -Math.PI * 0.18);
            ctx.stroke();
            ctx.restore();
        },

        _drawTubeCoral(ctx, d, time, phase, scale) {
            const pulse = 0.85 + Math.sin(time * 2.0 + phase) * 0.15;
            ctx.save();
            ctx.translate(d.x, d.y);
            ctx.scale(scale, scale);

            if (d.glow) {
                ctx.fillStyle = d.color;
                ctx.globalAlpha = 0.11 * pulse;
                ctx.beginPath();
                ctx.arc(0, -18, 20, 0, Math.PI * 2);
                ctx.fill();
            }

            for (let t = 0; t < TUBE_CORAL_SHAPES.length; t++) {
                const tb = TUBE_CORAL_SHAPES[t];
                const topX = tb.ox + tb.tilt;
                const topY = -tb.h;

                // Tube body
                ctx.fillStyle = d.color;
                ctx.globalAlpha = 0.82;
                ctx.beginPath();
                ctx.moveTo(tb.ox - tb.w * 0.5, 0);
                ctx.lineTo(topX - tb.w * 0.55, topY);
                ctx.lineTo(topX + tb.w * 0.55, topY);
                ctx.lineTo(tb.ox + tb.w * 0.5, 0);
                ctx.closePath();
                ctx.fill();

                // Rim & hollow opening
                ctx.fillStyle = d.accentColor || '#fff5f8';
                ctx.globalAlpha = d.glow ? 0.85 * pulse : 0.72;
                ctx.beginPath();
                ctx.ellipse(topX, topY, tb.w * 0.6, 2.3, 0, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = 'rgba(2, 12, 27, 0.75)';
                ctx.beginPath();
                ctx.ellipse(topX, topY, tb.w * 0.34, 1.3, 0, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        },

        _drawSoftCoral(ctx, d, time, phase, scale) {
            ctx.save();
            ctx.translate(d.x, d.y);
            ctx.scale(scale, scale);

            if (d.glow) {
                ctx.fillStyle = d.color;
                ctx.globalAlpha = 0.1;
                ctx.beginPath();
                ctx.arc(0, -14, 19, 0, Math.PI * 2);
                ctx.fill();
            }

            // Cushioned base
            ctx.fillStyle = d.color;
            ctx.globalAlpha = 0.72;
            ctx.beginPath();
            ctx.ellipse(0, -3, 12, 5, 0, Math.PI, Math.PI * 2);
            ctx.fill();

            // Swaying soft polyps
            ctx.strokeStyle = d.color;
            ctx.lineCap = 'round';
            ctx.lineWidth = 3.2;
            for (let p = -2; p <= 2; p++) {
                const sway = Math.sin(time * 1.65 + phase + p * 0.65) * 3.2;
                const px = p * 5 + sway;
                const py = -17 - (2 - Math.abs(p)) * 3.5;
                ctx.globalAlpha = 0.84;
                ctx.beginPath();
                ctx.moveTo(p * 3, -3);
                ctx.quadraticCurveTo(p * 4 + sway * 0.4, py * 0.55, px, py);
                ctx.stroke();

                ctx.fillStyle = d.accentColor || '#fff5f8';
                ctx.globalAlpha = d.glow ? 0.88 : 0.75;
                ctx.beginPath();
                ctx.arc(px, py, 2.6, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        },

        _drawReefCluster(ctx, d, time, phase, scale) {
            const sway = Math.sin(time * 1.3 + phase) * 1.5;
            ctx.save();
            ctx.translate(d.x, d.y);
            ctx.scale(scale, scale);

            // Layered reef rock mound
            ctx.fillStyle = 'rgba(18, 48, 74, 0.85)';
            ctx.beginPath();
            ctx.ellipse(-4, -3, 11, 5.5, 0, Math.PI, Math.PI * 2);
            ctx.ellipse(6, -2, 8, 4.5, 0, Math.PI, Math.PI * 2);
            ctx.fill();

            // Mini coral bud & encrustation
            ctx.strokeStyle = d.color;
            ctx.lineWidth = 2.6;
            ctx.lineCap = 'round';
            ctx.globalAlpha = 0.85;
            ctx.beginPath();
            ctx.moveTo(-4, -6);
            ctx.lineTo(-6 + sway, -16);
            ctx.moveTo(-5 + sway * 0.5, -11);
            ctx.lineTo(-1 + sway, -15);
            ctx.stroke();

            ctx.fillStyle = d.accentColor || '#ff6b8b';
            ctx.globalAlpha = 0.85;
            ctx.beginPath();
            ctx.arc(6, -6, 3.2, 0, Math.PI * 2);
            ctx.arc(10, -4, 2.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        },

        _drawFish(ctx, ambient, time, camera, viewW, viewH, theme) {
            if (!ambient) return;
            const fishList = ambient.fish || [];
            const creatures = ambient.creatures || [];
            const pad = 72;
            const minX = camera ? camera.x - pad : -9999;
            const maxX = camera ? camera.x + viewW + pad : 99999;
            const minY = camera ? camera.y - pad : -9999;
            const maxY = camera ? camera.y + viewH + pad : 99999;

            // Larger gentle background creatures (jellyfish, turtles, manta rays)
            for (let i = 0; i < creatures.length; i++) {
                const c = creatures[i];
                if (c.x < minX || c.x > maxX || c.y < minY || c.y > maxY) continue;
                if (c.kind === 'jelly') {
                    this._drawPeacefulJelly(ctx, c, time, theme);
                } else if (c.kind === 'turtle') {
                    this._drawSeaTurtle(ctx, c, time);
                } else if (c.kind === 'manta') {
                    this._drawMantaRay(ctx, c, time);
                }
            }

            // Tropical, blue/yellow reef, schooling, and deep-sea fish
            for (let i = 0; i < fishList.length; i++) {
                const f = fishList[i];
                if (f.x < minX || f.x > maxX || f.y < minY || f.y > maxY) continue;
                this._drawSingleFish(ctx, f, time, theme);
            }
        },

        _drawSingleFish(ctx, f, time, theme) {
            const blend = f.facingBlend !== undefined ? f.facingBlend : (f.vx >= 0 ? 1 : -1);
            const sx = Math.abs(blend) < 0.18 ? (blend >= 0 ? 0.18 : -0.18) : blend;
            const s = f.size;
            const wag = Math.sin(time * (f.wagSpeed || 8) + f.phase);
            const tailWag = wag * s * 0.28;
            const finFlap = Math.cos(time * (f.wagSpeed || 8) * 0.9 + f.phase) * s * 0.16;
            const depth = f.depth !== undefined ? f.depth : 0.85;
            const baseAlpha = theme === 'abyss'
                ? (f.kind === 'deepfish' ? 0.62 : 0.45)
                : (f.kind === 'school' ? 0.58 : 0.68);

            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.scale(sx, 1);
            ctx.rotate(f.pitch || 0);
            ctx.globalAlpha = baseAlpha * (0.62 + depth * 0.38);

            if (f.kind === 'deepfish') {
                // Soft bioluminescent outer glow (layered low-alpha circle, no shadowBlur)
                ctx.fillStyle = f.accentColor;
                ctx.globalAlpha = 0.12 * depth;
                ctx.beginPath();
                ctx.arc(0, 0, s * 1.45, 0, Math.PI * 2);
                ctx.fill();
                ctx.globalAlpha = baseAlpha * (0.65 + depth * 0.35);

                // Slender deep-sea body
                ctx.fillStyle = f.color;
                ctx.beginPath();
                ctx.ellipse(0, 0, s, s * 0.42, 0, 0, Math.PI * 2);
                ctx.fill();

                // Delicate glowing tail
                ctx.fillStyle = f.finColor;
                ctx.globalAlpha *= 0.65;
                ctx.beginPath();
                ctx.moveTo(-s * 0.85, 0);
                ctx.lineTo(-s * 1.55, -s * 0.4 + tailWag);
                ctx.lineTo(-s * 1.32, tailWag * 0.35);
                ctx.lineTo(-s * 1.55, s * 0.4 + tailWag);
                ctx.closePath();
                ctx.fill();

                // Tiny bioluminescent spots + delicate lure filament
                ctx.globalAlpha = 0.78 * depth;
                ctx.fillStyle = f.accentColor;
                ctx.beginPath();
                ctx.arc(-s * 0.3, s * 0.06, Math.max(0.9, s * 0.1), 0, Math.PI * 2);
                ctx.arc(s * 0.08, s * 0.08, Math.max(0.9, s * 0.09), 0, Math.PI * 2);
                ctx.arc(s * 0.45, -s * 0.08, Math.max(1.1, s * 0.12), 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = f.accentColor;
                ctx.lineWidth = 0.8;
                ctx.beginPath();
                ctx.moveTo(s * 0.7, -s * 0.25);
                ctx.quadraticCurveTo(s * 1.05, -s * 0.62, s * 1.28, -s * 0.3 + wag * 1.2);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(s * 1.28, -s * 0.3 + wag * 1.2, Math.max(1.3, s * 0.14), 0, Math.PI * 2);
                ctx.fill();
            } else {
                // Forked animated tail
                ctx.fillStyle = f.kind === 'reef' ? f.accentColor : f.finColor;
                ctx.beginPath();
                ctx.moveTo(-s * 0.78, 0);
                ctx.lineTo(-s * 1.48, -s * 0.48 + tailWag);
                ctx.lineTo(-s * 1.22, tailWag * 0.3);
                ctx.lineTo(-s * 1.48, s * 0.48 + tailWag);
                ctx.closePath();
                ctx.fill();

                // Dorsal fin (subtle flutter)
                ctx.fillStyle = f.finColor;
                ctx.globalAlpha *= 0.85;
                ctx.beginPath();
                ctx.moveTo(-s * 0.35, -s * 0.38);
                ctx.quadraticCurveTo(s * 0.05, -s * 0.78 + finFlap * 0.5, s * 0.38, -s * 0.34);
                ctx.closePath();
                ctx.fill();
                ctx.globalAlpha = baseAlpha * (0.62 + depth * 0.38);

                // Smooth curved body
                ctx.fillStyle = f.color;
                ctx.beginPath();
                ctx.ellipse(0, 0, s, s * (f.kind === 'reef' ? 0.58 : (f.kind === 'school' ? 0.42 : 0.52)), 0, 0, Math.PI * 2);
                ctx.fill();

                // Species stripe / accent markings
                if (f.kind === 'reef') {
                    // Blue & yellow reef fish dorsal/belly stripe
                    ctx.fillStyle = f.accentColor;
                    ctx.beginPath();
                    ctx.ellipse(s * 0.08, -s * 0.24, s * 0.56, s * 0.14, -0.08, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
                    ctx.fillRect(-s * 0.06, -s * 0.2, s * 0.12, s * 0.5);
                } else if (f.kind === 'tropical') {
                    ctx.fillStyle = f.accentColor;
                    ctx.globalAlpha *= 0.65;
                    ctx.beginPath();
                    ctx.roundRect(-s * 0.18, -s * 0.42, s * 0.18, s * 0.84, 2);
                    ctx.roundRect(-s * 0.52, -s * 0.34, s * 0.14, s * 0.68, 2);
                    ctx.fill();
                    ctx.globalAlpha = baseAlpha * (0.62 + depth * 0.38);
                }

                // Small fluttering pectoral fin
                ctx.fillStyle = f.finColor;
                ctx.globalAlpha *= 0.72;
                ctx.beginPath();
                ctx.ellipse(s * 0.12, s * 0.18 + finFlap * 0.4, s * 0.26, s * 0.13, 0.45 + wag * 0.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.globalAlpha = baseAlpha * (0.62 + depth * 0.38);

                // Crisp eye + tiny highlight
                ctx.fillStyle = '#020c1b';
                ctx.beginPath();
                ctx.arc(s * 0.5, -s * 0.1, Math.max(1.0, s * 0.14), 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
                ctx.beginPath();
                ctx.arc(s * 0.53, -s * 0.13, Math.max(0.45, s * 0.05), 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        },

        _drawPeacefulJelly(ctx, c, time, theme) {
            const s = c.size;
            const pulse = Math.sin(time * (c.pulseSpeed || 2) + c.phase);
            const squishX = 1 + pulse * 0.12;
            const squishY = 1 - pulse * 0.14;
            const alphaBase = theme === 'abyss' ? 0.54 : 0.42;

            ctx.save();
            ctx.translate(c.x, c.y);
            ctx.rotate(c.pitch || 0);

            // Soft tranquil outer glow (distinct cool cyan/aqua/indigo vs dangerous hot-pink hazards)
            ctx.globalAlpha = alphaBase * 0.32;
            ctx.fillStyle = `rgb(${c.glowRgb})`;
            ctx.beginPath();
            ctx.arc(0, -s * 0.1, s * 1.6, 0, Math.PI * 2);
            ctx.fill();

            // Delicate wispy trailing tentacles
            ctx.globalAlpha = alphaBase * 0.72;
            ctx.strokeStyle = c.color;
            ctx.lineWidth = 1.25;
            ctx.lineCap = 'round';
            for (let t = -2; t <= 2; t++) {
                const sway = Math.sin(time * 2.8 + c.phase + t * 0.9) * (s * 0.28);
                const len = s * (1.25 + (2 - Math.abs(t)) * 0.22);
                ctx.beginPath();
                ctx.moveTo(t * s * 0.26 * squishX, s * 0.08);
                ctx.quadraticCurveTo(t * s * 0.22 + sway, len * 0.55, t * s * 0.18 - sway * 0.5, len);
                ctx.stroke();
            }

            // Translucent moon-jelly bell dome
            ctx.globalAlpha = alphaBase * 0.78;
            ctx.fillStyle = c.color;
            ctx.strokeStyle = c.accentColor;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.ellipse(0, 0, s * squishX, s * 0.72 * squishY, 0, Math.PI, 0, false);
            ctx.quadraticCurveTo(s * 0.5 * squishX, s * 0.18, 0, s * 0.08);
            ctx.quadraticCurveTo(-s * 0.5 * squishX, s * 0.18, -s * squishX, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Soft inner bioluminescent highlight crescent
            ctx.globalAlpha = alphaBase * 0.65;
            ctx.fillStyle = c.accentColor;
            ctx.beginPath();
            ctx.ellipse(-s * 0.22, -s * 0.26 * squishY, s * 0.34, s * 0.14, -0.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        },

        _drawSeaTurtle(ctx, c, time) {
            const blend = c.facingBlend !== undefined ? c.facingBlend : 1;
            const sx = Math.abs(blend) < 0.2 ? (blend >= 0 ? 0.2 : -0.2) : blend;
            const s = c.size;
            const stroke = Math.sin(time * 2.4 + c.phase);
            const alphaBase = 0.58 * (0.68 + (c.depth || 0.75) * 0.32);

            ctx.save();
            ctx.translate(c.x, c.y);
            ctx.scale(sx, 1);
            ctx.rotate(c.pitch || 0);
            ctx.globalAlpha = alphaBase;

            // Back flipper (depth shaded)
            ctx.fillStyle = '#0d4f49';
            ctx.beginPath();
            ctx.ellipse(-s * 0.68, s * 0.26 - stroke * 2.2, s * 0.3, s * 0.13, 0.35 + stroke * 0.22, 0, Math.PI * 2);
            ctx.fill();

            // Gentle extended head
            ctx.fillStyle = c.accentColor;
            ctx.beginPath();
            ctx.ellipse(s * 0.92, -s * 0.02 + stroke * 0.6, s * 0.26, s * 0.16, -0.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#020c1b';
            ctx.beginPath();
            ctx.arc(s * 1.0, -s * 0.06 + stroke * 0.6, 1.3, 0, Math.PI * 2);
            ctx.fill();

            // Patterned domed shell (carapace)
            ctx.fillStyle = c.color;
            ctx.strokeStyle = c.accentColor;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.ellipse(0, -s * 0.04, s * 0.82, s * 0.48, 0, Math.PI * 1.02, -0.02, false);
            ctx.quadraticCurveTo(s * 0.2, s * 0.22, -s * 0.82, s * 0.08);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Subtle shell ridges
            ctx.strokeStyle = 'rgba(204, 251, 241, 0.42)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(-s * 0.4, -s * 0.34);
            ctx.lineTo(-s * 0.32, s * 0.05);
            ctx.moveTo(0, -s * 0.48);
            ctx.lineTo(0, s * 0.08);
            ctx.moveTo(s * 0.4, -s * 0.36);
            ctx.lineTo(s * 0.34, s * 0.06);
            ctx.stroke();

            // Smoothly gliding front flipper
            ctx.fillStyle = c.accentColor;
            ctx.beginPath();
            ctx.ellipse(s * 0.22, s * 0.22 + stroke * 3.8, s * 0.44, s * 0.15, 0.38 + stroke * 0.38, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        },

        _drawMantaRay(ctx, c, time) {
            const blend = c.facingBlend !== undefined ? c.facingBlend : 1;
            const sx = Math.abs(blend) < 0.2 ? (blend >= 0 ? 0.2 : -0.2) : blend;
            const s = c.size;
            const flap = Math.sin(time * (c.pulseSpeed || 1.75) + c.phase);
            const alphaBase = 0.56 * (0.65 + (c.depth || 0.78) * 0.35);

            ctx.save();
            ctx.translate(c.x, c.y);
            ctx.scale(sx, 1);
            ctx.rotate(c.pitch || 0);

            // Very soft aquatic aura under ray
            ctx.globalAlpha = alphaBase * 0.18;
            ctx.fillStyle = `rgb(${c.glowRgb})`;
            ctx.beginPath();
            ctx.ellipse(0, 0, s * 1.15, s * 0.52, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalAlpha = alphaBase;
            // Long slender gliding whip tail
            ctx.strokeStyle = c.accentColor;
            ctx.lineWidth = 1.6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-s * 0.72, 0);
            ctx.quadraticCurveTo(-s * 1.3, flap * s * 0.16, -s * 1.85, -flap * s * 0.2);
            ctx.stroke();

            // Upper undulating wing (far side)
            ctx.fillStyle = c.color;
            ctx.beginPath();
            ctx.moveTo(s * 0.62, -s * 0.06);
            ctx.quadraticCurveTo(-s * 0.05, -s * (0.95 + flap * 0.28), -s * 0.58, -s * (0.28 + flap * 0.12));
            ctx.lineTo(-s * 0.78, 0);
            ctx.closePath();
            ctx.fill();

            // Lower sweeping wing + pale cyan belly rim
            ctx.fillStyle = '#0f2544';
            ctx.strokeStyle = c.accentColor;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(s * 0.68, 0);
            ctx.quadraticCurveTo(s * 0.04, s * (0.86 - flap * 0.28), -s * 0.52, s * (0.26 - flap * 0.1));
            ctx.lineTo(-s * 0.76, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Streamlined head & subtle cephalic fins
            ctx.fillStyle = c.color;
            ctx.beginPath();
            ctx.ellipse(s * 0.36, 0, s * 0.42, s * 0.2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = c.accentColor;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(s * 0.62, -s * 0.1);
            ctx.lineTo(s * 0.92, -s * 0.16);
            ctx.moveTo(s * 0.62, s * 0.1);
            ctx.lineTo(s * 0.92, s * 0.15);
            ctx.stroke();
            ctx.restore();
        },

        _drawMechanisms(ctx, state, time) {
            // Pressure plates
            if (state.pressurePlates) {
                for (let i = 0; i < state.pressurePlates.length; i++) {
                    const p = state.pressurePlates[i];
                    ctx.save();
                    ctx.translate(p.x, p.y);
                    const active = p.activated;
                    ctx.fillStyle = active ? 'rgba(52, 211, 153, 0.25)' : 'rgba(255, 209, 102, 0.16)';
                    ctx.strokeStyle = active ? '#34d399' : '#ffd166';
                    ctx.lineWidth = 2.5;
                    ctx.beginPath();
                    ctx.roundRect(-18, -18, 36, 36, 6);
                    ctx.fill();
                    ctx.stroke();

                    ctx.fillStyle = active ? '#6ee7b7' : '#f59e0b';
                    ctx.beginPath();
                    ctx.arc(0, 0, active ? 9 : 6, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                }
            }

            // Rune Switches
            if (state.switches) {
                for (let i = 0; i < state.switches.length; i++) {
                    const sw = state.switches[i];
                    const pulse = 0.75 + Math.sin(time * 4 + i) * 0.25;
                    ctx.save();
                    ctx.translate(sw.x, sw.y);
                    ctx.fillStyle = sw.activated ? 'rgba(56, 242, 255, 0.3)' : 'rgba(255, 209, 102, 0.15)';
                    ctx.strokeStyle = sw.activated ? '#38f2ff' : '#ffd166';
                    ctx.lineWidth = 2.5;
                    ctx.beginPath();
                    ctx.arc(0, 0, 16, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();

                    // Glowing inner rune diamond
                    ctx.rotate(sw.activated ? time * 1.4 : Math.PI / 4);
                    ctx.fillStyle = sw.activated ? '#7ef9ff' : `rgba(255, 209, 102, ${pulse})`;
                    ctx.fillRect(-7, -7, 14, 14);
                    ctx.restore();
                }
            }

            // Block Reset Pedestals
            if (state.resetPedestals) {
                for (let i = 0; i < state.resetPedestals.length; i++) {
                    const rp = state.resetPedestals[i];
                    ctx.save();
                    ctx.translate(rp.x, rp.y);
                    ctx.fillStyle = 'rgba(56, 242, 255, 0.16)';
                    ctx.strokeStyle = '#38f2ff';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(0, 0, 14, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    // Circular reset arrow icon
                    ctx.beginPath();
                    ctx.arc(0, 0, 7, 0.4, Math.PI * 1.85);
                    ctx.stroke();
                    ctx.restore();
                }
            }
        },

        _drawOxygenStations(ctx, stations, time, worldH) {
            if (!stations) return;
            for (let i = 0; i < stations.length; i++) {
                const st = stations[i];
                const pulse = 0.7 + Math.sin(time * 3.5 + i) * 0.3;
                ctx.save();
                ctx.translate(st.x, st.y);

                // Glow aura
                const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 32);
                grad.addColorStop(0, `rgba(56, 242, 255, ${0.42 * pulse})`);
                grad.addColorStop(1, 'rgba(56, 242, 255, 0)');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(0, 0, 32, 0, Math.PI * 2);
                ctx.fill();

                // Tank / Pedestal
                ctx.fillStyle = '#073b5c';
                ctx.strokeStyle = '#7ef9ff';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.roundRect(-12, -16, 24, 32, 8);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = '#38f2ff';
                ctx.font = 'bold 11px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('O2', 0, 1);

                // Rising transparent cyan/turquoise bubbles
                for (let b = 0; b < 4; b++) {
                    const bt = (time * 0.95 + b * 0.25 + i * 0.17) % 1;
                    const by = -16 - bt * 38;
                    const bx = Math.sin(bt * 7.2 + b * 1.6) * (4 + bt * 5);
                    const br = (1.6 + (b % 3) * 0.9) * (0.85 + bt * 0.35);
                    const fade = Math.min(1, bt * 4) * (1 - bt) * this._getSurfaceFade(st.y + by, worldH);
                    if (fade > 0.02) {
                        this._drawSingleBubble(ctx, bx, by, br, fade * 0.65, b % 2 === 0 ? 'cyan' : 'turquoise');
                    }
                }
                ctx.restore();
            }
        },

        _getDoorOrientation(d, level) {
            if (d.w > d.h * 1.15) return 'horizontal';
            if (d.h > d.w * 1.15) return 'vertical';
            if (level && level.grid) {
                const c = Math.floor((d.x + d.w * 0.5) / T);
                const r = Math.floor((d.y + d.h * 0.5) / T);
                const wallTop = r > 0 && level.grid[r - 1] && level.grid[r - 1][c] === '#';
                const wallBottom = r + 1 < level.rows && level.grid[r + 1] && level.grid[r + 1][c] === '#';
                const wallLeft = c > 0 && level.grid[r] && level.grid[r][c - 1] === '#';
                const wallRight = c + 1 < level.cols && level.grid[r] && level.grid[r][c + 1] === '#';
                if (wallTop && wallBottom && !(wallLeft && wallRight)) return 'vertical';
            }
            return 'horizontal';
        },

        _getDoorProgressSummary(d, state) {
            const req = (d && d.requires) || {};
            const counts = (state && state.counts) || { keys: 0, coins: 0, symbols: 0, crystals: 0, artifacts: 0 };
            const plates = (state && state.pressurePlates) || [];
            const switches = (state && state.switches) || [];

            const pips = [];
            const missingParts = [];
            let satisfied = 0;
            let total = 0;

            const addCountReq = (have, need, singular, plural, color) => {
                if (!need) return;
                const clamped = Math.min(have, need);
                satisfied += clamped;
                total += need;
                for (let k = 0; k < need; k++) {
                    pips.push({ met: k < clamped, color });
                }
                if (clamped < need) {
                    missingParts.push(`${clamped}/${need} ${need === 1 ? singular : plural}`);
                }
            };

            addCountReq(counts.keys || 0, req.keys || 0, 'Key', 'Keys', '#ffd166');
            addCountReq(counts.coins || 0, req.coins || 0, 'Coin', 'Coins', '#ffd166');
            addCountReq(counts.symbols || 0, req.symbols || 0, 'Symbol', 'Symbols', '#38f2ff');
            addCountReq(counts.crystals || 0, req.crystals || 0, 'Crystal', 'Crystals', '#38f2ff');
            addCountReq(counts.artifacts || 0, req.artifacts || 0, 'Artifact', 'Artifacts', '#fef08a');

            if (req.plateIds && req.plateIds.length) {
                let metPlates = 0;
                for (let i = 0; i < req.plateIds.length; i++) {
                    const p = plates.find(pl => pl.id === req.plateIds[i]);
                    const ok = !!(p && p.activated);
                    if (ok) metPlates++;
                    pips.push({ met: ok, color: '#34d399' });
                }
                satisfied += metPlates;
                total += req.plateIds.length;
                if (metPlates < req.plateIds.length) {
                    missingParts.push(req.plateIds.length === 1 ? 'Pressure Plate' : `${metPlates}/${req.plateIds.length} Plates`);
                }
            }

            if (req.switchIds && req.switchIds.length) {
                let metSwitches = 0;
                for (let i = 0; i < req.switchIds.length; i++) {
                    const sw = switches.find(x => x.id === req.switchIds[i]);
                    const ok = !!(sw && sw.activated);
                    if (ok) metSwitches++;
                    pips.push({ met: ok, color: '#38f2ff' });
                }
                satisfied += metSwitches;
                total += req.switchIds.length;
                if (metSwitches < req.switchIds.length) {
                    missingParts.push(req.switchIds.length === 1 ? 'Rune Switch' : `${metSwitches}/${req.switchIds.length} Switches`);
                }
            }

            return {
                satisfied,
                total,
                ratio: total > 0 ? satisfied / total : 0,
                pips,
                badgeText: missingParts.length ? missingParts.join(' • ') : 'Vault Sealed'
            };
        },

        _drawVaultLeaf(ctx, x, y, w, h, side, orientation, d, time, readyRatio, unlockPhase, bumpRatio) {
            if (w <= 1 || h <= 1) return;
            const accent = d.color || '#ffd166';
            const pulse = 0.72 + Math.sin(time * 2.6 + (side === 0 ? 0 : 1.1)) * 0.28;
            const glowBoost = Math.min(1, 0.45 + readyRatio * 0.35 + unlockPhase * 0.55);

            ctx.save();
            // Deep oceanic metallic-stone slab gradient
            const grad = orientation === 'horizontal'
                ? ctx.createLinearGradient(x, y, x + w, y + h)
                : ctx.createLinearGradient(x, y, x, y + h);
            grad.addColorStop(0, '#0a1f38');
            grad.addColorStop(0.5, d.isExitDoor ? '#153459' : '#112c4d');
            grad.addColorStop(1, '#08172b');

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.roundRect(x, y, w, h, 3);
            ctx.fill();

            // Outer bronze/gold metallic rim
            ctx.strokeStyle = bumpRatio > 0 ? '#ff8fa3' : accent;
            ctx.lineWidth = d.isExitDoor ? 2.4 : 2;
            ctx.stroke();

            // Inner beveled inset panel
            const pad = Math.min(4.5, Math.min(w, h) * 0.14);
            if (w > pad * 2 + 4 && h > pad * 2 + 4) {
                ctx.fillStyle = 'rgba(4, 15, 30, 0.52)';
                ctx.strokeStyle = `rgba(255, 209, 102, ${(0.34 + unlockPhase * 0.45).toFixed(3)})`;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.roundRect(x + pad, y + pad, w - pad * 2, h - pad * 2, 2);
                ctx.fill();
                ctx.stroke();
            }

            // Corner golden rivets
            const rOff = 3.5;
            if (w >= 16 && h >= 16) {
                ctx.fillStyle = `rgba(254, 240, 138, ${(0.58 + unlockPhase * 0.35).toFixed(3)})`;
                const corners = [
                    [x + rOff, y + rOff],
                    [x + w - rOff, y + rOff],
                    [x + rOff, y + h - rOff],
                    [x + w - rOff, y + h - rOff]
                ];
                for (let c = 0; c < corners.length; c++) {
                    ctx.beginPath();
                    ctx.arc(corners[c][0], corners[c][1], 1.25, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            // Glowing golden & cyan ancient symbols carved into each leaf
            const cx = x + w * 0.5;
            const cy = y + h * 0.5;
            const runeAlpha = Math.min(1, (0.48 + pulse * 0.28) * glowBoost + bumpRatio * 0.28);

            // Energy conduit line connecting leaf runes toward the central seal
            ctx.strokeStyle = `rgba(56, 242, 255, ${(runeAlpha * 0.72).toFixed(3)})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            if (orientation === 'horizontal') {
                const dir = side === 0 ? 1 : -1;
                const startX = cx - dir * Math.max(4, w * 0.28);
                const endX = side === 0 ? x + w - 2 : x + 2;
                ctx.moveTo(startX, cy);
                ctx.lineTo(endX, cy);
            } else {
                const dir = side === 0 ? 1 : -1;
                const startY = cy - dir * Math.max(4, h * 0.24);
                const endY = side === 0 ? y + h - 2 : y + 2;
                ctx.moveTo(cx, startY);
                ctx.lineTo(cx, endY);
            }
            ctx.stroke();

            // Place 1 or 2 ancient rune medallions depending on leaf width (wide doors get symmetric glyphs)
            const glyphCount = orientation === 'horizontal' && w >= 66 ? 2 : 1;
            for (let g = 0; g < glyphCount; g++) {
                const gx = glyphCount === 2 ? x + w * (g === 0 ? 0.34 : 0.68) : (orientation === 'horizontal' ? x + w * (side === 0 ? 0.44 : 0.56) : cx);
                const gy = cy;
                const gs = Math.max(4.5, Math.min(9.5, Math.min(w, h) * 0.24));

                // Soft cyan + gold aura behind rune
                ctx.fillStyle = `rgba(255, 209, 102, ${(runeAlpha * 0.22).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(gx, gy, gs * 1.35, 0, Math.PI * 2);
                ctx.fill();

                // Carved golden diamond rune frame
                ctx.strokeStyle = `rgba(255, 209, 102, ${runeAlpha.toFixed(3)})`;
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(gx, gy - gs);
                ctx.lineTo(gx + gs * 0.82, gy);
                ctx.lineTo(gx, gy + gs);
                ctx.lineTo(gx - gs * 0.82, gy);
                ctx.closePath();
                ctx.stroke();

                // Subtle golden chevron/trident wings on larger panels
                if (gs >= 6) {
                    ctx.strokeStyle = `rgba(254, 240, 138, ${(runeAlpha * 0.72).toFixed(3)})`;
                    ctx.lineWidth = 1.1;
                    ctx.beginPath();
                    ctx.moveTo(gx - gs * 1.15, gy - gs * 0.45);
                    ctx.lineTo(gx - gs * 0.7, gy);
                    ctx.lineTo(gx - gs * 1.15, gy + gs * 0.45);
                    ctx.moveTo(gx + gs * 1.15, gy - gs * 0.45);
                    ctx.lineTo(gx + gs * 0.7, gy);
                    ctx.lineTo(gx + gs * 1.15, gy + gs * 0.45);
                    ctx.stroke();
                }

                // Glowing cyan core jewel inside golden rune
                ctx.fillStyle = `rgba(56, 242, 255, ${Math.min(1, runeAlpha + 0.15).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(gx, gy, Math.max(1.8, gs * 0.34), 0, Math.PI * 2);
                ctx.fill();
            }

            // Reinforced inner seam edge highlight
            ctx.strokeStyle = `rgba(254, 240, 138, ${(0.4 + unlockPhase * 0.5).toFixed(3)})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            if (orientation === 'horizontal') {
                const seamX = side === 0 ? x + w - 1 : x + 1;
                ctx.moveTo(seamX, y + 3);
                ctx.lineTo(seamX, y + h - 3);
            } else {
                const seamY = side === 0 ? y + h - 1 : y + 1;
                ctx.moveTo(x + 3, seamY);
                ctx.lineTo(x + w - 3, seamY);
            }
            ctx.stroke();

            ctx.restore();
        },

        _drawVaultMechanism(ctx, cx, cy, radius, mechAngle, unlockPhase, slideEase, bumpRatio, readyRatio, d, time) {
            const fade = Math.max(0, 1 - slideEase * 1.35);
            if (fade <= 0.02) return;

            const accent = d.color || '#ffd166';
            const pulse = 0.75 + Math.sin(time * 3.4) * 0.25;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.globalAlpha = fade;

            // Soft golden-cyan mechanism halo
            const haloR = radius * (1.65 + unlockPhase * 0.55 + bumpRatio * 0.35);
            const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, haloR);
            if (bumpRatio > 0.1) {
                halo.addColorStop(0, `rgba(255, 107, 139, ${(0.48 * bumpRatio).toFixed(3)})`);
                halo.addColorStop(0.55, `rgba(255, 209, 102, ${(0.3 * bumpRatio).toFixed(3)})`);
            } else {
                halo.addColorStop(0, `rgba(56, 242, 255, ${(0.28 + unlockPhase * 0.45 + readyRatio * 0.16).toFixed(3)})`);
                halo.addColorStop(0.55, `rgba(255, 209, 102, ${(0.22 + unlockPhase * 0.32).toFixed(3)})`);
            }
            halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(0, 0, haloR, 0, Math.PI * 2);
            ctx.fill();

            // Outer rotating notched bronze/gold gear ring
            ctx.save();
            ctx.rotate(mechAngle);
            ctx.fillStyle = '#091b30';
            ctx.strokeStyle = bumpRatio > 0 ? '#ff8fa3' : accent;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // 8 gear teeth + golden tick marks
            const teeth = 8;
            ctx.fillStyle = bumpRatio > 0 ? '#ff8fa3' : '#ffd166';
            for (let t = 0; t < teeth; t++) {
                const a = (Math.PI * 2 * t) / teeth;
                ctx.save();
                ctx.rotate(a);
                ctx.fillRect(radius - 1.5, -1.7, 3.6, 3.4);
                ctx.restore();
            }
            ctx.restore();

            // Inner counter-rotating glowing cyan astrolabe rune ring
            ctx.save();
            ctx.rotate(-mechAngle * 1.45);
            ctx.strokeStyle = unlockPhase > 0.15 ? '#7ef9ff' : `rgba(56, 242, 255, ${(0.62 + pulse * 0.28 + readyRatio * 0.15).toFixed(3)})`;
            ctx.lineWidth = 1.8;
            ctx.setLineDash([4.5, 3.5]);
            ctx.beginPath();
            ctx.arc(0, 0, radius * 0.68, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);

            // 4 tiny rotating golden/cyan orbital dots
            for (let q = 0; q < 4; q++) {
                const qa = (Math.PI * 0.5) * q;
                ctx.fillStyle = q % 2 === 0 ? '#fef08a' : '#38f2ff';
                ctx.beginPath();
                ctx.arc(Math.cos(qa) * (radius * 0.68), Math.sin(qa) * (radius * 0.68), 1.45, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();

            // Center seal core & keyhole
            const coreR = Math.max(4.5, radius * 0.36);
            ctx.fillStyle = unlockPhase > 0.2 ? '#7ef9ff' : (bumpRatio > 0 ? '#ff6b8b' : '#ffd166');
            ctx.beginPath();
            ctx.arc(0, 0, coreR, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#051529';
            ctx.beginPath();
            ctx.arc(0, -coreR * 0.14, coreR * 0.44, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillRect(-coreR * 0.18, 0, coreR * 0.36, coreR * 0.52);

            // Expanding locked-bump shockwave ring
            if (bumpRatio > 0.02) {
                const ringR = radius * (1.05 + (1 - bumpRatio) * 1.1);
                ctx.strokeStyle = `rgba(255, 107, 139, ${(bumpRatio * 0.85).toFixed(3)})`;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(0, 0, ringR, 0, Math.PI * 2);
                ctx.stroke();
            }

            ctx.restore();
        },

        _drawDoors(ctx, doors, time, state) {
            if (!doors) return;
            const level = state && state.level;

            for (let i = 0; i < doors.length; i++) {
                const d = doors[i];
                const p = d.openProgress || 0;
                const postGlow = d.openGlowTimer || 0;
                if (p >= 1 && postGlow <= 0) continue;

                const cx = d.x + d.w / 2;
                const cy = d.y + d.h / 2;
                const orientation = this._getDoorOrientation(d, level);
                const prog = this._getDoorProgressSummary(d, state);
                const bumpRatio = Math.min(1, (d.lockBumpTimer || 0) / 0.45);

                ctx.save();

                if (d.kind === 'barrier') {
                    // Ancient Energy Rune Barrier (Level 5 North Sanctuary)
                    if (p >= 1) {
                        ctx.restore();
                        continue;
                    }
                    const fade = 1 - p;
                    const pulse = 0.78 + Math.sin(time * 9 + i) * 0.22;
                    const warnFlash = bumpRatio > 0 ? (1 + bumpRatio * 0.4) : 1;

                    // Barrier glow beam (layered strokes, lightweight)
                    ctx.globalAlpha = fade * (0.32 * pulse);
                    ctx.strokeStyle = '#ff4d6d';
                    ctx.lineWidth = 14 * warnFlash;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    if (d.w >= d.h) {
                        ctx.moveTo(d.x + 8, cy);
                        ctx.lineTo(d.x + d.w - 8, cy);
                    } else {
                        ctx.moveTo(cx, d.y + 8);
                        ctx.lineTo(cx, d.y + d.h - 8);
                    }
                    ctx.stroke();

                    // Core laser beam
                    ctx.globalAlpha = fade * (0.78 * pulse);
                    ctx.strokeStyle = '#ff4d6d';
                    ctx.lineWidth = 5;
                    ctx.stroke();

                    ctx.globalAlpha = fade * 0.85;
                    ctx.strokeStyle = '#ffe4e6';
                    ctx.lineWidth = 1.8;
                    ctx.stroke();

                    // Animated harmonic energy wave along barrier
                    ctx.globalAlpha = fade * 0.65;
                    ctx.strokeStyle = '#ffd166';
                    ctx.lineWidth = 1.3;
                    ctx.beginPath();
                    const steps = 12;
                    for (let s = 0; s <= steps; s++) {
                        const tFrac = s / steps;
                        const wave = Math.sin(time * 12 + tFrac * Math.PI * 4) * 4.5 * Math.sin(tFrac * Math.PI);
                        const bx = d.w >= d.h ? d.x + 10 + (d.w - 20) * tFrac : cx + wave;
                        const by = d.w >= d.h ? cy + wave : d.y + 10 + (d.h - 20) * tFrac;
                        if (s === 0) ctx.moveTo(bx, by);
                        else ctx.lineTo(bx, by);
                    }
                    ctx.stroke();

                    // Flanking ancient emitter pylons with cyan/gold rune nodes
                    ctx.globalAlpha = fade;
                    const endpoints = d.w >= d.h
                        ? [[d.x + 6, cy], [d.x + d.w - 6, cy]]
                        : [[cx, d.y + 6], [cx, d.y + d.h - 6]];
                    for (let e = 0; e < endpoints.length; e++) {
                        const ex = endpoints[e][0];
                        const ey = endpoints[e][1];
                        ctx.fillStyle = '#0c233c';
                        ctx.strokeStyle = '#ffd166';
                        ctx.lineWidth = 1.8;
                        ctx.beginPath();
                        ctx.roundRect(ex - 6, ey - 10, 12, 20, 3);
                        ctx.fill();
                        ctx.stroke();

                        ctx.fillStyle = bumpRatio > 0 ? '#ff4d6d' : '#38f2ff';
                        ctx.beginPath();
                        ctx.arc(ex, ey, 2.8, 0, Math.PI * 2);
                        ctx.fill();
                    }

                    // Switch progress pips above barrier
                    if (!d.isOpen && prog.pips.length > 0 && prog.pips.length <= 6) {
                        this._drawDoorPips(ctx, cx, d.y - 6, prog.pips, time);
                    }

                    ctx.restore();
                    continue;
                }

                // Post-opening residual frame aura after doorway has fully parted
                if (p >= 1) {
                    const fadeOut = Math.min(1, postGlow / 1.65);
                    this._drawDoorJambs(ctx, d, orientation, time, fadeOut * 0.85, 1);
                    ctx.restore();
                    continue;
                }

                const unlockPhase = Math.min(1, p / 0.28);
                const slideRaw = Math.max(0, Math.min(1, (p - 0.18) / 0.82));
                const slideEase = slideRaw * slideRaw * (3 - 2 * slideRaw);
                const span = orientation === 'horizontal' ? d.w : d.h;
                const slide = slideEase * (span * 0.52);

                const isOpening = d.isOpen && p < 1;
                const shake = bumpRatio > 0
                    ? Math.sin((d.lockBumpTimer || 0) * 52) * 2.1 * bumpRatio
                    : (isOpening && p > 0.18 && p < 0.78 ? Math.sin(time * 68) * 0.65 : 0);

                // 1. Subtle golden & cyan ambient aura behind the vault door
                const auraRadius = Math.max(d.w, d.h) * (0.72 + unlockPhase * 0.25);
                const auraGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, auraRadius);
                const auraPulse = 0.78 + Math.sin(time * 2.4 + i) * 0.22;
                const auraAlpha = (d.isExitDoor ? 0.26 : 0.18) * auraPulse + unlockPhase * 0.22;
                auraGrad.addColorStop(0, `rgba(255, 209, 102, ${auraAlpha.toFixed(3)})`);
                auraGrad.addColorStop(0.55, `rgba(56, 242, 255, ${(auraAlpha * 0.48).toFixed(3)})`);
                auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
                ctx.fillStyle = auraGrad;
                ctx.beginPath();
                ctx.arc(cx, cy, auraRadius, 0, Math.PI * 2);
                ctx.fill();

                // 2. Clipped doorway cavity so heavy leaves retract cleanly into wall pockets
                ctx.save();
                ctx.beginPath();
                ctx.rect(d.x - 1, d.y - 1, d.w + 2, d.h + 2);
                ctx.clip();

                // Glowing golden-cyan light slit emerging as the vault unseals
                if (p > 0.05) {
                    const slitFade = (1 - slideEase * 0.75) * Math.min(1, p / 0.18);
                    const slitHalf = 2 + slideEase * (span * 0.35);
                    const slitGrad = orientation === 'horizontal'
                        ? ctx.createLinearGradient(cx - slitHalf, cy, cx + slitHalf, cy)
                        : ctx.createLinearGradient(cx, cy - slitHalf, cx, cy + slitHalf);
                    slitGrad.addColorStop(0, 'rgba(56, 242, 255, 0)');
                    slitGrad.addColorStop(0.35, `rgba(255, 209, 102, ${(0.55 * slitFade).toFixed(3)})`);
                    slitGrad.addColorStop(0.5, `rgba(254, 249, 195, ${(0.88 * slitFade).toFixed(3)})`);
                    slitGrad.addColorStop(0.65, `rgba(56, 242, 255, ${(0.55 * slitFade).toFixed(3)})`);
                    slitGrad.addColorStop(1, 'rgba(56, 242, 255, 0)');
                    ctx.fillStyle = slitGrad;
                    if (orientation === 'horizontal') {
                        ctx.fillRect(cx - slitHalf, d.y + 2, slitHalf * 2, d.h - 4);
                    } else {
                        ctx.fillRect(d.x + 2, cy - slitHalf, d.w - 4, slitHalf * 2);
                    }
                }

                // Door leaves
                if (orientation === 'horizontal') {
                    const halfW = d.w / 2;
                    this._drawVaultLeaf(ctx, d.x - slide + shake, d.y + 2, halfW - 1, d.h - 4, 0, orientation, d, time, prog.ratio, unlockPhase, bumpRatio);
                    this._drawVaultLeaf(ctx, d.x + halfW + 1 + slide + shake, d.y + 2, halfW - 1, d.h - 4, 1, orientation, d, time, prog.ratio, unlockPhase, bumpRatio);
                } else {
                    const halfH = d.h / 2;
                    this._drawVaultLeaf(ctx, d.x + 2 + shake, d.y - slide, d.w - 4, halfH - 1, 0, orientation, d, time, prog.ratio, unlockPhase, bumpRatio);
                    this._drawVaultLeaf(ctx, d.x + 2 + shake, d.y + halfH + 1 + slide, d.w - 4, halfH - 1, 1, orientation, d, time, prog.ratio, unlockPhase, bumpRatio);
                }

                // Retracting interlocking lock bolts across the center seam
                const boltRetract = Math.min(1, p / 0.30);
                if (boltRetract < 1) {
                    const boltAlpha = 1 - boltRetract;
                    const boltShift = boltRetract * 12;
                    ctx.save();
                    ctx.globalAlpha = boltAlpha;
                    ctx.fillStyle = '#ffd166';
                    ctx.strokeStyle = '#38f2ff';
                    ctx.lineWidth = 1;
                    if (orientation === 'horizontal') {
                        ctx.fillRect(cx - 10 - boltShift + shake, d.y + 6, 8, 4);
                        ctx.strokeRect(cx - 10 - boltShift + shake, d.y + 6, 8, 4);
                        ctx.fillRect(cx + 2 + boltShift + shake, d.y + d.h - 10, 8, 4);
                        ctx.strokeRect(cx + 2 + boltShift + shake, d.y + d.h - 10, 8, 4);
                    } else {
                        ctx.fillRect(d.x + 6 + shake, cy - 10 - boltShift, 4, 8);
                        ctx.strokeRect(d.x + 6 + shake, cy - 10 - boltShift, 4, 8);
                        ctx.fillRect(d.x + d.w - 10 + shake, cy + 2 + boltShift, 4, 8);
                        ctx.strokeRect(d.x + d.w - 10 + shake, cy + 2 + boltShift, 4, 8);
                    }
                    ctx.restore();
                }

                // Smooth rotating center lock mechanism (+ flanking gears on wide Legendary Vault)
                const mechAngle = d.mechAngle !== undefined ? d.mechAngle : time * 0.4;
                const mainRad = d.isExitDoor ? (d.w >= 140 ? 17 : 13.5) : 11.5;
                this._drawVaultMechanism(ctx, cx + shake, cy, mainRad, mechAngle, unlockPhase, slideEase, bumpRatio, prog.ratio, d, time);

                if (d.w >= 150) {
                    const sideOffset = d.w * 0.27;
                    this._drawVaultMechanism(ctx, cx - sideOffset + shake, cy, 11.5, -mechAngle * 1.15, unlockPhase, slideEase, bumpRatio, prog.ratio, d, time);
                    this._drawVaultMechanism(ctx, cx + sideOffset + shake, cy, 11.5, -mechAngle * 1.15, unlockPhase, slideEase, bumpRatio, prog.ratio, d, time);
                }

                ctx.restore(); // end doorway clip

                // 3. Carved Stone & Bronze Jamb Anchors on wall edges
                this._drawDoorJambs(ctx, d, orientation, time, 1, unlockPhase);

                // 4. Subtle deterministic golden & cyan rune sparkles around locked ancient doors
                if (!d.isOpen && p < 0.2) {
                    const sparkleCount = d.w >= 140 ? 7 : 4;
                    for (let sp = 0; sp < sparkleCount; sp++) {
                        const phase = time * 1.35 + i * 1.7 + sp * 1.45;
                        const ox = d.x + 6 + ((Math.sin(phase * 0.8 + sp * 2.1) * 0.5 + 0.5) * Math.max(8, d.w - 12));
                        const oy = d.y + d.h - 4 - ((phase * 11) % (d.h + 10));
                        const lifeT = ((phase * 11) % (d.h + 10)) / (d.h + 10);
                        const sa = Math.sin(lifeT * Math.PI) * (d.isExitDoor ? 0.72 : 0.52);
                        ctx.fillStyle = sp % 3 === 0
                            ? `rgba(56, 242, 255, ${sa.toFixed(3)})`
                            : `rgba(255, 215, 102, ${sa.toFixed(3)})`;
                        ctx.beginPath();
                        ctx.arc(ox, oy, d.isExitDoor ? 1.85 : 1.5, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }

                // 5. Requirement progress pips along door lintel (diegetic locked progress)
                if (!d.isOpen && p < 0.2 && prog.total > 0) {
                    const pipY = d.y <= T + 8 ? d.y + d.h + 6 : d.y - 5;
                    if (prog.pips.length <= 6) {
                        this._drawDoorPips(ctx, cx, pipY, prog.pips, time);
                    } else {
                        // Compact golden/cyan segmented progress bar for higher counts (e.g. 8 coins in Level 2)
                        const barW = 34;
                        const barH = 4;
                        ctx.fillStyle = 'rgba(3, 18, 36, 0.85)';
                        ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
                        ctx.lineWidth = 1;
                        ctx.beginPath();
                        ctx.roundRect(cx - barW / 2, pipY - barH / 2, barW, barH, 2);
                        ctx.fill();
                        ctx.stroke();
                        if (prog.ratio > 0) {
                            ctx.fillStyle = '#38f2ff';
                            ctx.beginPath();
                            ctx.roundRect(cx - barW / 2 + 1, pipY - barH / 2 + 1, Math.max(2, (barW - 2) * prog.ratio), barH - 2, 1.5);
                            ctx.fill();
                        }
                    }
                }

                ctx.restore();
            }
        },

        _drawDoorJambs(ctx, d, orientation, time, alpha, glowBoost) {
            if (alpha <= 0.02) return;
            ctx.save();
            ctx.globalAlpha = alpha;
            const pulse = 0.65 + Math.sin(time * 3) * 0.25 + glowBoost * 0.3;

            ctx.fillStyle = '#0d2642';
            ctx.strokeStyle = '#ffd166';
            ctx.lineWidth = 1.4;

            if (orientation === 'horizontal') {
                // Left and right stone jamb brackets
                ctx.beginPath();
                ctx.roundRect(d.x - 2, d.y, 5, d.h, 1.5);
                ctx.roundRect(d.x + d.w - 3, d.y, 5, d.h, 1.5);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = `rgba(56, 242, 255, ${Math.min(1, pulse).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(d.x + 0.5, d.y + d.h * 0.5, 1.7, 0, Math.PI * 2);
                ctx.arc(d.x + d.w - 0.5, d.y + d.h * 0.5, 1.7, 0, Math.PI * 2);
                ctx.fill();
            } else {
                // Top and bottom stone jamb brackets
                ctx.beginPath();
                ctx.roundRect(d.x, d.y - 2, d.w, 5, 1.5);
                ctx.roundRect(d.x, d.y + d.h - 3, d.w, 5, 1.5);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = `rgba(56, 242, 255, ${Math.min(1, pulse).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(d.x + d.w * 0.5, d.y + 0.5, 1.7, 0, Math.PI * 2);
                ctx.arc(d.x + d.w * 0.5, d.y + d.h - 0.5, 1.7, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        },

        _drawDoorPips(ctx, cx, cy, pips, time) {
            const spacing = 8.5;
            const totalW = (pips.length - 1) * spacing;
            const startX = cx - totalW / 2;
            const pulse = 0.8 + Math.sin(time * 4.5) * 0.2;

            ctx.save();
            // Subtle pill backing for clarity
            ctx.fillStyle = 'rgba(2, 14, 28, 0.78)';
            ctx.strokeStyle = 'rgba(255, 209, 102, 0.35)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(startX - 5, cy - 4.5, totalW + 10, 9, 4.5);
            ctx.fill();
            ctx.stroke();

            for (let i = 0; i < pips.length; i++) {
                const px = startX + i * spacing;
                const pip = pips[i];
                if (pip.met) {
                    ctx.fillStyle = pip.color || '#38f2ff';
                    ctx.globalAlpha = pulse;
                    ctx.beginPath();
                    ctx.arc(px, cy, 2.5, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    ctx.globalAlpha = 0.55;
                    ctx.strokeStyle = 'rgba(255, 209, 102, 0.65)';
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.arc(px, cy, 2.1, 0, Math.PI * 2);
                    ctx.stroke();
                }
            }
            ctx.restore();
        },

        _drawDoorFeedbackBadges(ctx, doors, state, time) {
            if (!doors || !doors.length) return;
            for (let i = 0; i < doors.length; i++) {
                const d = doors[i];
                if (d.openProgress > 0.05 || d.isOpen) continue;
                if (!d.nearLocked && !(d.lockBumpTimer > 0)) continue;

                const prog = this._getDoorProgressSummary(d, state);
                const label = `🔒 ${prog.badgeText}`;
                const cx = d.x + d.w / 2;
                const badgeY = d.y <= T * 1.4 ? d.y + d.h + 20 : d.y - 18;
                const bumpRatio = Math.min(1, (d.lockBumpTimer || 0) / 0.45);

                ctx.save();
                ctx.font = 'bold 11px "Segoe UI", sans-serif';
                const textW = ctx.measureText(label).width;
                const boxW = textW + 16;
                const boxH = 20;

                ctx.fillStyle = 'rgba(3, 18, 36, 0.9)';
                ctx.strokeStyle = bumpRatio > 0 ? '#ff6b8b' : 'rgba(255, 209, 102, 0.78)';
                ctx.lineWidth = bumpRatio > 0 ? 1.8 : 1.2;
                ctx.beginPath();
                ctx.roundRect(cx - boxW / 2, badgeY - boxH / 2, boxW, boxH, 999);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = bumpRatio > 0 ? '#fecdd3' : '#fef08a';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(label, cx, badgeY + 0.5);
                ctx.restore();
            }
        },

        _drawExitPortal(ctx, portal, unlocked, time) {
            ctx.save();
            ctx.translate(portal.x, portal.y);
            const col = unlocked ? '#38f2ff' : '#ffd166';
            const glow = ctx.createRadialGradient(0, 0, 5, 0, 0, 38);
            glow.addColorStop(0, unlocked ? 'rgba(56, 242, 255, 0.7)' : 'rgba(255, 209, 102, 0.28)');
            glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(0, 0, 38, 0, Math.PI * 2);
            ctx.fill();

            ctx.rotate(time * (unlocked ? 1.8 : 0.4));
            ctx.strokeStyle = col;
            ctx.lineWidth = 3;
            ctx.setLineDash([10, 6]);
            ctx.beginPath();
            ctx.arc(0, 0, 22, 0, Math.PI * 2);
            ctx.stroke();

            ctx.setLineDash([]);
            ctx.rotate(-time * 2.5);
            ctx.fillStyle = unlocked ? '#7ef9ff' : '#b45309';
            ctx.beginPath();
            ctx.arc(0, 0, 10 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        },

        _drawTreasureChest(ctx, chest, anim, time) {
            ctx.save();
            ctx.translate(chest.x, chest.y);
            const openFactor = anim && anim.active ? Math.min(1, anim.elapsed / 1.1) : 0;
            const pulse = 0.85 + Math.sin(time * 2.6) * 0.15;

            // Golden underwater aura & subtle pulsing light
            const auraRad = (56 + openFactor * 44) * (0.95 + Math.sin(time * 2.2) * 0.06);
            const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, auraRad);
            aura.addColorStop(0, `rgba(255, 224, 112, ${(0.55 + openFactor * 0.4) * pulse})`);
            aura.addColorStop(0.5, `rgba(255, 209, 102, ${(0.22 + openFactor * 0.2) * pulse})`);
            aura.addColorStop(1, 'rgba(255, 209, 102, 0)');
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(0, 0, auraRad, 0, Math.PI * 2);
            ctx.fill();

            // Chest base
            ctx.fillStyle = '#92400e';
            ctx.strokeStyle = '#ffd166';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(-22, -4, 44, 24, 4);
            ctx.fill();
            ctx.stroke();

            // Gold bands
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(-14, -4, 5, 24);
            ctx.fillRect(9, -4, 5, 24);

            // Chest lid (lifts up during victory animation)
            ctx.save();
            ctx.translate(0, -4 - openFactor * 12);
            ctx.rotate(-openFactor * 0.45);
            ctx.fillStyle = '#b45309';
            ctx.strokeStyle = '#fef08a';
            ctx.beginPath();
            ctx.roundRect(-23, -15, 46, 15, [10, 10, 2, 2]);
            ctx.fill();
            ctx.stroke();
            ctx.restore();

            // Center jewel
            ctx.fillStyle = '#38f2ff';
            ctx.beginPath();
            ctx.arc(0, 2, 4 + Math.sin(time * 5) * 0.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        },

        _drawPushBlocks(ctx, blocks, time) {
            if (!blocks) return;
            for (let i = 0; i < blocks.length; i++) {
                const b = blocks[i];
                ctx.save();
                ctx.translate(b.x, b.y);
                const r = b.size / 2;
                ctx.fillStyle = b.onPlate ? '#0f5132' : '#1b3b5c';
                ctx.strokeStyle = b.onPlate ? '#34d399' : '#38f2ff';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.roundRect(-r, -r, b.size, b.size, 6);
                ctx.fill();
                ctx.stroke();

                // Carved ancient rune cross
                ctx.strokeStyle = b.onPlate ? '#6ee7b7' : '#ffd166';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(-7, 0);
                ctx.lineTo(7, 0);
                ctx.moveTo(0, -7);
                ctx.lineTo(0, 7);
                ctx.stroke();
                ctx.restore();
            }
        },

        _drawTreasureSparkles(ctx, items, chest, time, camera, viewW, viewH) {
            ctx.save();
            if (items) {
                for (let i = 0; i < items.length; i++) {
                    const it = items[i];
                    if (it.collected) continue;
                    if (it.x < camera.x - 45 || it.x > camera.x + viewW + 45 ||
                        it.y < camera.y - 45 || it.y > camera.y + viewH + 45) {
                        continue;
                    }
                    const isRare = it.type === 'artifact' || it.type === 'symbol' || it.type === 'crystal';
                    const sparkleCount = isRare ? 5 : 3;
                    const rgb = it.type === 'crystal' ? '56, 242, 255' : '255, 215, 102';
                    for (let s = 0; s < sparkleCount; s++) {
                        const phase = time * (isRare ? 1.9 : 1.55) + i * 1.3 + s * (isRare ? 1.4 : 2.1);
                        const ox = Math.cos(phase * 0.9) * (13 + s * 3.5);
                        const oy = -((phase * 12) % (isRare ? 30 : 24)) + 8;
                        const alpha = (1 - ((phase * 12) % (isRare ? 30 : 24)) / (isRare ? 30 : 24)) * (isRare ? 0.62 : 0.45);
                        ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
                        ctx.beginPath();
                        ctx.arc(it.x + ox, it.y + oy, isRare ? 1.9 : 1.6, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }
            if (chest && chest.x >= camera.x - 65 && chest.x <= camera.x + viewW + 65 &&
                chest.y >= camera.y - 65 && chest.y <= camera.y + viewH + 65) {
                for (let s = 0; s < 8; s++) {
                    const phase = time * 1.45 + s * 0.85;
                    const ox = Math.sin(phase) * (24 + (s % 3) * 8);
                    const oy = -((phase * 14) % 44) + 10;
                    const alpha = (1 - ((phase * 14) % 44) / 44) * 0.6;
                    ctx.fillStyle = s % 2 === 0
                        ? `rgba(255, 215, 102, ${alpha.toFixed(3)})`
                        : `rgba(56, 242, 255, ${alpha.toFixed(3)})`;
                    ctx.beginPath();
                    ctx.arc(chest.x + ox, chest.y + oy, 2.2, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            ctx.restore();
        },

        _drawCollectibles(ctx, items, time) {
            if (!items) return;
            for (let i = 0; i < items.length; i++) {
                const it = items[i];
                if (it.collected) continue;
                const bob = Math.sin(time * 3.1 + i * 0.9) * 4.2;
                const pulse = 0.82 + Math.sin(time * 2.8 + i * 1.1) * 0.18;

                ctx.save();
                ctx.translate(it.x, it.y + bob);

                // Subtle pulsing underwater glow halo behind collectible
                const isCyan = it.type === 'crystal';
                ctx.fillStyle = isCyan ? 'rgba(56, 242, 255, 0.16)' : 'rgba(255, 209, 102, 0.17)';
                ctx.globalAlpha = pulse;
                ctx.beginPath();
                ctx.arc(0, 0, it.type === 'artifact' ? 21 : 17, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = isCyan ? 'rgba(224, 255, 255, 0.18)' : 'rgba(254, 240, 138, 0.2)';
                ctx.beginPath();
                ctx.arc(0, 0, it.type === 'artifact' ? 14 : 11.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.globalAlpha = 1;

                if (it.type === 'coin') {
                    // Smooth horizontal spin effect
                    const spinScale = 0.72 + Math.abs(Math.cos(time * 2.4 + i * 0.8)) * 0.28;
                    ctx.scale(spinScale, 1);
                    ctx.fillStyle = '#ffd166';
                    ctx.strokeStyle = '#fffbeb';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(0, 0, 10, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();

                    // Inner embossed rim & emblem
                    ctx.strokeStyle = '#f59e0b';
                    ctx.lineWidth = 1.2;
                    ctx.beginPath();
                    ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.fillStyle = '#92400e';
                    ctx.fillRect(-1.8, -4.5, 3.6, 9);

                    // Top-left shine glint
                    ctx.fillStyle = '#ffffff';
                    ctx.globalAlpha = 0.65;
                    ctx.beginPath();
                    ctx.arc(-3.5, -3.5, 1.6, 0, Math.PI * 2);
                    ctx.fill();
                } else if (it.type === 'key') {
                    ctx.rotate(Math.sin(time * 2.2 + i) * 0.12);
                    ctx.strokeStyle = '#ffd166';
                    ctx.lineWidth = 3.2;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.arc(-6, 0, 6, 0, Math.PI * 2);
                    ctx.moveTo(0, 0);
                    ctx.lineTo(13, 0);
                    ctx.moveTo(8, 0);
                    ctx.lineTo(8, 6);
                    ctx.moveTo(12, 0);
                    ctx.lineTo(12, 5);
                    ctx.stroke();

                    // Gleaming highlight & jewel on key bow
                    ctx.fillStyle = '#fef08a';
                    ctx.beginPath();
                    ctx.arc(-6, 0, 2.2, 0, Math.PI * 2);
                    ctx.fill();
                } else if (it.type === 'crystal') {
                    ctx.rotate(Math.sin(time * 1.8 + i) * 0.08);
                    ctx.fillStyle = '#38f2ff';
                    ctx.strokeStyle = '#e0ffff';
                    ctx.lineWidth = 1.8;
                    ctx.beginPath();
                    ctx.moveTo(0, -14);
                    ctx.lineTo(10, -2);
                    ctx.lineTo(6, 13);
                    ctx.lineTo(-6, 13);
                    ctx.lineTo(-10, -2);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();

                    // Inner facet highlight
                    ctx.fillStyle = '#e0ffff';
                    ctx.globalAlpha = 0.55;
                    ctx.beginPath();
                    ctx.moveTo(0, -11);
                    ctx.lineTo(4, -2);
                    ctx.lineTo(0, 8);
                    ctx.lineTo(-3, -2);
                    ctx.closePath();
                    ctx.fill();
                } else if (it.type === 'symbol') {
                    ctx.rotate(Math.sin(time * 1.5 + i) * 0.16);
                    ctx.fillStyle = '#062c49';
                    ctx.strokeStyle = '#ffd166';
                    ctx.lineWidth = 2.5;
                    ctx.beginPath();
                    ctx.moveTo(0, -13);
                    ctx.lineTo(13, 0);
                    ctx.lineTo(0, 13);
                    ctx.lineTo(-13, 0);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();

                    ctx.fillStyle = '#38f2ff';
                    ctx.beginPath();
                    ctx.arc(0, 0, 4.5 + Math.sin(time * 3.5 + i) * 0.6, 0, Math.PI * 2);
                    ctx.fill();
                } else if (it.type === 'artifact') {
                    ctx.rotate(Math.sin(time * 1.4 + i) * 0.07);
                    ctx.fillStyle = '#f59e0b';
                    ctx.strokeStyle = '#fef08a';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(-12, 8);
                    ctx.lineTo(-10, -7);
                    ctx.lineTo(-3, 0);
                    ctx.lineTo(0, -12);
                    ctx.lineTo(3, 0);
                    ctx.lineTo(10, -7);
                    ctx.lineTo(12, 8);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();

                    // Glowing centerpiece & side pearls
                    ctx.fillStyle = '#38f2ff';
                    ctx.beginPath();
                    ctx.arc(0, 2, 3.2, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#fef08a';
                    ctx.beginPath();
                    ctx.arc(-6.5, 4, 1.5, 0, Math.PI * 2);
                    ctx.arc(6.5, 4, 1.5, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            }
        },

        _drawHazards(ctx, hazards, time) {
            if (!hazards) return;
            for (let i = 0; i < hazards.length; i++) {
                const h = hazards[i];
                ctx.save();
                ctx.translate(h.x, h.y);

                if (h.type === 'urchin') {
                    const pulse = 1 + Math.sin(time * 3 + i) * 0.06;
                    ctx.scale(pulse, pulse);
                    ctx.fillStyle = '#4c1d95';
                    ctx.strokeStyle = '#ff6b8b';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    const spikes = 10;
                    for (let s = 0; s < spikes * 2; s++) {
                        const r = s % 2 === 0 ? 17 : 9;
                        const a = (s * Math.PI) / spikes + time * 0.4;
                        if (s === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
                        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
                    }
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                } else if (h.type === 'jellyfish') {
                    const squish = Math.sin(time * 4.5 + i) * 2.5;
                    ctx.shadowColor = '#f472b6';
                    ctx.shadowBlur = 12;
                    // Tentacles
                    ctx.strokeStyle = 'rgba(244, 114, 182, 0.85)';
                    ctx.lineWidth = 2;
                    for (let t = -2; t <= 2; t++) {
                        ctx.beginPath();
                        ctx.moveTo(t * 4.5, 2);
                        ctx.quadraticCurveTo(t * 5 + Math.sin(time * 6 + t) * 5, 11, t * 4, 20);
                        ctx.stroke();
                    }
                    // Bell
                    ctx.fillStyle = 'rgba(244, 114, 182, 0.8)';
                    ctx.strokeStyle = '#fbcfe8';
                    ctx.beginPath();
                    ctx.arc(0, 0, 14 + squish * 0.4, Math.PI, 0);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                } else if (h.type === 'eel') {
                    const dir = (h.vx || 1) >= 0 ? 1 : -1;
                    ctx.scale(dir, 1);
                    ctx.strokeStyle = '#34d399';
                    ctx.lineWidth = 9;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    for (let seg = -22; seg <= 12; seg += 4) {
                        const yOff = Math.sin(time * 9 + seg * 0.25) * 4;
                        if (seg === -22) ctx.moveTo(seg, yOff);
                        else ctx.lineTo(seg, yOff);
                    }
                    ctx.stroke();
                    // Glowing eye & dorsal fin
                    ctx.fillStyle = '#ef4444';
                    ctx.beginPath();
                    ctx.arc(10, -2, 2.6, 0, Math.PI * 2);
                    ctx.fill();
                } else if (h.type === 'geyser') {
                    // Thermal vent base
                    ctx.fillStyle = '#334155';
                    ctx.strokeStyle = '#fb923c';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(-16, 16);
                    ctx.lineTo(-10, -4);
                    ctx.lineTo(10, -4);
                    ctx.lineTo(16, 16);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();

                    if (h.active) {
                        const gGrad = ctx.createLinearGradient(0, -4, 0, -h.jetHeight);
                        gGrad.addColorStop(0, 'rgba(251, 146, 60, 0.9)');
                        gGrad.addColorStop(0.6, 'rgba(239, 68, 68, 0.65)');
                        gGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
                        ctx.fillStyle = gGrad;
                        ctx.beginPath();
                        ctx.roundRect(-10, -h.jetHeight, 20, h.jetHeight, 8);
                        ctx.fill();
                    } else if (h.warning) {
                        ctx.fillStyle = 'rgba(251, 146, 60, 0.55)';
                        ctx.beginPath();
                        ctx.arc(0, -10, 6 + Math.sin(time * 20) * 2, 0, Math.PI * 2);
                        ctx.fill();
                    } else {
                        // Subtle idle simmering rim shimmer matching vent bubbles
                        const simmer = 0.4 + Math.sin(time * 3.5 + i) * 0.25;
                        ctx.fillStyle = `rgba(56, 242, 255, ${(0.18 * simmer).toFixed(3)})`;
                        ctx.beginPath();
                        ctx.ellipse(0, -5, 9, 3.5, 0, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
                ctx.restore();
            }
        },

        _drawDiver(ctx, diver, theme, time) {
            ctx.save();
            const swim = diver.swimIntensity !== undefined ? diver.swimIntensity : 0;
            const idleBob = Math.sin(diver.idleBobPhase || time * 2.2) * (2.8 * (1 - swim * 0.65));
            const turnScale = diver.facingBlend !== undefined ? diver.facingBlend : diver.facing;
            const sx = Math.abs(turnScale) < 0.2 ? (diver.facing >= 0 ? 0.2 : -0.2) : turnScale;
            const suitFlex = Math.sin(diver.suitBreath || time * 2.6) * 0.035;

            ctx.translate(diver.x, diver.y + idleBob);

            // Hurt blink
            if (diver.invulnTimer > 0 && Math.floor(diver.invulnTimer * 16) % 2 === 0) {
                ctx.globalAlpha = 0.45;
            }

            // Subtle visibility aura so the diver always stands out cleanly against deep water
            const auraRadius = theme === 'abyss' ? 32 : 26;
            const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, auraRadius);
            aura.addColorStop(0, theme === 'abyss' ? 'rgba(56, 242, 255, 0.22)' : 'rgba(56, 242, 255, 0.14)');
            aura.addColorStop(1, 'rgba(56, 242, 255, 0)');
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
            ctx.fill();

            // Headlamp cone in dark abyss
            if (theme === 'abyss') {
                ctx.save();
                ctx.scale(sx, 1);
                ctx.rotate(diver.angle);
                const beam = ctx.createRadialGradient(10, -4, 4, 115, -4, 135);
                beam.addColorStop(0, 'rgba(190, 250, 255, 0.36)');
                beam.addColorStop(1, 'rgba(56, 242, 255, 0)');
                ctx.fillStyle = beam;
                ctx.beginPath();
                ctx.moveTo(8, -4);
                ctx.lineTo(170, -56);
                ctx.lineTo(170, 46);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }

            ctx.scale(sx, 1);
            ctx.rotate(diver.angle);

            const amp = 2.6 + swim * 4.4;
            const kickA = Math.sin(diver.kickPhase) * amp;
            const kickB = Math.sin(diver.kickPhase + Math.PI) * amp;
            const flipperWaveA = Math.cos(diver.kickPhase) * (0.18 + swim * 0.24);
            const flipperWaveB = Math.cos(diver.kickPhase + Math.PI) * (0.18 + swim * 0.24);
            const armStroke = Math.cos(diver.kickPhase) * (2.2 + swim * 3.4);
            const vTilt = (diver.verticalBias || 0) * 2.0;

            // Back Swimming Arm (subtle depth layer)
            ctx.strokeStyle = '#0ea5e9';
            ctx.lineWidth = 3.4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(1, -2);
            ctx.lineTo(9, -3 - armStroke * 0.6 + vTilt * 0.4);
            ctx.stroke();

            // Flippers & Legs (alternating smooth flutter kick)
            ctx.strokeStyle = '#0284c7';
            ctx.lineWidth = 4.8;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-8, 3.5);
            ctx.quadraticCurveTo(-14, 4.5 + kickA * 0.45, -19, 6.5 + kickA);
            ctx.moveTo(-8, -1.5);
            ctx.quadraticCurveTo(-14, -2 + kickB * 0.45, -19, -2.5 + kickB);
            ctx.stroke();

            ctx.fillStyle = '#ffd166';
            ctx.strokeStyle = '#b45309';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.ellipse(-22, 7 + kickA, 6.2, 2.9, 0.16 + flipperWaveA, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(-22, -2.5 + kickB, 6.2, 2.9, -0.16 + flipperWaveB, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Oxygen tank on back (with subtle valve highlight)
            ctx.fillStyle = '#38f2ff';
            ctx.strokeStyle = '#075985';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(-12, -11, 8, 14, 3);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#ffd166';
            ctx.fillRect(-10, -13, 4, 2.5);

            // Wetsuit Torso (subtle breathing / suit flex)
            ctx.fillStyle = '#00b4d8';
            ctx.strokeStyle = '#7ef9ff';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.ellipse(0, 1, 11.2 * (1 + suitFlex), 7.6 * (1 - suitFlex * 0.5), 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Wetsuit belt & shoulder accent
            ctx.strokeStyle = 'rgba(255, 209, 102, 0.8)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-4, -5.5);
            ctx.lineTo(-4, 7.5);
            ctx.stroke();

            // Front Swimming Arm
            ctx.strokeStyle = '#38f2ff';
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(2, 4);
            ctx.quadraticCurveTo(6.5, 5.5 + armStroke * 0.35, 11, 6.5 + armStroke + vTilt * 0.5);
            ctx.stroke();

            // Golden Diving Helmet
            ctx.fillStyle = '#ffd166';
            ctx.strokeStyle = '#b45309';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(8, -4 + vTilt * 0.25, 9.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Glowing Cyan Visor
            ctx.fillStyle = '#0284c7';
            ctx.strokeStyle = '#e0f2fe';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.ellipse(11, -4 + vTilt * 0.25, 5.2, 4.4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Visor highlight
            ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
            ctx.beginPath();
            ctx.ellipse(10, -5.5 + vTilt * 0.25, 2.3, 1.2, -0.3, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        },

        _drawWaypoint(ctx, target, time) {
            ctx.save();
            ctx.translate(target.x, target.y);
            const r = 10 + Math.sin(time * 8) * 3;
            ctx.strokeStyle = 'rgba(56, 242, 255, 0.75)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        },

        _getSurfaceFade(y, worldH) {
            // Smooth fade-out as particles approach the top water surface (no abrupt pop)
            const topEnd = 24;
            const topStart = 108;
            let fade = 1;
            if (y < topStart) {
                const t = Math.max(0, Math.min(1, (y - topEnd) / (topStart - topEnd)));
                fade = t * t * (3 - 2 * t); // smoothstep
            }
            // Gentle fade-in as ambient bubbles emerge from the bottom edge
            if (worldH && y > worldH - 48) {
                const bt = Math.max(0, Math.min(1, (worldH - 4 - y) / 44));
                fade *= bt * bt * (3 - 2 * bt);
            }
            return fade;
        },

        _drawSingleBubble(ctx, x, y, r, alpha, tint) {
            if (alpha <= 0.01 || r <= 0.3) return;
            // Subtle transparent cyan/turquoise/aqua tint palette
            let fillRgb = '126, 249, 255';
            let rimRgb = '186, 248, 255';
            if (tint === 'turquoise') {
                fillRgb = '45, 212, 191';
                rimRgb = '153, 246, 228';
            } else if (tint === 'aqua') {
                fillRgb = '56, 242, 255';
                rimRgb = '224, 247, 255';
            } else if (tint === 'warm') {
                fillRgb = '254, 215, 170';
                rimRgb = '255, 237, 213';
            }

            // Transparent body with slightly denser edge for glass-like bubble depth
            ctx.fillStyle = `rgba(${fillRgb}, ${(alpha * 0.24).toFixed(3)})`;
            ctx.strokeStyle = `rgba(${rimRgb}, ${Math.min(0.82, alpha * 1.15).toFixed(3)})`;
            ctx.lineWidth = r >= 4.5 ? 1.15 : 0.9;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Subtle upper-left specular highlight
            if (r >= 2.1) {
                ctx.fillStyle = `rgba(240, 253, 255, ${Math.min(0.78, alpha * 1.35).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(x - r * 0.32, y - r * 0.32, r * 0.24, 0, Math.PI * 2);
                ctx.fill();
            }
            // Tiny faint counter-reflection on larger bubbles
            if (r >= 4.2) {
                ctx.strokeStyle = `rgba(94, 234, 212, ${Math.min(0.45, alpha * 0.72).toFixed(3)})`;
                ctx.lineWidth = 0.9;
                ctx.beginPath();
                ctx.arc(x, y, r * 0.68, 0.25, 1.15);
                ctx.stroke();
            }
        },

        _drawBubbles(ctx, ambient, time, camera, viewW, viewH, worldH, theme) {
            if (!ambient) return;
            const abyssBoost = theme === 'abyss' ? 1.22 : 1;
            const drawList = (list, isCluster) => {
                if (!list || !list.length) return;
                for (let i = 0; i < list.length; i++) {
                    const b = list[i];
                    const x = b.x + Math.sin(time * (b.wobbleSpeed || 2) + b.wobble) * (b.wobbleAmp || 5);
                    if (x < camera.x - 20 || x > camera.x + viewW + 20 ||
                        b.y < camera.y - 20 || b.y > camera.y + viewH + 20) {
                        continue;
                    }
                    const surfaceFade = this._getSurfaceFade(b.y, worldH);
                    if (surfaceFade <= 0.01) continue;
                    const lifeFade = isCluster && b.life < 1.2 ? Math.max(0, b.life / 1.2) : 1;
                    const alpha = Math.min(0.62, b.alpha * abyssBoost) * surfaceFade * lifeFade;
                    this._drawSingleBubble(ctx, x, b.y, b.r, alpha, b.tint);
                }
            };

            ctx.save();
            drawList(ambient.bubbles, false);
            drawList(ambient.clusterBubbles, true);
            ctx.restore();
        },

        _drawParticles(ctx, particles, worldH, theme) {
            if (!particles || !particles.length) return;
            const abyssBoost = theme === 'abyss' ? 1.18 : 1;
            ctx.save();
            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];
                const lifeRatio = Math.max(0, p.life / p.maxLife);
                const baseAlpha = (p.alpha !== undefined ? p.alpha : 1) * lifeRatio;
                if (baseAlpha <= 0.01) continue;

                if (p.kind === 'glowFlash') {
                    const rad = p.size * (0.55 + (1 - lifeRatio) * 0.9);
                    ctx.globalAlpha = baseAlpha * 0.45;
                    ctx.fillStyle = p.color;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.globalAlpha = baseAlpha * 0.65;
                    ctx.fillStyle = '#fffbeb';
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, rad * 0.48, 0, Math.PI * 2);
                    ctx.fill();
                } else if (p.kind === 'ring') {
                    const easeOut = 1 - (1 - lifeRatio) * (1 - lifeRatio);
                    const rad = p.size + (1 - lifeRatio) * 26;
                    ctx.globalAlpha = baseAlpha * 0.85;
                    ctx.strokeStyle = p.color;
                    ctx.lineWidth = 1.4 + lifeRatio * 1.4;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
                    ctx.stroke();

                    // Faint inner cyan shimmer ring
                    ctx.globalAlpha = baseAlpha * 0.4 * easeOut;
                    ctx.strokeStyle = '#7ef9ff';
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, Math.max(2, rad - 5), 0, Math.PI * 2);
                    ctx.stroke();
                } else if (p.kind === 'bubble') {
                    const surfaceFade = this._getSurfaceFade(p.y, worldH);
                    if (surfaceFade <= 0.01) continue;
                    // Gentle bubble grow-in during first moments of life
                    const ageScale = lifeRatio > 0.85 ? (0.72 + (1 - lifeRatio) * 1.85) : 1;
                    ctx.globalAlpha = 1;
                    this._drawSingleBubble(
                        ctx,
                        p.x,
                        p.y,
                        p.size * ageScale,
                        Math.min(0.68, baseAlpha * 0.72 * abyssBoost) * surfaceFade,
                        p.tint || 'cyan'
                    );
                } else if (p.shape === 'glint') {
                    const s = p.size * (0.55 + lifeRatio * 0.65);
                    ctx.globalAlpha = baseAlpha;
                    ctx.fillStyle = p.color;
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y - s * 1.7);
                    ctx.lineTo(p.x + s * 0.55, p.y - s * 0.55);
                    ctx.lineTo(p.x + s * 1.7, p.y);
                    ctx.lineTo(p.x + s * 0.55, p.y + s * 0.55);
                    ctx.lineTo(p.x, p.y + s * 1.7);
                    ctx.lineTo(p.x - s * 0.55, p.y + s * 0.55);
                    ctx.lineTo(p.x - s * 1.7, p.y);
                    ctx.lineTo(p.x - s * 0.55, p.y - s * 0.55);
                    ctx.closePath();
                    ctx.fill();
                } else {
                    // Subtle soft halo + crisp core for treasure/action sparks
                    ctx.globalAlpha = baseAlpha * 0.28;
                    ctx.fillStyle = p.color;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.size * 1.85, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.globalAlpha = baseAlpha;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.size * (0.65 + lifeRatio * 0.35), 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            ctx.restore();
        },

        _drawFloatingTexts(ctx, texts) {
            if (!texts || !texts.length) return;
            ctx.save();
            ctx.textAlign = 'center';
            ctx.font = 'bold 14px "Segoe UI", sans-serif';
            for (let i = 0; i < texts.length; i++) {
                const ft = texts[i];
                const alpha = Math.max(0, ft.life / ft.maxLife);
                ctx.globalAlpha = alpha;
                ctx.fillStyle = '#020c1b';
                ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
                ctx.fillStyle = ft.color || '#ffd166';
                ctx.fillText(ft.text, ft.x, ft.y);
            }
            ctx.restore();
        },

        _drawAbyssLighting(ctx, state, viewW, viewH) {
            const sx = state.diver.x - state.camera.x;
            const sy = state.diver.y - state.camera.y;
            const grad = ctx.createRadialGradient(sx, sy, 95, sx, sy, 330);
            grad.addColorStop(0, 'rgba(2, 9, 23, 0)');
            grad.addColorStop(0.65, 'rgba(2, 9, 23, 0.42)');
            grad.addColorStop(1, 'rgba(1, 4, 12, 0.78)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, viewW, viewH);
        },

        _drawTreasureOverlay(ctx, anim, viewW, viewH) {
            const t = Math.min(1, anim.elapsed / 2.2);
            ctx.save();
            const grad = ctx.createRadialGradient(viewW / 2, viewH / 2, 10, viewW / 2, viewH / 2, viewW * 0.65);
            grad.addColorStop(0, `rgba(255, 236, 153, ${0.42 * t})`);
            grad.addColorStop(0.5, `rgba(56, 242, 255, ${0.15 * t})`);
            grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, viewW, viewH);
            ctx.restore();
        }
    };

    UV.Renderer = Renderer;
})(window.UnderwaterVault);
