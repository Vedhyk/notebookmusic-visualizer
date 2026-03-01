import React, { useState, useRef, useEffect, MutableRefObject } from 'react';
import { AppState, LyricLine } from '../types';
import { FrameRenderer } from '../lib/FrameRenderer';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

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
}

export function useExportService({
    settings,
    setSettings,
    canvasRef,
    destStream,
    audioCtx,
    audioBuffer,
    seek,
    isPlaying,
    togglePlay,
    suspend,
    resume,
    loadAudioFile,
    handleLrcLoad,
    setLyrics,
    currentTimeRef,
    durationRef,
    bgImage,
    logoImage,
    lyrics
}: UseExportServiceProps) {
    const [isRendering, setIsRendering] = useState(false);
    const [renderProgress, setRenderProgress] = useState(0);
    const [estimatedSecondsRemaining, setEstimatedSecondsRemaining] = useState<number | null>(null);
    const [isConverting, setIsConverting] = useState(false);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [previewExt, setPreviewExt] = useState<'mp4' | 'webm'>('webm');
    const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);

    // Offline Render State
    const [offlineRenderProgress, setOfflineRenderProgress] = useState<{ currentFrame: number, totalFrames: number, percentage: number, fps: number, estimatedSeconds: number, phase: 'capturing' | 'encoding' | 'muxing' } | null>(null);
    const [offlinePreviewFrame, setOfflinePreviewFrame] = useState<string | null>(null);
    const [offlineData, setOfflineData] = useState<Uint8Array | null>(null);

    const mediaRecorderRef = useRef<any>(null);
    const renderIntervalRef = useRef<number>();
    const ffmpegRef = useRef<any>(null);

    const frameRendererRef = useRef<FrameRenderer | null>(null);
    const videoEncoderRef = useRef<any>(null);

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

    useEffect(() => {
        loadFfmpeg();
    }, []);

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
            setIsRendering(true);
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

                // Try to transcode to MP4 if requested (usually faster to just keep webm unless really need mp4 on web)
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
                setIsRendering(false);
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
            setIsRendering(false);
        }
    };

    const cancelRender = () => {
        if (mediaRecorderRef.current?.state !== 'inactive') mediaRecorderRef.current?.stop();
        clearInterval(renderIntervalRef.current);
        setIsRendering(false);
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

    const startOfflineRender = async () => {
        if (!canvasRef.current || !audioCtx || !audioBuffer) return;

        try {
            setIsRendering(true);
            setOfflineRenderProgress({
                currentFrame: 0,
                totalFrames: 0,
                percentage: 0,
                fps: 0,
                estimatedSeconds: 0,
                phase: 'encoding'
            });

            await suspend();

            const width = canvasRef.current.width;
            const height = canvasRef.current.height;
            const fps = settings.videoSettings.fps || 60;
            const duration = audioBuffer.duration;
            const totalFrames = Math.ceil(duration * fps);

            if (!frameRendererRef.current) {
                frameRendererRef.current = new FrameRenderer(canvasRef.current, () => { });
            }
            frameRendererRef.current.setAudioBuffer(audioBuffer);

            // 1. Create Export Worker
            const worker = new Worker(new URL('../lib/ExportWorker.ts', import.meta.url), { type: 'module' });

            // 2. Prepare Bitmaps from existing elements
            let bgBitmap: ImageBitmap | null = null;
            let logoBitmap: ImageBitmap | null = null;

            if (bgImage) {
                try {
                    bgBitmap = await createImageBitmap(bgImage);
                } catch (e) { console.warn("Could not create bg bitmap for worker", e); }
            }

            if (logoImage) {
                try {
                    logoBitmap = await createImageBitmap(logoImage);
                } catch (e) { console.warn("Could not create logo bitmap for worker", e); }
            }

            // 3. Ask user where to save the file before we start!
            let fileHandle: FileSystemFileHandle | undefined;
            let fileStream: FileSystemWritableFileStream | undefined;

            try {
                // Check if the API is supported
                if ('showSaveFilePicker' in window) {
                    // @ts-ignore
                    fileHandle = await window.showSaveFilePicker({
                        suggestedName: `notebookmusic_export_${Date.now()}.mp4`,
                        types: [{
                            description: 'MP4 Video',
                            accept: { 'video/mp4': ['.mp4'] },
                        }],
                    });

                    // Create a writable stream to the user's hard drive
                    fileStream = await fileHandle.createWritable();
                } else {
                    console.warn("FileSystem API not supported. Falling back to in-memory rendering.");
                }
            } catch (e) {
                // User cancelled the save dialog
                console.log("User cancelled save", e);
                setOfflineRenderProgress(null);
                setIsRendering(false);
                await resume();
                return;
            }

            // 4. Prepare OffscreenCanvas
            const offscreen = new OffscreenCanvas(width, height);

            // 5. Send INIT
            worker.postMessage({
                type: 'INIT',
                payload: {
                    canvas: offscreen,
                    width,
                    height,
                    settings,
                    lyrics: lyrics || [],
                    duration,
                    bgImageBitmap: bgBitmap,
                    logoImageBitmap: logoBitmap,
                    sampleRate: audioBuffer.sampleRate,
                    audioChannels: audioBuffer.numberOfChannels,
                    fileStream // Pass the stream directly to the worker!
                }
            }, [offscreen]); // We don't need to add fileStream to transferable array in Chrome 105+


            await new Promise<void>((resolve, reject) => {
                const handler = (e: MessageEvent) => {
                    if (e.data.type === 'INIT_SUCCESS') {
                        worker.removeEventListener('message', handler);
                        resolve();
                    } else if (e.data.type === 'ERROR') {
                        worker.removeEventListener('message', handler);
                        reject(new Error(e.data.error));
                    }
                };
                worker.addEventListener('message', handler);
            });

            // 5. Send Audio Data for encoding
            const channels = audioBuffer.numberOfChannels;
            const audioData = [];
            for (let i = 0; i < channels; i++) {
                audioData.push(audioBuffer.getChannelData(i).slice()); // copy to avoid detaching source buffer
            }

            worker.postMessage({
                type: 'ENCODE_AUDIO',
                payload: {
                    audioData,
                    sampleRate: audioBuffer.sampleRate,
                    numberOfChannels: channels
                }
            });

            await new Promise<void>((resolve, reject) => {
                const handler = (e: MessageEvent) => {
                    if (e.data.type === 'AUDIO_ENCODED') {
                        worker.removeEventListener('message', handler);
                        resolve();
                    }
                };
                worker.addEventListener('message', handler);
            });

            // 6. Generate frames and feed frequency data to worker
            const startTime = performance.now();
            let framesRendered = 0;

            // We handle progress updates via messages
            worker.onmessage = (e) => {
                if (e.data.type === 'FRAME_RENDERED') {
                    framesRendered++;
                    if (framesRendered % 15 === 0 || framesRendered === totalFrames) {
                        const elapsed = (performance.now() - startTime) / 1000;
                        const renderFps = framesRendered / elapsed || 0;
                        const remaining = (totalFrames - framesRendered) / (renderFps || 1);

                        setOfflineRenderProgress({
                            currentFrame: framesRendered,
                            totalFrames,
                            percentage: (framesRendered / totalFrames) * 100,
                            fps: renderFps,
                            estimatedSeconds: remaining,
                            phase: 'encoding'
                        });
                    }
                } else if (e.data.type === 'DONE') {
                    // Close the physical file correctly if using FileSystem API
                    if (fileStream) {
                        try {
                            fileStream.close();
                            alert('Video saved successfully! ✅');
                        } catch (err) {
                            console.error("Error closing file stream", err);
                        }
                    } else if (e.data.buffer) {
                        // Fallback: Download the buffer generated in memory
                        const blob = new Blob([e.data.buffer], { type: 'video/mp4' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `notebookmusic_export_${Date.now()}.mp4`;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        URL.revokeObjectURL(url);
                        alert('Video rendered and downloaded successfully! ✅');
                    }

                    worker.terminate();
                    setOfflineRenderProgress(null);
                    setIsRendering(false);
                } else if (e.data.type === 'ERROR') {
                    console.error("Worker error:", e.data.error);

                    try {
                        if (fileStream) fileStream.close();
                    } catch (err) { }

                    alert("Export Error: " + e.data.error);
                    worker.terminate();
                    setOfflineRenderProgress(null);
                    setIsRendering(false);
                }
            };

            // Feed FFT data loop
            for (let frameNum = 0; frameNum < totalFrames; frameNum++) {
                if (!isRendering) break; // Check for cancellation

                const timestamp = frameNum / fps;

                // This yields to main thread, preventing UI freeze!
                const freqData = await frameRendererRef.current.getFrequencyDataForTime(timestamp);

                // We send a copy of freqData to be extremely safe, though postMessage clones anyway
                const freqDataCopy = new Uint8Array(freqData || new Uint8Array(1024));

                worker.postMessage({
                    type: 'RENDER_FRAME',
                    payload: {
                        frameNum,
                        timestamp,
                        frequencyData: freqDataCopy
                    }
                }, [freqDataCopy.buffer]); // Transfer buffer for speed
            }

            // Signal finish
            worker.postMessage({ type: 'FINISH' });

        } catch (error) {
            console.error('Offline render failed:', error);
            alert('Offline rendering failed: ' + error);
            setOfflineRenderProgress(null);
            setIsRendering(false);
        } finally {
            await resume();
        }
    };

    const cancelOfflineRender = () => {
        setOfflineRenderProgress(null);
        setOfflinePreviewFrame(null);
        setIsRendering(false);
    };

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
        startRender,
        cancelRender,
        closePreview,
        downloadPreview,
        startOfflineRender,
        cancelOfflineRender
    };
}
