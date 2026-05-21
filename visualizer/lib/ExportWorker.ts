import { VisualizerRenderer } from './VisualizerRenderer';
import { WebCodecsEncoder } from './WebCodecsEncoder';
import { AudioFrequencyAnalyzer } from './AudioFrequencyAnalyzer';
import { AppState, LyricLine } from '../types';

let renderer: VisualizerRenderer | null = null;
let encoder: WebCodecsEncoder | null = null;
let analyzer: AudioFrequencyAnalyzer | null = null;
let offscreenCanvas: OffscreenCanvas | null = null;
let ctx: OffscreenCanvasRenderingContext2D | null = null;

let currentSettings: AppState | null = null;
let currentLyrics: LyricLine[] = [];
let videoDuration: number = 0;
let totalFrames: number = 0;
let renderQueue: Promise<void> = Promise.resolve();
let lastVideoTime: number = 0;
let lastAudioTime: number = 0;

let bgImageBitmap: ImageBitmap | null = null;
let logoImageBitmap: ImageBitmap | null = null;

const MAX_PENDING_MP4_WRITES = 8;
const MP4_STREAM_CHUNK_SIZE = 16 * 1024 * 1024;
const MP4_WRITE_ACK_TIMEOUT_MS = 30_000;

let nextMp4ChunkId = 1;
let pendingMp4WriteAcks: Promise<void>[] = [];
let pendingMp4AckResolvers = new Map<number, () => void>();

const closeBitmaps = () => {
    if (bgImageBitmap) bgImageBitmap.close();
    if (logoImageBitmap) logoImageBitmap.close();
    bgImageBitmap = null;
    logoImageBitmap = null;
};

const resetWorkerState = () => {
    analyzer?.reset();
    analyzer = null;
    renderer = null;
    encoder = null;
    offscreenCanvas = null;
    ctx = null;
    currentSettings = null;
    currentLyrics = [];
    videoDuration = 0;
    totalFrames = 0;
    renderQueue = Promise.resolve();
    lastVideoTime = 0;
    lastAudioTime = 0;
};

const resetMp4WriteState = () => {
    pendingMp4AckResolvers.forEach(resolve => resolve());
    pendingMp4AckResolvers.clear();
    pendingMp4WriteAcks = [];
    nextMp4ChunkId = 1;
};

const queueMp4Chunk = (data: Uint8Array, position: number) => {
    const id = nextMp4ChunkId++;
    const chunk = new Uint8Array(data);

    pendingMp4WriteAcks.push(new Promise<void>(resolve => {
        pendingMp4AckResolvers.set(id, resolve);
    }));

    (self as any).postMessage({ type: 'MP4_CHUNK', id, data: chunk, position }, [chunk.buffer]);
};

const drainMp4Writes = async (force: boolean = false) => {
    if (!force && pendingMp4WriteAcks.length < MAX_PENDING_MP4_WRITES) return;
    const writes = pendingMp4WriteAcks.splice(0);
    if (writes.length === 0) return;

    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
        await Promise.race([
            Promise.all(writes),
            new Promise<never>((_, reject) => {
                timeoutId = setTimeout(() => {
                    reject(new Error('Timed out while waiting for MP4 disk writes to finish.'));
                }, MP4_WRITE_ACK_TIMEOUT_MS);
            })
        ]);
    } finally {
        if (timeoutId !== undefined) clearTimeout(timeoutId);
    }
};

const renderAndEncodeFrame = async (
    frameNum: number,
    timestamp: number,
    frequencyData?: Uint8Array
) => {
    if (!renderer || !ctx || !encoder || !currentSettings || !offscreenCanvas) return;
    lastVideoTime = Math.max(lastVideoTime, timestamp);
    const analyzedFrequencyData = frequencyData || analyzer?.getFrequencyDataForFrame(frameNum, timestamp) || null;

    renderer.render(
        ctx,
        offscreenCanvas.width,
        offscreenCanvas.height,
        currentSettings,
        currentLyrics,
        timestamp,
        videoDuration,
        analyzedFrequencyData,
        bgImageBitmap,
        logoImageBitmap
    );

    const videoFrame = new VideoFrame(offscreenCanvas, {
        timestamp: timestamp * 1_000_000,
        duration: (1 / currentSettings.videoSettings!.fps) * 1_000_000
    });

    const keyFrame = frameNum % Math.max(1, currentSettings.videoSettings!.fps * 2) === 0;
    await encoder.addVideoFrame(videoFrame, keyFrame);
    await drainMp4Writes();
};

