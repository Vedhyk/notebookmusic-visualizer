import { describe, expect, it } from 'vitest';
import { AdaptiveFrameScheduler } from './AdaptiveFrameScheduler';

describe('AdaptiveFrameScheduler', () => {
    it('starts conservatively for 1080p60 exports', () => {
        const scheduler = new AdaptiveFrameScheduler({
            totalFrames: 120,
            fps: 60,
            width: 1920,
            height: 1080
        });

        expect(scheduler.batchSize).toBe(4);
        expect(scheduler.maxInFlightBatches).toBe(2);
        expect(scheduler.nextBatch()?.frames).toHaveLength(4);
    });

    it('starts wider for lower pressure 720p30 exports', () => {
        const scheduler = new AdaptiveFrameScheduler({
            totalFrames: 120,
            fps: 30,
            width: 1280,
            height: 720
        });

        expect(scheduler.batchSize).toBe(8);
        expect(scheduler.maxInFlightBatches).toBe(3);
    });

    it('grows batch size when recent batches are fast', () => {
        const scheduler = new AdaptiveFrameScheduler({
            totalFrames: 120,
            fps: 30,
            width: 1280,
            height: 720
        });

        scheduler.recordBatch({ frameCount: 8, elapsedMs: 120 });
        scheduler.recordBatch({ frameCount: 9, elapsedMs: 120 });

        expect(scheduler.batchSize).toBeGreaterThan(8);
    });

    it('shrinks batch size when recent batches are slow', () => {
        const scheduler = new AdaptiveFrameScheduler({
            totalFrames: 120,
            fps: 60,
            width: 1920,
            height: 1080
        });

        scheduler.recordBatch({ frameCount: 4, elapsedMs: 3000 });

        expect(scheduler.batchSize).toBe(2);
    });

    it('never schedules beyond the total frame count', () => {
        const scheduler = new AdaptiveFrameScheduler({
            totalFrames: 10,
            fps: 30,
            width: 1280,
            height: 720
        });

        const scheduledFrames: number[] = [];
        let batch = scheduler.nextBatch();
        while (batch) {
            scheduledFrames.push(...batch.frames.map(frame => frame.frameNum));
            batch = scheduler.nextBatch();
        }

        expect(scheduledFrames).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    });
});
