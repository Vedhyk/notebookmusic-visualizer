import { describe, expect, it } from 'vitest';
import { EXPORT_PRESETS } from './constants';

describe('EXPORT_PRESETS', () => {
    it('names presets by use case instead of vague quality labels', () => {
        expect(EXPORT_PRESETS.m1safe.label).toBe('Long Video M1 Safe');
        expect(EXPORT_PRESETS['1080p60'].label).toBe('High FPS Short Clip');
        expect(EXPORT_PRESETS['720p30'].label).toBe('Fast Preview');
    });
});
