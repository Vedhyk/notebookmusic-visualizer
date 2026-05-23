import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { analyzeTrackOnServer } from './lib/services/trackAnalysis';
import { remasterTrackOnServer } from './lib/services/remasterTrack';

vi.mock('@ffmpeg/ffmpeg', () => ({
    FFmpeg: class {
        on = vi.fn();
        load = vi.fn().mockResolvedValue(true);
        writeFile = vi.fn().mockResolvedValue(true);
        exec = vi.fn().mockResolvedValue(0);
        readFile = vi.fn().mockResolvedValue(new Uint8Array());
    }
}));

vi.mock('@ffmpeg/util', () => ({
    fetchFile: vi.fn().mockResolvedValue(new Uint8Array()),
    toBlobURL: vi.fn().mockResolvedValue('blob:ffmpeg-url'),
}));

vi.mock('./lib/services/trackAnalysis', () => ({
    analyzeTrackOnServer: vi.fn().mockResolvedValue({
        analysisVersion: 'test',
        modelVersion: 'test',
        processingTimestamp: '2026-05-21T00:00:00.000Z',
        warnings: [],
    }),
}));

vi.mock('./lib/services/remasterTrack', () => ({
    ServerRemasterError: class ServerRemasterError extends Error {
        status: number;
        code?: string;

        constructor(message: string, status: number, code?: string) {
            super(message);
            this.status = status;
            this.code = code;
        }
    },
    remasterTrackOnServer: vi.fn().mockResolvedValue({
        blob: new Blob(['wav'], { type: 'audio/wav' }),
        fileName: 'qa-tone.remastered-24bit.wav',
        mimeType: 'audio/wav',
        sampleRate: 48000,
        bitDepth: 24,
        engine: 'server-pcm-wav-v1.1',
        targetIntegratedLufs: -12,
        outputIntegratedLufs: -12.1,
        outputTruePeakDbfs: -1,
        deltaIntegratedLufs: 1.2,
        deltaRmsDb: 1.4,
        limiterGainReductionDb: 0.5,
        materialChange: 'clear',
        releaseReadiness: 'ready',
        algorithmEngine: 'AI Mastering Architect v2',
        algorithmIntent: 'vocal_polish',
        algorithmConfidence: 0.72,
    }),
}));

vi.mock('./components/VisualizerCanvas', () => ({
    VisualizerCanvas: ({ onCanvasReady }: { onCanvasReady: (canvas: HTMLCanvasElement) => void }) => {
        React.useEffect(() => {
            onCanvasReady({
                width: 1920,
                height: 1080,
                getContext: vi.fn(() => ({})),
            } as unknown as HTMLCanvasElement);
        }, [onCanvasReady]);

        return <div data-testid="visualizer-canvas" />;
    }
}));

const createShortAudioBuffer = (): AudioBuffer => {
    const sampleRate = 44100;
    const duration = 0.1;
    const length = Math.floor(sampleRate * duration);
    const channel = new Float32Array(length);

    for (let i = 0; i < length; i++) {
        channel[i] = Math.sin((Math.PI * 2 * 220 * i) / sampleRate) * 0.5;
    }

    return {
        duration,
        length,
        numberOfChannels: 1,
        sampleRate,
        getChannelData: vi.fn(() => channel),
    } as unknown as AudioBuffer;
};

const installShortAudioContext = () => {
    class ShortAudioContextMock {
        state = 'running';
        currentTime = 0;
        destination = {};

        createAnalyser() {
            return {
                fftSize: 2048,
                smoothingTimeConstant: 0.8,
                frequencyBinCount: 1024,
                connect: vi.fn(),
                disconnect: vi.fn(),
                getByteFrequencyData: vi.fn(),
            };
        }

        createGain() {
            return {
                gain: { value: 1, setValueAtTime: vi.fn() },
                connect: vi.fn(),
                disconnect: vi.fn(),
            };
        }

        createMediaStreamDestination() {
            return {
                stream: new MediaStream(),
                connect: vi.fn(),
                disconnect: vi.fn(),
            };
        }

        createBufferSource() {
            return {
                buffer: null,
                connect: vi.fn(),
                disconnect: vi.fn(),
                start: vi.fn(),
                stop: vi.fn(),
                onended: null,
            };
        }

        decodeAudioData() {
            return Promise.resolve(createShortAudioBuffer());
        }

        resume() {
            this.state = 'running';
            return Promise.resolve();
        }

        suspend() {
            this.state = 'suspended';
            return Promise.resolve();
        }
    }

    global.AudioContext = ShortAudioContextMock as any;
    (global as any).webkitAudioContext = ShortAudioContextMock as any;
};

