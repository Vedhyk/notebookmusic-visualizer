import { afterEach, describe, expect, it, vi } from 'vitest';
import { remasterTrackOnServer } from './remasterTrack';

describe('remasterTrackOnServer', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns null for missing numeric response headers', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(new Blob(['wav']), {
      status: 200,
      headers: {
        'Content-Type': 'audio/wav',
        'Content-Disposition': 'attachment; filename="render.wav"',
      },
    }) as any);

    const result = await remasterTrackOnServer(
      new File([new Uint8Array([1, 2, 3])], 'song.wav', { type: 'audio/wav' }),
      { analysisVersion: 'test' } as any
    );

    expect(result.sampleRate).toBeNull();
    expect(result.outputIntegratedLufs).toBeNull();
    expect(result.algorithmConfidence).toBeNull();
  });

  it('serializes reference matching options for server remaster requests', async () => {
    const referenceAnalysis = {
      measured: {
        loudness: {
          integratedLoudnessLufs: { value: -12 },
        },
      },
    };
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(new Blob(['wav']), {
      status: 200,
      headers: {
        'Content-Type': 'audio/wav',
        'X-Remaster-Sample-Rate': '48000',
        'X-Remaster-Bit-Depth': '24',
      },
    }) as any);

    await remasterTrackOnServer(
      new File([new Uint8Array([1, 2, 3])], 'song.wav', { type: 'audio/wav' }),
      { analysisVersion: 'test' } as any,
      { referenceAnalysis: referenceAnalysis as any }
    );

    const body = fetchMock.mock.calls[0][1]?.body as FormData;
    const options = JSON.parse(String(body.get('options')));
    expect(options.referenceAnalysis.measured.loudness.integratedLoudnessLufs.value).toBe(-12);
  });
});
