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

        await this.stream.close();
        this.closed = true;
    }

    async abort(): Promise<void> {
        if (this.closed || this.aborted) return;

        await this.stream.abort();
        this.aborted = true;
    }
}
