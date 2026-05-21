import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Mock Web Audio API
class AudioContextMock {
    state = 'suspended';
    currentTime = 0;
    createAnalyser() {
        return {
            fftSize: 2048,
            smoothingTimeConstant: 0.8,
            connect: vi.fn(),
            disconnect: vi.fn(),
            getByteFrequencyData: vi.fn(),
            frequencyBinCount: 1024
        };
    }
    createGain() {
        return {
            gain: { value: 1, setValueAtTime: vi.fn() },
            connect: vi.fn(),
            disconnect: vi.fn()
        };
    }
    createMediaStreamDestination() {
        return {
            stream: new MediaStream(),
            connect: vi.fn(),
            disconnect: vi.fn()
        };
    }
    createMediaStreamSource() {
        return {
            connect: vi.fn(),
            disconnect: vi.fn()
        };
    }
    createBufferSource() {
        return {
            buffer: null,
            connect: vi.fn(),
            disconnect: vi.fn(),
            start: vi.fn(),
            stop: vi.fn(),
            onended: null
        };
    }
    decodeAudioData() {
        return Promise.resolve({
            duration: 100,
            length: 441000,
            numberOfChannels: 2,
            sampleRate: 44100,
            getChannelData: () => new Float32Array(1024)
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
    close() { return Promise.resolve(); }
}

global.AudioContext = AudioContextMock as any;
(global as any).webkitAudioContext = AudioContextMock as any;

// Mock MediaStream
class MediaStreamMock {
    tracks: any[];
    constructor(tracks: any[] = []) {
        this.tracks = Array.isArray(tracks) ? tracks : [];
    }
    getTracks() { return this.tracks; }
    getAudioTracks() { return this.tracks.filter(t => t.kind === 'audio'); }
    getVideoTracks() { return this.tracks.filter(t => t.kind === 'video'); }
    addTrack(track: any) { this.tracks.push(track); }
    removeTrack() { }
}
global.MediaStream = MediaStreamMock as any;

// Mock MediaDevices
Object.defineProperty(navigator, 'mediaDevices', {
    writable: true,
    value: {
        getUserMedia: vi.fn().mockResolvedValue(new MediaStream([{ stop: vi.fn(), kind: 'audio' }] as any)),
    },
});

// Mock URL
global.URL.createObjectURL = vi.fn().mockReturnValue('blob:mock-url');
global.URL.revokeObjectURL = vi.fn();

// Mock MediaRecorder
class MediaRecorderMock {
    state = 'inactive';
    stream: any;
    options: any;
    constructor(stream: any, options: any) {
        this.stream = stream;
        this.options = options;
    }
    start = vi.fn().mockImplementation(() => { this.state = 'recording'; });
    stop = vi.fn().mockImplementation(() => {
        this.state = 'inactive';
        if (this.onstop) this.onstop();
    });
    pause = vi.fn().mockImplementation(() => { this.state = 'paused'; });
    resume = vi.fn().mockImplementation(() => { this.state = 'recording'; });
    ondataavailable: any = null;
    onstop: any = null;
    onerror: any = null;
    static isTypeSupported = vi.fn().mockReturnValue(true);
}
global.MediaRecorder = MediaRecorderMock as any;

class VideoEncoderMock {
    static isConfigSupported = vi.fn(async (config: VideoEncoderConfig) => ({ supported: true, config }));
    encodeQueueSize = 0;
    constructor(_options: VideoEncoderInit) { }
    configure = vi.fn(async () => { });
    encode = vi.fn();
    flush = vi.fn(async () => { });
}

class AudioEncoderMock {
    encodeQueueSize = 0;
    constructor(_options: AudioEncoderInit) { }
    configure = vi.fn(async () => { });
    encode = vi.fn();
    flush = vi.fn(async () => { });
}

global.VideoEncoder = VideoEncoderMock as any;
global.AudioEncoder = AudioEncoderMock as any;

// Mock Worker
class WorkerMock {
    onmessage = vi.fn();
    onmessageerror = vi.fn();
    onerror = vi.fn();
    postMessage = vi.fn();
    terminate = vi.fn();
    addEventListener = vi.fn();
    removeEventListener = vi.fn();
}
global.Worker = WorkerMock as any;

// Mock ResizeObserver
global.ResizeObserver = class ResizeObserver {
    observe() { }
    unobserve() { }
    disconnect() { }
};

// Mock OffscreenCanvas
global.OffscreenCanvas = class OffscreenCanvas {
    width: number;
    height: number;
    constructor(width: number, height: number) {
        this.width = width;
        this.height = height;
    }
    getContext() {
        return {
            fillRect: vi.fn(),
            clearRect: vi.fn(),
            drawImage: vi.fn(),
            getImageData: vi.fn(),
            putImageData: vi.fn(),
            createImageData: vi.fn(),
            setTransform: vi.fn(),
            translate: vi.fn(),
            scale: vi.fn(),
            rotate: vi.fn(),
        };
    }
    convertToBlob() {
        return Promise.resolve(new Blob());
    }
    transferToImageBitmap() {
        return {};
    }
} as any;

// Mock FFmpeg
vi.mock('@ffmpeg/ffmpeg', () => {
    const FFmpeg = vi.fn().mockImplementation(() => ({
        load: vi.fn().mockResolvedValue(true),
        writeFile: vi.fn().mockResolvedValue(true),
        readFile: vi.fn().mockResolvedValue(new Uint8Array()),
        exec: vi.fn().mockResolvedValue(0),
        terminate: vi.fn(),
        on: vi.fn(),
    }));
    return { FFmpeg };
});

vi.mock('@ffmpeg/util', () => ({
    fetchFile: vi.fn().mockResolvedValue(new Uint8Array()),
    toBlobURL: vi.fn().mockResolvedValue('blob:ffmpeg-url'),
}));

global.alert = vi.fn();

// Mock IndexedDB utility
vi.mock('../lib/utils/db', () => {
    const store = new Map();
    return {
        storeFile: vi.fn(async (key, val) => { store.set(key, val); }),
        getFile: vi.fn(async (key) => store.get(key) || null),
        deleteFile: vi.fn(async (key) => { store.delete(key); }),
        clearAllFiles: vi.fn(async () => { store.clear(); })
    };
});