const installAudioContextWithDuration = (duration: number) => {
    class TimedAudioContextMock {
        state = 'running';
        currentTime = 0;
        destination = {};

        createAnalyser() {
            return {
                fftSize: 2048,
                smoothingTimeConstant: 0.8,
                frequencyBinCount: 1024,
                connect: vi.fn(),
                disconnect: vi.fn(),
                getByteFrequencyData: vi.fn(),
            };
        }

        createGain() {
            return {
                gain: { value: 1, setValueAtTime: vi.fn() },
                connect: vi.fn(),
                disconnect: vi.fn(),
            };
        }

        createMediaStreamDestination() {
            return {
                stream: new MediaStream(),
                connect: vi.fn(),
                disconnect: vi.fn(),
            };
        }

        createBufferSource() {
            return {
                buffer: null,
                connect: vi.fn(),
                disconnect: vi.fn(),
                start: vi.fn(),
                stop: vi.fn(),
                onended: null,
            };
        }

        decodeAudioData() {
            return Promise.resolve({
                ...createShortAudioBuffer(),
                duration,
            });
        }

        resume() {
            this.state = 'running';
            return Promise.resolve();
        }

        suspend() {
            this.state = 'suspended';
            return Promise.resolve();
        }
    }

    global.AudioContext = TimedAudioContextMock as any;
    (global as any).webkitAudioContext = TimedAudioContextMock as any;
};

