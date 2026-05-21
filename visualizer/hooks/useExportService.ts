import React, { useState, useRef, MutableRefObject } from 'react';
import { AppState, LyricLine } from '../types';
import { Mp4WriteBridge, type Mp4ChunkMessage } from '../lib/export/Mp4WriteBridge';
import { AdaptiveFrameScheduler } from '../lib/export/AdaptiveFrameScheduler';
import type { RenderProgress } from '../lib/FrameRenderer';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

const AUDIO_TRANSFER_CHUNK_SECONDS = 10;
const WORKER_RESPONSE_TIMEOUT_MS = 30_000;

export interface OfflineExportReport {
    status: 'success' | 'error' | 'cancelled' | 'cancelled-timeout';
    createdAt: string;
    width: number;
    height: number;
    fps: number;
    duration: number;
    totalFrames: number;
    renderMode: string;
    codec: string;
    bitrate: number;
    bytesWritten?: number;
    validation?: 'basic-pass' | 'mp4-structure-pass' | 'not-run';
    mp4Boxes?: string[];
    error?: string;
}

const REQUIRED_MP4_BOXES = ['ftyp', 'mdat', 'moov'];

const collectMp4BoxesFromChunk = (chunk: Uint8Array, boxes: Set<string>) => {
    for (let offset = 0; offset + 8 <= chunk.byteLength;) {
        const size = (
            (chunk[offset] << 24) |
            (chunk[offset + 1] << 16) |
            (chunk[offset + 2] << 8) |
            chunk[offset + 3]
        ) >>> 0;
        const type = String.fromCharCode(chunk[offset + 4], chunk[offset + 5], chunk[offset + 6], chunk[offset + 7]);
        const looksLikeBox = size >= 8 &&
            offset + size <= chunk.byteLength &&
            /^[a-z0-9 ]{4}$/i.test(type);

        if (!looksLikeBox) {
            offset += 1;
            continue;
        }

        boxes.add(type.trim());
        offset += size;
    }
};

const getOfflineExportValidation = (bytesWritten: number, mp4Boxes: Set<string>) => {
    if (REQUIRED_MP4_BOXES.every(box => mp4Boxes.has(box))) return 'mp4-structure-pass' as const;
    if (bytesWritten > 0) return 'basic-pass' as const;
    return 'not-run' as const;
};

