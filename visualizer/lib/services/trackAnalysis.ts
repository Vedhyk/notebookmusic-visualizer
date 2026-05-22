import type { TrackAnalysisResult } from '../../functions/_shared/audioAnalysisEngine';

export const analyzeTrackOnServer = async (
  file: File,
  optionalMetadata?: Record<string, unknown>,
  optionalLyrics?: string | null
): Promise<TrackAnalysisResult> => {
  const formData = new FormData();
  formData.append('audio_file', file, file.name);
  if (optionalMetadata) {
    formData.append('optional_metadata', JSON.stringify(optionalMetadata));
  }
  if (optionalLyrics?.trim()) {
    formData.append('optional_lyrics', optionalLyrics);
  }

  const response = await fetch('/api/analyze-track', {
    method: 'POST',
    body: formData,
  });

  const payload = await response.json().catch(() => null) as any;
  if (!response.ok) {
    throw new Error(payload?.error || `Track analysis failed with HTTP ${response.status}`);
  }

  return payload as TrackAnalysisResult;
};

export type { TrackAnalysisResult };
