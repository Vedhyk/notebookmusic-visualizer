import { describe, expect, it } from 'vitest';
import { DEFAULT_STATE } from '../../constants';
import { createExportHealthReport } from './exportHealthReport';
import { estimateExportLoad } from './exportLoadEstimate';
import { createExportReadinessReport } from './exportReadiness';
import type { AppState, Track } from '../../types';

const makeTrack = (overrides: Partial<Track> = {}): Track => ({
    id: 'track-1',
    file: new File(['audio'], 'song.wav', { type: 'audio/wav' }),
    name: 'song',
    duration: 180,
    analysisStatus: 'completed',
    analysis: { analysisVersion: 'test' } as any,
    ...overrides,
});

const healthFor = (durationSeconds: number, state: AppState = DEFAULT_STATE) => createExportHealthReport(
    state,
    estimateExportLoad({
        durationSeconds,
        format: { w: 1920, h: 1080 },
        videoSettings: state.videoSettings,
    })
);

describe('createExportReadinessReport', () => {
    it('blocks export readiness until a track has been decoded', () => {
        const report = createExportReadinessReport({
            settings: DEFAULT_STATE,
            playbackDuration: 0,
            lyricsLoaded: false,
            bgLoaded: false,
            logoLoaded: false,
            exportHealthReport: healthFor(0),
        });

        expect(report.status).toBe('blocked');
        expect(report.canExport).toBe(false);
        expect(report.summary).toContain('Load and preview a track');
        expect(report.items.find(item => item.id === 'audio')?.status).toBe('blocked');
    });

    it('marks a prepared project as ready when audio, lyrics, branding, analysis, and export health are good', () => {
        const settings: AppState = {
            ...DEFAULT_STATE,
            playlist: [makeTrack({ lyricFile: new File(['[00:00.00]Hi'], 'song.lrc', { type: 'text/plain' }) })],
            currentTrackIndex: 0,
        };

        const report = createExportReadinessReport({
            settings,
            playbackDuration: 180,
            lyricsLoaded: true,
            bgLoaded: true,
            logoLoaded: true,
            exportHealthReport: healthFor(180, settings),
        });

        expect(report.status).toBe('ready');
        expect(report.canExport).toBe(true);
        expect(report.summary).toContain('Ready to export');
        expect(report.items.every(item => item.status === 'ready')).toBe(true);
    });

    it('asks for review when optional polish or heavy export settings need attention', () => {
        const settings: AppState = {
            ...DEFAULT_STATE,
            playlist: [makeTrack({ analysisStatus: 'pending', analysis: undefined })],
            currentTrackIndex: 0,
            videoSettings: {
                ...DEFAULT_STATE.videoSettings,
                resolutionScale: 1,
                bitrate: 8,
            },
        };

        const report = createExportReadinessReport({
            settings,
            playbackDuration: 3600,
            lyricsLoaded: false,
            bgLoaded: false,
            logoLoaded: false,
            exportHealthReport: healthFor(3600, settings),
        });

        expect(report.status).toBe('review');
        expect(report.canExport).toBe(true);
        expect(report.summary).toContain('Review');
        expect(report.items.find(item => item.id === 'lyrics')?.status).toBe('review');
        expect(report.items.find(item => item.id === 'branding')?.status).toBe('review');
        expect(report.items.find(item => item.id === 'remaster')?.status).toBe('review');
        expect(report.items.find(item => item.id === 'export')?.status).toBe('review');
    });
});
