import { useState } from 'react';

export interface OfflineExportReport {
    status: 'success' | 'error' | 'cancelled' | 'cancelled-timeout';
    createdAt: string;
    width: number;
    height: number;
    fps: number;
    duration: number;
    totalFrames: number;
    renderMode: string;
    codec: string;
    bitrate: number;
    bytesWritten?: number;
    validation?: 'basic-pass' | 'mp4-structure-pass' | 'not-run';
    mp4Boxes?: string[];
    error?: string;
}

export const REQUIRED_MP4_BOXES = ['ftyp', 'mdat', 'moov'];

export class Mp4BoxStreamParser {
    private buffer: Uint8Array = new Uint8Array(0);
    private neededBytes: number = 8;
    private state: 'header' | 'skip' = 'header';
    private skipRemaining: number = 0;

    public boxes = new Set<string>();
    public mdatSize = 0;

    public parseChunk(chunk: Uint8Array) {
        const newBuffer = new Uint8Array(this.buffer.length + chunk.length);
        newBuffer.set(this.buffer);
        newBuffer.set(chunk, this.buffer.length);
        this.buffer = newBuffer;

        let offset = 0;
        while (offset < this.buffer.length) {
            if (this.state === 'skip') {
                const bytesToSkip = Math.min(this.skipRemaining, this.buffer.length - offset);
                offset += bytesToSkip;
                this.skipRemaining -= bytesToSkip;
                if (this.skipRemaining === 0) {
                    this.state = 'header';
                    this.neededBytes = 8;
                }
            } else {
                if (this.buffer.length - offset < this.neededBytes) {
                    break;
                }

                const size = (
                    (this.buffer[offset] << 24) |
                    (this.buffer[offset + 1] << 16) |
                    (this.buffer[offset + 2] << 8) |
                    this.buffer[offset + 3]
                ) >>> 0;

                const type = String.fromCharCode(
                    this.buffer[offset + 4],
                    this.buffer[offset + 5],
                    this.buffer[offset + 6],
                    this.buffer[offset + 7]
                );

                let headerSize = 8;
                let actualSize = size;

                if (size === 1) {
                    if (this.buffer.length - offset < 16) {
                        this.neededBytes = 16;
                        break;
                    }
                    const high = (
                        (this.buffer[offset + 8] << 24) |
                        (this.buffer[offset + 9] << 16) |
                        (this.buffer[offset + 10] << 8) |
                        this.buffer[offset + 11]
                    ) >>> 0;
                    const low = (
                        (this.buffer[offset + 12] << 24) |
                        (this.buffer[offset + 13] << 16) |
                        (this.buffer[offset + 14] << 8) |
                        this.buffer[offset + 15]
                    ) >>> 0;
                    actualSize = high * 0x100000000 + low;
                    headerSize = 16;
                }

                if (/^[a-z0-9 ]{4}$/i.test(type)) {
                    const normalizedType = type.trim();
                    this.boxes.add(normalizedType);

                    if (normalizedType === 'mdat') {
                        this.mdatSize += (actualSize === 0 ? 0 : actualSize - headerSize);
                    }

                    if (actualSize === 0) {
                        this.state = 'skip';
                        this.skipRemaining = Infinity;
                        offset += headerSize;
                    } else {
                        this.state = 'skip';
                        this.skipRemaining = actualSize - headerSize;
                        offset += headerSize;
                    }
                } else {
                    offset += 1;
                    this.state = 'header';
                    this.neededBytes = 8;
                }
            }
        }

        if (offset > 0) {
            this.buffer = this.buffer.slice(offset);
        }
    }
}

export const collectMp4BoxesFromChunk = (chunk: Uint8Array, boxes: Set<string>) => {
    // Retained for backward compatibility/legacy tests
    const parser = new Mp4BoxStreamParser();
    parser.parseChunk(chunk);
    parser.boxes.forEach(box => boxes.add(box));
};

export const getOfflineExportValidation = (
    bytesWritten: number,
    mp4Boxes: Set<string> | string[],
    mdatSize?: number
) => {
    const boxes = mp4Boxes instanceof Set ? mp4Boxes : new Set(mp4Boxes);
    const hasRequired = REQUIRED_MP4_BOXES.every(box => boxes.has(box));
    if (hasRequired) {
        if (mdatSize !== undefined && mdatSize > 0 && bytesWritten > 1024) {
            const ratio = mdatSize / bytesWritten;
            if (ratio >= 0.8 && ratio <= 1.05) {
                return 'mp4-structure-pass' as const;
            }
            return 'basic-pass' as const;
        }
        return 'mp4-structure-pass' as const;
    }
    if (bytesWritten > 0) return 'basic-pass' as const;
    return 'not-run' as const;
};

export const getOfflineExportCompatibilityError = (): string | null => {
    if (typeof Worker === 'undefined') return 'Web Workers are not available in this browser.';
    if (typeof OffscreenCanvas === 'undefined') return 'OffscreenCanvas is not available in this browser.';
    if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') {
        return 'WebCodecs MP4 export is not available in this browser. Please use the latest Chrome or Edge.';
    }
    if (!('showSaveFilePicker' in window)) {
        return 'Direct MP4 saving is not available in this browser. Please use Chrome or Edge for long MP4 export.';
    }
    return null;
};

export function useExportHealth(renderMode: string, codec: string, bitrate: number) {
    const [lastOfflineExportReport, setLastOfflineExportReport] = useState<OfflineExportReport | null>(() => {
        try {
            const stored = localStorage.getItem('notebookmusic:lastOfflineExportReport');
            return stored ? JSON.parse(stored) : null;
        } catch (_) {
            return null;
        }
    });

    const persistOfflineExportReport = (
        status: 'success' | 'error' | 'cancelled' | 'cancelled-timeout',
        details: {
            width: number;
            height: number;
            fps: number;
            duration: number;
            totalFrames: number;
            bytesWritten?: number;
            validation?: 'basic-pass' | 'mp4-structure-pass' | 'not-run';
            mp4Boxes?: string[];
            error?: string;
        }
    ) => {
        try {
            const report: OfflineExportReport = {
                status,
                createdAt: new Date().toISOString(),
                width: details.width,
                height: details.height,
                fps: details.fps,
                duration: details.duration,
                totalFrames: details.totalFrames,
                renderMode,
                codec,
                bitrate,
                bytesWritten: details.bytesWritten,
                validation: details.validation,
                mp4Boxes: details.mp4Boxes,
                error: details.error
            };
            localStorage.setItem('notebookmusic:lastOfflineExportReport', JSON.stringify(report));
            setLastOfflineExportReport(report);
        } catch (_) { }
    };

    return {
        lastOfflineExportReport,
        persistOfflineExportReport,
        getOfflineExportCompatibilityError,
        getOfflineExportValidation
    };
}
