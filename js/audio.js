/**
 * Web Audio API synthesizer & adaptive underwater music/SFX engine.
 * Works 100% offline with zero external dependencies and zero CORS issues.
 */
(function (UV) {
    'use strict';

    const NOTE_FREQ = {
        C2: 65.41, D2: 73.42, Eb2: 77.78, E2: 82.41, F2: 87.31, G2: 98.00, Ab2: 103.83, A2: 110.00, Bb2: 116.54, B2: 123.47,
        C3: 130.81, Db3: 138.59, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.00, G3: 196.00, Ab3: 207.65, A3: 220.00, Bb3: 233.08, B3: 246.94,
        C4: 261.63, Db4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Ab4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
        C5: 523.25, Db5: 554.37, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Ab5: 830.61, A5: 880.00, Bb5: 932.33, B5: 987.77,
        C6: 1046.50
    };

    const TRACKS = {
        menu: {
            stepMs: 360,
            wave: 'sine',
            padFilter: 520,
            bass: ['C2', null, null, null, 'G2', null, null, null, 'A2', null, null, null, 'F2', null, null, null],
            lead: ['E4', null, 'G4', 'B4', null, 'G4', 'E4', null, 'C5', null, 'B4', 'G4', 'A4', null, 'E4', null],
            pad: [['C3', 'E3', 'G3'], null, null, null, ['G2', 'B2', 'D3'], null, null, null, ['A2', 'C3', 'E3'], null, null, null, ['F2', 'A2', 'C3'], null, null, null]
        },
        level1: {
            stepMs: 280,
            wave: 'triangle',
            padFilter: 680,
            bass: ['C2', null, 'G2', null, 'A2', null, 'E2', null, 'F2', null, 'C2', null, 'G2', null, 'G2', null],
            lead: ['E4', 'G4', 'C5', null, 'B4', 'G4', 'E4', null, 'A4', 'C5', 'D5', null, 'B4', 'G4', 'D4', null],
            pad: [['C3', 'E3', 'G3', 'B3'], null, null, null, ['A2', 'C3', 'E3'], null, null, null, ['F2', 'A2', 'C3', 'E3'], null, null, null, ['G2', 'B2', 'D3'], null, null, null]
        },
        level2: {
            stepMs: 240,
            wave: 'triangle',
            padFilter: 620,
            bass: ['D2', null, 'D2', 'A2', 'C2', null, 'G2', null, 'Bb2', null, 'F2', null, 'A2', null, 'E2', null],
            lead: ['D4', 'F4', 'A4', 'C5', 'A4', null, 'G4', 'F4', 'D4', 'E4', 'G4', 'Bb4', 'A4', null, 'E4', null],
            pad: [['D3', 'F3', 'A3'], null, null, null, ['C3', 'E3', 'G3'], null, null, null, ['Bb2', 'D3', 'F3'], null, null, null, ['A2', 'C3', 'E3'], null, null, null]
        },
        level3: {
            stepMs: 250,
            wave: 'sine',
            padFilter: 580,
            bass: ['E2', null, 'B2', null, 'E2', null, 'C2', null, 'D2', null, 'A2', null, 'B2', null, 'E2', null],
            lead: ['E4', 'F4', 'G4', null, 'B4', 'A4', 'G4', 'F4', 'E4', null, 'D4', 'F4', 'E4', null, 'B3', null],
            pad: [['E3', 'G3', 'B3'], null, null, null, ['C3', 'E3', 'G3'], null, null, null, ['D3', 'F3', 'A3'], null, null, null, ['B2', 'Eb3', 'Fs3'], null, null, null]
        },
        level4: {
            stepMs: 230,
            wave: 'sawtooth',
            padFilter: 400,
            bass: ['C2', 'C2', null, 'Eb2', 'Ab2', null, 'G2', null, 'F2', 'F2', null, 'Eb2', 'D2', null, 'G2', null],
            lead: ['C4', null, 'Eb4', 'G4', null, 'Ab4', 'G4', null, 'F4', null, 'Eb4', 'D4', 'G4', null, null, null],
            pad: [['C3', 'Eb3', 'G3'], null, null, null, ['Ab2', 'C3', 'Eb3'], null, null, null, ['F2', 'Ab2', 'C3'], null, null, null, ['G2', 'B2', 'D3'], null, null, null]
        },
        level5: {
            stepMs: 185,
            wave: 'triangle',
            padFilter: 820,
            bass: ['D2', 'D2', 'A2', 'D2', 'Bb2', 'Bb2', 'F2', 'Bb2', 'C2', 'C2', 'G2', 'C2', 'A2', 'A2', 'E2', 'A2'],
            lead: ['D5', 'A4', 'F4', 'A4', 'D5', 'E5', 'F5', null, 'E5', 'C5', 'G4', 'C5', 'E5', 'D5', 'C5', 'A4'],
            pad: [['D3', 'F3', 'A3'], null, null, null, ['Bb2', 'D3', 'F3'], null, null, null, ['C3', 'E3', 'G3'], null, null, null, ['A2', 'Db3', 'E3'], null, null, null]
        },
        victory: {
            stepMs: 220,
            wave: 'triangle',
            padFilter: 960,
            bass: ['C2', null, 'G2', null, 'F2', null, 'G2', null, 'A2', null, 'E2', null, 'F2', 'G2', 'C3', null],
            lead: ['C5', 'E5', 'G5', null, 'A5', 'G5', 'E5', null, 'F5', 'E5', 'D5', 'C5', 'D5', 'E5', 'C5', null],
            pad: [['C3', 'E3', 'G3'], null, null, null, ['F2', 'A2', 'C3'], null, null, null, ['A2', 'C3', 'E3'], null, null, null, ['G2', 'B2', 'D3'], null, ['C3', 'E3', 'G3'], null]
        },
        gameover: {
            stepMs: 380,
            wave: 'sine',
            padFilter: 440,
            bass: ['A2', null, null, null, 'F2', null, null, null, 'D2', null, null, null, 'E2', null, null, null],
            lead: ['E4', null, 'C4', null, 'A3', null, null, null, 'D4', null, 'C4', null, 'B3', null, null, null],
            pad: [['A2', 'C3', 'E3'], null, null, null, ['F2', 'A2', 'C3'], null, null, null, ['D2', 'F2', 'A2'], null, null, null, ['E2', 'Ab2', 'B2'], null, null, null]
        }
    };

    const AudioEngine = {
        ctx: null,
        masterGain: null,
        musicGain: null,
        sfxGain: null,
        ambientGain: null,
        noiseSource: null,
        currentTrack: 'menu',
        isPlayingMusic: false,
        stepIndex: 0,
        schedulerId: null,
        bubbleTimerId: null,
        lastSwimTime: 0,
        unlocked: false,

        init() {
            if (this.ctx) return;
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;

            this.ctx = new AudioCtx();
            this.masterGain = this.ctx.createGain();
            this.musicGain = this.ctx.createGain();
            this.sfxGain = this.ctx.createGain();
            this.ambientGain = this.ctx.createGain();

            this.musicGain.connect(this.masterGain);
            this.ambientGain.connect(this.musicGain);
            this.sfxGain.connect(this.masterGain);
            this.masterGain.connect(this.ctx.destination);

            this.applySettings();
            this._startAmbientOcean();
        },

        unlock() {
            this.init();
            if (!this.ctx) return;
            if (this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            this.unlocked = true;
            if (!this.isPlayingMusic && this.currentTrack) {
                this.playMusic(this.currentTrack);
            }
        },

        applySettings() {
            const s = UV.Storage.state.settings;
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const mVol = s.musicMuted ? 0 : Math.max(0, Math.min(1, s.musicVolume));
            const sVol = s.sfxMuted ? 0 : Math.max(0, Math.min(1, s.sfxVolume));

            this.musicGain.gain.setTargetAtTime(mVol * 0.48, now, 0.04);
            this.sfxGain.gain.setTargetAtTime(sVol * 0.72, now, 0.03);
            this.ambientGain.gain.setTargetAtTime(0.24, now, 0.05);
        },

        _startAmbientOcean() {
            if (!this.ctx || this.noiseSource) return;
            const bufferSize = this.ctx.sampleRate * 3;
            const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
            const data = buffer.getChannelData(0);
            let lastOut = 0;
            for (let i = 0; i < bufferSize; i++) {
                const white = Math.random() * 2 - 1;
                data[i] = (lastOut + 0.02 * white) / 1.02;
                lastOut = data[i];
                data[i] *= 2.2;
            }

            const src = this.ctx.createBufferSource();
            src.buffer = buffer;
            src.loop = true;

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 320;

            src.connect(filter);
            filter.connect(this.ambientGain);
            src.start();
            this.noiseSource = src;

            // Gentle ambient bubble pops
            this.bubbleTimerId = window.setInterval(() => {
                if (!this.ctx || this.ctx.state !== 'running') return;
                if (UV.Storage.state.settings.musicMuted && UV.Storage.state.settings.sfxMuted) return;
                if (Math.random() < 0.55) {
                    this._playAmbientBubble();
                }
            }, 1900);
        },

        _playAmbientBubble() {
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const base = 360 + Math.random() * 440;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(base, now);
            osc.frequency.exponentialRampToValueAtTime(base * 2.1, now + 0.09);

            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.045, now + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

            osc.connect(gain);
            gain.connect(this.ambientGain);
            osc.start(now);
            osc.stop(now + 0.12);
        },

        playMusic(trackName) {
            if (!TRACKS[trackName]) trackName = 'menu';
            if (this.currentTrack === trackName && this.isPlayingMusic) return;

            this.currentTrack = trackName;
            if (!this.ctx) return;

            this.stopMusic();
            this.isPlayingMusic = true;
            this.stepIndex = 0;

            const track = TRACKS[trackName];
            const tick = () => {
                if (!this.isPlayingMusic || !this.ctx || this.ctx.state !== 'running') return;
                const step = this.stepIndex % 16;
                const now = this.ctx.currentTime + 0.02;

                // Bass
                const bassNote = track.bass[step];
                if (bassNote && NOTE_FREQ[bassNote]) {
                    this._playSynthNote(NOTE_FREQ[bassNote], now, track.stepMs / 1000 * 1.4, 'triangle', 0.22, 340, this.musicGain);
                }

                // Lead
                const leadNote = track.lead[step];
                if (leadNote && NOTE_FREQ[leadNote]) {
                    this._playSynthNote(NOTE_FREQ[leadNote], now, track.stepMs / 1000 * 1.15, track.wave, 0.14, 1600, this.musicGain);
                }

                // Pad chord
                const chord = track.pad[step];
                if (chord && Array.isArray(chord)) {
                    for (let i = 0; i < chord.length; i++) {
                        const f = NOTE_FREQ[chord[i]];
                        if (f) {
                            this._playSynthNote(f, now, (track.stepMs * 4) / 1000, 'sine', 0.065, track.padFilter, this.musicGain, 0.08);
                        }
                    }
                }

                this.stepIndex++;
            };

            tick();
            this.schedulerId = window.setInterval(tick, track.stepMs);
        },

        stopMusic() {
            this.isPlayingMusic = false;
            if (this.schedulerId) {
                window.clearInterval(this.schedulerId);
                this.schedulerId = null;
            }
        },

        _playSynthNote(freq, startTime, duration, type, volume, cutoff, dest, attack = 0.015) {
            if (!this.ctx || !dest) return;
            const osc = this.ctx.createOscillator();
            const filter = this.ctx.createBiquadFilter();
            const gain = this.ctx.createGain();

            osc.type = type;
            osc.frequency.setValueAtTime(freq, startTime);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(cutoff, startTime);

            gain.gain.setValueAtTime(0.0001, startTime);
            gain.gain.linearRampToValueAtTime(volume, startTime + attack);
            gain.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.max(attack + 0.02, duration));

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(dest);

            osc.start(startTime);
            osc.stop(startTime + duration + 0.03);
        },

        _tone(freqStart, freqEnd, duration, type, volume, delay = 0) {
            if (!this.ctx) this.init();
            if (!this.ctx) return;
            if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});

            const now = this.ctx.currentTime + delay;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freqStart, now);
            if (freqEnd !== freqStart) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
            }

            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(volume, now + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(now);
            osc.stop(now + duration + 0.02);
        },

        // --- All 14+ Required Sound Effects ---
        playClick() {
            this._tone(680, 960, 0.07, 'sine', 0.25);
        },

        playSwim() {
            const nowMs = performance.now();
            if (nowMs - this.lastSwimTime < 280) return;
            this.lastSwimTime = nowMs;
            if (!this.ctx || this.ctx.state !== 'running') return;

            const now = this.ctx.currentTime;
            // Soft water whoosh + bubble
            const osc = this.ctx.createOscillator();
            const filter = this.ctx.createBiquadFilter();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(160 + Math.random() * 40, now);
            osc.frequency.exponentialRampToValueAtTime(95, now + 0.14);

            filter.type = 'lowpass';
            filter.frequency.value = 340;

            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.08, now + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(now);
            osc.stop(now + 0.18);

            if (Math.random() < 0.6) {
                this._tone(420 + Math.random() * 140, 880, 0.07, 'sine', 0.06, 0.04);
            }
        },

        playCoin() {
            this._tone(987.77, 987.77, 0.09, 'sine', 0.24, 0);
            this._tone(1318.51, 1318.51, 0.18, 'triangle', 0.24, 0.06);
        },

        playKey() {
            this._tone(587.33, 587.33, 0.1, 'triangle', 0.24, 0);
            this._tone(783.99, 783.99, 0.11, 'triangle', 0.24, 0.07);
            this._tone(1174.66, 1174.66, 0.22, 'sine', 0.28, 0.14);
        },

        playCrystal() {
            this._tone(783.99, 1046.5, 0.14, 'sine', 0.22, 0);
            this._tone(1174.66, 1567.98, 0.24, 'sine', 0.24, 0.07);
        },

        playSymbol() {
            this._tone(523.25, 523.25, 0.14, 'sine', 0.24, 0);
            this._tone(659.25, 659.25, 0.14, 'sine', 0.22, 0.08);
            this._tone(987.77, 987.77, 0.26, 'triangle', 0.25, 0.16);
        },

        playArtifact() {
            const notes = [523.25, 659.25, 783.99, 1046.5];
            notes.forEach((f, idx) => this._tone(f, f * 1.01, 0.26, 'triangle', 0.24, idx * 0.07));
        },

        playDoorOpen() {
            this._tone(140, 68, 0.42, 'sawtooth', 0.22, 0);
            this._tone(392, 587.33, 0.28, 'triangle', 0.22, 0.14);
        },

        playPuzzleSolve() {
            const notes = [440, 554.37, 659.25, 880];
            notes.forEach((f, idx) => this._tone(f, f, 0.22, 'sine', 0.24, idx * 0.08));
        },

        playMechanism() {
            this._tone(240, 180, 0.11, 'square', 0.15, 0);
            this._tone(360, 540, 0.2, 'triangle', 0.2, 0.08);
        },

        playHurt() {
            this._tone(185, 70, 0.24, 'sawtooth', 0.3, 0);
            this._tone(130, 55, 0.28, 'triangle', 0.28, 0.05);
        },

        playOxygenRefill() {
            for (let i = 0; i < 4; i++) {
                this._tone(360 + i * 130, 620 + i * 160, 0.09, 'sine', 0.14, i * 0.05);
            }
        },

        playObjective() {
            this._tone(659.25, 659.25, 0.14, 'triangle', 0.24, 0);
            this._tone(987.77, 987.77, 0.26, 'sine', 0.26, 0.1);
        },

        playLevelWin() {
            const fanfare = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
            const times = [0, 0.1, 0.2, 0.32, 0.46, 0.58];
            fanfare.forEach((f, i) => this._tone(f, f, i === fanfare.length - 1 ? 0.5 : 0.16, 'triangle', 0.28, times[i]));
        },

        playFail() {
            this._tone(392, 349.23, 0.22, 'triangle', 0.24, 0);
            this._tone(311.13, 220, 0.38, 'sine', 0.26, 0.2);
        },

        playLevelUnlock() {
            const notes = [587.33, 739.99, 880, 1174.66];
            notes.forEach((f, i) => this._tone(f, f * 1.02, 0.24, 'sine', 0.22, i * 0.07));
        },

        playFinalTreasure() {
            const sweep = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
            sweep.forEach((f, i) => this._tone(f, f, 0.45, 'triangle', 0.26, i * 0.09));
            // Shimmer cascade
            for (let j = 0; j < 8; j++) {
                this._tone(880 + j * 90, 1100 + j * 90, 0.16, 'sine', 0.14, 0.65 + j * 0.07);
            }
        },

        playGameOver() {
            this._tone(329.63, 293.66, 0.3, 'sine', 0.26, 0);
            this._tone(261.63, 220.0, 0.35, 'sine', 0.24, 0.28);
            this._tone(196.0, 146.83, 0.55, 'triangle', 0.22, 0.58);
        }
    };

    UV.Audio = AudioEngine;
})(window.UnderwaterVault);
