export interface Mp4ChunkMessage {
    id: number;
    data: Uint8Array;
    position: number;
}

export class Mp4WriteBridge {
    private stream: FileSystemWritableFileStream;
    private closed = false;
    private aborted = false;

    constructor(stream: FileSystemWritableFileStream) {
        this.stream = stream;
    }

    async writeChunk(chunk: Mp4ChunkMessage): Promise<void> {
        if (this.closed || this.aborted) return;

        await this.stream.write({
            type: 'write',
            data: chunk.data,
            position: chunk.position
        });
    }

    async close(): Promise<void> {
        if (this.closed || this.aborted) return;
        this.closed = true;

        try {
            await this.stream.close();
        } catch (err) {
            console.warn('[Mp4WriteBridge] Error during stream close:', err);
        }
    }

    async abort(): Promise<void> {
        if (this.closed || this.aborted) return;
        this.aborted = true;

        try {
            await this.stream.abort();
        } catch (err) {
            console.warn('[Mp4WriteBridge] Error during stream abort:', err);
        }
    }
}
