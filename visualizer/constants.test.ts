import { describe, expect, it } from 'vitest';
import { DEFAULT_STATE, EXPORT_PRESETS } from './constants';

describe('EXPORT_PRESETS', () => {
    it('names presets by use case instead of vague quality labels', () => {
        expect(EXPORT_PRESETS.m1safe.label).toBe('Long Video M1 Safe');
        expect(EXPORT_PRESETS['1080p60'].label).toBe('High FPS Short Clip');
        expect(EXPORT_PRESETS['720p30'].label).toBe('Fast Preview');
    });
});

describe('DEFAULT_STATE neon orbit defaults', () => {
    it('matches the baseline ring controls used for the default visualizer look', () => {
        expect(DEFAULT_STATE.layers.orbit).toMatchObject({
            active: true,
            style: 'ring',
            count: 80,
            count2: 110,
            radiusScale: 0.8,
            radiusScale2: 1.2,
            speed: 0,
            densitySync: 0,
            beatSync: 0,
            sensitivity: 0.5,
            length: 1,
            dotSize: 4,
            color2Length: 1,
            color2Width: 2,
        });
        expect(DEFAULT_STATE.vizSettings).toMatchObject({
            bassBoost: 0,
            intensity: 1.2,
            smoothing: 0.8,
        });
    });
});
