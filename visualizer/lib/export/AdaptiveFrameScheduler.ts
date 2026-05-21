export interface AdaptiveFrameSchedulerOptions {
    totalFrames: number;
    fps: number;
    width: number;
    height: number;
}

export interface ScheduledFrame {
    frameNum: number;
    timestamp: number;
}

export interface ScheduledFrameBatch {
    batchId: number;
    frames: ScheduledFrame[];
    batchSize: number;
    queuedFrameStart: number;
}

export interface CompletedBatchMetrics {
    frameCount: number;
    elapsedMs: number;
}

const MIN_BATCH_SIZE = 2;
const MAX_BATCH_SIZE = 18;
const FAST_BATCH_MS = 180;
const SLOW_BATCH_MS = 1400;

export class AdaptiveFrameScheduler {
    readonly maxInFlightBatches: number;
    private readonly totalFrames: number;
    private readonly fps: number;
    private nextFrame = 0;
    private nextBatchId = 0;
    private currentBatchSize: number;

    constructor(options: AdaptiveFrameSchedulerOptions) {
        this.totalFrames = Math.max(0, Math.ceil(options.totalFrames));
        this.fps = Math.max(1, Math.round(options.fps));

        const megapixels = (options.width * options.height) / 1_000_000;
        const highPressure = this.fps >= 60 || megapixels >= 1.5;

        this.currentBatchSize = highPressure ? 4 : 8;
        this.maxInFlightBatches = highPressure ? 2 : 3;
    }

    get batchSize() {
        return this.currentBatchSize;
    }

    get hasRemainingFrames() {
        return this.nextFrame < this.totalFrames;
    }

    nextBatch(): ScheduledFrameBatch | null {
        if (!this.hasRemainingFrames) return null;

        const queuedFrameStart = this.nextFrame;
        const batchSize = Math.min(this.currentBatchSize, this.totalFrames - this.nextFrame);
        const frames = Array.from({ length: batchSize }, (_, index) => {
            const frameNum = queuedFrameStart + index;
            return {
                frameNum,
                timestamp: frameNum / this.fps
            };
        });

        this.nextFrame += batchSize;

        return {
            batchId: this.nextBatchId++,
            frames,
            batchSize,
            queuedFrameStart
        };
    }

    recordBatch(metrics: CompletedBatchMetrics) {
        if (metrics.frameCount <= 0 || metrics.elapsedMs <= 0) return;

        const msPerFrame = metrics.elapsedMs / metrics.frameCount;
        const projectedBatchMs = msPerFrame * this.currentBatchSize;

        if (projectedBatchMs < FAST_BATCH_MS && this.currentBatchSize < MAX_BATCH_SIZE) {
            this.currentBatchSize += 1;
        } else if (projectedBatchMs > SLOW_BATCH_MS && this.currentBatchSize > MIN_BATCH_SIZE) {
            this.currentBatchSize = Math.max(MIN_BATCH_SIZE, Math.floor(this.currentBatchSize / 2));
        }
    }
}
