import { describe, expect, it } from 'vitest';
import { DEFAULT_STATE } from '../constants';
import { AppState } from '../types';
import { normalizeRestoredSettings } from './useProjectState';

describe('normalizeRestoredSettings', () => {
    it('upgrades saved legacy orbit defaults to the current baseline without overwriting custom ring values', () => {
        const legacySavedSettings: AppState = {
            ...DEFAULT_STATE,
            layers: {
                ...DEFAULT_STATE.layers,
                orbit: {
                    ...DEFAULT_STATE.layers.orbit,
                    count: 60,
                    count2: 90,
                    radiusScale: 1,
                    speed: 0.002,
                    beatSync: 0.2,
                    sensitivity: 1,
                    length: 1.8,
                },
            },
        };

        const normalized = normalizeRestoredSettings(legacySavedSettings);

        expect(normalized.layers.orbit).toMatchObject({
            count: 80,
            count2: 110,
            radiusScale: 0.8,
            speed: 0,
            beatSync: 0,
            sensitivity: 0.5,
            length: 1.8,
        });
    });
});
