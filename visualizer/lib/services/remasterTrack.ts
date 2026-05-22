import type { TrackAnalysisResult } from './trackAnalysis';
import { nameHighEndRemasterFile } from '../remaster/audioRemaster';

export interface ServerRemasterResult {
  blob: Blob;
  fileName: string;
  mimeType: string;
  sampleRate: number | null;
  bitDepth: number | null;
  engine: 'server-pcm-wav-v1' | 'server-pcm-wav-v1.1';
  targetIntegratedLufs: number | null;
  outputIntegratedLufs: number | null;
  outputTruePeakDbfs: number | null;
  deltaIntegratedLufs: number | null;
  deltaRmsDb: number | null;
  limiterGainReductionDb: number | null;
  materialChange: 'clear' | 'subtle' | 'none' | null;
  releaseReadiness: 'ready' | 'review' | 'blocked' | null;
  algorithmEngine: string | null;
  algorithmIntent: string | null;
  algorithmConfidence: number | null;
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
  const rawValue = headers.get(name);
  if (rawValue === null || rawValue.trim() === '') return null;
  const value = Number(rawValue);
  return Number.isFinite(value) ? value : null;
};

const readReleaseReadiness = (headers: Headers) => {
  const value = headers.get('X-Remaster-Release-Readiness');
  return value === 'ready' || value === 'review' || value === 'blocked' ? value : null;
};

const readMaterialChange = (headers: Headers) => {
  const value = headers.get('X-Remaster-Material-Change');
  return value === 'clear' || value === 'subtle' || value === 'none' ? value : null;
};

const readEngine = (headers: Headers): ServerRemasterResult['engine'] => {
  const value = headers.get('X-Remaster-Engine');
  return value === 'server-pcm-wav-v1.1' ? value : 'server-pcm-wav-v1';
};

export const remasterTrackOnServer = async (
  file: File,
  analysis: TrackAnalysisResult,
  options?: { referenceAnalysis?: TrackAnalysisResult }
): Promise<ServerRemasterResult> => {
  const formData = new FormData();
  formData.append('audio_file', file, file.name);
  formData.append('analysis', JSON.stringify(analysis));
  if (options) {
    formData.append('options', JSON.stringify(options));
  }

  const response = await fetch('/api/remaster-track', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null) as any;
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
    engine: readEngine(response.headers),
    targetIntegratedLufs: readNumberHeader(response.headers, 'X-Remaster-Target-Lufs'),
    outputIntegratedLufs: readNumberHeader(response.headers, 'X-Remaster-Output-Lufs'),
    outputTruePeakDbfs: readNumberHeader(response.headers, 'X-Remaster-Output-True-Peak-Dbfs'),
    deltaIntegratedLufs: readNumberHeader(response.headers, 'X-Remaster-Delta-Lufs'),
    deltaRmsDb: readNumberHeader(response.headers, 'X-Remaster-Delta-Rms-Db'),
    limiterGainReductionDb: readNumberHeader(response.headers, 'X-Remaster-Limiter-Reduction-Db'),
    materialChange: readMaterialChange(response.headers),
    releaseReadiness: readReleaseReadiness(response.headers),
    algorithmEngine: response.headers.get('X-Remaster-Algorithm-Engine'),
    algorithmIntent: response.headers.get('X-Remaster-Algorithm-Intent'),
    algorithmConfidence: readNumberHeader(response.headers, 'X-Remaster-Algorithm-Confidence'),
  };
};
