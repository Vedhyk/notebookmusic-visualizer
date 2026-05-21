import { AppState } from '../../types';
import { ExportLoadEstimate } from './exportLoadEstimate';

export type ExportHealthStatus = 'idle' | 'ready' | 'caution' | 'risky';

export interface ExportHealthItem {
    label: string;
    value: string;
}

export interface ExportHealthReport {
    status: ExportHealthStatus;
    estimatedFileSizeBytes: number;
    estimatedFileSizeLabel: string;
    estimatedRenderTimeSeconds: number;
    estimatedRenderTimeLabel: string;
    bottlenecks: string[];
    items: ExportHealthItem[];
    recommendation: string;
    shouldConfirmBeforeExport: boolean;
}

const M1_SAFE_RENDER_FPS = 18;

const formatBytes = (bytes: number) => {
    if (!isFinite(bytes) || bytes <= 0) return '--';
    const gb = bytes / 1_000_000_000;
    if (gb >= 1) return `${gb.toFixed(1)} GB`;
    const mb = bytes / 1_000_000;
    return `${Math.max(1, Math.round(mb))} MB`;
};

const formatDuration = (seconds: number) => {
    if (!isFinite(seconds) || seconds <= 0) return '--';
    const rounded = Math.round(seconds);
    const hours = Math.floor(rounded / 3600);
    const minutes = Math.floor((rounded % 3600) / 60);
    const secs = rounded % 60;

    if (hours > 0) return `about ${hours}h ${minutes}m`;
    if (minutes > 0) return `about ${minutes}m ${secs}s`;
    return `about ${secs}s`;
};

const getRenderFpsBudget = (load: ExportLoadEstimate) => {
    if (load.risk === 'extreme') return 8;
    if (load.risk === 'heavy') return 12;
    if (load.risk === 'caution') return 16;
    return M1_SAFE_RENDER_FPS;
};

const getBottlenecks = (settings: AppState, load: ExportLoadEstimate) => {
    const bottlenecks: string[] = [];

    if (load.fps > 30) bottlenecks.push('60 fps doubles frame work');
    if (load.megapixelsPerFrame > 1.15) bottlenecks.push('1080p+ raises per-frame cost');
    if (settings.vizSettings.glow > 2) bottlenecks.push('High glow increases canvas cost');
    if (settings.vizSettings.glitch) bottlenecks.push('Glitch effect adds extra redraws');
    if (settings.bgParams.shake || settings.bgParams.flash > 0) bottlenecks.push('Bass shake/flash adds dynamic background work');
    if (settings.layers.snow.active && settings.layers.snow.count > 500) bottlenecks.push('High particle count costs per frame');
    if (settings.bgParams.type === 'image' && settings.bgParams.pulse > 0.1) bottlenecks.push('Pulsing image background redraws every frame');

    return bottlenecks;
};

export function createExportHealthReport(settings: AppState, load: ExportLoadEstimate): ExportHealthReport {
    const durationSeconds = load.fps > 0 ? load.totalFrames / load.fps : 0;
    const videoBytes = durationSeconds * Math.max(0, settings.videoSettings.bitrate || 0) * 1_000_000 / 8;
    const audioBytes = durationSeconds * 192_000 / 8;
    const estimatedFileSizeBytes = videoBytes + audioBytes;
    const estimatedRenderTimeSeconds = load.totalFrames > 0 ? load.totalFrames / getRenderFpsBudget(load) : 0;
    const bottlenecks = getBottlenecks(settings, load);

    const status: ExportHealthStatus = load.risk === 'idle'
        ? 'idle'
        : load.risk === 'heavy' || load.risk === 'extreme'
            ? 'risky'
            : load.risk === 'caution' || bottlenecks.length > 2
                ? 'caution'
                : 'ready';

    const shouldConfirmBeforeExport = status === 'risky';
    const recommendation = status === 'idle'
        ? 'Load a track before exporting.'
        : status === 'ready'
            ? 'Ready for offline MP4 export.'
            : status === 'caution'
                ? 'Export can continue, but long videos should use Long Video M1 Safe.'
                : 'Use Long Video M1 Safe before this long/heavy export.';

    return {
        status,
        estimatedFileSizeBytes,
        estimatedFileSizeLabel: formatBytes(estimatedFileSizeBytes),
        estimatedRenderTimeSeconds,
        estimatedRenderTimeLabel: formatDuration(estimatedRenderTimeSeconds),
        bottlenecks,
        items: [
            { label: 'Output', value: `${load.width}x${load.height} @ ${load.fps} fps` },
            { label: 'Frames', value: load.totalFrames.toLocaleString() },
            { label: 'File Size', value: formatBytes(estimatedFileSizeBytes) },
            { label: 'Render Time', value: formatDuration(estimatedRenderTimeSeconds) }
        ],
        recommendation,
        shouldConfirmBeforeExport
    };
}
