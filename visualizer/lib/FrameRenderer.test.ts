import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FrameRenderer } from './FrameRenderer';

const createCanvas = () => new OffscreenCanvas(320, 180);

const createAudioBuffer = (sampleRate = 44100, seconds = 1): AudioBuffer => {
    const length = sampleRate * seconds;
    const channel = new Float32Array(length);

    for (let i = 0; i < length; i++) {
        channel[i] = Math.sin((Math.PI * 2 * 220 * i) / sampleRate) * 0.7;
    }

    return {
        duration: seconds,
        length,
        numberOfChannels: 1,
        sampleRate,
        getChannelData: vi.fn(() => channel),
    } as unknown as AudioBuffer;
};

describe('FrameRenderer', () => {
    const originalOfflineAudioContext = global.OfflineAudioContext;

    beforeEach(() => {
        vi.restoreAllMocks();
    });

    afterEach(() => {
        global.OfflineAudioContext = originalOfflineAudioContext;
    });

    it('analyzes frame audio without creating an OfflineAudioContext per frame', async () => {
        const OfflineAudioContextMock = vi.fn(function OfflineAudioContextMock() {
            throw new Error('OfflineAudioContext should not be used for per-frame analysis');
        });
        global.OfflineAudioContext = OfflineAudioContextMock as any;

        const renderer = new FrameRenderer(createCanvas(), vi.fn());
        renderer.setAudioBuffer(createAudioBuffer());

        const firstFrame = await renderer.getFrequencyDataForTime(0.25);
        const secondFrame = await renderer.getFrequencyDataForTime(0.5);

        expect(OfflineAudioContextMock).not.toHaveBeenCalled();
        expect(firstFrame).toBeInstanceOf(Uint8Array);
        expect(firstFrame).toHaveLength(1024);
        expect(secondFrame).toBeInstanceOf(Uint8Array);
        expect(secondFrame).toHaveLength(1024);
        expect(Math.max(...firstFrame!)).toBeGreaterThan(0);
    });
});