const getOfflineExportCompatibilityError = (): string | null => {
    if (typeof Worker === 'undefined') return 'Web Workers are not available in this browser.';
    if (typeof OffscreenCanvas === 'undefined') return 'OffscreenCanvas is not available in this browser.';
    if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') {
        return 'WebCodecs MP4 export is not available in this browser. Please use the latest Chrome or Edge.';
    }
    if (!('showSaveFilePicker' in window)) {
        return 'Direct MP4 saving is not available in this browser. Please use Chrome or Edge for long MP4 export.';
    }
    return null;
};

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
    const [offlineRenderProgress, setOfflineRenderProgress] = useState<RenderProgress | null>(null);
    const [offlinePreviewFrame, setOfflinePreviewFrame] = useState<string | null>(null);
    const [offlineData, setOfflineData] = useState<Uint8Array | null>(null);
    const [lastOfflineExportReport, setLastOfflineExportReport] = useState<OfflineExportReport | null>(() => {
        try {
            const stored = localStorage.getItem('notebookmusic:lastOfflineExportReport');
            return stored ? JSON.parse(stored) : null;
        } catch (_) {
            return null;
        }
    });

    const mediaRecorderRef = useRef<any>(null);
    const renderIntervalRef = useRef<number>();
    const ffmpegRef = useRef<any>(null);

    const videoEncoderRef = useRef<any>(null);
    const offlineWorkerRef = useRef<Worker | null>(null);
    const offlineWriteBridgeRef = useRef<Mp4WriteBridge | null>(null);
    const offlineRenderCancelledRef = useRef(false);
    const offlineExportStatsRef = useRef<{ width: number; height: number; fps: number; duration: number; totalFrames: number } | null>(null);
    const offlineExportInProgressRef = useRef(false);

    const persistOfflineExportReport = (
        status: 'success' | 'error' | 'cancelled' | 'cancelled-timeout',
        details: {
            width: number;
            height: number;
            fps: number;
            duration: number;
            totalFrames: number;
            bytesWritten?: number;
            validation?: 'basic-pass' | 'mp4-structure-pass' | 'not-run';
            mp4Boxes?: string[];
            error?: string;
        }
    ) => {
        try {
            const report: OfflineExportReport = {
                status,
                createdAt: new Date().toISOString(),
                width: details.width,
                height: details.height,
                fps: details.fps,
                duration: details.duration,
                totalFrames: details.totalFrames,
                renderMode: settings.videoSettings.renderMode,
                codec: settings.videoSettings.codec,
                bitrate: settings.videoSettings.bitrate,
                bytesWritten: details.bytesWritten,
                validation: details.validation,
                mp4Boxes: details.mp4Boxes,
                error: details.error
            };
            localStorage.setItem('notebookmusic:lastOfflineExportReport', JSON.stringify(report));
            setLastOfflineExportReport(report);
        } catch (_) { }
    };

    const withTimeout = <T,>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> => {
        let timeoutId: ReturnType<typeof setTimeout> | undefined;
        return Promise.race([
            promise,
            new Promise<never>((_, reject) => {
                timeoutId = setTimeout(() => reject(new Error(message)), timeoutMs);
            })
        ]).finally(() => {
            if (timeoutId !== undefined) clearTimeout(timeoutId);
        });
    };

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
        if (offlineExportInProgressRef.current) {
            alert('Offline rendering is already in progress.');
            return;
        }

        try {
            offlineExportInProgressRef.current = true;
            const compatibilityError = getOfflineExportCompatibilityError();
            if (compatibilityError) {
                alert('Offline rendering failed: ' + compatibilityError);
                return;
            }

            offlineRenderCancelledRef.current = false;
            setIsRendering(true);
            setOfflineRenderProgress({
                currentFrame: 0,
                totalFrames: 0,
                percentage: 0,
                fps: 0,
                estimatedSeconds: 0,
                phase: 'audio'
            });

            await suspend();

            const width = canvasRef.current.width;
            const height = canvasRef.current.height;
            const fps = settings.videoSettings.fps || 60;
            const duration = audioBuffer.duration;
            const totalFrames = Math.ceil(duration * fps);
            offlineExportStatsRef.current = { width, height, fps, duration, totalFrames };

            // 1. Create Export Worker
            const worker = new Worker(new URL('../lib/ExportWorker.ts', import.meta.url), { type: 'module' });
            offlineWorkerRef.current = worker;
            let rejectWorkerFailure: (error: Error) => void = () => { };
            const workerFailurePromise = new Promise<never>((_, reject) => {
                rejectWorkerFailure = reject;
            });
            const waitForWorker = <T,>(promise: Promise<T>, timeoutMessage: string) => withTimeout(
                Promise.race([promise, workerFailurePromise]),
                WORKER_RESPONSE_TIMEOUT_MS,
                timeoutMessage
            );

            worker.onerror = (event) => {
                rejectWorkerFailure(new Error(`Export worker crashed: ${event.message || 'unknown error'}`));
            };
            worker.onmessageerror = () => {
                rejectWorkerFailure(new Error('Export worker sent an unreadable message.'));
            };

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
                    offlineWriteBridgeRef.current = new Mp4WriteBridge(fileStream);
                }
            } catch (e) {
                // User cancelled the save dialog
                console.log("User cancelled save", e);
                bgBitmap?.close();
                logoBitmap?.close();
                if ((e as DOMException)?.name !== 'AbortError') {
                    alert('Offline rendering failed: Could not open the output MP4 file.');
                }
                worker.terminate();
                offlineWorkerRef.current = null;
                offlineExportStatsRef.current = null;
                offlineRenderCancelledRef.current = true;
                setOfflineRenderProgress(null);
                setIsRendering(false);
                return;
            }

            if (!fileStream) {
                throw new Error('Could not open the output MP4 file.');
            }

            let framesRendered = 0;
            let frameRenderStartTime = 0;
            let currentFrameBatchSize = 0;
            let activeFrameBatches = 0;
            let bytesWritten = 0;
            const mp4Boxes = new Set<string>();
            let finishRender: (() => void) | null = null;
            const finishPromise = new Promise<void>((resolve) => {
                finishRender = resolve;
            });

            // 4. Prepare OffscreenCanvas
            const offscreen = new OffscreenCanvas(width, height);
            const initTransfer: Transferable[] = [offscreen];
            if (bgBitmap) initTransfer.push(bgBitmap);
            if (logoBitmap) initTransfer.push(logoBitmap);

            // Keep the FileSystemWritableFileStream on the main thread. Browser file streams are not
            // cloneable to workers, so the worker streams plain MP4 chunks back here instead.
            worker.onmessage = async (e) => {
                if (e.data.type === 'MP4_CHUNK') {
                    try {
                        const chunk = e.data as Mp4ChunkMessage;
                        await offlineWriteBridgeRef.current?.writeChunk(chunk);
                        bytesWritten += chunk.data.byteLength;
                        collectMp4BoxesFromChunk(chunk.data, mp4Boxes);
                        worker.postMessage({ type: 'MP4_CHUNK_ACK', payload: { id: chunk.id } });
                    } catch (error) {
                        console.error("MP4 disk write failed:", error);
                        persistOfflineExportReport('error', {
                            width,
                            height,
                            fps,
                            duration,
                            totalFrames,
                            bytesWritten,
                            validation: getOfflineExportValidation(bytesWritten, mp4Boxes),
                            mp4Boxes: Array.from(mp4Boxes),
                            error: String(error)
                        });
                        alert("Export Error: Failed to write MP4 data to disk.");
                        try {
                            await offlineWriteBridgeRef.current?.abort();
                        } catch (_) { }
                        offlineWriteBridgeRef.current = null;
                        worker.postMessage({ type: 'CANCEL' });
                        worker.terminate();
                        offlineWorkerRef.current = null;
                        offlineExportStatsRef.current = null;
                        offlineExportInProgressRef.current = false;
                        setOfflineRenderProgress(null);
                        setIsRendering(false);
                        finishRender?.();
                    }
                } else if (e.data.type === 'FRAME_RENDERED' || e.data.type === 'FRAME_BATCH_RENDERED') {
                    framesRendered += e.data.type === 'FRAME_BATCH_RENDERED' ? e.data.count : 1;
                    if (framesRendered % 15 === 0 || framesRendered === totalFrames) {
                        const elapsed = (performance.now() - frameRenderStartTime) / 1000;
                        const renderFps = framesRendered / elapsed || 0;
                        const remaining = (totalFrames - framesRendered) / (renderFps || 1);

                        setOfflineRenderProgress({
                            currentFrame: framesRendered,
                            totalFrames,
                            percentage: 5 + (framesRendered / totalFrames) * 95,
                            fps: renderFps,
                            estimatedSeconds: remaining,
                            phase: 'capturing',
                            batchSize: currentFrameBatchSize,
                            queuedBatches: activeFrameBatches
                        });
                    }
                } else if (e.data.type === 'DONE') {
                    try {
                        await offlineWriteBridgeRef.current?.close();
                        offlineWriteBridgeRef.current = null;
                        persistOfflineExportReport('success', {
                            width,
                            height,
                            fps,
                            duration,
                            totalFrames,
                            bytesWritten,
                            validation: getOfflineExportValidation(bytesWritten, mp4Boxes),
                            mp4Boxes: Array.from(mp4Boxes)
                        });
                        alert('Video saved successfully! ✅');
                    } catch (error) {
                        console.error("MP4 file close failed:", error);
                        persistOfflineExportReport('error', {
                            width,
                            height,
                            fps,
                            duration,
                            totalFrames,
                            bytesWritten,
                            validation: getOfflineExportValidation(bytesWritten, mp4Boxes),
                            mp4Boxes: Array.from(mp4Boxes),
                            error: String(error)
                        });
                        alert("Export Error: Failed to finalize the MP4 file on disk.");
                        try {
                            await offlineWriteBridgeRef.current?.abort();
                        } catch (_) { }
                        offlineWriteBridgeRef.current = null;
                    }

                    worker.terminate();
                    offlineWorkerRef.current = null;
                    offlineExportStatsRef.current = null;
                    setOfflineRenderProgress(null);
                    setIsRendering(false);
                    finishRender?.();
                } else if (e.data.type === 'CANCELLED') {
                    persistOfflineExportReport('cancelled', { width, height, fps, duration, totalFrames });
                    try {
                        await offlineWriteBridgeRef.current?.abort();
                    } catch (_) { }
                    worker.terminate();
                    offlineWorkerRef.current = null;
                    offlineWriteBridgeRef.current = null;
                    offlineExportStatsRef.current = null;
                    finishRender?.();
                } else if (e.data.type === 'ERROR') {
                    console.error("Worker error:", e.data.error);

                    persistOfflineExportReport('error', { width, height, fps, duration, totalFrames, error: e.data.error });
                    alert("Export Error: " + e.data.error);
                    try {
                        await offlineWriteBridgeRef.current?.abort();
                    } catch (_) { }
                    worker.terminate();
                    offlineWorkerRef.current = null;
                    offlineWriteBridgeRef.current = null;
                    offlineExportStatsRef.current = null;
                    setOfflineRenderProgress(null);
                    setIsRendering(false);
                    finishRender?.();
                }
            };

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
                    outputMode: 'file'
                }
            }, initTransfer);


            await waitForWorker(new Promise<void>((resolve, reject) => {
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
            }), 'Export worker did not initialize in time.');

            // 5. Send Audio Data for encoding in bounded chunks.
            const channels = audioBuffer.numberOfChannels;
            const totalAudioSamples = audioBuffer.length || Math.ceil(duration * audioBuffer.sampleRate);
            const audioChunkSamples = Math.max(1, Math.floor(audioBuffer.sampleRate * AUDIO_TRANSFER_CHUNK_SECONDS));
            const totalAudioChunks = Math.max(1, Math.ceil(totalAudioSamples / audioChunkSamples));

            const encodeAudioChunk = (chunkIndex: number, startSample: number, endSample: number) => new Promise<void>((resolve, reject) => {
                const audioData: Float32Array[] = [];
                const audioTransfer: Transferable[] = [];

                for (let channel = 0; channel < channels; channel++) {
                    const channelCopy = audioBuffer.getChannelData(channel).slice(startSample, endSample);
                    audioData.push(channelCopy);
                    audioTransfer.push(channelCopy.buffer);
                }

                const handler = (e: MessageEvent) => {
                    if (e.data.type === 'AUDIO_CHUNK_ENCODED' && e.data.chunkIndex === chunkIndex) {
                        worker.removeEventListener('message', handler);
                        resolve();
                    } else if (e.data.type === 'ERROR') {
                        worker.removeEventListener('message', handler);
                        reject(new Error(e.data.error));
                    }
                };

                worker.addEventListener('message', handler);
                worker.postMessage({
                    type: 'ENCODE_AUDIO_CHUNK',
                    payload: {
                        audioData,
                        sampleRate: audioBuffer.sampleRate,
                        numberOfChannels: channels,
                        startTime: startSample / audioBuffer.sampleRate,
                        chunkIndex,
                        totalChunks: totalAudioChunks
                    }
                }, audioTransfer);
            });

            for (let chunkIndex = 0, startSample = 0; startSample < totalAudioSamples; chunkIndex++, startSample += audioChunkSamples) {
                if (offlineRenderCancelledRef.current) break;

                const endSample = Math.min(totalAudioSamples, startSample + audioChunkSamples);
                await waitForWorker(
                    encodeAudioChunk(chunkIndex, startSample, endSample),
                    'Export worker did not encode audio chunk in time.'
                );
                setOfflineRenderProgress({
                    currentFrame: chunkIndex + 1,
                    totalFrames: totalAudioChunks,
                    percentage: ((chunkIndex + 1) / totalAudioChunks) * 5,
                    fps: 0,
                    estimatedSeconds: 0,
                    phase: 'audio'
                });
            }

            // 6. Generate frames and feed frequency data to worker
            frameRenderStartTime = performance.now();
            framesRendered = 0;

            const renderWorkerFrameBatch = (
                batchId: number,
                frames: Array<{ frameNum: number, timestamp: number }>
            ) => new Promise<void>((resolve, reject) => {
                let settled = false;
                let cancelCheck: number | undefined;

                const cleanup = () => {
                    if (settled) return;
                    settled = true;
                    worker.removeEventListener('message', handler);
                    if (cancelCheck !== undefined) clearInterval(cancelCheck);
                };

                const handler = (e: MessageEvent) => {
                    if (e.data.type === 'FRAME_BATCH_RENDERED' && e.data.batchId === batchId) {
                        cleanup();
                        resolve();
                    } else if (e.data.type === 'ERROR') {
                        cleanup();
                        reject(new Error(e.data.error));
                    }
                };

                worker.addEventListener('message', handler);
                cancelCheck = window.setInterval(() => {
                    if (offlineRenderCancelledRef.current) {
                        cleanup();
                        resolve();
                    }
                }, 50);

                worker.postMessage({
                    type: 'RENDER_FRAME_BATCH',
                    payload: {
                        batchId,
                        frames
                    }
                });
            });

            const scheduler = new AdaptiveFrameScheduler({ totalFrames, fps, width, height });
            currentFrameBatchSize = scheduler.batchSize;
            const activeBatches = new Map<number, Promise<void>>();

            const queueNextFrameBatch = () => {
                if (offlineRenderCancelledRef.current || !scheduler.hasRemainingFrames) return false;

                const batch = scheduler.nextBatch();
                if (!batch) return false;

                currentFrameBatchSize = batch.batchSize;
                const batchStartedAt = performance.now();
                activeFrameBatches += 1;

                const promise = waitForWorker(
                    renderWorkerFrameBatch(batch.batchId, batch.frames),
                    'Export worker did not render frame batch in time.'
                )
                    .then(() => {
                        scheduler.recordBatch({
                            frameCount: batch.frames.length,
                            elapsedMs: performance.now() - batchStartedAt
                        });
                        currentFrameBatchSize = scheduler.batchSize;
                    })
                    .finally(() => {
                        activeBatches.delete(batch.batchId);
                        activeFrameBatches = Math.max(0, activeFrameBatches - 1);
                    });

                activeBatches.set(batch.batchId, promise);
                return true;
            };

            while (activeBatches.size < scheduler.maxInFlightBatches && queueNextFrameBatch()) { }

            while (activeBatches.size > 0) {
                await Promise.race(activeBatches.values());
                while (activeBatches.size < scheduler.maxInFlightBatches && queueNextFrameBatch()) { }
            }

            // Signal finish
            if (!offlineRenderCancelledRef.current) {
                setOfflineRenderProgress({
                    currentFrame: totalFrames,
                    totalFrames,
                    percentage: 100,
                    fps: 0,
                    estimatedSeconds: 0,
                    phase: 'finalizing'
                });
                worker.postMessage({ type: 'FINISH' });
                await waitForWorker(
                    finishPromise,
                    'Export worker did not finalize in time.'
                );
            }

        } catch (error) {
            console.error('Offline render failed:', error);
            const width = canvasRef.current?.width || 0;
            const height = canvasRef.current?.height || 0;
            const fps = settings.videoSettings.fps || 0;
            const duration = audioBuffer?.duration || 0;
            persistOfflineExportReport('error', {
                width,
                height,
                fps,
                duration,
                totalFrames: duration && fps ? Math.ceil(duration * fps) : 0,
                error: String(error)
            });
            alert('Offline rendering failed: ' + error);
            setOfflineRenderProgress(null);
            setIsRendering(false);
            offlineWorkerRef.current?.terminate();
            offlineWorkerRef.current = null;
            offlineExportStatsRef.current = null;
            try {
                await offlineWriteBridgeRef.current?.abort();
            } catch (_) { }
            offlineWriteBridgeRef.current = null;
        } finally {
            offlineExportInProgressRef.current = false;
            await resume();
        }
    };

    const cancelOfflineRender = () => {
        offlineRenderCancelledRef.current = true;
        offlineExportInProgressRef.current = false;
        const worker = offlineWorkerRef.current;
        if (worker) {
            worker.postMessage({ type: 'CANCEL' });
            window.setTimeout(() => {
                if (offlineWorkerRef.current === worker) {
                    if (offlineExportStatsRef.current) {
                        persistOfflineExportReport('cancelled-timeout', offlineExportStatsRef.current);
                    }
                    worker.terminate();
                    offlineWorkerRef.current = null;
                    offlineExportStatsRef.current = null;
                }
            }, 1000);
        }
        void offlineWriteBridgeRef.current?.abort();
        offlineWriteBridgeRef.current = null;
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
        lastOfflineExportReport,
        startRender,
        cancelRender,
        closePreview,
        downloadPreview,
        startOfflineRender,
        cancelOfflineRender
    };
}
