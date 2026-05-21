import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_STATE } from '../constants';

const mockState = vi.hoisted(() => ({
    addVideoFrame: vi.fn(),
    encodeRawAudio: vi.fn(),
    start: vi.fn(),
    postMessage: vi.fn(),
}));

vi.mock('./VisualizerRenderer', () => ({
    VisualizerRenderer: class {
        initSnow = vi.fn();
        render = vi.fn();
    }
}));

vi.mock('./WebCodecsEncoder', () => ({
    WebCodecsEncoder: class {
        start = mockState.start;
        encodeRawAudio = mockState.encodeRawAudio;
        finish = vi.fn();
        addVideoFrame = mockState.addVideoFrame;
    }
}));

describe('ExportWorker', () => {
    beforeEach(async () => {
        vi.resetModules();
        mockState.addVideoFrame.mockReset();
        mockState.addVideoFrame.mockResolvedValue(undefined);
        mockState.encodeRawAudio.mockReset();
        mockState.encodeRawAudio.mockResolvedValue(undefined);
        mockState.start.mockReset();
        mockState.start.mockResolvedValue(undefined);
        mockState.postMessage.mockReset();
        (globalThis.self as any).postMessage = mockState.postMessage;
        await import('./ExportWorker');
    });

    it('encodes audio chunks at their source timeline offset', async () => {
        await (globalThis.self as any).onmessage({
            data: {
                type: 'INIT',
                payload: {
                    canvas: { getContext: vi.fn(() => ({})) },
                    width: 1280,
                    height: 720,
                    settings: DEFAULT_STATE,
                    lyrics: [],
                    duration: 25,
                    bgImageBitmap: null,
                    logoImageBitmap: null,
                    sampleRate: 44100,
                    audioChannels: 2,
                    fileStream: undefined,
                }
            }
        } as MessageEvent);

        const audioData = [new Float32Array(44100), new Float32Array(44100)];
        await (globalThis.self as any).onmessage({
            data: {
                type: 'ENCODE_AUDIO_CHUNK',
                payload: {
                    audioData,
                    sampleRate: 44100,
                    startTime: 10,
                    chunkIndex: 1,
                }
            }
        } as MessageEvent);

        expect(mockState.encodeRawAudio).toHaveBeenCalledWith(audioData, 44100, 10);
        expect(mockState.postMessage).toHaveBeenCalledWith({ type: 'AUDIO_CHUNK_ENCODED', chunkIndex: 1 });
    });

    it('streams MP4 chunks through postMessage instead of receiving a file stream', async () => {
        await (globalThis.self as any).onmessage({
            data: {
                type: 'INIT',
                payload: {
                    canvas: { getContext: vi.fn(() => ({})) },
                    width: 1280,
                    height: 720,
                    settings: DEFAULT_STATE,
                    lyrics: [],
                    duration: 25,
                    bgImageBitmap: null,
                    logoImageBitmap: null,
                    sampleRate: 44100,
                    audioChannels: 2,
                    outputMode: 'file',
                }
            }
        } as MessageEvent);

        const streamOutput = mockState.start.mock.calls[0][1];
        const chunk = new Uint8Array([1, 2, 3]);

        streamOutput.onChunk(chunk, 4096);

        expect(streamOutput).toMatchObject({
            chunkSize: 16 * 1024 * 1024,
        });
        const mp4Call = mockState.postMessage.mock.calls.find(([message]) => message.type === 'MP4_CHUNK');
        expect(mp4Call?.[0]).toMatchObject({ type: 'MP4_CHUNK', id: 1, position: 4096 });
        expect(Array.from(mp4Call?.[0].data)).toEqual([1, 2, 3]);
        expect(mp4Call?.[1]).toEqual([mp4Call?.[0].data.buffer]);

        await (globalThis.self as any).onmessage({
            data: {
                type: 'MP4_CHUNK_ACK',
                payload: { id: 1 },
            }
        } as MessageEvent);
    });

    it('marks the first rendered frame and interval frames as keyframes', async () => {
        await (globalThis.self as any).onmessage({
            data: {
                type: 'INIT',
                payload: {
                    canvas: { getContext: vi.fn(() => ({})) },
                    width: 1280,
                    height: 720,
                    settings: {
                        ...DEFAULT_STATE,
                        videoSettings: {
                            ...DEFAULT_STATE.videoSettings,
                            fps: 2,
                        }
                    },
                    lyrics: [],
                    duration: 5,
                    bgImageBitmap: null,
                    logoImageBitmap: null,
                    sampleRate: 44100,
                    audioChannels: 2,
                    outputMode: 'file',
                }
            }
        } as MessageEvent);

        globalThis.VideoFrame = vi.fn(function VideoFrameMock() {
            return { close: vi.fn() };
        }) as any;

        for (const frameNum of [0, 1, 4]) {
            await (globalThis.self as any).onmessage({
                data: {
                    type: 'RENDER_FRAME',
                    payload: {
                        frameNum,
                        timestamp: frameNum / 2,
                        frequencyData: new Uint8Array(1024),
                    }
                }
            } as MessageEvent);
        }

        expect(mockState.addVideoFrame.mock.calls.map(call => call[1])).toEqual([true, false, true]);
    });

    it('renders frame batches sequentially and reports one batch acknowledgement', async () => {
        await (globalThis.self as any).onmessage({
            data: {
                type: 'INIT',
                payload: {
                    canvas: { getContext: vi.fn(() => ({})) },
                    width: 1280,
                    height: 720,
                    settings: {
                        ...DEFAULT_STATE,
                        videoSettings: {
                            ...DEFAULT_STATE.videoSettings,
                            fps: 2,
                        }
                    },
                    lyrics: [],
                    duration: 5,
                    bgImageBitmap: null,
                    logoImageBitmap: null,
                    sampleRate: 44100,
                    audioChannels: 2,
                    outputMode: 'file',
                }
            }
        } as MessageEvent);

        globalThis.VideoFrame = vi.fn(function VideoFrameMock() {
            return { close: vi.fn() };
        }) as any;

        await (globalThis.self as any).onmessage({
            data: {
                type: 'RENDER_FRAME_BATCH',
                payload: {
                    batchId: 5,
                    frames: [
                        { frameNum: 0, timestamp: 0, frequencyData: new Uint8Array(1024) },
                        { frameNum: 1, timestamp: 0.5, frequencyData: new Uint8Array(1024) },
                        { frameNum: 2, timestamp: 1, frequencyData: new Uint8Array(1024) },
                    ],
                }
            }
        } as MessageEvent);

        expect(mockState.addVideoFrame).toHaveBeenCalledTimes(3);
        expect(mockState.postMessage).toHaveBeenCalledWith({
            type: 'FRAME_BATCH_RENDERED',
            batchId: 5,
            count: 3,
            lastFrameNum: 2,
        });
    });

    it('reports an error instead of hanging when MP4 write acknowledgements stall', async () => {
        vi.useFakeTimers();

        try {
            await (globalThis.self as any).onmessage({
                data: {
                    type: 'INIT',
                    payload: {
                        canvas: { getContext: vi.fn(() => ({})) },
                        width: 1280,
                        height: 720,
                        settings: {
                            ...DEFAULT_STATE,
                            videoSettings: {
                                ...DEFAULT_STATE.videoSettings,
                                fps: 2,
                            }
                        },
                        lyrics: [],
                        duration: 5,
                        bgImageBitmap: null,
                        logoImageBitmap: null,
                        sampleRate: 44100,
                        audioChannels: 2,
                        outputMode: 'file',
                    }
                }
            } as MessageEvent);

            const streamOutput = mockState.start.mock.calls[0][1];
            for (let index = 0; index < 8; index++) {
                streamOutput.onChunk(new Uint8Array([index]), index);
            }

            globalThis.VideoFrame = vi.fn(function VideoFrameMock() {
                return { close: vi.fn() };
            }) as any;

            const renderPromise = (globalThis.self as any).onmessage({
                data: {
                    type: 'RENDER_FRAME_BATCH',
                    payload: {
                        batchId: 9,
                        frames: [
                            { frameNum: 0, timestamp: 0, frequencyData: new Uint8Array(1024) },
                        ],
                    }
                }
            } as MessageEvent);

            await vi.advanceTimersByTimeAsync(30_000);
            await renderPromise;

            expect(mockState.postMessage).toHaveBeenCalledWith({
                type: 'ERROR',
                error: 'Timed out while waiting for MP4 disk writes to finish.'
            });
        } finally {
            vi.useRealTimers();
        }
    });
});