self.onmessage = async (e: MessageEvent) => {
    const { type, payload } = e.data;

    try {
        if (type === 'MP4_CHUNK_ACK') {
            const id = payload?.id;
            const resolve = pendingMp4AckResolvers.get(id);
            if (resolve) {
                pendingMp4AckResolvers.delete(id);
                resolve();
            }
        }

        else if (type === 'INIT') {
            offscreenCanvas = payload.canvas;
            ctx = offscreenCanvas!.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;

            renderer = new VisualizerRenderer();
            encoder = new WebCodecsEncoder(payload.width, payload.height);
            analyzer = new AudioFrequencyAnalyzer();

            currentSettings = payload.settings;
            currentLyrics = payload.lyrics;
            videoDuration = payload.duration;
            totalFrames = Math.ceil(videoDuration * currentSettings.videoSettings!.fps);

            bgImageBitmap = payload.bgImageBitmap;
            logoImageBitmap = payload.logoImageBitmap;

            renderer.initSnow(payload.width, payload.height, currentSettings.layers.snow.count);

            // Audio config from main thread for the encoder
            const sampleRate = payload.sampleRate;
            const audioChannels = payload.audioChannels; // Pass 1 or 2

            await encoder.start(currentSettings.videoSettings!, payload.outputMode === 'file' ? {
                onChunk: queueMp4Chunk,
                chunkSize: MP4_STREAM_CHUNK_SIZE
            } : undefined, {
                sampleRate,
                numberOfChannels: audioChannels
            });

            self.postMessage({ type: 'INIT_SUCCESS' });
        }

        else if (type === 'RENDER_FRAME') {
            if (!renderer || !ctx || !encoder || !currentSettings || !offscreenCanvas) return;

            const { frameNum, timestamp, frequencyData } = payload;

            await renderAndEncodeFrame(frameNum, timestamp, frequencyData);

            // Tell main thread we finished this frame so it can update progress
            self.postMessage({ type: 'FRAME_RENDERED', frameNum });
        }

        else if (type === 'RENDER_FRAME_BATCH') {
            if (!renderer || !ctx || !encoder || !currentSettings || !offscreenCanvas) return;

            const { batchId, frames } = payload;
            renderQueue = renderQueue.then(async () => {
                for (const frame of frames) {
                    await renderAndEncodeFrame(frame.frameNum, frame.timestamp, frame.frequencyData);
                }

                self.postMessage({
                    type: 'FRAME_BATCH_RENDERED',
                    batchId,
                    count: frames.length,
                    lastFrameNum: frames.at(-1)?.frameNum ?? -1
                });
            });

            await renderQueue;
        }

        else if (type === 'ENCODE_AUDIO') {
            // Main thread sends the raw PCM audio data separately so we can multiplex it into the MP4
            if (!encoder) return;
            const { audioData, sampleRate, startTime } = payload;
            const chunkDuration = audioData[0] ? (audioData[0].length / sampleRate) : 0;
            lastAudioTime = Math.max(lastAudioTime, (startTime || 0) + chunkDuration);
            // audioData is Float32Array[]
            analyzer?.addChunk(audioData, sampleRate, startTime || 0);
            await encoder.encodeRawAudio(audioData, sampleRate, startTime || 0);
            analyzer?.precomputeFramesUntil(videoDuration, currentSettings?.videoSettings?.fps || 30, totalFrames);
            analyzer?.releaseAudioChunks();
            await drainMp4Writes();
            self.postMessage({ type: 'AUDIO_ENCODED' });
        }

        else if (type === 'ENCODE_AUDIO_CHUNK') {
            if (!encoder) return;
            const { audioData, sampleRate, startTime, chunkIndex, totalChunks } = payload;
            const chunkDuration = audioData[0] ? (audioData[0].length / sampleRate) : 0;
            lastAudioTime = Math.max(lastAudioTime, (startTime || 0) + chunkDuration);
            analyzer?.addChunk(audioData, sampleRate, startTime || 0);
            await encoder.encodeRawAudio(audioData, sampleRate, startTime || 0);
            if (chunkIndex > 0) {
                analyzer?.precomputeFramesUntil(startTime || 0, currentSettings?.videoSettings?.fps || 30, totalFrames);
                analyzer?.releaseAudioBefore(startTime || 0);
            }
            if (chunkIndex === totalChunks - 1) {
                analyzer?.precomputeFramesUntil(videoDuration + (1 / (currentSettings?.videoSettings?.fps || 30)), currentSettings?.videoSettings?.fps || 30, totalFrames);
                analyzer?.releaseAudioChunks();
            }
            await drainMp4Writes();
            self.postMessage({ type: 'AUDIO_CHUNK_ENCODED', chunkIndex });
        }

        else if (type === 'FINISH') {
            if (!encoder) return;
            if (lastAudioTime > 0 && lastVideoTime > 0) {
                const fps = currentSettings?.videoSettings?.fps || 30;
                const frameDuration = 1 / fps;
                const syncDiff = Math.abs(lastVideoTime - lastAudioTime);
                if (syncDiff > frameDuration * 1.5) {
                    throw new Error(`Audio-video sync validation failed: last video frame at ${lastVideoTime.toFixed(3)}s and last audio at ${lastAudioTime.toFixed(3)}s differ by ${syncDiff.toFixed(3)}s (threshold: ${(frameDuration * 1.5).toFixed(3)}s)`);
                }
            }
            const buffer = await encoder.finish();
            await drainMp4Writes(true);
            (self as any).postMessage({ type: 'DONE', buffer }, buffer ? [buffer] : []);

            closeBitmaps();
            resetMp4WriteState();
            resetWorkerState();
        }

        else if (type === 'CANCEL') {
            resetMp4WriteState();
            closeBitmaps();
            resetWorkerState();
            self.postMessage({ type: 'CANCELLED' });
        }
    } catch (err: any) {
        resetMp4WriteState();
        closeBitmaps();
        resetWorkerState();
        self.postMessage({ type: 'ERROR', error: err.message || 'Worker Error' });
    }
};
