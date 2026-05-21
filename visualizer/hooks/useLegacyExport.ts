import { useState, useRef, MutableRefObject } from 'react';
import { AppState } from '../types';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';

export interface UseLegacyExportProps {
    settings: AppState;
    canvasRef: MutableRefObject<HTMLCanvasElement | null>;
    destStream: MediaStream | null;
    seek: (time: number) => void;
    isPlaying: boolean;
    togglePlay: () => void;
    currentTimeRef: MutableRefObject<number>;
    durationRef: MutableRefObject<number>;
}

export function useLegacyExport({
    settings,
    canvasRef,
    destStream,
    seek,
    isPlaying,
    togglePlay,
    currentTimeRef,
    durationRef
}: UseLegacyExportProps) {
    const [isLegacyRendering, setIsLegacyRendering] = useState(false);
    const [isConverting, setIsConverting] = useState(false);
    const [renderProgress, setRenderProgress] = useState(0);
    const [estimatedSecondsRemaining, setEstimatedSecondsRemaining] = useState<number | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [previewExt, setPreviewExt] = useState<'mp4' | 'webm'>('webm');
    const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);

    const mediaRecorderRef = useRef<any>(null);
    const renderIntervalRef = useRef<number | undefined>(undefined);
    const ffmpegRef = useRef<any>(null);

    const loadFfmpeg = async () => {
        try {
            const ffmpeg = new FFmpeg();
            ffmpeg.on('log', ({ message }: any) => console.log(message));
            await ffmpeg.load({
                coreURL: 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd/ffmpeg-core.js',
                wasmURL: 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd/ffmpeg-core.wasm'
            });
            ffmpegRef.current = ffmpeg;
            console.log("FFmpeg Loaded");
        } catch (error) {
            console.error("FFMPEG LOAD ERROR", error);
        }
    };

    const transcodeToMp4 = async (inputBlob: Blob): Promise<Blob | null> => {
        if (!(window as any).SharedArrayBuffer) return null;

        const ffmpeg = ffmpegRef.current;
        try {
            if (!ffmpeg || !ffmpeg.loaded) await loadFfmpeg();
            if (!ffmpeg || !ffmpeg.loaded) return null;

            const inputName = 'input.webm';
            const outputName = 'output.mp4';
            await ffmpeg.writeFile(inputName, await fetchFile(inputBlob));
            await ffmpeg.exec(['-i', inputName, '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', outputName]);
            const data = await ffmpeg.readFile(outputName);
            return new Blob([data], { type: 'video/mp4' });
        } catch (error) {
            console.error('FFmpeg transcoding error:', error);
            return null;
        }
    };

    const startRender = async () => {
        if (!canvasRef.current || !destStream) return;
        try {
            setIsLegacyRendering(true);
            setIsConverting(false);
            setRenderProgress(0);
            setPreviewUrl(null);
            const startTime = Date.now();
            setEstimatedSecondsRemaining(null);

            const fps = settings.videoSettings?.fps || 60;
            const bitrate = (settings.videoSettings?.bitrate || 12) * 1000000;

            const canvasStream = (canvasRef.current as any).captureStream(fps);
            const tracks = [...canvasStream.getTracks(), ...(destStream as any).getTracks()];
            const combined = new (window as any).MediaStream(tracks);

            const MR = (window as any).MediaRecorder;
            let mimeType = 'video/webm';
            if (MR.isTypeSupported('video/webm;codecs=vp9')) mimeType = 'video/webm;codecs=vp9';

            const recorder = new MR(combined, { mimeType, videoBitsPerSecond: bitrate });
            const chunks: Blob[] = [];
            recorder.ondataavailable = (e: any) => { if (e.data.size > 0) chunks.push(e.data); };
            recorder.onstop = async () => {
                const rawBlob = new Blob(chunks, { type: mimeType });
                let finalBlob = rawBlob;
                let ext: 'mp4' | 'webm' = 'webm';

                if (settings.videoSettings.renderEngine === 'ffmpeg') {
                    setIsConverting(true);
                    const mp4Blob = await transcodeToMp4(rawBlob);
                    if (mp4Blob) {
                        finalBlob = mp4Blob;
                        ext = 'mp4';
                    }
                }

                const url = URL.createObjectURL(finalBlob);
                setPreviewBlob(finalBlob);
                setPreviewExt(ext);
                setPreviewUrl(url);
                setIsConverting(false);
                setIsLegacyRendering(false);
            };

            mediaRecorderRef.current = recorder;
            recorder.start();
            seek(0);
            if (!isPlaying) togglePlay();

            renderIntervalRef.current = (window as any).setInterval(() => {
                const now = currentTimeRef.current;
                const dur = durationRef.current;
                const elapsedRealTime = (Date.now() - startTime) / 1000;

                if (dur > 0) {
                    const progress = Math.min(100, (now / dur) * 100);
                    setRenderProgress(progress);
                    if (progress > 2 && elapsedRealTime > 1) {
                        const totalEstimatedRealTime = elapsedRealTime / (progress / 100);
                        setEstimatedSecondsRemaining(totalEstimatedRealTime - elapsedRealTime);
                    }
                }
                if (now >= dur - 0.1 && dur > 0) {
                    recorder.stop();
                    clearInterval(renderIntervalRef.current);
                }
            }, 100);

        } catch (e) {
            console.error("Render failed", e);
            setIsLegacyRendering(false);
        }
    };

    const cancelRender = () => {
        if (mediaRecorderRef.current?.state !== 'inactive') mediaRecorderRef.current?.stop();
        clearInterval(renderIntervalRef.current);
        setIsLegacyRendering(false);
        setIsConverting(false);
    };

    const closePreview = () => {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
    };

    const downloadPreview = () => {
        if (!previewUrl) return;
        const a = document.createElement('a');
        a.href = previewUrl;
        a.download = `viz_render_${Date.now()}.${previewExt}`;
        a.click();
    };

    return {
        isLegacyRendering,
        isConverting,
        renderProgress,
        estimatedSecondsRemaining,
        previewUrl,
        previewExt,
        previewBlob,
        startRender,
        cancelRender,
        closePreview,
        downloadPreview
    };
}
