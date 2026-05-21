import { renderHook, act } from '@testing-library/react';
import { expect, it, describe, vi, beforeEach } from 'vitest';
import { useExportService } from './useExportService';
import { DEFAULT_STATE } from '../constants';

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
    const workerInstances: Array<{
        messages: any[],
        transfers: Transferable[][],
        emit: (message: any) => void,
        emitError: (message: string) => void
    }> = [];
    let autoAcknowledgeInit = true;
    let autoAcknowledgeAudio = true;
    let autoAcknowledgeFrames = true;
    let autoAcknowledgeFinish = true;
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
        localStorage.clear();
        workerInstances.length = 0;
        autoAcknowledgeInit = true;
        autoAcknowledgeAudio = true;
        autoAcknowledgeFrames = true;
        autoAcknowledgeFinish = true;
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
                    emit: (message: any) => this.emit(message),
                    emitError: (message: string) => this.onerror?.({ message } as ErrorEvent)
                });
            }

            postMessage = vi.fn((message: any, transfer: Transferable[] = []) => {
                this.messages.push(message);
                this.transfers.push(transfer);
                if (message.type === 'INIT' && autoAcknowledgeInit) {
                    queueMicrotask(() => this.emit({ type: 'INIT_SUCCESS' }));
                } else if (message.type === 'ENCODE_AUDIO' && autoAcknowledgeAudio) {
                    queueMicrotask(() => this.emit({ type: 'AUDIO_ENCODED' }));
                } else if (message.type === 'ENCODE_AUDIO_CHUNK' && autoAcknowledgeAudio) {
                    queueMicrotask(() => this.emit({ type: 'AUDIO_CHUNK_ENCODED', chunkIndex: message.payload.chunkIndex }));
                } else if (message.type === 'RENDER_FRAME' && autoAcknowledgeFrames) {
                    queueMicrotask(() => this.emit({ type: 'FRAME_RENDERED', frameNum: message.payload.frameNum }));
                } else if (message.type === 'RENDER_FRAME_BATCH' && autoAcknowledgeFrames) {
                    queueMicrotask(() => this.emit({
                        type: 'FRAME_BATCH_RENDERED',
                        batchId: message.payload.batchId,
                        count: message.payload.frames.length,
                        lastFrameNum: message.payload.frames.at(-1)?.frameNum ?? -1,
                    }));
                } else if (message.type === 'FINISH' && autoAcknowledgeFinish) {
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
            onerror: ((event: ErrorEvent) => void) | null = null;
            onmessageerror: ((event: MessageEvent) => void) | null = null;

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

    it('persists a diagnostic report after successful offline export', async () => {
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

        const report = JSON.parse(localStorage.getItem('notebookmusic:lastOfflineExportReport') || '{}');
        expect(report).toMatchObject({
            status: 'success',
            fps: 1,
            width: 1920,
            height: 1080,
            totalFrames: 1,
            renderMode: 'offline',
        });
        expect(report.createdAt).toEqual(expect.any(String));
        expect(result.current.lastOfflineExportReport).toMatchObject({
            status: 'success',
            fps: 1,
            totalFrames: 1,
        });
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

    it('transfers export image bitmaps to the worker for ownership cleanup', async () => {
        const bgBitmap = { close: vi.fn() };
        const logoBitmap = { close: vi.fn() };
        (global.createImageBitmap as any)
            .mockResolvedValueOnce(bgBitmap)
            .mockResolvedValueOnce(logoBitmap);
        const { result } = renderHook(() => useExportService({
            ...mockProps,
            bgImage: { width: 100, height: 100 },
            logoImage: { width: 100, height: 100 },
        } as any));

        await act(async () => {
            await result.current.startOfflineRender();
        });

        const initIndex = workerInstances[0].messages.findIndex(message => message.type === 'INIT');
        expect(workerInstances[0].transfers[initIndex]).toEqual(expect.arrayContaining([bgBitmap, logoBitmap]));
    });

    it('closes prepared image bitmaps if the save dialog is cancelled', async () => {
        const bgBitmap = { close: vi.fn() };
        const logoBitmap = { close: vi.fn() };
        (global.createImageBitmap as any)
            .mockResolvedValueOnce(bgBitmap)
            .mockResolvedValueOnce(logoBitmap);
        (window as any).showSaveFilePicker = vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError'));
        const { result } = renderHook(() => useExportService({
            ...mockProps,
            bgImage: { width: 100, height: 100 },
            logoImage: { width: 100, height: 100 },
        } as any));

        await act(async () => {
            await result.current.startOfflineRender();
        });

        expect(bgBitmap.close).toHaveBeenCalledTimes(1);
        expect(logoBitmap.close).toHaveBeenCalledTimes(1);
        expect(workerInstances[0].messages).toHaveLength(0);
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

    it('fails clearly when the export worker does not initialize', async () => {
        vi.useFakeTimers();
        try {
            autoAcknowledgeInit = false;
            const { result } = renderHook(() => useExportService(mockProps as any));

            let renderPromise: Promise<void>;
            await act(async () => {
                renderPromise = result.current.startOfflineRender();
                await vi.advanceTimersByTimeAsync(30_000);
                await renderPromise!;
            });

            const report = JSON.parse(localStorage.getItem('notebookmusic:lastOfflineExportReport') || '{}');
            expect(report).toMatchObject({
                status: 'error',
                error: 'Error: Export worker did not initialize in time.',
            });
            expect(window.alert).toHaveBeenCalledWith('Offline rendering failed: Error: Export worker did not initialize in time.');
        } finally {
            vi.useRealTimers();
        }
    });

    it('fails clearly when the export worker stalls during audio encoding', async () => {
        vi.useFakeTimers();
        try {
            autoAcknowledgeAudio = false;
            const { result } = renderHook(() => useExportService(mockProps as any));

            let renderPromise: Promise<void>;
            await act(async () => {
                renderPromise = result.current.startOfflineRender();
                await vi.advanceTimersByTimeAsync(30_000);
                await renderPromise!;
            });

            const report = JSON.parse(localStorage.getItem('notebookmusic:lastOfflineExportReport') || '{}');
            expect(report).toMatchObject({
                status: 'error',
                error: 'Error: Export worker did not encode audio chunk in time.',
            });
            expect(window.alert).toHaveBeenCalledWith('Offline rendering failed: Error: Export worker did not encode audio chunk in time.');
        } finally {
            vi.useRealTimers();
        }
    });

    it('fails clearly when the export worker stalls during finalization', async () => {
        vi.useFakeTimers();
        try {
            autoAcknowledgeFinish = false;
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
                    expect(workerInstances[0]?.messages.some(message => message.type === 'FINISH')).toBe(true);
                });
                await vi.advanceTimersByTimeAsync(30_000);
                await renderPromise!;
            });

            const report = JSON.parse(localStorage.getItem('notebookmusic:lastOfflineExportReport') || '{}');
            expect(report).toMatchObject({
                status: 'error',
                error: 'Error: Export worker did not finalize in time.',
            });
            expect(window.alert).toHaveBeenCalledWith('Offline rendering failed: Error: Export worker did not finalize in time.');
        } finally {
            vi.useRealTimers();
        }
    });

    it('fails clearly when the export worker crashes mid-render', async () => {
        vi.useFakeTimers();
        try {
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
                    const frameMessages = workerInstances[0]?.messages.filter(message => message.type === 'RENDER_FRAME_BATCH') || [];
                    expect(frameMessages).toHaveLength(1);
                });
                workerInstances[0].emitError('worker crashed');
                await vi.advanceTimersByTimeAsync(30_000);
                await renderPromise!;
            });

            const report = JSON.parse(localStorage.getItem('notebookmusic:lastOfflineExportReport') || '{}');
            expect(report).toMatchObject({
                status: 'error',
                error: 'Error: Export worker crashed: worker crashed',
            });
            expect(window.alert).toHaveBeenCalledWith('Offline rendering failed: Error: Export worker crashed: worker crashed');
        } finally {
            vi.useRealTimers();
        }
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
                const frameMessages = workerInstances[0]?.messages.filter(message => message.type === 'RENDER_FRAME_BATCH') || [];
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
            workerInstances[0].emit({ type: 'FRAME_BATCH_RENDERED', batchId: 0, count: 1, lastFrameNum: 0 });
        });

        await act(async () => {
            await renderPromise!;
        });

        expect(fileStreamMock.close).toHaveBeenCalledTimes(1);
        const report = JSON.parse(localStorage.getItem('notebookmusic:lastOfflineExportReport') || '{}');
        expect(report).toMatchObject({
            status: 'success',
            bytesWritten: 4,
            validation: 'basic-pass',
        });
    });

    it('marks the export as structurally validated when streamed MP4 boxes are observed', async () => {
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
                const frameMessages = workerInstances[0]?.messages.filter(message => message.type === 'RENDER_FRAME_BATCH') || [];
                expect(frameMessages).toHaveLength(1);
            });
        });

        const makeBox = (type: string) => {
            const box = new Uint8Array(8);
            box[3] = 8;
            box[4] = type.charCodeAt(0);
            box[5] = type.charCodeAt(1);
            box[6] = type.charCodeAt(2);
            box[7] = type.charCodeAt(3);
            return box;
        };

        act(() => {
            workerInstances[0].emit({ type: 'MP4_CHUNK', id: 11, data: makeBox('ftyp'), position: 0 });
            workerInstances[0].emit({ type: 'MP4_CHUNK', id: 12, data: makeBox('mdat'), position: 8 });
            workerInstances[0].emit({ type: 'MP4_CHUNK', id: 13, data: makeBox('moov'), position: 16 });
        });

        await vi.waitFor(() => {
            expect(workerInstances[0].messages).toContainEqual({ type: 'MP4_CHUNK_ACK', payload: { id: 13 } });
        });

        act(() => {
            workerInstances[0].emit({ type: 'FRAME_BATCH_RENDERED', batchId: 0, count: 1, lastFrameNum: 0 });
        });

        await act(async () => {
            await renderPromise!;
        });

        const report = JSON.parse(localStorage.getItem('notebookmusic:lastOfflineExportReport') || '{}');
        expect(report).toMatchObject({
            status: 'success',
            bytesWritten: 24,
            validation: 'mp4-structure-pass',
            mp4Boxes: ['ftyp', 'mdat', 'moov'],
        });
    });

    it('prevents starting a second offline export while one is active', async () => {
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
                const frameMessages = workerInstances[0]?.messages.filter(message => message.type === 'RENDER_FRAME_BATCH') || [];
                expect(frameMessages).toHaveLength(1);
            });
        });

        await act(async () => {
            await result.current.startOfflineRender();
        });

        expect(workerInstances).toHaveLength(1);
        expect(window.alert).toHaveBeenCalledWith('Offline rendering is already in progress.');

        act(() => {
            result.current.cancelOfflineRender();
        });
    });

    it('persists a diagnostic report when an MP4 chunk write fails', async () => {
        autoAcknowledgeFrames = false;
        fileStreamMock.write = vi.fn().mockRejectedValue(new Error('disk write failed')) as any;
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
            result.current.startOfflineRender();
            await vi.waitFor(() => {
                const frameMessages = workerInstances[0]?.messages.filter(message => message.type === 'RENDER_FRAME_BATCH') || [];
                expect(frameMessages).toHaveLength(1);
            });
        });

        await act(async () => {
            workerInstances[0].emit({ type: 'MP4_CHUNK', id: 21, data: new Uint8Array([1, 2, 3, 4]), position: 0 });
            await vi.waitFor(() => {
                expect(window.alert).toHaveBeenCalledWith('Export Error: Failed to write MP4 data to disk.');
            });
        });

        const report = JSON.parse(localStorage.getItem('notebookmusic:lastOfflineExportReport') || '{}');
        expect(report).toMatchObject({
            status: 'error',
            fps: 1,
            width: 1920,
            height: 1080,
            bytesWritten: 0,
            validation: 'not-run',
            error: 'Error: disk write failed',
        });
    });

    it('completes gracefully even when the underlying file stream close fails', async () => {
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

        // The bridge swallows the close error, so the export reports success
        const report = JSON.parse(localStorage.getItem('notebookmusic:lastOfflineExportReport') || '{}');
        expect(report).toMatchObject({ status: 'success' });
        expect(window.alert).toHaveBeenCalledWith('Video saved successfully! ✅');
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

    it('queues frames in bounded batches during offline render', async () => {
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
        const frameMessages = workerInstances[0].messages.filter(message => message.type === 'RENDER_FRAME_BATCH');
        expect(frameMessages).toHaveLength(1);
        expect(frameMessages[0].payload.frames.map((frame: any) => frame.frameNum)).toEqual([0, 1, 2, 3]);
    });

    it('waits for each offline frame batch before queuing the next one', async () => {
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
                const frameMessages = workerInstances[0]?.messages.filter(message => message.type === 'RENDER_FRAME_BATCH') || [];
                expect(frameMessages).toHaveLength(1);
            });
        });

        expect(workerInstances[0].messages.filter(message => message.type === 'FINISH')).toHaveLength(0);

        act(() => {
            workerInstances[0].emit({ type: 'FRAME_BATCH_RENDERED', batchId: 0, count: 4, lastFrameNum: 3 });
        });

        await act(async () => {
            await renderPromise!;
        });

        expect(workerInstances[0].messages.filter(message => message.type === 'RENDER_FRAME_BATCH')).toHaveLength(1);
        expect(workerInstances[0].messages.filter(message => message.type === 'FINISH')).toHaveLength(1);
    });

    it('keeps a bounded adaptive queue of frame batches in flight', async () => {
        autoAcknowledgeFrames = false;
        const sampleRate = 10;
        const duration = 12;
        const length = sampleRate * duration;
        const channelData = [
            new Float32Array(length),
            new Float32Array(length),
        ];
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
            audioBuffer: {
                duration,
                length,
                sampleRate,
                numberOfChannels: 2,
                getChannelData: vi.fn((channel: number) => channelData[channel])
            },
            durationRef: { current: duration },
        } as any));

        let renderPromise: Promise<void>;
        await act(async () => {
            renderPromise = result.current.startOfflineRender();
            await vi.waitFor(() => {
                const frameMessages = workerInstances[0]?.messages.filter(message => message.type === 'RENDER_FRAME_BATCH') || [];
                expect(frameMessages).toHaveLength(2);
            });
        });

        expect(workerInstances[0].messages.filter(message => message.type === 'RENDER_FRAME_BATCH')).toHaveLength(2);

        act(() => {
            workerInstances[0].emit({ type: 'FRAME_BATCH_RENDERED', batchId: 0, count: 4, lastFrameNum: 3 });
        });

        await vi.waitFor(() => {
            expect(workerInstances[0].messages.filter(message => message.type === 'RENDER_FRAME_BATCH')).toHaveLength(3);
        });

        act(() => {
            workerInstances[0].emit({ type: 'FRAME_BATCH_RENDERED', batchId: 1, count: 4, lastFrameNum: 7 });
            workerInstances[0].emit({ type: 'FRAME_BATCH_RENDERED', batchId: 2, count: 4, lastFrameNum: 11 });
        });

        await act(async () => {
            await renderPromise!;
        });

        expect(workerInstances[0].messages.filter(message => message.type === 'FINISH')).toHaveLength(1);
    });

    it('sends frame timestamps only so audio analysis stays inside the export worker', async () => {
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
                const frameMessages = workerInstances[0]?.messages.filter(message => message.type === 'RENDER_FRAME_BATCH') || [];
                expect(frameMessages).toHaveLength(1);
            });
        });

        const frameBatch = workerInstances[0].messages.find(message => message.type === 'RENDER_FRAME_BATCH');
        expect(frameBatch.payload.frames).toEqual([
            { frameNum: 0, timestamp: 0 },
            { frameNum: 1, timestamp: 0.25 },
            { frameNum: 2, timestamp: 0.5 },
            { frameNum: 3, timestamp: 0.75 },
        ]);
        expect(workerInstances[0].transfers[workerInstances[0].messages.indexOf(frameBatch)]).toHaveLength(0);

        act(() => {
            result.current.cancelOfflineRender();
        });
    });

    it('persists a cancelled-timeout report when the worker does not acknowledge cancellation', async () => {
        vi.useFakeTimers();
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
                const frameMessages = workerInstances[0]?.messages.filter(message => message.type === 'RENDER_FRAME_BATCH') || [];
                expect(frameMessages).toHaveLength(1);
            });
        });

        act(() => {
            result.current.cancelOfflineRender();
            vi.advanceTimersByTime(1000);
        });

        const report = JSON.parse(localStorage.getItem('notebookmusic:lastOfflineExportReport') || '{}');
        expect(report).toMatchObject({
            status: 'cancelled-timeout',
            fps: 4,
            width: 1920,
            height: 1080,
            totalFrames: 4,
        });

        vi.useRealTimers();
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
