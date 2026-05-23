import { AppState } from '../../types';
import { ExportHealthReport } from './exportHealthReport';

export type ExportReadinessStatus = 'blocked' | 'review' | 'ready';

export interface ExportReadinessItem {
    id: 'audio' | 'lyrics' | 'branding' | 'remaster' | 'export';
    label: string;
    status: ExportReadinessStatus;
    value: string;
    detail: string;
}

export interface ExportReadinessReport {
    status: ExportReadinessStatus;
    canExport: boolean;
    summary: string;
    items: ExportReadinessItem[];
}

export interface ExportReadinessInput {
    settings: AppState;
    playbackDuration: number;
    lyricsLoaded: boolean;
    bgLoaded: boolean;
    logoLoaded: boolean;
    exportHealthReport: ExportHealthReport;
}

const hasDecodedAudio = (duration: number) => Number.isFinite(duration) && duration > 0;

const getExportItem = (report: ExportHealthReport): ExportReadinessItem => {
    if (report.status === 'idle') {
        return {
            id: 'export',
            label: 'Export health',
            status: 'blocked',
            value: 'Waiting',
            detail: 'Decode a track before render workload can be estimated.',
        };
    }

    if (report.status === 'risky') {
        return {
            id: 'export',
            label: 'Export health',
            status: 'review',
            value: 'Heavy',
            detail: report.recommendation,
        };
    }

    if (report.status === 'caution') {
        return {
            id: 'export',
            label: 'Export health',
            status: 'review',
            value: 'Caution',
            detail: report.recommendation,
        };
    }

    return {
        id: 'export',
        label: 'Export health',
        status: 'ready',
        value: 'Ready',
        detail: report.recommendation,
    };
};

export function createExportReadinessReport(input: ExportReadinessInput): ExportReadinessReport {
    const { settings, playbackDuration, lyricsLoaded, bgLoaded, logoLoaded, exportHealthReport } = input;
    const activeTrack = settings.playlist[settings.currentTrackIndex];
    const decoded = hasDecodedAudio(playbackDuration);
    const hasLyrics = lyricsLoaded || !!activeTrack?.lyricFile;
    const hasBranding = bgLoaded || logoLoaded;

    const audioItem: ExportReadinessItem = !activeTrack
        ? {
            id: 'audio',
            label: 'Audio track',
            status: 'blocked',
            value: 'Missing',
            detail: 'Add a song to the playback queue.',
        }
        : decoded
            ? {
                id: 'audio',
                label: 'Audio track',
                status: 'ready',
                value: activeTrack.name,
                detail: 'Duration is decoded and export controls are available.',
            }
            : {
                id: 'audio',
                label: 'Audio track',
                status: 'blocked',
                value: 'Not decoded',
                detail: 'Click the track once so the player can decode duration.',
            };

    const lyricsItem: ExportReadinessItem = hasLyrics
        ? {
            id: 'lyrics',
            label: 'Lyrics',
            status: 'ready',
            value: 'Attached',
            detail: 'Lyric timing is available for the render.',
        }
        : {
            id: 'lyrics',
            label: 'Lyrics',
            status: 'review',
            value: 'Optional',
            detail: 'Attach or AI-sync lyrics if this visual should include timed words.',
        };

    const brandingItem: ExportReadinessItem = hasBranding
        ? {
            id: 'branding',
            label: 'Visual assets',
            status: 'ready',
            value: bgLoaded && logoLoaded ? 'Background + logo' : bgLoaded ? 'Background' : 'Logo',
            detail: 'At least one custom visual asset is loaded.',
        }
        : {
            id: 'branding',
            label: 'Visual assets',
            status: 'review',
            value: 'Default look',
            detail: 'Add a background or logo to make the export more branded.',
        };

    const remasterItem: ExportReadinessItem = activeTrack?.analysisStatus === 'completed' && activeTrack.analysis
        ? {
            id: 'remaster',
            label: 'Remaster analysis',
            status: 'ready',
            value: 'Ready',
            detail: 'Track analysis can drive one-click visual and audio remastering.',
        }
        : activeTrack?.analysisStatus === 'pending'
            ? {
                id: 'remaster',
                label: 'Remaster analysis',
                status: 'review',
                value: 'Analyzing',
                detail: 'You can export now, or wait for smarter remaster suggestions.',
            }
            : {
                id: 'remaster',
                label: 'Remaster analysis',
                status: 'review',
                value: 'Unavailable',
                detail: activeTrack?.analysisError || 'Remaster suggestions are optional for export.',
            };

    const items = [
        audioItem,
        lyricsItem,
        brandingItem,
        remasterItem,
        getExportItem(exportHealthReport),
    ];

    const canExport = decoded && exportHealthReport.status !== 'idle';
    const hasBlockedItem = items.some(item => item.status === 'blocked');
    const hasReviewItem = items.some(item => item.status === 'review');
    const status: ExportReadinessStatus = hasBlockedItem ? 'blocked' : hasReviewItem ? 'review' : 'ready';
    const summary = status === 'blocked'
        ? 'Load and preview a track before export.'
        : status === 'review'
            ? 'Review the highlighted items before export.'
            : 'Ready to export.';

    return {
        status,
        canExport,
        summary,
        items,
    };
}
