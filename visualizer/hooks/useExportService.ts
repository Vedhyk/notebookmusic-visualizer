import { useExportHealth } from './useExportHealth';
import { useLegacyExport, UseLegacyExportProps } from './useLegacyExport';
import { useOfflineExport, UseOfflineExportProps } from './useOfflineExport';
import { AppState, LyricLine } from '../types';
import { MutableRefObject } from 'react';

export interface UseExportServiceProps {
    settings: AppState;
    setSettings: React.Dispatch<React.SetStateAction<AppState>>;
    canvasRef: MutableRefObject<HTMLCanvasElement | null>;
    destStream: MediaStream | null;
    audioCtx: AudioContext | null;
    audioBuffer: AudioBuffer | null;
    seek: (time: number) => void;
    isPlaying: boolean;
    togglePlay: () => void;
    suspend: () => Promise<void>;
    resume: () => Promise<void>;
    loadAudioFile: (file: File) => Promise<AudioBuffer>;
    handleLrcLoad: (file: File) => void;
    setLyrics: React.Dispatch<React.SetStateAction<LyricLine[]>>;
    currentTimeRef: MutableRefObject<number>;
    durationRef: MutableRefObject<number>;
    bgImage: HTMLImageElement | HTMLVideoElement | null;
    logoImage: HTMLImageElement | null;
    lyrics: LyricLine[];
    showNotification?: (message: string, type?: 'info' | 'success' | 'error') => void;
}

export function useExportService({
    settings,
    canvasRef,
    destStream,
    audioCtx,
    audioBuffer,
    seek,
    isPlaying,
    togglePlay,
    suspend,
    resume,
    lyrics,
    bgImage,
    logoImage,
    currentTimeRef,
    durationRef,
    showNotification
}: UseExportServiceProps) {
    const renderMode = settings.videoSettings?.renderMode || 'solid';
    const codec = settings.videoSettings?.codec || 'vp9';
    const bitrate = settings.videoSettings?.bitrate || 12;

    // 1. Health & Report Hook
    const {
        lastOfflineExportReport,
        persistOfflineExportReport,
        getOfflineExportCompatibilityError,
        getOfflineExportValidation
    } = useExportHealth(renderMode, codec, bitrate);

    // 2. Legacy/Classic MediaRecorder Hook
    const {
        isLegacyRendering,
        isConverting,
        renderProgress,
        estimatedSecondsRemaining,
        previewUrl,
        previewExt,
        startRender,
        cancelRender,
        closePreview,
        downloadPreview
    } = useLegacyExport({
        settings,
        canvasRef,
        destStream,
        seek,
        isPlaying,
        togglePlay,
        currentTimeRef,
        durationRef
    });

    // 3. Offline WebCodecs Hook
    const {
        isOfflineRendering,
        offlineRenderProgress,
        offlinePreviewFrame,
        offlineData,
        startOfflineRender,
        cancelOfflineRender
    } = useOfflineExport({
        settings,
        canvasRef,
        audioCtx,
        audioBuffer,
        suspend,
        resume,
        lyrics,
        bgImage,
        logoImage,
        showNotification,
        persistOfflineExportReport
    });

    const isRendering = isLegacyRendering || isOfflineRendering;

    return {
        isRendering,
        isConverting,
        renderProgress,
        estimatedSecondsRemaining,
        previewUrl,
        previewExt,
        offlineRenderProgress,
        offlinePreviewFrame,
        offlineData,
        lastOfflineExportReport,
        startRender,
        cancelRender,
        closePreview,
        downloadPreview,
        startOfflineRender,
        cancelOfflineRender
    };
}
