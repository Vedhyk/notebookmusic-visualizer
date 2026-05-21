import { useState, useRef, useEffect, MutableRefObject } from 'react';
import { AppState, LyricLine } from '../types';
import { Mp4WriteBridge, type Mp4ChunkMessage } from '../lib/export/Mp4WriteBridge';
import { AdaptiveFrameScheduler } from '../lib/export/AdaptiveFrameScheduler';
import type { RenderProgress } from '../lib/FrameRenderer';
import {
    getOfflineExportCompatibilityError,
    getOfflineExportValidation,
    Mp4BoxStreamParser
} from './useExportHealth';

const AUDIO_TRANSFER_CHUNK_SECONDS = 10;
const WORKER_RESPONSE_TIMEOUT_MS = 30_000;

export interface UseOfflineExportProps {
    settings: AppState;
    canvasRef: MutableRefObject<HTMLCanvasElement | null>;
    audioCtx: AudioContext | null;
    audioBuffer: AudioBuffer | null;
    suspend: () => Promise<void>;
    resume: () => Promise<void>;
    lyrics: LyricLine[];
    bgImage: HTMLImageElement | HTMLVideoElement | null;
    logoImage: HTMLImageElement | null;
    showNotification?: (message: string, type?: 'info' | 'success' | 'error') => void;
    persistOfflineExportReport: (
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
    ) => void;
}

