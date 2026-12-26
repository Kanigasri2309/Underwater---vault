/**
 * UI & Menu Controller for UNDERWATER VAULT.
 * Handles screen transitions, animated ocean menu background, level select cards,
 * live HUD updates, settings bindings, pause, victory, and game-over modals.
 */
(function (UV) {
    'use strict';

    const UI = {
        activeScreen: 'menu',
        currentLevelId: 1,
        toastTimer: null,
        resetConfirmPending: false,

        init() {
            this.cacheEls();
            this.bindEvents();
            this.initMenuBackground();
            this.syncSettingsUI();
            this.refreshMenuProgress();
            this.renderLevelCards();

            UV.Engine.init(this.els.gameCanvas, {
                onHudUpdate: (state) => this.updateHud(state),
                onToast: (msg) => this.showToast(msg),
                onTogglePause: () => this.togglePause(),
                onQuickRestart: () => this.launchLevel(this.currentLevelId),
                onVictory: (res) => this.showVictory(res),
                onGameOver: (res) => this.showGameOver(res)
            });
        },

        cacheEls() {
            const $ = (id) => document.getElementById(id);
            this.els = {
                curtain: $('transition-curtain'),
                menuAudioCorner: $('menu-audio-corner'),
                btnQuickMute: $('btn-quick-mute'),
                menuProgressPill: $('menu-progress-pill'),
                levelsGrid: $('levels-grid'),
                gameCanvas: $('game-canvas'),
                menuBgCanvas: $('menu-bg-canvas'),
                // HUD
                hudLevelName: $('hud-level-name'),
                hudLevelDiff: $('hud-level-diff'),
                hudKeyStatus: $('hud-key-status'),
                hudObjectives: $('hud-objectives'),
                hudHpText: $('hud-hp-text'),
                hudHpBar: $('hud-hp-bar'),
                hudO2Text: $('hud-o2-text'),
                hudO2Bar: $('hud-o2-bar'),
                hudTimer: $('hud-timer'),
                hudTreasures: $('hud-treasures'),
                hudTotalTreasures: $('hud-total-treasures'),
                hudScore: $('hud-score'),
                hudToast: $('hud-toast'),
                hudHintBar: $('hud-hint-bar'),
                // Modals
                modalSettings: $('modal-settings'),
                modalPause: $('modal-pause'),
                modalVictory: $('modal-victory'),
                modalGameOver: $('modal-gameover'),
                sliderMusic: $('slider-music'),
                sliderSfx: $('slider-sfx'),
                btnToggleMusic: $('btn-toggle-music'),
                btnToggleSfx: $('btn-toggle-sfx'),
                btnResetProgress: $('btn-reset-progress'),
                pauseLevelLabel: $('pause-level-label'),
                victoryTitle: $('victory-title'),
                victorySubtitle: $('victory-subtitle'),
                victoryStars: $('victory-stars'),
                victoryScore: $('victory-score'),
                victoryTreasures: $('victory-treasures'),
                victoryTime: $('victory-time'),
                victoryUnlock: $('victory-unlock'),
                btnNextLevel: $('btn-next-level'),
                gameoverReason: $('gameover-reason'),
                gameoverScore: $('gameover-score'),
                gameoverTreasures: $('gameover-treasures')
            };
        },

        bindEvents() {
            const clickSound = () => {
                UV.Audio.unlock();
                UV.Audio.playClick();
            };

            // Unlock WebAudio on first user gesture anywhere
            window.addEventListener('pointerdown', () => UV.Audio.unlock(), { once: true });
            window.addEventListener('keydown', () => UV.Audio.unlock(), { once: true });

            // Main menu buttons
            document.getElementById('btn-start-game').addEventListener('click', () => {
                clickSound();
                const startLvl = UV.Storage.state.unlockedLevel || 1;
                this.launchLevel(startLvl);
            });
            document.getElementById('btn-level-select').addEventListener('click', () => {
                clickSound();
                this.renderLevelCards();
                this.switchScreen('levels');
            });
            document.getElementById('btn-settings').addEventListener('click', () => {
                clickSound();
                this.openModal(this.els.modalSettings);
            });
            document.getElementById('btn-how-to-play').addEventListener('click', () => {
                clickSound();
                this.switchScreen('howto');
            });

            // Back buttons
            document.getElementById('btn-levels-back').addEventListener('click', () => {
                clickSound();
                this.switchScreen('menu');
            });
            document.getElementById('btn-howto-back').addEventListener('click', () => {
                clickSound();
                this.switchScreen('menu');
            });

            // Quick mute button
            this.els.btnQuickMute.addEventListener('click', () => {
                UV.Audio.unlock();
                const s = UV.Storage.state.settings;
                const bothMuted = s.musicMuted && s.sfxMuted;
                UV.Storage.updateSettings({ musicMuted: !bothMuted, sfxMuted: !bothMuted });
                UV.Audio.applySettings();
                this.syncSettingsUI();
                UV.Audio.playClick();
            });

            // Settings modal controls
            this.els.sliderMusic.addEventListener('input', (e) => {
                UV.Storage.updateSettings({ musicVolume: Number(e.target.value) / 100, musicMuted: false });
                UV.Audio.applySettings();
                this.syncSettingsUI();
            });
            this.els.sliderSfx.addEventListener('input', (e) => {
                UV.Storage.updateSettings({ sfxVolume: Number(e.target.value) / 100, sfxMuted: false });
                UV.Audio.applySettings();
                this.syncSettingsUI();
            });
            this.els.btnToggleMusic.addEventListener('click', () => {
                const s = UV.Storage.state.settings;
                UV.Storage.updateSettings({ musicMuted: !s.musicMuted });
                UV.Audio.applySettings();
                this.syncSettingsUI();
                UV.Audio.playClick();
            });
            this.els.btnToggleSfx.addEventListener('click', () => {
                const s = UV.Storage.state.settings;
                UV.Storage.updateSettings({ sfxMuted: !s.sfxMuted });
                UV.Audio.applySettings();
                this.syncSettingsUI();
                UV.Audio.playClick();
            });
            this.els.btnResetProgress.addEventListener('click', () => {
                clickSound();
                if (!this.resetConfirmPending) {
                    this.resetConfirmPending = true;
                    this.els.btnResetProgress.textContent = 'Click Again to Confirm Reset';
                    window.setTimeout(() => {
                        this.resetConfirmPending = false;
                        this.els.btnResetProgress.textContent = 'Reset Saved Progress';
                    }, 3500);
                } else {
                    this.resetConfirmPending = false;
                    this.els.btnResetProgress.textContent = 'Reset Saved Progress';
                    UV.Storage.resetProgress();
                    this.refreshMenuProgress();
                    this.renderLevelCards();
                }
            });
            document.getElementById('btn-close-settings').addEventListener('click', () => {
                clickSound();
                this.closeModal(this.els.modalSettings);
            });

            // HUD buttons
            document.getElementById('btn-hud-audio').addEventListener('click', () => {
                clickSound();
                if (UV.Engine.running) UV.Engine.setPaused(true);
                this.openModal(this.els.modalSettings);
            });
            document.getElementById('btn-hud-restart').addEventListener('click', () => {
                clickSound();
                this.launchLevel(this.currentLevelId);
            });
            document.getElementById('btn-hud-pause').addEventListener('click', () => {
                clickSound();
                this.togglePause();
            });

            // Pause modal buttons
            document.getElementById('btn-resume').addEventListener('click', () => {
                clickSound();
                this.closeModal(this.els.modalPause);
                UV.Engine.setPaused(false);
            });
            document.getElementById('btn-pause-restart').addEventListener('click', () => {
                clickSound();
                this.closeModal(this.els.modalPause);
                this.launchLevel(this.currentLevelId);
            });
            document.getElementById('btn-pause-settings').addEventListener('click', () => {
                clickSound();
                this.openModal(this.els.modalSettings);
            });
            document.getElementById('btn-pause-menu').addEventListener('click', () => {
                clickSound();
                this.returnToMenu();
            });

            // Victory modal buttons
            this.els.btnNextLevel.addEventListener('click', () => {
                clickSound();
                this.closeModal(this.els.modalVictory);
                if (this.currentLevelId < 5) {
                    this.launchLevel(this.currentLevelId + 1);
                } else {
                    this.returnToMenu();
                }
            });
            document.getElementById('btn-victory-replay').addEventListener('click', () => {
                clickSound();
                this.closeModal(this.els.modalVictory);
                this.launchLevel(this.currentLevelId);
            });
            document.getElementById('btn-victory-menu').addEventListener('click', () => {
                clickSound();
                this.returnToMenu();
            });

            // Game over modal buttons
            document.getElementById('btn-retry-level').addEventListener('click', () => {
                clickSound();
                this.closeModal(this.els.modalGameOver);
                this.launchLevel(this.currentLevelId);
            });
            document.getElementById('btn-gameover-menu').addEventListener('click', () => {
                clickSound();
                this.returnToMenu();
            });
        },

        switchScreen(name) {
            this.activeScreen = name;
            document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
            const target = document.getElementById(`screen-${name}`);
            if (target) target.classList.add('active');

            this.els.menuAudioCorner.classList.toggle('hidden', name === 'game');
            if (name === 'menu') {
                this.refreshMenuProgress();
                UV.Audio.playMusic('menu');
            }
        },

        launchLevel(levelId) {
            this.currentLevelId = levelId;
            this.closeAllModals();
            this.els.curtain.classList.add('active');
            window.setTimeout(() => {
                this.switchScreen('game');
                UV.Engine.startLevel(levelId);
                const meta = UV.LEVEL_META[levelId - 1];
                this.showToast(`Level ${levelId}: ${meta.name}`);
                window.setTimeout(() => this.els.curtain.classList.remove('active'), 160);
            }, 220);
        },

        returnToMenu() {
            this.closeAllModals();
            UV.Engine.stop();
            this.els.curtain.classList.add('active');
            window.setTimeout(() => {
                this.switchScreen('menu');
                this.renderLevelCards();
                window.setTimeout(() => this.els.curtain.classList.remove('active'), 160);
            }, 200);
        },

        togglePause() {
            if (this.activeScreen !== 'game' || !UV.Engine.running) return;
            if (this.els.modalPause.classList.contains('active')) {
                this.closeModal(this.els.modalPause);
                UV.Engine.setPaused(false);
            } else {
                UV.Engine.setPaused(true);
                const meta = UV.LEVEL_META[this.currentLevelId - 1];
                this.els.pauseLevelLabel.textContent = `Level ${meta.id}: ${meta.name} (${meta.difficulty})`;
                this.openModal(this.els.modalPause);
            }
        },

        openModal(el) {
            el.classList.add('active');
        },

        closeModal(el) {
            el.classList.remove('active');
            // Resume game if closing settings while in game and pause modal isn't open
            if (el === this.els.modalSettings && this.activeScreen === 'game' && UV.Engine.running && !this.els.modalPause.classList.contains('active')) {
                UV.Engine.setPaused(false);
            }
        },

        closeAllModals() {
            [this.els.modalSettings, this.els.modalPause, this.els.modalVictory, this.els.modalGameOver].forEach(m => m.classList.remove('active'));
        },

        syncSettingsUI() {
            const s = UV.Storage.state.settings;
            this.els.sliderMusic.value = Math.round(s.musicVolume * 100);
            this.els.sliderSfx.value = Math.round(s.sfxVolume * 100);
            this.els.btnToggleMusic.textContent = s.musicMuted ? 'Unmute' : 'Mute';
            this.els.btnToggleSfx.textContent = s.sfxMuted ? 'Unmute' : 'Mute';
            const allMuted = s.musicMuted && s.sfxMuted;
            this.els.btnQuickMute.textContent = allMuted ? '🔇 Muted' : '🔊 Audio On';
        },

        refreshMenuProgress() {
            const st = UV.Storage.state;
            this.els.menuProgressPill.innerHTML = `<span>Unlocked: Level ${st.unlockedLevel} / 5</span><span>•</span><span>Treasures: ${st.totalTreasures || 0}</span>`;
        },

        renderLevelCards() {
            const st = UV.Storage.state;
            this.els.levelsGrid.innerHTML = '';

            UV.LEVEL_META.forEach((meta) => {
                const unlocked = UV.Storage.isLevelUnlocked(meta.id);
                const bestScore = st.bestScores[meta.id] || 0;
                const stars = st.bestStars[meta.id] || 0;
                const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);

                const card = document.createElement('div');
                card.className = `level-card ${unlocked ? 'unlocked' : 'locked'}`;
                card.innerHTML = `
                    <div>
                        <div class="level-card-top">
                            <span class="level-num">Level ${meta.id}</span>
                            <span class="diff-badge">${meta.difficulty}</span>
                        </div>
                        <h3 style="margin-top:6px;">${meta.name}</h3>
                        <p style="margin-top:6px;">${meta.description}</p>
                    </div>
                    <div>
                        <div class="level-stats">
                            <span>${starStr}</span>
                            <span>Best: ${bestScore}</span>
                        </div>
                        <button class="btn btn-sm ${unlocked ? 'btn-primary' : ''}" style="width:100%; margin-top:10px;" ${unlocked ? '' : 'disabled'}>
                            ${unlocked ? '▶ Play Level ' + meta.id : '🔒 Locked'}
                        </button>
                    </div>
                `;
                if (unlocked) {
                    card.querySelector('button').addEventListener('click', () => {
                        UV.Audio.unlock();
                        UV.Audio.playClick();
                        this.launchLevel(meta.id);
                    });
                }
                this.els.levelsGrid.appendChild(card);
            });
        },

        updateHud(state) {
            const lvl = state.level;
            const d = state.diver;
            this.els.hudLevelName.textContent = `L${lvl.id}: ${lvl.name}`;
            this.els.hudLevelDiff.textContent = lvl.difficulty;

            // Health & Oxygen
            const hpPct = Math.max(0, Math.round(d.health));
            const o2Pct = Math.max(0, Math.round(d.oxygen));
            this.els.hudHpText.textContent = `${hpPct}%`;
            this.els.hudHpBar.style.width = `${hpPct}%`;
            this.els.hudO2Text.textContent = `${o2Pct}%`;
            this.els.hudO2Bar.style.width = `${o2Pct}%`;
            this.els.hudO2Bar.classList.toggle('low', o2Pct <= 25);

            // Timer
            const secTotal = state.timeRemaining !== null ? Math.ceil(state.timeRemaining) : Math.floor(state.elapsed);
            const mins = String(Math.floor(secTotal / 60)).padStart(2, '0');
            const secs = String(secTotal % 60).padStart(2, '0');
            this.els.hudTimer.textContent = state.timeRemaining !== null ? `⏱ ${mins}:${secs}` : `${mins}:${secs}`;
            this.els.hudTimer.classList.toggle('urgent', state.timeRemaining !== null && state.timeRemaining <= 25);

            // Treasures (current level progress & career total)
            const totalInLevel = state.collectibles ? state.collectibles.length : 0;
            if (this.els.hudTreasures) {
                this.els.hudTreasures.textContent = `${state.treasuresCollected} / ${totalInLevel}`;
            }
            if (this.els.hudTotalTreasures) {
                const careerTotal = (UV.Storage.state.totalTreasures || 0) + state.treasuresCollected;
                this.els.hudTotalTreasures.textContent = `Total: ${careerTotal}`;
            }

            // Score with brief pop highlight on increase
            if (this._lastScore !== undefined && state.score > this._lastScore && this.els.hudScore) {
                this.els.hudScore.classList.add('score-pop');
                if (this._scorePopTimer) window.clearTimeout(this._scorePopTimer);
                this._scorePopTimer = window.setTimeout(() => {
                    if (this.els.hudScore) this.els.hudScore.classList.remove('score-pop');
                }, 220);
            }
            this._lastScore = state.score;
            this.els.hudScore.textContent = state.score;

            // Key Inventory & Vault Door Status
            if (this.els.hudKeyStatus) {
                let requiredKeys = (lvl.objectives && lvl.objectives.key) ? lvl.objectives.key : 0;
                if (state.doors) {
                    for (let i = 0; i < state.doors.length; i++) {
                        const rk = state.doors[i].requires && state.doors[i].requires.keys;
                        if (rk && rk > requiredKeys) requiredKeys = rk;
                    }
                }
                const keysCollected = state.counts.keys || 0;
                if (requiredKeys > 0) {
                    const remainingKeys = Math.max(0, requiredKeys - keysCollected);
                    const keysReady = remainingKeys === 0;
                    const doorUnlocked = state.exitUnlocked;
                    this.els.hudKeyStatus.classList.toggle('unlocked', doorUnlocked || keysReady);
                    this.els.hudKeyStatus.textContent = doorUnlocked
                        ? `🔑 Keys: ${Math.min(keysCollected, requiredKeys)}/${requiredKeys} • 🔓 Unlocked`
                        : (keysReady
                            ? `🔑 Keys: ${requiredKeys}/${requiredKeys} (0 left) • 🔓 Ready`
                            : `🔑 Keys: ${keysCollected}/${requiredKeys} (${remainingKeys} left) • 🔒 Locked`);
                } else {
                    this.els.hudKeyStatus.classList.toggle('unlocked', state.exitUnlocked);
                    this.els.hudKeyStatus.textContent = state.exitUnlocked
                        ? '🔓 Vault Door: Unlocked'
                        : '🔒 Vault Door: Locked';
                }
            }

            // Objectives list (with remaining count clarity)
            const lines = [];
            const obj = lvl.objectives;
            const fmtObj = (label, current, target) => {
                const clamped = Math.min(current, target);
                const left = Math.max(0, target - clamped);
                const done = clamped >= target;
                const suffix = done ? '' : ` <span style="opacity:0.75">(${left} left)</span>`;
                return `<div class="obj-item ${done ? 'done' : ''}">${done ? '✓' : '•'} ${label}: ${clamped} / ${target}${suffix}</div>`;
            };
            if (obj.key) lines.push(fmtObj('Golden Keys', state.counts.keys, obj.key));
            if (obj.coin) lines.push(fmtObj('Treasure Coins', state.counts.coins, obj.coin));
            if (obj.symbol) lines.push(fmtObj('Ancient Symbols', state.counts.symbols, obj.symbol));
            if (obj.crystal) lines.push(fmtObj('Energy Crystals', state.counts.crystals, obj.crystal));
            if (obj.artifact) lines.push(fmtObj('Ancient Artifacts', state.counts.artifacts, obj.artifact));
            if (obj.puzzle) {
                const activeCount = state.pressurePlates.filter(p => p.activated).length + state.switches.filter(s => s.activated).length;
                const done = activeCount >= obj.puzzle;
                lines.push(`<div class="obj-item ${done ? 'done' : ''}">${done ? '✓' : '•'} Puzzles Solved: ${Math.min(activeCount, obj.puzzle)} / ${obj.puzzle}</div>`);
            }
            if (obj.mechanism) {
                const swDone = state.switches.filter(s => s.activated).length;
                const done = swDone >= obj.mechanism;
                lines.push(`<div class="obj-item ${done ? 'done' : ''}">${done ? '✓' : '•'} Valve Switches: ${Math.min(swDone, obj.mechanism)} / ${obj.mechanism}</div>`);
            }
            lines.push(`<div class="obj-item ${state.exitUnlocked ? 'done' : ''}">${state.exitUnlocked ? '✓ Vault Unsealed — Reach Exit!' : '• Unlock the Vault Door'}</div>`);
            this.els.hudObjectives.innerHTML = lines.join('');

            if (lvl.hints && lvl.hints.length) {
                this.els.hudHintBar.textContent = lvl.hints[Math.floor(state.elapsed / 7) % lvl.hints.length];
            }
        },

        showToast(msg) {
            this.els.hudToast.textContent = msg;
            this.els.hudToast.classList.add('show');
            if (this.toastTimer) window.clearTimeout(this.toastTimer);
            this.toastTimer = window.setTimeout(() => {
                this.els.hudToast.classList.remove('show');
            }, 2800);
        },

        showVictory(res) {
            this.els.victoryTitle.textContent = res.isFinal ? '👑 LEGENDARY TREASURE CLAIMED!' : `🏆 Level ${res.levelId} Complete!`;
            this.els.victorySubtitle.textContent = res.isFinal
                ? 'You conquered all 5 levels and unlocked the Legendary Underwater Vault!'
                : `${res.levelName} cleared!`;
            this.els.victoryStars.textContent = '★'.repeat(res.stars) + '☆'.repeat(3 - res.stars);
            this.els.victoryScore.textContent = res.score;
            this.els.victoryTreasures.textContent = res.treasures;
            this.els.victoryTime.textContent = `${res.elapsed}s`;
            this.els.victoryUnlock.textContent = res.isFinal
                ? 'Game Complete!'
                : (res.newlyUnlocked ? `Level ${res.levelId + 1} Unlocked!` : 'Saved');

            this.els.btnNextLevel.textContent = res.isFinal ? '🏆 Return to Menu' : `Next: Level ${res.levelId + 1} ▶`;
            this.openModal(this.els.modalVictory);
        },

        showGameOver(res) {
            this.els.gameoverReason.textContent = res.reason;
            this.els.gameoverScore.textContent = res.score;
            this.els.gameoverTreasures.textContent = res.treasures;
            this.openModal(this.els.modalGameOver);
        },

        initMenuBackground() {
            const canvas = this.els.menuBgCanvas;
            const ctx = canvas.getContext('2d');
            let w = window.innerWidth;
            let h = window.innerHeight;
            const resize = () => {
                w = window.innerWidth;
                h = window.innerHeight;
                canvas.width = w;
                canvas.height = h;
            };
            resize();
            window.addEventListener('resize', resize);

            const bubbles = Array.from({ length: 45 }, () => ({
                x: Math.random() * w,
                y: Math.random() * h,
                r: 2 + Math.random() * 5,
                vy: 16 + Math.random() * 28,
                phase: Math.random() * Math.PI * 2
            }));

            const fish = Array.from({ length: 14 }, (_, i) => ({
                x: Math.random() * w,
                y: 80 + Math.random() * (h - 180),
                vx: (i % 2 === 0 ? 1 : -1) * (25 + Math.random() * 35),
                size: 8 + Math.random() * 9,
                color: ['#38f2ff', '#ffd166', '#ff6b8b', '#34d399'][i % 4],
                phase: Math.random() * 6
            }));

            const kelp = Array.from({ length: 22 }, (_, i) => ({
                x: (w / 21) * i + (Math.random() - 0.5) * 30,
                height: 60 + Math.random() * 95,
                phase: Math.random() * 6,
                color: i % 3 === 0 ? '#0d9488' : '#0f766e'
            }));

            let t = 0;
            const drawMenuBg = () => {
                if (this.activeScreen !== 'game') {
                    t += 0.016;
                    const grad = ctx.createLinearGradient(0, 0, 0, h);
                    grad.addColorStop(0, '#07365e');
                    grad.addColorStop(0.55, '#041a34');
                    grad.addColorStop(1, '#020b18');
                    ctx.fillStyle = grad;
                    ctx.fillRect(0, 0, w, h);

                    // Light rays
                    for (let i = 0; i < 5; i++) {
                        const rx = (w / 5) * i + Math.sin(t * 0.4 + i) * 40;
                        const rg = ctx.createLinearGradient(rx, 0, rx + 140, h * 0.85);
                        rg.addColorStop(0, 'rgba(126, 249, 255, 0.09)');
                        rg.addColorStop(1, 'rgba(0, 212, 200, 0)');
                        ctx.fillStyle = rg;
                        ctx.beginPath();
                        ctx.moveTo(rx, 0);
                        ctx.lineTo(rx + 95, 0);
                        ctx.lineTo(rx + 260, h * 0.9);
                        ctx.lineTo(rx + 120, h * 0.9);
                        ctx.closePath();
                        ctx.fill();
                    }

                    // Swaying sea plants
                    kelp.forEach(k => {
                        ctx.strokeStyle = k.color;
                        ctx.lineWidth = 5;
                        ctx.lineCap = 'round';
                        ctx.beginPath();
                        ctx.moveTo(k.x, h);
                        ctx.quadraticCurveTo(k.x + Math.sin(t * 1.4 + k.phase) * 16, h - k.height * 0.5, k.x + Math.sin(t * 1.4 + k.phase + 1) * 24, h - k.height);
                        ctx.stroke();
                    });

                    // Fish
                    fish.forEach(f => {
                        f.x += f.vx * 0.016;
                        if (f.x < -30) f.x = w + 30;
                        if (f.x > w + 30) f.x = -30;
                        ctx.save();
                        ctx.translate(f.x, f.y);
                        ctx.scale(f.vx >= 0 ? 1 : -1, 1);
                        ctx.globalAlpha = 0.65;
                        ctx.fillStyle = f.color;
                        ctx.beginPath();
                        ctx.ellipse(0, 0, f.size, f.size * 0.5, 0, 0, Math.PI * 2);
                        ctx.fill();
                        const wag = Math.sin(t * 8 + f.phase) * 3;
                        ctx.beginPath();
                        ctx.moveTo(-f.size * 0.8, 0);
                        ctx.lineTo(-f.size * 1.4, -f.size * 0.45 + wag);
                        ctx.lineTo(-f.size * 1.4, f.size * 0.45 + wag);
                        ctx.closePath();
                        ctx.fill();
                        ctx.restore();
                    });

                    // Bubbles
                    bubbles.forEach(b => {
                        b.y -= b.vy * 0.016;
                        if (b.y < -12) {
                            b.y = h + 12;
                            b.x = Math.random() * w;
                        }
                        const bx = b.x + Math.sin(t * 2 + b.phase) * 6;
                        ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
                        ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
                        ctx.beginPath();
                        ctx.arc(bx, b.y, b.r, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.stroke();
                    });
                }
                requestAnimationFrame(drawMenuBg);
            };
            requestAnimationFrame(drawMenuBg);
        }
    };

    window.addEventListener('DOMContentLoaded', () => UI.init());
    UV.UI = UI;
})(window.UnderwaterVault);
