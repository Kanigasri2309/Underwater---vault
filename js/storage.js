/**
 * Automatic progress & settings persistence using localStorage.
 */
(function (UV) {
    'use strict';

    const STORAGE_KEY = 'underwater_vault_save_v1';

    function defaultState() {
        return {
            unlockedLevel: 1,
            completedLevels: {},
            bestScores: {},
            bestStars: {},
            totalTreasures: 0,
            settings: {
                musicVolume: 0.65,
                sfxVolume: 0.8,
                musicMuted: false,
                sfxMuted: false,
                particlesQuality: 'high'
            }
        };
    }

    const Storage = {
        state: defaultState(),

        load() {
            try {
                const raw = window.localStorage.getItem(STORAGE_KEY);
                if (!raw) {
                    this.state = defaultState();
                    return this.state;
                }
                const parsed = JSON.parse(raw);
                const def = defaultState();
                this.state = {
                    unlockedLevel: Math.max(1, Math.min(5, Number(parsed.unlockedLevel) || 1)),
                    completedLevels: parsed.completedLevels && typeof parsed.completedLevels === 'object' ? parsed.completedLevels : {},
                    bestScores: parsed.bestScores && typeof parsed.bestScores === 'object' ? parsed.bestScores : {},
                    bestStars: parsed.bestStars && typeof parsed.bestStars === 'object' ? parsed.bestStars : {},
                    totalTreasures: Number(parsed.totalTreasures) || 0,
                    settings: Object.assign({}, def.settings, parsed.settings || {})
                };
            } catch (err) {
                this.state = defaultState();
            }
            return this.state;
        },

        save() {
            try {
                window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
            } catch (err) {
                // Ignore storage quota / privacy mode errors gracefully
            }
        },

        saveLevelResult(levelId, score, stars, treasuresCount) {
            const wasUnlockedBefore = this.state.unlockedLevel;
            this.state.completedLevels[levelId] = true;

            const prevScore = this.state.bestScores[levelId] || 0;
            if (score > prevScore) {
                this.state.bestScores[levelId] = score;
            }

            const prevStars = this.state.bestStars[levelId] || 0;
            if (stars > prevStars) {
                this.state.bestStars[levelId] = stars;
            }

            this.state.totalTreasures = Math.max(this.state.totalTreasures, (this.state.totalTreasures || 0) + (treasuresCount || 0));

            let newlyUnlocked = false;
            if (levelId < 5 && this.state.unlockedLevel <= levelId) {
                this.state.unlockedLevel = levelId + 1;
                newlyUnlocked = this.state.unlockedLevel > wasUnlockedBefore;
            }
            this.save();
            return newlyUnlocked;
        },

        updateSettings(partial) {
            this.state.settings = Object.assign({}, this.state.settings, partial);
            this.save();
        },

        resetProgress() {
            const savedSettings = Object.assign({}, this.state.settings);
            this.state = defaultState();
            this.state.settings = savedSettings;
            this.save();
        },

        isLevelUnlocked(levelId) {
            return levelId <= this.state.unlockedLevel;
        }
    };

    Storage.load();
    UV.Storage = Storage;
})(window.UnderwaterVault);
