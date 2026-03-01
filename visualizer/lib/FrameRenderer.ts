/**
 * Frame-by-frame renderer for offline video generation
 * Bypasses MediaRecorder's real-time limitation for faster exports
 */

import { VideoSettings } from '../types';

export interface RenderProgress {
    currentFrame: number;
    totalFrames: number;
    percentage: number;
    fps: number; // Rendering speed (frames per second)
    estimatedSeconds: number;
    phase: 'capturing' | 'encoding' | 'finalizing';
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
    private offlineContext: OfflineAudioContext | null = null;
    private analyser: AnalyserNode | null = null;
    private source: AudioBufferSourceNode | null = null;
    private frequencyData: Uint8Array | null = null;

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
    }

    /**
     * Compute FFT data for a specific timestamp using OfflineAudioContext.
     * This mimics the real-time AnalyserNode exactly.
     */
    async getFrequencyDataForTime(time: number): Promise<Uint8Array | null> {
        if (!this.audioBuffer) return null;

        // FFT Size 2048 samples approx 42ms
        const fftSize = 2048;
        const halfSize = fftSize / 2;

        // We render a small chunk of audio around the timestamp
        const duration = fftSize / this.sampleRate;
        // Start slightly before to capture the window properly
        const startTime = Math.max(0, time - (duration / 2));

        // Create OAC for just this tiny slice
        const oac = new OfflineAudioContext(1, fftSize, this.sampleRate);
        const source = oac.createBufferSource();
        source.buffer = this.audioBuffer;

        const analyser = oac.createAnalyser();
        analyser.fftSize = fftSize;
        analyser.smoothingTimeConstant = 0.8;

        source.connect(analyser);
        source.connect(oac.destination);

        source.start(0, startTime);

        await oac.startRendering();

        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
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
