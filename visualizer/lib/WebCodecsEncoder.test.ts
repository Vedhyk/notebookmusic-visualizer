import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_STATE } from '../constants';
import { WebCodecsEncoder } from './WebCodecsEncoder';

const mockState = vi.hoisted(() => ({
    muxerOptions: [] as any[],
    videoConfigs: [] as any[],
    audioConfigs: [] as any[],
    audioDataOptions: [] as any[],
    videoEncoderInstances: [] as any[],
    audioEncoderInstances: [] as any[],
    isConfigSupported: vi.fn(),
}));

vi.mock('mp4-muxer', () => {
    class ArrayBufferTarget {
        buffer = new ArrayBuffer(0);
    }

    class FileSystemWritableFileStreamTarget {
        constructor(public stream: FileSystemWritableFileStream) { }
    }

    class StreamTarget {
        constructor(public options: { onData?: (data: Uint8Array, position: number) => void, chunked?: boolean, chunkSize?: number }) { }
    }

    class Muxer {
        target: any;

        constructor(options: any) {
            this.target = options.target;
            mockState.muxerOptions.push(options);
        }

        addVideoChunk = vi.fn();
        addAudioChunk = vi.fn();
        finalize = vi.fn();
    }

    return { Muxer, FileSystemWritableFileStreamTarget, StreamTarget, ArrayBufferTarget };
});

describe('WebCodecsEncoder', () => {
    beforeEach(() => {
        mockState.muxerOptions.length = 0;
        mockState.videoConfigs.length = 0;
        mockState.audioConfigs.length = 0;
        mockState.audioDataOptions.length = 0;
        mockState.videoEncoderInstances.length = 0;
        mockState.audioEncoderInstances.length = 0;
        mockState.isConfigSupported.mockReset();
        mockState.isConfigSupported.mockImplementation(async (config: VideoEncoderConfig) => ({
            supported: true,
            config,
        }));

        class VideoEncoderMock {
            static isConfigSupported = mockState.isConfigSupported;
            encodeQueueSize = 0;
            constructor(_options: VideoEncoderInit) {
                mockState.videoEncoderInstances.push(this);
            }
            configure = vi.fn(async (config: VideoEncoderConfig) => {
                mockState.videoConfigs.push(config);
            });
            encode = vi.fn();
            flush = vi.fn(async () => { });
        }

        class AudioEncoderMock {
            encodeQueueSize = 0;
            constructor(_options: AudioEncoderInit) {
                mockState.audioEncoderInstances.push(this);
            }
            configure = vi.fn(async (config: AudioEncoderConfig) => {
                mockState.audioConfigs.push(config);
            });
            encode = vi.fn();
            flush = vi.fn(async () => { });
        }

        class AudioDataMock {
            close = vi.fn();

            constructor(options: AudioDataInit) {
                mockState.audioDataOptions.push(options);
            }
        }

        global.VideoEncoder = VideoEncoderMock as any;
        global.AudioEncoder = AudioEncoderMock as any;
        global.AudioData = AudioDataMock as any;
    });

    it('uses the export canvas dimensions for video encoding and muxing', async () => {
        const encoder = new WebCodecsEncoder(1280, 720);

        await encoder.start(DEFAULT_STATE.videoSettings);

        expect(mockState.videoConfigs[0]).toMatchObject({ width: 1280, height: 720 });
        expect(mockState.muxerOptions[0].video).toMatchObject({ width: 1280, height: 720 });
    });

    it('uses the source audio format for audio encoding and muxing', async () => {
        const encoder = new WebCodecsEncoder(1920, 1080);

        await (encoder.start as any)(DEFAULT_STATE.videoSettings, undefined, {
            sampleRate: 44100,
            numberOfChannels: 1,
        });

        expect(mockState.audioConfigs[0]).toMatchObject({
            sampleRate: 44100,
            numberOfChannels: 1,
        });
        expect(mockState.muxerOptions[0].audio).toMatchObject({
            sampleRate: 44100,
            numberOfChannels: 1,
        });
    });

    it('uses in-memory muxing when no streaming output is provided', async () => {
        const encoder = new WebCodecsEncoder(1280, 720);

        const buffer = await encoder.start(DEFAULT_STATE.videoSettings).then(() => encoder.finish());

        expect(mockState.muxerOptions[0].fastStart).toBe(false);
        expect(mockState.muxerOptions[0].target.buffer).toBeInstanceOf(ArrayBuffer);
        expect(buffer).toBeInstanceOf(ArrayBuffer);
    });

    it('supports callback streaming without owning a file stream', async () => {
        const onChunk = vi.fn();
        const encoder = new WebCodecsEncoder(1280, 720);

        await encoder.start(DEFAULT_STATE.videoSettings, { onChunk, chunkSize: 1024 * 1024 });

        expect(mockState.muxerOptions[0].target.options).toMatchObject({
            onData: onChunk,
            chunked: true,
            chunkSize: 1024 * 1024,
        });
    });

    it('falls back to a supported H.264 profile before configuring video', async () => {
        mockState.isConfigSupported.mockImplementation(async (config: VideoEncoderConfig) => ({
            supported: config.codec === 'avc1.4D401F',
            config,
        }));
        const encoder = new WebCodecsEncoder(1280, 720);

        await encoder.start(DEFAULT_STATE.videoSettings);

        expect(mockState.videoConfigs[0].codec).toBe('avc1.4D401F');
    });

    it('fails with a clear error when H.264 export is unsupported', async () => {
        mockState.isConfigSupported.mockResolvedValue({ supported: false });
        const encoder = new WebCodecsEncoder(1280, 720);

        await expect(encoder.start(DEFAULT_STATE.videoSettings)).rejects.toThrow('H.264 MP4 export is not supported');
    });

    it('starts raw audio at timestamp zero by default', async () => {
        const encoder = new WebCodecsEncoder(1280, 720);

        await encoder.start(DEFAULT_STATE.videoSettings, undefined, {
            sampleRate: 44100,
            numberOfChannels: 2,
        });
        await encoder.encodeRawAudio([
            new Float32Array(44100),
            new Float32Array(44100),
        ], 44100);

        expect(mockState.audioDataOptions[0]).toMatchObject({
            numberOfChannels: 2,
            numberOfFrames: 44100,
            sampleRate: 44100,
            timestamp: 0,
        });
    });

    it('fails clearly when the video encoder queue is stalled', async () => {
        vi.useFakeTimers();

        try {
            const encoder = new WebCodecsEncoder(1280, 720);
            await encoder.start(DEFAULT_STATE.videoSettings);
            mockState.videoEncoderInstances[0].encodeQueueSize = 11;

            const promise = encoder.addVideoFrame({ close: vi.fn() } as unknown as VideoFrame);
            const expectation = expect(promise).rejects.toThrow('Video encoder queue stalled');
            await vi.advanceTimersByTimeAsync(30_000);

            await expectation;
        } finally {
            vi.useRealTimers();
        }
    });

    it('fails clearly when final encoder flush stalls', async () => {
        vi.useFakeTimers();

        try {
            const encoder = new WebCodecsEncoder(1280, 720);
            await encoder.start(DEFAULT_STATE.videoSettings);
            mockState.videoEncoderInstances[0].flush = vi.fn(() => new Promise(() => { }));

            const promise = encoder.finish();
            const expectation = expect(promise).rejects.toThrow('Video encoder flush timed out');
            await vi.advanceTimersByTimeAsync(30_000);

            await expectation;
        } finally {
            vi.useRealTimers();
        }
    });
});