export function useOfflineExport({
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
}: UseOfflineExportProps) {
    const [isOfflineRendering, setIsOfflineRendering] = useState(false);
    const [offlineRenderProgress, setOfflineRenderProgress] = useState<RenderProgress | null>(null);
    const [offlinePreviewFrame, setOfflinePreviewFrame] = useState<string | null>(null);
    const [offlineData, setOfflineData] = useState<Uint8Array | null>(null);

    const offlineWorkerRef = useRef<Worker | null>(null);
    const offlineWriteBridgeRef = useRef<Mp4WriteBridge | null>(null);
    const offlineRenderCancelledRef = useRef(false);
    const offlineExportStatsRef = useRef<{ width: number; height: number; fps: number; duration: number; totalFrames: number } | null>(null);
    const offlineExportInProgressRef = useRef(false);

    // Prevent accidental tab close during long offline exports
    useEffect(() => {
        const handler = (e: BeforeUnloadEvent) => {
            if (offlineExportInProgressRef.current) {
                e.preventDefault();
            }
        };
        window.addEventListener('beforeunload', handler);
        return () => window.removeEventListener('beforeunload', handler);
    }, []);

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

    const startOfflineRender = async () => {
        if (!canvasRef.current || !audioCtx || !audioBuffer) return;
        if (offlineExportInProgressRef.current) {
            if (showNotification) showNotification('Offline rendering is already in progress.', 'error');
            else alert('Offline rendering is already in progress.');
            return;
        }

        try {
            offlineExportInProgressRef.current = true;
            const compatibilityError = getOfflineExportCompatibilityError();
            if (compatibilityError) {
                if (showNotification) showNotification('Offline rendering failed: ' + compatibilityError, 'error');
                else alert('Offline rendering failed: ' + compatibilityError);
                return;
            }

            offlineRenderCancelledRef.current = false;
            setIsOfflineRendering(true);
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
                if ('showSaveFilePicker' in window) {
                    // @ts-ignore
                    fileHandle = await window.showSaveFilePicker({
                        suggestedName: `notebookmusic_export_${Date.now()}.mp4`,
                        types: [{
                            description: 'MP4 Video',
                            accept: { 'video/mp4': ['.mp4'] },
                        }],
                    });

                    fileStream = await fileHandle.createWritable();
                    offlineWriteBridgeRef.current = new Mp4WriteBridge(fileStream);
                }
            } catch (e) {
                console.log("User cancelled save", e);
                bgBitmap?.close();
                logoBitmap?.close();
                if ((e as DOMException)?.name !== 'AbortError') {
                    if (showNotification) showNotification('Offline rendering failed: Could not open the output MP4 file.', 'error');
                    else alert('Offline rendering failed: Could not open the output MP4 file.');
                }
                worker.terminate();
                offlineWorkerRef.current = null;
                offlineExportStatsRef.current = null;
                offlineRenderCancelledRef.current = true;
                setOfflineRenderProgress(null);
                setIsOfflineRendering(false);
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
            const parser = new Mp4BoxStreamParser();
            let finishRender: (() => void) | null = null;
            const finishPromise = new Promise<void>((resolve) => {
                finishRender = resolve;
            });

            // 4. Prepare OffscreenCanvas
            const offscreen = new OffscreenCanvas(width, height);
            const initTransfer: Transferable[] = [offscreen];
            if (bgBitmap) initTransfer.push(bgBitmap);
            if (logoBitmap) initTransfer.push(logoBitmap);

            worker.onmessage = async (e) => {
                if (e.data.type === 'MP4_CHUNK') {
                    try {
                        const chunk = e.data as Mp4ChunkMessage;
                        await offlineWriteBridgeRef.current?.writeChunk(chunk);
                        bytesWritten += chunk.data.byteLength;
                        parser.parseChunk(chunk.data);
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
                            validation: getOfflineExportValidation(bytesWritten, parser.boxes, parser.mdatSize),
                            mp4Boxes: Array.from(parser.boxes),
                            error: String(error)
                        });
                        if (showNotification) showNotification("Export Error: Failed to write MP4 data to disk.", 'error');
                        else alert("Export Error: Failed to write MP4 data to disk.");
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
                        setIsOfflineRendering(false);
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
                            validation: getOfflineExportValidation(bytesWritten, parser.boxes, parser.mdatSize),
                            mp4Boxes: Array.from(parser.boxes)
                        });
                        if (showNotification) showNotification('Video saved successfully! ✅', 'success');
                        else alert('Video saved successfully! ✅');
                    } catch (error) {
                        console.error("MP4 file close failed:", error);
                        persistOfflineExportReport('error', {
                            width,
                            height,
                            fps,
                            duration,
                            totalFrames,
                            bytesWritten,
                            validation: getOfflineExportValidation(bytesWritten, parser.boxes, parser.mdatSize),
                            mp4Boxes: Array.from(parser.boxes),
                            error: String(error)
                        });
                        if (showNotification) showNotification("Export Error: Failed to finalize the MP4 file on disk.", 'error');
                        else alert("Export Error: Failed to finalize the MP4 file on disk.");
                        try {
                            await offlineWriteBridgeRef.current?.abort();
                        } catch (_) { }
                        offlineWriteBridgeRef.current = null;
                    }

                    worker.terminate();
                    offlineWorkerRef.current = null;
                    offlineExportStatsRef.current = null;
                    setOfflineRenderProgress(null);
                    setIsOfflineRendering(false);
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
                    if (showNotification) showNotification("Export Error: " + e.data.error, 'error');
                    else alert("Export Error: " + e.data.error);
                    try {
                        await offlineWriteBridgeRef.current?.abort();
                    } catch (_) { }
                    worker.terminate();
                    offlineWorkerRef.current = null;
                    offlineWriteBridgeRef.current = null;
                    offlineExportStatsRef.current = null;
                    setOfflineRenderProgress(null);
                    setIsOfflineRendering(false);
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
                if (typeof window !== 'undefined' && window.performance && (window.performance as any).memory) {
                    const memory = (window.performance as any).memory;
                    if (memory.usedJSHeapSize > 0.8 * memory.jsHeapSizeLimit) {
                        throw new Error('Export aborted: browser memory pressure exceeded 80% of heap limit.');
                    }
                }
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
            if (showNotification) showNotification('Offline rendering failed: ' + error, 'error');
            else alert('Offline rendering failed: ' + error);
            setOfflineRenderProgress(null);
            setIsOfflineRendering(false);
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
        setIsOfflineRendering(false);
    };

    return {
        isOfflineRendering,
        offlineRenderProgress,
        offlinePreviewFrame,
        offlineData,
        startOfflineRender,
        cancelOfflineRender
    };
}
