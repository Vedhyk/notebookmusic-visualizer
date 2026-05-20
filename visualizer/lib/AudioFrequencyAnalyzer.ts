const FFT_SIZE = 2048;
const FREQUENCY_BIN_COUNT = FFT_SIZE / 2;
const MIN_DECIBELS = -90;
const MAX_DECIBELS = -10;
const SMOOTHING_TIME_CONSTANT = 0.8;

interface AudioChunk {
    startSample: number;
    endSample: number;
    channels: Float32Array[];
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const HANN_WINDOW = new Float32Array(FFT_SIZE);
for (let i = 0; i < FFT_SIZE; i++) {
    HANN_WINDOW[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1)));
}

const createFftTables = () => {
    const cos = new Float32Array(FFT_SIZE / 2);
    const sin = new Float32Array(FFT_SIZE / 2);

    for (let i = 0; i < FFT_SIZE / 2; i++) {
        const angle = (-2 * Math.PI * i) / FFT_SIZE;
        cos[i] = Math.cos(angle);
        sin[i] = Math.sin(angle);
    }

    return { cos, sin };
};

const FFT_TABLES = createFftTables();

const applyFft = (real: Float32Array, imag: Float32Array) => {
    const n = real.length;

    for (let i = 1, j = 0; i < n; i++) {
        let bit = n >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;

        if (i < j) {
            const tempReal = real[i];
            real[i] = real[j];
            real[j] = tempReal;

            const tempImag = imag[i];
            imag[i] = imag[j];
            imag[j] = tempImag;
        }
    }

    for (let size = 2; size <= n; size <<= 1) {
        const halfSize = size >> 1;
        const tableStep = n / size;

        for (let offset = 0; offset < n; offset += size) {
            for (let j = 0, tableIndex = 0; j < halfSize; j++, tableIndex += tableStep) {
                const left = offset + j;
                const right = left + halfSize;
                const wr = FFT_TABLES.cos[tableIndex];
                const wi = FFT_TABLES.sin[tableIndex];
                const tr = wr * real[right] - wi * imag[right];
                const ti = wr * imag[right] + wi * real[right];

                real[right] = real[left] - tr;
                imag[right] = imag[left] - ti;
                real[left] += tr;
                imag[left] += ti;
            }
        }
    }
};

export class AudioFrequencyAnalyzer {
    private sampleRate = 48000;
    private chunks: AudioChunk[] = [];
    private currentChunkIndex = 0;
    private nextFrameToPrecompute = 0;
    private precomputedFrames = new Map<number, Uint8Array>();
    private previousFrequencyData: Uint8Array | null = null;
    private previousFrequencyTime = -Infinity;
    private fftReal = new Float32Array(FFT_SIZE);
    private fftImag = new Float32Array(FFT_SIZE);

    addChunk(channels: Float32Array[], sampleRate: number, startTime: number) {
        if (channels.length === 0) return;

        this.sampleRate = sampleRate;
        const startSample = Math.round(startTime * sampleRate);
        const endSample = startSample + channels[0].length;

        this.chunks.push({ startSample, endSample, channels });
    }

    precomputeFramesUntil(endTime: number, fps: number, totalFrames: number) {
        while (this.nextFrameToPrecompute < totalFrames) {
            const frameTime = this.nextFrameToPrecompute / fps;
            if (frameTime >= endTime) break;

            this.precomputedFrames.set(
                this.nextFrameToPrecompute,
                this.computeFrequencyData(frameTime)
            );
            this.nextFrameToPrecompute++;
        }
    }

    getFrequencyDataForFrame(frameNum: number, time: number): Uint8Array {
        const precomputed = this.precomputedFrames.get(frameNum);
        if (precomputed) {
            this.precomputedFrames.delete(frameNum);
            return precomputed;
        }

        return this.computeFrequencyData(time);
    }

    getFrequencyDataForTime(time: number): Uint8Array {
        return this.computeFrequencyData(time);
    }

    releaseAudioBefore(time: number) {
        const safeSample = Math.max(0, Math.floor(time * this.sampleRate) - FFT_SIZE);
        this.chunks = this.chunks.filter(chunk => chunk.endSample >= safeSample);
        this.currentChunkIndex = Math.min(this.currentChunkIndex, Math.max(0, this.chunks.length - 1));
    }

    releaseAudioChunks() {
        this.chunks = [];
        this.currentChunkIndex = 0;
    }

    getRetainedAudioChunkCount() {
        return this.chunks.length;
    }

    getPrecomputedFrameCount() {
        return this.precomputedFrames.size;
    }

    private computeFrequencyData(time: number): Uint8Array {
        const real = this.fftReal;
        const imag = this.fftImag;
        real.fill(0);
        imag.fill(0);

        const startSample = Math.round(time * this.sampleRate) - Math.floor(FFT_SIZE / 2);

        for (let i = 0; i < FFT_SIZE; i++) {
            real[i] = this.getMixedSample(startSample + i) * HANN_WINDOW[i];
        }

        applyFft(real, imag);

        const data = new Uint8Array(FREQUENCY_BIN_COUNT);
        for (let i = 0; i < FREQUENCY_BIN_COUNT; i++) {
            const magnitude = Math.sqrt(real[i] * real[i] + imag[i] * imag[i]) / (FFT_SIZE / 2);
            const decibels = magnitude > 0 ? 20 * Math.log10(magnitude) : MIN_DECIBELS;
            const normalized = (decibels - MIN_DECIBELS) / (MAX_DECIBELS - MIN_DECIBELS);
            data[i] = Math.round(clamp(normalized, 0, 1) * 255);
        }

        if (this.previousFrequencyData && time >= this.previousFrequencyTime && time - this.previousFrequencyTime < 0.25) {
            for (let i = 0; i < data.length; i++) {
                data[i] = Math.round(
                    this.previousFrequencyData[i] * SMOOTHING_TIME_CONSTANT +
                    data[i] * (1 - SMOOTHING_TIME_CONSTANT)
                );
            }
        }

        this.previousFrequencyData = data;
        this.previousFrequencyTime = time;
        return data;
    }

    reset() {
        this.chunks = [];
        this.currentChunkIndex = 0;
        this.nextFrameToPrecompute = 0;
        this.precomputedFrames.clear();
        this.previousFrequencyData = null;
        this.previousFrequencyTime = -Infinity;
    }

    private getMixedSample(sampleIndex: number): number {
        const chunk = this.findChunk(sampleIndex);
        if (!chunk) return 0;

        const localIndex = sampleIndex - chunk.startSample;
        let sample = 0;
        for (const channel of chunk.channels) {
            sample += channel[localIndex] || 0;
        }

        return sample / Math.max(1, chunk.channels.length);
    }

    private findChunk(sampleIndex: number): AudioChunk | null {
        const current = this.chunks[this.currentChunkIndex];
        if (current && sampleIndex >= current.startSample && sampleIndex < current.endSample) {
            return current;
        }

        let low = 0;
        let high = this.chunks.length - 1;

        while (low <= high) {
            const mid = Math.floor((low + high) / 2);
            const chunk = this.chunks[mid];

            if (sampleIndex < chunk.startSample) {
                high = mid - 1;
            } else if (sampleIndex >= chunk.endSample) {
                low = mid + 1;
            } else {
                this.currentChunkIndex = mid;
                return chunk;
            }
        }

        return null;
    }
}
