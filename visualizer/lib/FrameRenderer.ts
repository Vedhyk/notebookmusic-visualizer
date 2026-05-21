/**
 * Frame-by-frame renderer for offline video generation
 * Bypasses MediaRecorder's real-time limitation for faster exports
 */

import { VideoSettings } from '../types';

const FFT_SIZE = 2048;
const FREQUENCY_BIN_COUNT = FFT_SIZE / 2;
const ANALYSIS_CACHE_FPS = 60;
const MAX_CACHED_ANALYSIS_FRAMES = 600;
const MIN_DECIBELS = -90;
const MAX_DECIBELS = -10;
const SMOOTHING_TIME_CONSTANT = 0.8;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const HANN_WINDOW = new Float32Array(FFT_SIZE);
for (let i = 0; i < FFT_SIZE; i++) {
    HANN_WINDOW[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1)));
}

const createFftTables = () => {
    const cos = new Float32Array(FFT_SIZE / 2);
    const sin = new Float32Array(FFT_SIZE / 2);

    for (let i = 0; i < FFT_SIZE / 2; i++) {
        const angle = (-2 * Math.PI * i) / FFT_SIZE;
        cos[i] = Math.cos(angle);
        sin[i] = Math.sin(angle);
    }

    return { cos, sin };
};

const FFT_TABLES = createFftTables();

const applyFft = (real: Float32Array, imag: Float32Array) => {
    const n = real.length;

    for (let i = 1, j = 0; i < n; i++) {
        let bit = n >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;

        if (i < j) {
            const tempReal = real[i];
            real[i] = real[j];
            real[j] = tempReal;

            const tempImag = imag[i];
            imag[i] = imag[j];
            imag[j] = tempImag;
        }
    }

    for (let size = 2; size <= n; size <<= 1) {
        const halfSize = size >> 1;
        const tableStep = n / size;

        for (let offset = 0; offset < n; offset += size) {
            for (let j = 0, tableIndex = 0; j < halfSize; j++, tableIndex += tableStep) {
                const left = offset + j;
                const right = left + halfSize;
                const wr = FFT_TABLES.cos[tableIndex];
                const wi = FFT_TABLES.sin[tableIndex];
                const tr = wr * real[right] - wi * imag[right];
                const ti = wr * imag[right] + wi * real[right];

                real[right] = real[left] - tr;
                imag[right] = imag[left] - ti;
                real[left] += tr;
                imag[left] += ti;
            }
        }
    }
};

export interface RenderProgress {
    currentFrame: number;
    totalFrames: number;
    percentage: number;
    fps: number; // Rendering speed (frames per second)
    estimatedSeconds: number;
    phase: 'audio' | 'capturing' | 'encoding' | 'finalizing';
    batchSize?: number;
    queuedBatches?: number;
}

export interface FrameData {
    image: ImageBitmap;
    timestamp: number;
    frameNumber: number;
}

export class FrameRenderer {
    private canvas: HTMLCanvasElement | OffscreenCanvas;
    private ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
    private renderCallback: (time: number, audioData?: Uint8Array | null) => void;
    private audioBuffer: AudioBuffer | null = null;
    private sampleRate: number = 48000;
    private audioChannels: Float32Array[] = [];
    private analysisCache = new Map<number, Uint8Array>();
    private previousFrequencyData: Uint8Array | null = null;
    private previousFrequencyTime = -Infinity;
    private fftReal = new Float32Array(FFT_SIZE);
    private fftImag = new Float32Array(FFT_SIZE);

    constructor(canvas: HTMLCanvasElement | OffscreenCanvas, renderCallback: (time: number, audioData?: Uint8Array | null) => void) {
        this.canvas = canvas;
        const ctx = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
        if (!ctx) throw new Error('Failed to get 2D context');
        this.ctx = ctx;
        this.renderCallback = renderCallback;
    }

