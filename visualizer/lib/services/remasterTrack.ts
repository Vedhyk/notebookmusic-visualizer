import type { TrackAnalysisResult } from './trackAnalysis';
import { nameHighEndRemasterFile } from '../remaster/audioRemaster';

export interface ServerRemasterResult {
  blob: Blob;
  fileName: string;
  mimeType: string;
  sampleRate: number | null;
  bitDepth: number | null;
  engine: 'server-pcm-wav-v1';
}

export class ServerRemasterError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ServerRemasterError';
    this.status = status;
    this.code = code;
  }
}

const parseContentDispositionFileName = (value: string | null) => {
  if (!value) return null;
  const quoted = value.match(/filename="([^"]+)"/i);
  if (quoted?.[1]) return quoted[1];
  const plain = value.match(/filename=([^;]+)/i);
  return plain?.[1]?.trim() || null;
};

const readNumberHeader = (headers: Headers, name: string) => {
  const value = Number(headers.get(name));
  return Number.isFinite(value) ? value : null;
};

export const remasterTrackOnServer = async (
  file: File,
  analysis: TrackAnalysisResult
): Promise<ServerRemasterResult> => {
  const formData = new FormData();
  formData.append('audio_file', file, file.name);
  formData.append('analysis', JSON.stringify(analysis));

  const response = await fetch('/api/remaster-track', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new ServerRemasterError(
      payload?.error || `Track remaster failed with HTTP ${response.status}`,
      response.status,
      payload?.code
    );
  }

  const blob = await response.blob();
  return {
    blob,
    fileName: parseContentDispositionFileName(response.headers.get('Content-Disposition')) || nameHighEndRemasterFile(file.name),
    mimeType: response.headers.get('Content-Type') || 'audio/wav',
    sampleRate: readNumberHeader(response.headers, 'X-Remaster-Sample-Rate'),
    bitDepth: readNumberHeader(response.headers, 'X-Remaster-Bit-Depth'),
    engine: 'server-pcm-wav-v1',
  };
};
