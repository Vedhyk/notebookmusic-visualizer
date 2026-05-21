import { describe, expect, it } from 'vitest';
import { DEFAULT_STATE } from '../../constants';
import { estimateExportLoad } from './exportLoadEstimate';
import { createExportHealthReport } from './exportHealthReport';

const estimate = (durationSeconds: number, fps = 30, resolutionScale = 0.667, bitrate = 5) => estimateExportLoad({
    durationSeconds,
    format: { w: 1920, h: 1080 },
    videoSettings: { fps, resolutionScale, bitrate }
});

describe('createExportHealthReport', () => {
    it('summarizes a safe long export with file size and render time', () => {
        const load = estimate(3600);
        const report = createExportHealthReport(DEFAULT_STATE, load);

        expect(report.status).toBe('ready');
        expect(report.estimatedFileSizeLabel).toBe('2.3 GB');
        expect(report.estimatedRenderTimeLabel).toBe('about 1h 40m');
        expect(report.items.some(item => item.label === 'Output')).toBe(true);
        expect(report.recommendation).toContain('Ready');
    });

    it('flags short 1080p60 as caution without blocking export', () => {
        const load = estimate(13793 / 60, 60, 1, 12);
        const report = createExportHealthReport(DEFAULT_STATE, load);

        expect(report.status).toBe('caution');
        expect(report.shouldConfirmBeforeExport).toBe(false);
        expect(report.bottlenecks).toContain('60 fps doubles frame work');
    });

    it('requires confirmation for heavy long exports', () => {
        const load = estimate(3600, 30, 1, 8);
        const report = createExportHealthReport(DEFAULT_STATE, load);

        expect(report.status).toBe('risky');
        expect(report.shouldConfirmBeforeExport).toBe(true);
        expect(report.recommendation).toContain('Long Video M1 Safe');
    });

    it('surfaces expensive visual effects', () => {
        const load = estimate(600, 30, 1, 8);
        const report = createExportHealthReport({
            ...DEFAULT_STATE,
            vizSettings: { ...DEFAULT_STATE.vizSettings, glow: 3, glitch: true },
            bgParams: { ...DEFAULT_STATE.bgParams, flash: 0.5, shake: true },
            layers: {
                ...DEFAULT_STATE.layers,
                snow: { ...DEFAULT_STATE.layers.snow, count: 800, active: true }
            }
        }, load);

        expect(report.bottlenecks).toEqual(expect.arrayContaining([
            'High glow increases canvas cost',
            'Glitch effect adds extra redraws',
            'Bass shake/flash adds dynamic background work',
            'High particle count costs per frame'
        ]));
    });
});
