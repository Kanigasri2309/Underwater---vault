/**
 * Global namespace and shared constants for UNDERWATER VAULT.
 * Uses a classic global namespace so the game runs cleanly both via HTTP and direct file:// opening.
 */
(function (global) {
    'use strict';

    const UV = {
        TILE_SIZE: 48,
        COLORS: {
            abyss: '#020c1b',
            deepBlue: '#061a33',
            oceanMid: '#0a2e52',
            turquoise: '#00d4c8',
            cyan: '#38f2ff',
            gold: '#ffd166',
            amber: '#f59e0b',
            coral: '#ff6b8b',
            emerald: '#34d399',
            violet: '#a78bfa'
        },
        LEVEL_META: [
            {
                id: 1,
                name: 'Sunken Entrance',
                difficulty: 'Beginner',
                musicTrack: 'level1',
                description: 'Master underwater swimming, refill your oxygen, avoid sea urchins, and collect 3 Golden Keys to unseal the ancient entrance.'
            },
            {
                id: 2,
                name: 'Coral Maze',
                difficulty: 'Easy',
                musicTrack: 'level2',
                description: 'Navigate the glowing coral labyrinth, evade patrolling sea creatures, and gather 8 Hidden Treasure Coins to open the Coral Gate.'
            },
            {
                id: 3,
                name: 'Forgotten Temple',
                difficulty: 'Medium',
                musicTrack: 'level3',
                description: 'Solve ancient pressure-plate puzzles, open locked temple doors, and collect 4 Ancient Symbols before the timer runs out.'
            },
            {
                id: 4,
                name: 'Deep Ocean Vault',
                difficulty: 'Hard',
                musicTrack: 'level4',
                description: 'Brave dark abyssal trenches, strong water currents, thermal hazards, and vault lock mechanisms to claim 5 Energy Crystals.'
            },
            {
                id: 5,
                name: 'The Lost Treasure',
                difficulty: 'Final Challenge',
                musicTrack: 'level5',
                description: 'Conquer the grand treasure chamber, solve multi-stage rune & plate puzzles, collect 4 Ancient Artifacts, and unlock the Legendary Vault.'
            }
        ]
    };

    global.UnderwaterVault = UV;
})(window);
