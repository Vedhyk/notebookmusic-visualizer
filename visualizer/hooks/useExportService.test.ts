import { renderHook, act } from '@testing-library/react';
import { expect, it, describe, vi, beforeEach } from 'vitest';
import { useExportService } from './useExportService';
import { DEFAULT_STATE } from '../constants';

// Mock FrameRenderer
vi.mock('../lib/FrameRenderer', () => ({
    FrameRenderer: class {
        setAudioBuffer = vi.fn();
        getFrequencyDataForTime = vi.fn().mockResolvedValue(new Uint8Array(1024));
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
        // We test that it initiates the process and sets rendering state.
        const { result } = renderHook(() => useExportService(mockProps as any));

        // We don't await the whole thing here because it involves internal promises
        // and worker message handlers that are hard to trigger synchronously in this test.
        // But we can check if it starts.

        await act(async () => {
            // We expect this to start but maybe not finish due to worker mocks
            result.current.startOfflineRender().catch(() => { });
        });

        expect(result.current.isRendering).toBe(true);


        // Cleanup
        act(() => {
            result.current.cancelOfflineRender();
        });
        expect(result.current.isRendering).toBe(false);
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

