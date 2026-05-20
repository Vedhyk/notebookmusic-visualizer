import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_STATE } from '../constants';

const mockState = vi.hoisted(() => ({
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
        addVideoFrame = vi.fn();
    }
}));

describe('ExportWorker', () => {
    beforeEach(async () => {
        vi.resetModules();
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
});
