import { describe, expect, it, vi } from 'vitest';
import { Mp4WriteBridge } from './Mp4WriteBridge';

describe('Mp4WriteBridge', () => {
    it('writes chunks at explicit byte positions', async () => {
        const stream = {
            write: vi.fn().mockResolvedValue(undefined),
            close: vi.fn().mockResolvedValue(undefined),
            abort: vi.fn().mockResolvedValue(undefined),
        } as unknown as FileSystemWritableFileStream;

        const bridge = new Mp4WriteBridge(stream);
        const data = new Uint8Array([1, 2, 3]);

        await bridge.writeChunk({ id: 1, data, position: 128 });
        await bridge.close();

        expect(stream.write).toHaveBeenCalledWith({ type: 'write', data, position: 128 });
        expect(stream.close).toHaveBeenCalledTimes(1);
        expect(stream.abort).not.toHaveBeenCalled();
    });

    it('aborts the stream once when cancelled', async () => {
        const stream = {
            write: vi.fn().mockResolvedValue(undefined),
            close: vi.fn().mockResolvedValue(undefined),
            abort: vi.fn().mockResolvedValue(undefined),
        } as unknown as FileSystemWritableFileStream;

        const bridge = new Mp4WriteBridge(stream);

        await bridge.abort();
        await bridge.abort();

        expect(stream.abort).toHaveBeenCalledTimes(1);
        expect(stream.close).not.toHaveBeenCalled();
    });

    it('marks itself as closed even when stream.close() rejects, and ignores subsequent writes', async () => {
        const stream = {
            write: vi.fn().mockResolvedValue(undefined),
            close: vi.fn().mockRejectedValue(new Error('disk full')),
            abort: vi.fn().mockResolvedValue(undefined),
        } as unknown as FileSystemWritableFileStream;

        const bridge = new Mp4WriteBridge(stream);

        // close() should NOT throw — it swallows the error
        await bridge.close();

        // Subsequent writes should be no-ops (bridge is closed)
        await bridge.writeChunk({ id: 1, data: new Uint8Array([1]), position: 0 });
        expect(stream.write).not.toHaveBeenCalled();

        // Double-close should also be a no-op
        await bridge.close();
        expect(stream.close).toHaveBeenCalledTimes(1);
    });
});
