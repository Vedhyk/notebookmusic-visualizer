/**
 * Hardware-Accelerated WebCodecs Encoder
 * Uses native browser APIs for 10x faster encoding than WASM
 * Outputs standard MP4 files via mp4-muxer
 */

import { Muxer, FileSystemWritableFileStreamTarget, ArrayBufferTarget } from 'mp4-muxer';
import { VideoSettings } from '../types';
import type { RenderProgress } from './FrameRenderer';

interface AudioEncodingConfig {
    sampleRate: number;
    numberOfChannels: number;
}

export class WebCodecsEncoder {
    private muxer: Muxer<FileSystemWritableFileStreamTarget | ArrayBufferTarget> | null = null;
    private videoEncoder: VideoEncoder | null = null;
    private audioEncoder: AudioEncoder | null = null;
    private globalTimestampOffset: number = 0; // Tracks cumulative time across tracks
    private isConfigured: boolean = false;
    private width: number;
    private height: number;
    private fileStream: FileSystemWritableFileStream | null = null;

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
    async start(settings: VideoSettings, fileStream?: FileSystemWritableFileStream, audioConfig?: AudioEncodingConfig) {
        this.globalTimestampOffset = 0;
        this.fileStream = fileStream || null;
        const sampleRate = audioConfig?.sampleRate || 48000;
        const numberOfChannels = audioConfig?.numberOfChannels || 2;

        // 1. Initialize Muxer
        const target = fileStream
            ? new FileSystemWritableFileStreamTarget(fileStream)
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

        // H.264 High Profile
        await this.videoEncoder.configure({
            codec: 'avc1.640034',
            width: this.width,
            height: this.height,
            bitrate: (settings.bitrate || 12) * 1_000_000,
            framerate: settings.fps,
            hardwareAcceleration: 'prefer-hardware'
        });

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
            if (this.videoEncoder.encodeQueueSize > 10) {
                while (this.videoEncoder.encodeQueueSize > 2) {
                    await new Promise(r => setTimeout(r, 10));
                }
            }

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

        if (this.videoEncoder.encodeQueueSize > 10) {
            while (this.videoEncoder.encodeQueueSize > 2) {
                await new Promise(r => setTimeout(r, 10));
            }
        }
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

            if (this.audioEncoder.encodeQueueSize > 50) {
                while (this.audioEncoder.encodeQueueSize > 10) {
                    await new Promise(r => setTimeout(r, 10));
                }
            }
        }
    }

    /**
     * Finish encoding and produce the blob
     */
    async finish(): Promise<ArrayBuffer | null> {
        if (!this.videoEncoder || !this.audioEncoder || !this.muxer) {
            throw new Error("Encoder state invalid");
        }

        await this.videoEncoder.flush();
        await this.audioEncoder.flush();
        this.muxer.finalize();

        let result: ArrayBuffer | null = null;
        if (this.muxer.target instanceof ArrayBufferTarget) {
            result = this.muxer.target.buffer;
        }

        if (this.fileStream) {
            await this.fileStream.close();
        }

        // Cleanup
        this.videoEncoder = null;
        this.audioEncoder = null;
        this.muxer = null;
        this.fileStream = null;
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
            if (encoder.encodeQueueSize > 50) {
                while (encoder.encodeQueueSize > 10) {
                    await new Promise(r => setTimeout(r, 10));
                }
            }
        }
    }
}
