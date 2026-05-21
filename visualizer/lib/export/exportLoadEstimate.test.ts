import { describe, expect, it } from 'vitest';
import { estimateExportLoad } from './exportLoadEstimate';

describe('estimateExportLoad', () => {
    it('keeps the 1h M1 safe preset in the safe range', () => {
        const estimate = estimateExportLoad({
            durationSeconds: 3600,
            format: { w: 1920, h: 1080 },
            videoSettings: { fps: 30, resolutionScale: 0.667, bitrate: 5 }
        });

        expect(estimate.risk).toBe('safe');
        expect(estimate.totalFrames).toBe(108000);
        expect(estimate.width).toBe(1280);
        expect(estimate.height).toBe(720);
        expect(estimate.recommendPresetId).toBeUndefined();
    });

    it('marks 1h 1080p30 as heavy and recommends the M1 safe preset', () => {
        const estimate = estimateExportLoad({
            durationSeconds: 3600,
            format: { w: 1920, h: 1080 },
            videoSettings: { fps: 30, resolutionScale: 1, bitrate: 8 }
        });

        expect(estimate.risk).toBe('heavy');
        expect(estimate.totalFrames).toBe(108000);
        expect(estimate.recommendPresetId).toBe('m1safe');
        expect(estimate.summary).toContain('108,000 frames');
    });

    it('marks 1h 1080p60 as extreme', () => {
        const estimate = estimateExportLoad({
            durationSeconds: 3600,
            format: { w: 1920, h: 1080 },
            videoSettings: { fps: 60, resolutionScale: 1, bitrate: 12 }
        });

        expect(estimate.risk).toBe('extreme');
        expect(estimate.recommendPresetId).toBe('m1safe');
        expect(estimate.detail).toContain('60 fps');
    });

    it('allows short 1080p60 exports without forcing the M1 safe preset', () => {
        const estimate = estimateExportLoad({
            durationSeconds: 13793 / 60,
            format: { w: 1920, h: 1080 },
            videoSettings: { fps: 60, resolutionScale: 1, bitrate: 12 }
        });

        expect(estimate.risk).toBe('caution');
        expect(estimate.recommendPresetId).toBeUndefined();
        expect(estimate.summary).toContain('13,793 frames');
    });

    it('returns an idle estimate before audio duration is known', () => {
        const estimate = estimateExportLoad({
            durationSeconds: 0,
            format: { w: 1920, h: 1080 },
            videoSettings: { fps: 30, resolutionScale: 1, bitrate: 8 }
        });

        expect(estimate.risk).toBe('idle');
        expect(estimate.totalFrames).toBe(0);
        expect(estimate.summary).toBe('Load estimate appears after a track is loaded.');
    });
});