describe('App export flow', () => {
    const workerInstances: Array<{ messages: any[], transfers: Transferable[][] }> = [];
    let fileStreamMock: FileSystemWritableFileStream;

    beforeEach(() => {
        vi.clearAllMocks();
        window.localStorage.clear();
        installShortAudioContext();
        workerInstances.length = 0;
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
                workerInstances.push({ messages: this.messages, transfers: this.transfers });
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
                } else if (message.type === 'RENDER_FRAME') {
                    queueMicrotask(() => this.emit({ type: 'FRAME_RENDERED', frameNum: message.payload.frameNum }));
                } else if (message.type === 'RENDER_FRAME_BATCH') {
                    queueMicrotask(() => this.emit({
                        type: 'FRAME_BATCH_RENDERED',
                        batchId: message.payload.batchId,
                        count: message.payload.frames.length,
                        lastFrameNum: message.payload.frames.at(-1)?.frameNum ?? -1,
                    }));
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

    it('loads an audio file and starts offline export frames from the UI', async () => {
        const { container } = render(<App />);
        const fileInput = container.querySelector('#f-playlist') as HTMLInputElement;
        const audioFile = new File([new Uint8Array([1, 2, 3, 4])], 'qa-tone.wav', { type: 'audio/wav' });

        fireEvent.change(fileInput, { target: { files: [audioFile] } });

        await screen.findByText('qa-tone');
        fireEvent.click(screen.getByText('qa-tone'));

        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Export MP4/i })).toBeEnabled();
        });

        expect(screen.queryByRole('button', { name: 'Fast Render' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Export MP4/i }));

        await waitFor(() => {
            expect(workerInstances.length).toBe(1);
            expect(workerInstances[0].messages.some(message => message.type === 'FINISH')).toBe(true);
        });

        const frameMessages = workerInstances[0].messages.filter(message => message.type === 'RENDER_FRAME_BATCH');
        expect(frameMessages.length).toBeGreaterThan(0);
        expect(frameMessages[0].payload.frames.length).toBeGreaterThan(0);
        const initIndex = workerInstances[0].messages.findIndex(message => message.type === 'INIT');
        expect(workerInstances[0].messages[initIndex].payload.outputMode).toBe('file');
        expect(workerInstances[0].messages[initIndex].payload.fileStream).toBeUndefined();
        expect(workerInstances[0].transfers[initIndex]).not.toContain(fileStreamMock);
    }, 10000);

    it('shows the last offline export report after a completed export', async () => {
        const { container } = render(<App />);
        const fileInput = container.querySelector('#f-playlist') as HTMLInputElement;
        const audioFile = new File([new Uint8Array([1, 2, 3, 4])], 'qa-tone.wav', { type: 'audio/wav' });

        fireEvent.change(fileInput, { target: { files: [audioFile] } });

        await screen.findByText('qa-tone');
        fireEvent.click(screen.getByText('qa-tone'));

        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Export MP4/i })).toBeEnabled();
        });

        fireEvent.click(screen.getByRole('button', { name: /Export MP4/i }));

        expect(await screen.findByText('Last Export')).toBeInTheDocument();
        expect(screen.getByText('success')).toBeInTheDocument();
        expect(screen.getByText('1920x1080 at 30 fps')).toBeInTheDocument();
        expect(screen.getByText('Validation')).toBeInTheDocument();
        expect(screen.getByText('not-run')).toBeInTheDocument();
    });

    it('shows export health estimates in the render panel', async () => {
        render(<App />);

        fireEvent.click(screen.getByText('Render Video'));

        expect(await screen.findByText('Export Health')).toBeInTheDocument();
        expect(screen.getByText('Preflight')).toBeInTheDocument();
        expect(screen.getByText('Load and preview a track before export.')).toBeInTheDocument();
        expect(screen.getByText('File Size')).toBeInTheDocument();
        expect(screen.getByText('Render Time')).toBeInTheDocument();
        expect(screen.getByText('Load a track before exporting.')).toBeInTheDocument();
    });

    it('persists decoded audio duration back into the playlist row', async () => {
        installAudioContextWithDuration(123);

        const { container } = render(<App />);
        const fileInput = container.querySelector('#f-playlist') as HTMLInputElement;
        const audioFile = new File([new Uint8Array([1, 2, 3, 4])], 'duration-check.wav', { type: 'audio/wav' });

        fireEvent.change(fileInput, { target: { files: [audioFile] } });

        await screen.findByText('duration-check');
        fireEvent.click(screen.getByText('duration-check'));

        await waitFor(() => {
            expect(screen.getAllByText('2:03').length).toBeGreaterThanOrEqual(2);
        });
    });

    it('passes the loaded reference analysis into server remaster release', async () => {
        const trackAnalysis = {
            analysisVersion: 'track',
            modelVersion: 'test',
            processingTimestamp: '2026-05-21T00:00:00.000Z',
            warnings: [],
        };
        const referenceAnalysis = {
            analysisVersion: 'reference',
            modelVersion: 'test',
            processingTimestamp: '2026-05-21T00:00:00.000Z',
            measured: {
                loudness: {
                    integratedLoudnessLufs: { value: -12 },
                },
            },
            warnings: [],
        };
        vi.mocked(analyzeTrackOnServer)
            .mockResolvedValueOnce(trackAnalysis as any)
            .mockResolvedValueOnce(referenceAnalysis as any);

        const { container } = render(<App />);
        const playlistInput = container.querySelector('#f-playlist') as HTMLInputElement;
        const referenceInput = container.querySelector('#f-ref') as HTMLInputElement;
        const audioFile = new File([new Uint8Array([1, 2, 3, 4])], 'qa-tone.wav', { type: 'audio/wav' });
        const referenceFile = new File([new Uint8Array([5, 6, 7, 8])], 'reference.wav', { type: 'audio/wav' });

        fireEvent.change(playlistInput, { target: { files: [audioFile] } });
        await screen.findByText('qa-tone');
        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Release Remaster for qa-tone/i })).toBeEnabled();
        });

        fireEvent.change(referenceInput, { target: { files: [referenceFile] } });
        await waitFor(() => {
            expect(analyzeTrackOnServer).toHaveBeenCalledTimes(2);
        });

        fireEvent.click(screen.getByRole('button', { name: /Release Remaster for qa-tone/i }));

        await waitFor(() => {
            expect(remasterTrackOnServer).toHaveBeenCalled();
        });
        const [, , options] = vi.mocked(remasterTrackOnServer).mock.calls[0];
        expect(options).toEqual({ referenceAnalysis });
    }, 10000);
});
