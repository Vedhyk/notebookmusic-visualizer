import { analyzeUploadedTrack } from '../_shared/audioAnalysisEngine';

type AnalyzeTrackEnv = Record<string, never>;

const jsonHeaders = {
  'Content-Type': 'application/json',
};

const parseOptionalMetadata = (value: FormDataEntryValue | null) => {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    return {
      raw_metadata: value,
      parse_warning: 'optional_metadata was not valid JSON, so it was preserved as raw text context.',
    };
  }
};

export const onRequestPost: PagesFunction<AnalyzeTrackEnv> = async ({ request }) => {
  try {
    const formData = await request.formData();
    const audioFile = formData.get('audio_file');

    if (!(audioFile instanceof File)) {
      return new Response(JSON.stringify({
        error: "Missing multipart form field 'audio_file'.",
      }), {
        status: 400,
        headers: jsonHeaders,
      });
    }

    const result = await analyzeUploadedTrack({
      audioFile,
      optionalMetadata: parseOptionalMetadata(formData.get('optional_metadata')),
      optionalLyrics: typeof formData.get('optional_lyrics') === 'string'
        ? formData.get('optional_lyrics') as string
        : null,
    });

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: jsonHeaders,
    });
  } catch (error: any) {
    return new Response(JSON.stringify({
      error: error?.message || 'Track analysis failed.',
    }), {
      status: 500,
      headers: jsonHeaders,
    });
  }
};

export const onRequestOptions: PagesFunction<AnalyzeTrackEnv> = async () => (
  new Response(null, {
    status: 204,
    headers: {
      ...jsonHeaders,
      Allow: 'POST, OPTIONS',
    },
  })
);
