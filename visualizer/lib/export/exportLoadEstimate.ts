import { VideoSettings } from '../../types';

export type ExportLoadRisk = 'idle' | 'safe' | 'caution' | 'heavy' | 'extreme';

export interface ExportLoadEstimateInput {
    durationSeconds: number;
    format: {
        w: number;
        h: number;
    };
    videoSettings: Pick<VideoSettings, 'fps' | 'resolutionScale' | 'bitrate'>;
}

export interface ExportLoadEstimate {
    risk: ExportLoadRisk;
    width: number;
    height: number;
    fps: number;
    totalFrames: number;
    megapixelsPerFrame: number;
    gigapixelsTotal: number;
    recommendPresetId?: 'm1safe';
    summary: string;
    detail: string;
}

const toEvenDimension = (value: number) => Math.max(2, Math.floor(value / 2) * 2);

const formatInteger = (value: number) => Math.round(value).toLocaleString();

const getRisk = (totalFrames: number, megapixelsPerFrame: number, fps: number): ExportLoadRisk => {
    const gigapixelsTotal = (totalFrames * megapixelsPerFrame) / 1000;

    if (gigapixelsTotal >= 360 || megapixelsPerFrame >= 6) return 'extreme';
    if (fps >= 60 && totalFrames >= 120000) return 'extreme';
    if (gigapixelsTotal > 115) return 'heavy';
    if (megapixelsPerFrame > 1.15 || fps > 30) return 'caution';

    return 'safe';
};

export function estimateExportLoad(input: ExportLoadEstimateInput): ExportLoadEstimate {
    const fps = Math.max(1, Math.round(input.videoSettings.fps || 30));
    const scale = Math.max(0.1, input.videoSettings.resolutionScale || 1);
    const width = toEvenDimension(input.format.w * scale);
    const height = toEvenDimension(input.format.h * scale);
    const durationSeconds = Math.max(0, input.durationSeconds || 0);
    const totalFrames = Math.ceil(durationSeconds * fps);
    const megapixelsPerFrame = (width * height) / 1_000_000;
    const gigapixelsTotal = (totalFrames * megapixelsPerFrame) / 1000;

    if (totalFrames === 0) {
        return {
            risk: 'idle',
            width,
            height,
            fps,
            totalFrames,
            megapixelsPerFrame,
            gigapixelsTotal,
            summary: 'Load estimate appears after a track is loaded.',
            detail: 'Choose a song to see the export workload before rendering.'
        };
    }

    const risk = getRisk(totalFrames, megapixelsPerFrame, fps);
    const recommendPresetId = risk === 'heavy' || risk === 'extreme' ? 'm1safe' : undefined;
    const summary = `${formatInteger(totalFrames)} frames at ${width}x${height} ${fps} fps`;
    const detail = risk === 'safe'
        ? `Estimated ${gigapixelsTotal.toFixed(1)} GPx render load. This is inside the long-export target for MacBook Air M1.`
        : risk === 'caution'
            ? `Estimated ${gigapixelsTotal.toFixed(1)} GPx render load at ${fps} fps. Short exports can continue; use Long Video M1 Safe for long videos.`
            : `Estimated ${gigapixelsTotal.toFixed(1)} GPx render load at ${fps} fps. Switch to Long Video M1 Safe before long exports.`;

    return {
        risk,
        width,
        height,
        fps,
        totalFrames,
        megapixelsPerFrame,
        gigapixelsTotal,
        recommendPresetId,
        summary,
        detail
    };
}
