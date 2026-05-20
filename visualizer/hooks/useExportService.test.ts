import { renderHook, act } from '@testing-library/react';
import { expect, it, describe, vi, beforeEach } from 'vitest';
import { useExportService } from './useExportService';
import { DEFAULT_STATE } from '../constants';

const frameRendererInstances = vi.hoisted(() => [] as Array<{ getFrequencyDataForTime: ReturnType<typeof vi.fn> }>);

// Mock FrameRenderer
vi.mock('../lib/FrameRenderer', () => ({
    FrameRenderer: class {
        setAudioBuffer = vi.fn();
        getFrequencyDataForTime = vi.fn().mockResolvedValue(new Uint8Array(1024));

        constructor() {
            frameRendererInstances.push(this as any);
        }
    }
}));

// Mock FFmpeg
vi.mock('@ffmpeg/ffmpeg', () => ({
    FFmpeg: class {
        on = vi.fn();
        load = vi.fn().mockResolvedValue(true);
        writeFile = vi.fn().mockResolvedValue(true);
        exec = vi.fn().mockResolvedValue(0);
        readFile = vi.fn().mockResolvedValue(new Uint8Array());
    }
}));

// Mock createImageBitmap
global.createImageBitmap = vi.fn().mockResolvedValue({
    width: 100,
    height: 100,
    close: vi.fn(),
} as any);