    setAudioBuffer(buffer: AudioBuffer) {
        this.audioBuffer = buffer;
        this.sampleRate = buffer.sampleRate;
        this.audioChannels = [];
        for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
            this.audioChannels.push(buffer.getChannelData(channel));
        }
        this.analysisCache.clear();
        this.previousFrequencyData = null;
        this.previousFrequencyTime = -Infinity;
    }

    /**
     * Compute frequency data directly from the decoded AudioBuffer.
     * Avoids creating a Web Audio graph for every exported frame.
     */
    async getFrequencyDataForTime(time: number): Promise<Uint8Array | null> {
        if (!this.audioBuffer || this.audioChannels.length === 0) return null;

        const cacheKey = Math.max(0, Math.round(time * ANALYSIS_CACHE_FPS));
        const cached = this.analysisCache.get(cacheKey);
        if (cached) return cached;

        const data = this.computeFrequencyData(time);
        this.analysisCache.set(cacheKey, data);
        if (this.analysisCache.size > MAX_CACHED_ANALYSIS_FRAMES) {
            const firstKey = this.analysisCache.keys().next().value;
            this.analysisCache.delete(firstKey);
        }

        return data;
    }

    private computeFrequencyData(time: number): Uint8Array {
        const real = this.fftReal;
        const imag = this.fftImag;
        real.fill(0);
        imag.fill(0);

        const startSample = Math.round(time * this.sampleRate) - Math.floor(FFT_SIZE / 2);
        const channelCount = this.audioChannels.length;

        for (let i = 0; i < FFT_SIZE; i++) {
            const sampleIndex = startSample + i;
            let sample = 0;

            if (sampleIndex >= 0 && this.audioBuffer && sampleIndex < this.audioBuffer.length) {
                for (let channel = 0; channel < channelCount; channel++) {
                    sample += this.audioChannels[channel][sampleIndex] || 0;
                }
                sample /= channelCount;
            }

            real[i] = sample * HANN_WINDOW[i];
        }

        applyFft(real, imag);

        const data = new Uint8Array(FREQUENCY_BIN_COUNT);
        for (let i = 0; i < FREQUENCY_BIN_COUNT; i++) {
            const magnitude = Math.sqrt(real[i] * real[i] + imag[i] * imag[i]) / (FFT_SIZE / 2);
            const decibels = magnitude > 0 ? 20 * Math.log10(magnitude) : MIN_DECIBELS;
            const normalized = (decibels - MIN_DECIBELS) / (MAX_DECIBELS - MIN_DECIBELS);
            data[i] = Math.round(clamp(normalized, 0, 1) * 255);
        }

        if (this.previousFrequencyData && time >= this.previousFrequencyTime && time - this.previousFrequencyTime < 0.25) {
            for (let i = 0; i < data.length; i++) {
                data[i] = Math.round(
                    this.previousFrequencyData[i] * SMOOTHING_TIME_CONSTANT +
                    data[i] * (1 - SMOOTHING_TIME_CONSTANT)
                );
            }
        }

        this.previousFrequencyData = data;
        this.previousFrequencyTime = time;
        return data;
    }


    /**
     * Extract audio samples for a specific time range
     */
    extractAudioSamples(startTime: number, duration: number): Float32Array[] {
        if (!this.audioBuffer) return [];

        const startSample = Math.floor(startTime * this.sampleRate);
        const sampleCount = Math.floor(duration * this.sampleRate);
        const channels: Float32Array[] = [];

        for (let ch = 0; ch < this.audioBuffer.numberOfChannels; ch++) {
            const channelData = this.audioBuffer.getChannelData(ch);
            const samples = channelData.slice(startSample, startSample + sampleCount);
            channels.push(samples);
        }

        return channels;
    }

    /**
     * Generate all frames for the entire duration
     * Uses proper synchronization with canvas rendering
     */
    async *generateFrames(
        duration: number,
        settings: VideoSettings,
        onProgress?: (progress: RenderProgress) => void
    ): AsyncGenerator<FrameData, void, unknown> {
        const fps = settings.fps;
        const totalFrames = Math.ceil(duration * fps);
        const frameDuration = 1 / fps;

        const startTime = performance.now();



        // Pre-allocate buffer to reuse
        let audioData: Uint8Array | null = null;

        for (let frame = 0; frame < totalFrames; frame++) {
            if (frame === 0 || frame % 60 === 0) console.log(`[FrameRenderer] Processing frame ${frame}/${totalFrames}`);
            const timestamp = frame * frameDuration;

            // Get Audio Data for this frame
            try {
                audioData = await this.getFrequencyDataForTime(timestamp);
            } catch (e) {
                console.warn("[FrameRenderer] FFT failed", e);
            }

            // Call render callback to update canvas (WITH AUDIO DATA)
            this.renderCallback(timestamp, audioData);

            // Wait for next tick to ensure rendering is complete (requestAnimationFrame is only for DOM canvas)
            if (typeof requestAnimationFrame === 'function' && 'document' in globalThis) {
                await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
            } else {
                // In a worker, drawing commands are synchronous or we can just yield to macrotask
                await new Promise<void>(resolve => setTimeout(resolve, 0));
            }

            // Check if frame is valid (canvas has size)
            if (this.canvas.width === 0 || this.canvas.height === 0) {
                console.warn('[FrameRenderer] Invalid canvas size', this.canvas.width, this.canvas.height);
                continue;
            }

            // Zero-copy capture using ImageBitmap (keeps data on GPU)
            try {
                const image = await createImageBitmap(this.canvas);
                if (frame === 0) console.log('[FrameRenderer] First bitmap created');

                const frameData: FrameData = {
                    image,
                    timestamp,
                    frameNumber: frame
                };

                // Calculate progress
                if (onProgress && (frame % 10 === 0 || frame === totalFrames - 1)) {
                    const elapsed = (performance.now() - startTime) / 1000;
                    const renderFps = frame / elapsed || 0;
                    const remaining = (totalFrames - frame) / (renderFps || 1);

                    onProgress({
                        currentFrame: frame,
                        totalFrames,
                        percentage: (frame / totalFrames) * 100,
                        fps: renderFps,
                        estimatedSeconds: remaining,
                        phase: 'capturing'
                    });
                }

                yield frameData;
            } catch (err) {
                console.error('[FrameRenderer] Bitmap creation failed', err);
                throw err;
            }
        }
    }

    /**
     * Render to a Blob (for simple exports without FFmpeg)
     */
    async renderToBlob(
        duration: number,
        settings: VideoSettings,
        destStream: MediaStream,
        onProgress?: (progress: RenderProgress) => void
    ): Promise<Blob> {
        return new Promise((resolve, reject) => {
            if (!('captureStream' in this.canvas)) {
                return reject(new Error('captureStream is only supported on HTMLCanvasElement'));
            }
            const fps = settings.fps;
            const canvasStream = (this.canvas as HTMLCanvasElement).captureStream(fps);
            const tracks = [...canvasStream.getTracks(), ...destStream.getTracks()];
            const combined = new MediaStream(tracks);

            const mimeType = 'video/webm;codecs=vp9';
            const recorder = new MediaRecorder(combined, {
                mimeType,
                videoBitsPerSecond: settings.bitrate * 1000000
            });

            const chunks: Blob[] = [];
            recorder.ondataavailable = (e) => {
                if (e.data.size > 0) chunks.push(e.data);
            };

            recorder.onstop = () => {
                const blob = new Blob(chunks, { type: mimeType });
                resolve(blob);
            };

            recorder.onerror = (e) => {
                reject(new Error('MediaRecorder error: ' + e));
            };

            recorder.start();

            // Stop after duration
            setTimeout(() => {
                recorder.stop();
            }, duration * 1000);
        });
    }

    destroy() {
        // Cleanup if needed
    }
}
