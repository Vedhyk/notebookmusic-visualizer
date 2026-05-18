import { VisualizerRenderer } from './VisualizerRenderer';
import { WebCodecsEncoder } from './WebCodecsEncoder';
import { AppState, LyricLine } from '../types';

let renderer: VisualizerRenderer | null = null;
let encoder: WebCodecsEncoder | null = null;
let offscreenCanvas: OffscreenCanvas | null = null;
let ctx: OffscreenCanvasRenderingContext2D | null = null;

let currentSettings: AppState | null = null;
let currentLyrics: LyricLine[] = [];
let videoDuration: number = 0;
let totalFrames: number = 0;

let bgImageBitmap: ImageBitmap | null = null;
let logoImageBitmap: ImageBitmap | null = null;
let outputFileStream: FileSystemWritableFileStream | null = null;

const closeBitmaps = () => {
    if (bgImageBitmap) bgImageBitmap.close();
    if (logoImageBitmap) logoImageBitmap.close();
    bgImageBitmap = null;
    logoImageBitmap = null;
};

self.onmessage = async (e: MessageEvent) => {
    const { type, payload } = e.data;

    try {
        if (type === 'INIT') {
            offscreenCanvas = payload.canvas;
            ctx = offscreenCanvas!.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;

            renderer = new VisualizerRenderer();
            encoder = new WebCodecsEncoder(payload.width, payload.height);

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

            // Get the fileStream passed from the main thread
            const fileStream = payload.fileStream;
            outputFileStream = fileStream || null;

            await encoder.start(currentSettings.videoSettings!, fileStream, {
                sampleRate,
                numberOfChannels: audioChannels
            });
            // WebCodecsEncoder's start() configures video and audio. 
            // Wait, we need to handle audio encoding. If we pass audioBuffer to worker, we can encode it.
            // But we can't pass AudioBuffer. We must pass raw PCM Float32Array to encode audio!

            self.postMessage({ type: 'INIT_SUCCESS' });
        }

        else if (type === 'RENDER_FRAME') {
            if (!renderer || !ctx || !encoder || !currentSettings || !offscreenCanvas) return;

            const { frameNum, timestamp, frequencyData } = payload;

            // Draw frame to offscreen canvas
            renderer.render(
                ctx,
                offscreenCanvas.width,
                offscreenCanvas.height,
                currentSettings,
                currentLyrics,
                timestamp,
                videoDuration,
                frequencyData,
                bgImageBitmap,
                logoImageBitmap
            );

            // Create VideoFrame from offscreen canvas
            const videoFrame = new VideoFrame(offscreenCanvas, {
                timestamp: timestamp * 1_000_000, // microseconds
                duration: (1 / currentSettings.videoSettings!.fps) * 1_000_000
            });

            // Feed to encoder
            // We need to slightly modify WebCodecsEncoder to accept external VideoFrames directly, 
            // or we just call the internal videoEncoder directly if we expose it.
            // Let's use an addVideoFrame method that we will add to WebCodecsEncoder
            await encoder.addVideoFrame(videoFrame);

            // Tell main thread we finished this frame so it can update progress
            self.postMessage({ type: 'FRAME_RENDERED', frameNum });
        }

        else if (type === 'ENCODE_AUDIO') {
            // Main thread sends the raw PCM audio data separately so we can multiplex it into the MP4
            if (!encoder) return;
            const { audioData, sampleRate, numberOfChannels } = payload;
            // audioData is Float32Array[]
            await encoder.encodeRawAudio(audioData, sampleRate);
            self.postMessage({ type: 'AUDIO_ENCODED' });
        }

        else if (type === 'FINISH') {
            if (!encoder) return;
            const buffer = await encoder.finish();
            outputFileStream = null;
            (self as any).postMessage({ type: 'DONE', buffer }, buffer ? [buffer] : []);

            closeBitmaps();
        }

        else if (type === 'CANCEL') {
            try {
                await outputFileStream?.abort();
            } finally {
                outputFileStream = null;
                closeBitmaps();
                self.postMessage({ type: 'CANCELLED' });
            }
        }
    } catch (err: any) {
        try {
            await outputFileStream?.abort();
        } catch (_) { }
        outputFileStream = null;
        closeBitmaps();
        self.postMessage({ type: 'ERROR', error: err.message || 'Worker Error' });
    }
};