describe('useExportService', () => {
    const workerInstances: Array<{ messages: any[], transfers: Transferable[][], emit: (message: any) => void }> = [];
    let autoAcknowledgeFrames = true;
    let fileStreamMock: FileSystemWritableFileStream;

    const mockProps = {
        settings: DEFAULT_STATE,
        setSettings: vi.fn(),
        canvasRef: { current: { width: 1920, height: 1080, captureStream: vi.fn(() => new MediaStream()) } },
        destStream: new MediaStream(),
        audioCtx: { createBufferSource: vi.fn(), decodeAudioData: vi.fn(), suspend: vi.fn(), resume: vi.fn() } as any, // Simplified mock
        audioBuffer: {
            duration: 1,
            sampleRate: 44100,
            numberOfChannels: 2,
            getChannelData: vi.fn(() => new Float32Array(1024))
        },
        seek: vi.fn(),
        isPlaying: false,
        togglePlay: vi.fn(),
        suspend: vi.fn().mockResolvedValue(undefined),
        resume: vi.fn().mockResolvedValue(undefined),
        loadAudioFile: vi.fn(),
        handleLrcLoad: vi.fn(),
        setLyrics: vi.fn(),
        currentTimeRef: { current: 0 },
        durationRef: { current: 1 },
        bgImage: null,
        logoImage: null,
        lyrics: []
    };


    beforeEach(() => {
        vi.clearAllMocks();
        workerInstances.length = 0;
        frameRendererInstances.length = 0;
        autoAcknowledgeFrames = true;
        fileStreamMock = {
            write: vi.fn().mockResolvedValue(undefined),
            close: vi.fn().mockResolvedValue(undefined),
            abort: vi.fn().mockResolvedValue(undefined),
        } as unknown as FileSystemWritableFileStream;
        (window as any).showSaveFilePicker = vi.fn().mockResolvedValue({
            createWritable: vi.fn().mockResolvedValue(fileStreamMock),
        });
        class ResponsiveWorkerMock {
            onmessage: ((event: MessageEvent) => void) | null = null;
            messages: any[] = [];
            transfers: Transferable[][] = [];
            private listeners: Array<(event: MessageEvent) => void> = [];

            constructor() {
                workerInstances.push({
                    messages: this.messages,
                    transfers: this.transfers,
                    emit: (message: any) => this.emit(message)
                });
            }

            postMessage = vi.fn((message: any, transfer: Transferable[] = []) => {
                this.messages.push(message);
                this.transfers.push(transfer);
                if (message.type === 'INIT') {
                    queueMicrotask(() => this.emit({ type: 'INIT_SUCCESS' }));
                } else if (message.type === 'ENCODE_AUDIO') {
                    queueMicrotask(() => this.emit({ type: 'AUDIO_ENCODED' }));
                } else if (message.type === 'ENCODE_AUDIO_CHUNK') {
                    queueMicrotask(() => this.emit({ type: 'AUDIO_CHUNK_ENCODED', chunkIndex: message.payload.chunkIndex }));
                } else if (message.type === 'RENDER_FRAME' && autoAcknowledgeFrames) {
                    queueMicrotask(() => this.emit({ type: 'FRAME_RENDERED', frameNum: message.payload.frameNum }));
                } else if (message.type === 'FINISH') {
                    queueMicrotask(() => this.emit({ type: 'DONE', buffer: new ArrayBuffer(0) }));
                }
            });

            addEventListener = vi.fn((_type: string, listener: (event: MessageEvent) => void) => {
                this.listeners.push(listener);
            });

            removeEventListener = vi.fn((_type: string, listener: (event: MessageEvent) => void) => {
                this.listeners = this.listeners.filter(existing => existing !== listener);
            });

            terminate = vi.fn();

            private emit(message: any) {
                const event = { data: message } as MessageEvent;
                for (const listener of this.listeners) listener(event);
                this.onmessage?.(event);
            }
        }
        global.Worker = ResponsiveWorkerMock as any;
    });

    it('should initialize with default states', () => {
        const { result } = renderHook(() => useExportService(mockProps as any));
        expect(result.current.isRendering).toBe(false);
        expect(result.current.isConverting).toBe(false);
        expect(result.current.renderProgress).toBe(0);
    });

    it('should start and cancel rendering (real-time)', async () => {
        const { result } = renderHook(() => useExportService(mockProps as any));

        await act(async () => {
            await result.current.startRender();
        });

        expect(result.current.isRendering).toBe(true);

        act(() => {
            result.current.cancelRender();
        });

        expect(result.current.isRendering).toBe(false);
    });

    it('should handle offline render flow (simplified)', async () => {
        // This test is complex due to Workers and Promises within the hook.
        // We test that it initiates the worker pipeline.
        const { result } = renderHook(() => useExportService(mockProps as any));

        await act(async () => {
            await result.current.startOfflineRender();
        });

        expect(workerInstances).toHaveLength(1);
        expect(workerInstances[0].messages.some(message => message.type === 'INIT')).toBe(true);
    });

    it('keeps the selected file stream on the main thread during offline initialization', async () => {
        const { result } = renderHook(() => useExportService(mockProps as any));

        await act(async () => {
            await result.current.startOfflineRender();
        });

        const initIndex = workerInstances[0].messages.findIndex(message => message.type === 'INIT');
        expect(initIndex).toBeGreaterThanOrEqual(0);
        expect(workerInstances[0].messages[initIndex].payload.outputMode).toBe('file');
        expect(workerInstances[0].messages[initIndex].payload.fileStream).toBeUndefined();
        expect(workerInstances[0].transfers[initIndex]).not.toContain(fileStreamMock);
    });

    it('does not transfer FileSystemWritableFileStream to the export worker', async () => {
        const { result } = renderHook(() => useExportService(mockProps as any));

        await act(async () => {
            await result.current.startOfflineRender();
        });

        const initIndex = workerInstances[0].messages.findIndex(message => message.type === 'INIT');
        expect(initIndex).toBeGreaterThanOrEqual(0);
        expect(workerInstances[0].messages[initIndex].payload.fileStream).toBeUndefined();
        expect(workerInstances[0].transfers[initIndex]).not.toContain(fileStreamMock);
    });

    it('stops before creating a worker when direct MP4 saving is unavailable', async () => {
        delete (window as any).showSaveFilePicker;
        const { result } = renderHook(() => useExportService(mockProps as any));

        await act(async () => {
            await result.current.startOfflineRender();
        });

        expect(workerInstances).toHaveLength(0);
        expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('Direct MP4 saving is not available'));
    });

    it('writes worker MP4 chunks to the selected file stream and acknowledges them', async () => {
        autoAcknowledgeFrames = false;
        const settings = {
            ...DEFAULT_STATE,
            videoSettings: {
                ...DEFAULT_STATE.videoSettings,
                fps: 1,
                renderMode: 'offline' as const,
            }
        };
        const { result } = renderHook(() => useExportService({ ...mockProps, settings } as any));

        let renderPromise: Promise<void>;
        await act(async () => {
            renderPromise = result.current.startOfflineRender();
            await vi.waitFor(() => {
                const frameMessages = workerInstances[0]?.messages.filter(message => message.type === 'RENDER_FRAME') || [];
                expect(frameMessages).toHaveLength(1);
            });
        });

        const chunk = new Uint8Array([1, 2, 3, 4]);
        act(() => {
            workerInstances[0].emit({ type: 'MP4_CHUNK', id: 7, data: chunk, position: 4096 });
        });

        await vi.waitFor(() => {
            expect(fileStreamMock.write).toHaveBeenCalledWith({ type: 'write', data: chunk, position: 4096 });
            expect(workerInstances[0].messages).toContainEqual({ type: 'MP4_CHUNK_ACK', payload: { id: 7 } });
        });

        act(() => {
            workerInstances[0].emit({ type: 'FRAME_RENDERED', frameNum: 0 });
        });

        await act(async () => {
            await renderPromise!;
        });

        expect(fileStreamMock.close).toHaveBeenCalledTimes(1);
    });

    it('aborts the selected file if final MP4 close fails', async () => {
        fileStreamMock.close = vi.fn().mockRejectedValue(new Error('disk full')) as any;
        const settings = {
            ...DEFAULT_STATE,
            videoSettings: {
                ...DEFAULT_STATE.videoSettings,
                fps: 1,
                renderMode: 'offline' as const,
            }
        };
        const { result } = renderHook(() => useExportService({ ...mockProps, settings } as any));

        await act(async () => {
            await result.current.startOfflineRender();
        });

        expect(fileStreamMock.abort).toHaveBeenCalledTimes(1);
        expect(window.alert).toHaveBeenCalledWith('Export Error: Failed to finalize the MP4 file on disk.');
    });

    it('transfers copied audio channel buffers to the worker without cloning them', async () => {
        const { result } = renderHook(() => useExportService(mockProps as any));

        await act(async () => {
            await result.current.startOfflineRender();
        });

        const audioIndex = workerInstances[0].messages.findIndex(message => message.type === 'ENCODE_AUDIO_CHUNK');
        const audioMessage = workerInstances[0].messages[audioIndex];

        expect(audioIndex).toBeGreaterThanOrEqual(0);
        expect(workerInstances[0].transfers[audioIndex]).toHaveLength(2);
        expect(workerInstances[0].transfers[audioIndex][0]).toBe(audioMessage.payload.audioData[0].buffer);
        expect(workerInstances[0].transfers[audioIndex][1]).toBe(audioMessage.payload.audioData[1].buffer);
    });

    it('streams long audio to the worker in bounded chunks', async () => {
        const sampleRate = 44100;
        const duration = 25;
        const length = sampleRate * duration;
        const channelData = [
            new Float32Array(length),
            new Float32Array(length),
        ];
        const longAudioBuffer = {
            duration,
            length,
            sampleRate,
            numberOfChannels: 2,
            getChannelData: vi.fn((channel: number) => channelData[channel])
        };
        const settings = {
            ...DEFAULT_STATE,
            videoSettings: {
                ...DEFAULT_STATE.videoSettings,
                fps: 1,
                renderMode: 'offline' as const,
            }
        };
        const { result } = renderHook(() => useExportService({
            ...mockProps,
            settings,
            audioBuffer: longAudioBuffer,
            durationRef: { current: duration },
        } as any));

        await act(async () => {
            await result.current.startOfflineRender();
        });

        const legacyAudioMessages = workerInstances[0].messages.filter(message => message.type === 'ENCODE_AUDIO');
        const chunkMessages = workerInstances[0].messages.filter(message => message.type === 'ENCODE_AUDIO_CHUNK');

        expect(legacyAudioMessages).toHaveLength(0);
        expect(chunkMessages).toHaveLength(3);
        expect(chunkMessages.map(message => message.payload.startTime)).toEqual([0, 10, 20]);
        expect(chunkMessages.map(message => message.payload.chunkIndex)).toEqual([0, 1, 2]);
        expect(chunkMessages[0].payload.audioData[0]).toHaveLength(sampleRate * 10);
        expect(chunkMessages[1].payload.audioData[0]).toHaveLength(sampleRate * 10);
        expect(chunkMessages[2].payload.audioData[0]).toHaveLength(sampleRate * 5);

        for (const message of chunkMessages) {
            const messageIndex = workerInstances[0].messages.indexOf(message);
            expect(workerInstances[0].transfers[messageIndex]).toEqual([
                message.payload.audioData[0].buffer,
                message.payload.audioData[1].buffer,
            ]);
        }
    });

    it('queues each frame during offline render', async () => {
        const settings = {
            ...DEFAULT_STATE,
            videoSettings: {
                ...DEFAULT_STATE.videoSettings,
                fps: 4,
                renderMode: 'offline' as const,
            }
        };
        const { result } = renderHook(() => useExportService({ ...mockProps, settings } as any));

        await act(async () => {
            await result.current.startOfflineRender();
        });

        expect(workerInstances).toHaveLength(1);
        const frameMessages = workerInstances[0].messages.filter(message => message.type === 'RENDER_FRAME');
        expect(frameMessages).toHaveLength(4);
        expect(frameMessages.map(message => message.payload.frameNum)).toEqual([0, 1, 2, 3]);
    });

    it('waits for each offline frame before queuing the next one', async () => {
        autoAcknowledgeFrames = false;
        const settings = {
            ...DEFAULT_STATE,
            videoSettings: {
                ...DEFAULT_STATE.videoSettings,
                fps: 4,
                renderMode: 'offline' as const,
            }
        };
        const { result } = renderHook(() => useExportService({ ...mockProps, settings } as any));

        let renderPromise: Promise<void>;
        await act(async () => {
            renderPromise = result.current.startOfflineRender();
            await vi.waitFor(() => {
                const frameMessages = workerInstances[0]?.messages.filter(message => message.type === 'RENDER_FRAME') || [];
                expect(frameMessages).toHaveLength(1);
            });
        });

        expect(workerInstances[0].messages.filter(message => message.type === 'FINISH')).toHaveLength(0);

        act(() => {
            workerInstances[0].emit({ type: 'FRAME_RENDERED', frameNum: 0 });
        });

        await vi.waitFor(() => {
            const frameMessages = workerInstances[0].messages.filter(message => message.type === 'RENDER_FRAME');
            expect(frameMessages).toHaveLength(2);
        });

        act(() => {
            workerInstances[0].emit({ type: 'FRAME_RENDERED', frameNum: 1 });
        });

        await vi.waitFor(() => {
            const frameMessages = workerInstances[0].messages.filter(message => message.type === 'RENDER_FRAME');
            expect(frameMessages).toHaveLength(3);
        });

        act(() => {
            workerInstances[0].emit({ type: 'FRAME_RENDERED', frameNum: 2 });
        });

        await vi.waitFor(() => {
            const frameMessages = workerInstances[0].messages.filter(message => message.type === 'RENDER_FRAME');
            expect(frameMessages).toHaveLength(4);
        });

        act(() => {
            workerInstances[0].emit({ type: 'FRAME_RENDERED', frameNum: 3 });
        });

        await act(async () => {
            await renderPromise!;
        });

        expect(workerInstances[0].messages.filter(message => message.type === 'RENDER_FRAME')).toHaveLength(4);
        expect(workerInstances[0].messages.filter(message => message.type === 'FINISH')).toHaveLength(1);
    });

    it('prepares the next frame audio analysis while the worker renders the current frame', async () => {
        autoAcknowledgeFrames = false;
        const settings = {
            ...DEFAULT_STATE,
            videoSettings: {
                ...DEFAULT_STATE.videoSettings,
                fps: 4,
                renderMode: 'offline' as const,
            }
        };
        const { result } = renderHook(() => useExportService({ ...mockProps, settings } as any));

        await act(async () => {
            result.current.startOfflineRender();
            await vi.waitFor(() => {
                const frameMessages = workerInstances[0]?.messages.filter(message => message.type === 'RENDER_FRAME') || [];
                expect(frameMessages).toHaveLength(1);
            });
        });

        expect(frameRendererInstances[0].getFrequencyDataForTime).toHaveBeenCalledTimes(2);
        expect(frameRendererInstances[0].getFrequencyDataForTime).toHaveBeenNthCalledWith(1, 0);
        expect(frameRendererInstances[0].getFrequencyDataForTime).toHaveBeenNthCalledWith(2, 0.25);

        act(() => {
            result.current.cancelOfflineRender();
        });
    });

    it('should handle preview download', () => {
        const { result } = renderHook(() => useExportService(mockProps as any));
        const clickMock = vi.fn();

        // Mock document.createElement('a')
        const originalCreateElement = document.createElement;
        document.createElement = vi.fn().mockImplementation((tagName) => {
            if (tagName === 'a') {
                return { click: clickMock, href: '', download: '' };
            }
            return originalCreateElement.call(document, tagName);
        });

        act(() => {
            if (result.current) {
                result.current.downloadPreview();
            }
        });
        expect(clickMock).not.toHaveBeenCalled();

        document.createElement = originalCreateElement;
    });
});
