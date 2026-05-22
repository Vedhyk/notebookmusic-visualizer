import {
  RemasterAudioUnsupportedError,
  renderHighEndWavOnServer,
} from '../_shared/remasterAudioEngine';
import type { TrackAnalysisResult } from '../_shared/audioAnalysisEngine';

type RemasterTrackEnv = Record<string, never>;

const jsonHeaders = {
  'Content-Type': 'application/json',
};

const parseAnalysis = (value: FormDataEntryValue | null): TrackAnalysisResult | null => {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    return JSON.parse(value) as TrackAnalysisResult;
  } catch {
    return null;
  }
};

const parseOptions = (value: FormDataEntryValue | null): any => {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
};

export const onRequestPost: PagesFunction<RemasterTrackEnv> = async ({ request }) => {
  try {
    const formData = await request.formData();
    const audioFile = formData.get('audio_file');
    const analysis = parseAnalysis(formData.get('analysis'));
    const options = parseOptions(formData.get('options'));

    if (!(audioFile instanceof File)) {
      return new Response(JSON.stringify({ error: "Missing multipart form field 'audio_file'." }), {
        status: 400,
        headers: jsonHeaders,
      });
    }

    if (!analysis) {
      return new Response(JSON.stringify({ error: "Missing or invalid multipart form field 'analysis'." }), {
        status: 400,
        headers: jsonHeaders,
      });
    }

    const result = await renderHighEndWavOnServer({ audioFile, analysis, options });
    return new Response(result.wavBuffer, {
      status: 200,
      headers: {
        'Content-Type': result.mimeType,
        'Content-Disposition': `attachment; filename="${result.fileName}"`,
        'X-Remaster-Engine': 'server-pcm-wav-v1.1',
        'X-Remaster-Sample-Rate': String(result.profile.output.sampleRate),
        'X-Remaster-Bit-Depth': String(result.profile.output.bitDepth),
        'X-Remaster-Peak-Ceiling-Dbfs': String(result.profile.output.peakCeilingDbfs),
        'X-Remaster-Target-Lufs': String(result.qualityReport.targetIntegratedLufs),
        'X-Remaster-Output-Lufs': String(result.qualityReport.output.integratedLoudnessLufs),
        'X-Remaster-Output-True-Peak-Dbfs': String(result.qualityReport.output.estimatedTruePeakDbfs),
        'X-Remaster-Delta-Lufs': String(result.qualityReport.delta.integratedLoudnessLu),
        'X-Remaster-Delta-Rms-Db': String(result.qualityReport.delta.rmsDb),
        'X-Remaster-Limiter-Reduction-Db': String(result.qualityReport.limiterGainReductionDb),
        'X-Remaster-Material-Change': result.qualityReport.materialChange,
        'X-Remaster-Release-Readiness': result.qualityReport.releaseReadiness,
        'X-Remaster-Algorithm-Engine': result.profile.algorithmSelection.engineName,
        'X-Remaster-Algorithm-Intent': result.profile.algorithmSelection.intent,
        'X-Remaster-Algorithm-Confidence': String(result.profile.algorithmSelection.confidence),
      },
    });
  } catch (error: any) {
    if (error instanceof RemasterAudioUnsupportedError || error?.code === 'PCM_WAV_REQUIRED') {
      return new Response(JSON.stringify({
        error: error.message,
        code: error.code,
      }), {
        status: error.status || 415,
        headers: jsonHeaders,
      });
    }

    return new Response(JSON.stringify({
      error: error?.message || 'Track remaster failed.',
    }), {
      status: 500,
      headers: jsonHeaders,
    });
  }
};

export const onRequestOptions: PagesFunction<RemasterTrackEnv> = async () => (
  new Response(null, {
    status: 204,
    headers: {
      ...jsonHeaders,
      Allow: 'POST, OPTIONS',
    },
  })
);
