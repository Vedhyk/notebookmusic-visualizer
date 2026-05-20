import { describe, expect, it } from 'vitest';
import { AudioFrequencyAnalyzer } from './AudioFrequencyAnalyzer';

describe('AudioFrequencyAnalyzer', () => {
    it('computes frequency data from transferred audio chunks', () => {
        const sampleRate = 44100;
        const length = sampleRate;
        const channel = new Float32Array(length);

        for (let i = 0; i < length; i++) {
            channel[i] = Math.sin((Math.PI * 2 * 220 * i) / sampleRate) * 0.7;
        }

        const analyzer = new AudioFrequencyAnalyzer();
        analyzer.addChunk([channel], sampleRate, 0);

        const frequencyData = analyzer.getFrequencyDataForTime(0.5);

        expect(frequencyData).toBeInstanceOf(Uint8Array);
        expect(frequencyData).toHaveLength(1024);
        expect(Math.max(...frequencyData)).toBeGreaterThan(0);
    });

    it('resets retained audio chunk state', () => {
        const analyzer = new AudioFrequencyAnalyzer();
        analyzer.addChunk([new Float32Array(44100).fill(0.5)], 44100, 0);

        expect(Math.max(...analyzer.getFrequencyDataForTime(0.5))).toBeGreaterThan(0);

        analyzer.reset();

        expect(Math.max(...analyzer.getFrequencyDataForTime(0.5))).toBe(0);
    });

    it('precomputes compact frame data and releases raw audio chunks', () => {
        const sampleRate = 44100;
        const channel = new Float32Array(sampleRate).fill(0.5);
        const analyzer = new AudioFrequencyAnalyzer();

        analyzer.addChunk([channel], sampleRate, 0);
        analyzer.precomputeFramesUntil(1, 4, 4);
        analyzer.releaseAudioChunks();

        expect(analyzer.getRetainedAudioChunkCount()).toBe(0);
        expect(analyzer.getPrecomputedFrameCount()).toBe(4);
        expect(Math.max(...analyzer.getFrequencyDataForFrame(2, 0.5))).toBeGreaterThan(0);
        expect(analyzer.getPrecomputedFrameCount()).toBe(3);
    });
});
