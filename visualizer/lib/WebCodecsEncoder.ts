/**
 * Hardware-Accelerated WebCodecs Encoder
 * Uses native browser APIs for 10x faster encoding than WASM
 * Outputs standard MP4 files via mp4-muxer
 */

import { Muxer, StreamTarget, ArrayBufferTarget } from 'mp4-muxer';
import { VideoSettings } from '../types';
import type { RenderProgress } from './FrameRenderer';

interface AudioEncodingConfig {
    sampleRate: number;
    numberOfChannels: number;
}

export interface Mp4StreamOutput {
    onChunk: (data: Uint8Array, position: number) => void;
    chunkSize?: number;
}

const H264_CODEC_BY_PROFILE: Record<string, string> = {
    baseline: 'avc1.42E01F',
    main: 'avc1.4D401F',
    high: 'avc1.640028'
};

const ENCODER_QUEUE_TIMEOUT_MS = 30_000;
const ENCODER_FLUSH_TIMEOUT_MS = 30_000;
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export class WebCodecsEncoder {
    private muxer: Muxer<StreamTarget | ArrayBufferTarget> | null = null;
    private videoEncoder: VideoEncoder | null = null;
    private audioEncoder: AudioEncoder | null = null;
    private globalTimestampOffset: number = 0; // Tracks cumulative time across tracks
    private isConfigured: boolean = false;
    private width: number;
    private height: number;

    constructor(width: number = 1920, height: number = 1080) {
        this.width = width;
        this.height = height;
    }

    async load(): Promise<void> {
        // Check support
        if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') {
            throw new Error("WebCodecs API not supported in this browser. Please use Chrome, Edge, or Safari 16+.");
        }
    }

    /**
     * Initialize the encoder session
     */
    async start(settings: VideoSettings, output?: Mp4StreamOutput, audioConfig?: AudioEncodingConfig) {
        await this.load();

        this.globalTimestampOffset = 0;
        const sampleRate = audioConfig?.sampleRate || 48000;
        const numberOfChannels = audioConfig?.numberOfChannels || 2;

        // 1. Initialize Muxer
        const target = output
            ? new StreamTarget({
                onData: output.onChunk,
                chunked: true,
                chunkSize: output.chunkSize || 16 * 1024 * 1024
            })
            : new ArrayBufferTarget();

        this.muxer = new Muxer({
            target: target,
            video: {
                codec: 'avc', // H.264
                width: this.width,
                height: this.height
            },
            audio: {
                codec: 'aac',
                sampleRate,
                numberOfChannels
            },
            fastStart: false,
            firstTimestampBehavior: 'offset'
        });

        // 2. Initialize Video Encoder
        this.videoEncoder = new VideoEncoder({
            output: (chunk, meta) => this.muxer?.addVideoChunk(chunk, meta),
            error: (e) => console.error("Video encoding error:", e)
        });

        const baseVideoConfig: VideoEncoderConfig = {
            codec: H264_CODEC_BY_PROFILE[settings.profile] || H264_CODEC_BY_PROFILE.high,
            width: this.width,
            height: this.height,
            bitrate: (settings.bitrate || 12) * 1_000_000,
            framerate: settings.fps,
            hardwareAcceleration: 'prefer-hardware',
            latencyMode: 'quality',
            avc: { format: 'avc' }
        };

        const videoConfig = await this.getSupportedVideoConfig(baseVideoConfig);
        await this.videoEncoder.configure(videoConfig);

        // 3. Initialize Audio Encoder
        this.audioEncoder = new AudioEncoder({
            output: (chunk, meta) => this.muxer?.addAudioChunk(chunk, meta),
            error: (e) => console.error("Audio encoding error:", e)
        });

        await this.audioEncoder.configure({
            codec: 'mp4a.40.2',
            sampleRate,
            numberOfChannels,
            bitrate: 192_000
        });

        this.isConfigured = true;
    }

    private async getSupportedVideoConfig(config: VideoEncoderConfig): Promise<VideoEncoderConfig> {
        const candidates: VideoEncoderConfig[] = [
            config,
            { ...config, codec: H264_CODEC_BY_PROFILE.high },
            { ...config, codec: H264_CODEC_BY_PROFILE.main },
            { ...config, codec: H264_CODEC_BY_PROFILE.baseline },
        ];

        if (typeof VideoEncoder.isConfigSupported !== 'function') {
            return candidates[0];
        }

        for (const candidate of candidates) {
            try {
                const support = await VideoEncoder.isConfigSupported(candidate);
                if (support.supported) return support.config || candidate;
            } catch (_) { }
        }

        throw new Error('H.264 MP4 export is not supported by this browser/GPU configuration.');
    }

    /**
     * Add a track (frames + audio) to the ongoing encoding session
     */
    async addTrack(
        frameGenerator: AsyncGenerator<{ image: ImageBitmap, timestamp: number, frameNumber: number }, void, unknown>,
        totalFrames: number,
        audioBuffer: AudioBuffer | null,
        settings: VideoSettings,
        onProgress?: (progress: RenderProgress) => void
    ) {
        if (!this.videoEncoder || !this.audioEncoder || !this.muxer) {
            throw new Error("Encoder not initialized. Call start() first.");
        }

        const fps = settings.fps;

        // --- 1. Audio Encoding ---
        // We encode audio first or in parallel, but here purely sequential is safer for managing offsets
        if (audioBuffer) {
            await this.encodeAudioBuffer(audioBuffer, this.audioEncoder, this.globalTimestampOffset);
        }

        // --- 2. Video Encoding ---
        const startTime = performance.now();
        let trackFrameIndex = 0;

        // Track the max timestamp encountered in this track to update global offset later
        let maxTrackTimestamp = 0;

        for await (const frame of frameGenerator) {
            // progress calculation
            const elapsed = (performance.now() - startTime) / 1000;
            const renderFps = trackFrameIndex / elapsed || 0;
            const remaining = (totalFrames - trackFrameIndex) / (renderFps || 1);

            // Calculate exact timestamp for this frame in the text stream
            // Local timestamp = frame.timestamp (seconds)
            // Global timestamp = globalOffset + localTimestamp
            // Convert to microseconds
            const timestampMicros = (this.globalTimestampOffset + frame.timestamp) * 1_000_000;

            maxTrackTimestamp = Math.max(maxTrackTimestamp, frame.timestamp);

            const videoFrame = new VideoFrame(frame.image, { timestamp: timestampMicros });

            // Keyframe every 2s
            const keyFrame = trackFrameIndex % (fps * 2) === 0;

            this.videoEncoder.encode(videoFrame, { keyFrame });
            videoFrame.close();
            frame.image.close();

            // Backpressure
            await this.waitForEncoderQueue(
                () => this.videoEncoder?.encodeQueueSize || 0,
                10,
                2,
                'Video'
            );

            trackFrameIndex++;

            if (onProgress && trackFrameIndex % 15 === 0) {
                onProgress({
                    currentFrame: trackFrameIndex,
                    totalFrames,
                    percentage: (trackFrameIndex / totalFrames) * 100,
                    fps: renderFps,
                    estimatedSeconds: remaining,
                    phase: 'encoding'
                });
            }
        }

        // Update global offset for the NEXT track
        // Ideally exactly the duration of the audio buffer
        if (audioBuffer) {
            this.globalTimestampOffset += audioBuffer.duration;
        } else {
            // Fallback if no audio (though unusual)
            this.globalTimestampOffset += maxTrackTimestamp;
        }
    }

    /**
     * Encode a single raw VideoFrame (used by Web Worker)
     */
    async addVideoFrame(frame: VideoFrame, keyFrame: boolean = false) {
        if (!this.videoEncoder) throw new Error("Video encoder not initialized");

        this.videoEncoder.encode(frame, { keyFrame });
        frame.close();

        await this.waitForEncoderQueue(
            () => this.videoEncoder?.encodeQueueSize || 0,
            10,
            2,
            'Video'
        );
    }

    /**
     * Encode raw PCM audio data (used by Web Worker since AudioBuffer is not available)
     * @param channelsData Array of Float32Array for each channel
     */
    async encodeRawAudio(channelsData: Float32Array[], sampleRate: number, timeOffset: number = 0) {
        if (!this.audioEncoder) throw new Error("Audio encoder not initialized");

        const channels = channelsData.length;
        if (channels === 0) return;
        const length = channelsData[0].length;
        const format = 'f32-planar';
        const chunkSize = sampleRate; // 1 second chunks

        for (let i = 0; i < length; i += chunkSize) {
            const end = Math.min(i + chunkSize, length);
            const frameLength = end - i;

            const localTime = i / sampleRate;
            const timestamp = (timeOffset + localTime) * 1_000_000;

            const totalSize = frameLength * channels;
            const buffer = new Float32Array(totalSize);

            for (let ch = 0; ch < channels; ch++) {
                const offset = ch * frameLength;
                buffer.set(channelsData[ch].subarray(i, end), offset);
            }

            const audioData = new AudioData({
                format,
                sampleRate,
                numberOfFrames: frameLength,
                numberOfChannels: channels,
                timestamp,
                data: buffer
            });

            this.audioEncoder.encode(audioData);
            audioData.close();

            await this.waitForEncoderQueue(
                () => this.audioEncoder?.encodeQueueSize || 0,
                50,
                10,
                'Audio'
            );
        }
    }

    /**
     * Finish encoding and produce the blob
     */
    async finish(): Promise<ArrayBuffer | null> {
        if (!this.videoEncoder || !this.audioEncoder || !this.muxer) {
            throw new Error("Encoder state invalid");
        }

        await this.withTimeout(this.videoEncoder.flush(), ENCODER_FLUSH_TIMEOUT_MS, 'Video encoder flush timed out.');
        await this.withTimeout(this.audioEncoder.flush(), ENCODER_FLUSH_TIMEOUT_MS, 'Audio encoder flush timed out.');
        this.muxer.finalize();

        let result: ArrayBuffer | null = null;
        if (this.muxer.target instanceof ArrayBufferTarget) {
            result = this.muxer.target.buffer;
        }

        // Cleanup
        this.videoEncoder = null;
        this.audioEncoder = null;
        this.muxer = null;
        this.isConfigured = false;

        return result;
    }

    /**
     * Converts AudioBuffer into AudioData chunks and feeds the encoder
     */
    private async encodeAudioBuffer(audioBuffer: AudioBuffer, encoder: AudioEncoder, timeOffset: number) {
        const channels = audioBuffer.numberOfChannels;
        const length = audioBuffer.length;
        const sampleRate = audioBuffer.sampleRate;
        const format = 'f32-planar';

        // 1 second chunks
        const chunkSize = sampleRate;

        for (let i = 0; i < length; i += chunkSize) {
            const end = Math.min(i + chunkSize, length);
            const frameLength = end - i;

            // Timestamp with Global Offset
            const localTime = i / sampleRate;
            const timestamp = (timeOffset + localTime) * 1_000_000; // microseconds

            const dataSize = frameLength * 4;
            const totalSize = dataSize * channels;
            const buffer = new Float32Array(totalSize / 4);

            for (let ch = 0; ch < channels; ch++) {
                const channelData = audioBuffer.getChannelData(ch);
                const offset = ch * frameLength;
                buffer.set(channelData.subarray(i, end), offset);
            }

            const audioData = new AudioData({
                format,
                sampleRate,
                numberOfFrames: frameLength,
                numberOfChannels: channels,
                timestamp,
                data: buffer
            });

            encoder.encode(audioData);
            audioData.close();

            // Audio Backpressure
            await this.waitForEncoderQueue(
                () => encoder.encodeQueueSize,
                50,
                10,
                'Audio'
            );
        }
    }

    private async waitForEncoderQueue(
        getQueueSize: () => number,
        highWaterMark: number,
        lowWaterMark: number,
        label: 'Audio' | 'Video'
    ) {
        if (getQueueSize() <= highWaterMark) return;

        const startedAt = Date.now();
        while (getQueueSize() > lowWaterMark) {
            if (Date.now() - startedAt >= ENCODER_QUEUE_TIMEOUT_MS) {
                throw new Error(`${label} encoder queue stalled for ${ENCODER_QUEUE_TIMEOUT_MS / 1000}s.`);
            }
            await wait(10);
        }
    }

    private async withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
        let timeoutId: ReturnType<typeof setTimeout> | undefined;
        try {
            return await Promise.race([
                promise,
                new Promise<never>((_, reject) => {
                    timeoutId = setTimeout(() => reject(new Error(message)), timeoutMs);
                })
            ]);
        } finally {
            if (timeoutId !== undefined) clearTimeout(timeoutId);
        }
    }
}
