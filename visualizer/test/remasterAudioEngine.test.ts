import { describe, expect, it } from 'vitest';
import {
  RemasterAudioUnsupportedError,
  createServerRemasterProfile,
  renderHighEndWavOnServer,
} from '../functions/_shared/remasterAudioEngine';
import type { TrackAnalysisResult } from '../lib/services/trackAnalysis';

const writeAscii = (view: DataView, offset: number, value: string) => {
  for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
};

const createTestWav = () => {
  const sampleRate = 44100;
  const channels = 2;
  const bitDepth = 16;
  const bytesPerSample = bitDepth / 8;
  const sampleCount = sampleRate;
  const dataSize = sampleCount * channels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true);
  view.setUint16(34, bitDepth, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleRate;
    const left = Math.sin(2 * Math.PI * 90 * t) * 0.38 + Math.sin(2 * Math.PI * 2600 * t) * 0.08;
    const right = Math.sin(2 * Math.PI * 90 * t) * 0.34 - Math.sin(2 * Math.PI * 2600 * t) * 0.05;
    view.setInt16(offset, Math.round(left * 32767), true);
    view.setInt16(offset + 2, Math.round(right * 32767), true);
    offset += 4;
  }

  return buffer;
};

const createNearCeilingTransientWav = () => {
  const sampleRate = 48000;
  const channels = 2;
  const bitDepth = 16;
  const bytesPerSample = bitDepth / 8;
  const sampleCount = sampleRate * 4;
  const dataSize = sampleCount * channels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true);
  view.setUint16(34, bitDepth, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleRate;
    const transientPhase = t % 0.5;
    const transient = transientPhase < 0.002 ? 0.88 * Math.exp(-transientPhase * 1200) : 0;
    const body = Math.sin(2 * Math.PI * 95 * t) * 0.105
      + Math.sin(2 * Math.PI * 780 * t) * 0.055
      + Math.sin(2 * Math.PI * 4600 * t) * 0.018;
    const left = Math.max(-0.88, Math.min(0.88, body + transient));
    const right = Math.max(-0.88, Math.min(0.88, body * 0.92 + transient * 0.96));
    view.setInt16(offset, Math.round(left * 32767), true);
    view.setInt16(offset + 2, Math.round(right * 32767), true);
    offset += 4;
  }

  return buffer;
};

const analysis = {
  measured: {
    technical: {
      sampleRate: { value: 44100 },
      bitDepth: { value: 16 },
      channels: { value: 2 },
    },
    loudness: {
      integratedLoudnessLufs: { value: -19 },
      truePeakDbfs: { value: -5 },
    },
    spectral: {
      bassIntensity: { value: 0.3 },
      lowMidMuddiness: { value: 0.42 },
      brightness: { value: 0.24 },
      harshnessRisk: { value: 0.18 },
    },
    stereo: {
      stereoWidth: { value: 0.36 },
      phaseCorrelation: { value: 0.72 },
    },
    risks: {
      clippingOrOverLimitingRisk: { label: 'low' },
      phaseRisk: { label: 'low' },
      noiseRisk: { label: 'low' },
    },
  },
  classification: {
    energyScore: { value: 6 },
  },
  remasterStrategy: {
    loudnessTargetGuidance: {
      truePeakCeilingDbtp: -1,
    },
  },
} as unknown as TrackAnalysisResult;

const nearCeilingAnalysis = {
  ...analysis,
  measured: {
    ...analysis.measured,
    loudness: {
      integratedLoudnessLufs: { value: -15.9 },
      truePeakDbfs: { value: -1.1 },
    },
    spectral: {
      bassIntensity: { value: 0.34 },
      lowMidMuddiness: { value: 0.38 },
      brightness: { value: 0.32 },
      harshnessRisk: { value: 0.2 },
    },
    risks: {
      clippingOrOverLimitingRisk: { label: 'low' },
      phaseRisk: { label: 'low' },
      noiseRisk: { label: 'low' },
    },
  },
} as unknown as TrackAnalysisResult;

const readText = (buffer: ArrayBuffer, start: number, length: number) => (
  String.fromCharCode(...new Uint8Array(buffer, start, length))
);

const read24BitPeak = (buffer: ArrayBuffer) => {
  const view = new DataView(buffer);
  const channels = view.getUint16(22, true);
  const bitsPerSample = view.getUint16(34, true);
  const dataSize = view.getUint32(40, true);
  const bytesPerSample = bitsPerSample / 8;
  let peak = 0;

  for (let offset = 44; offset < 44 + dataSize; offset += channels * bytesPerSample) {
    for (let channel = 0; channel < channels; channel++) {
      const sampleOffset = offset + channel * bytesPerSample;
      let value = view.getUint8(sampleOffset)
        | (view.getUint8(sampleOffset + 1) << 8)
        | (view.getUint8(sampleOffset + 2) << 16);
      if (value & 0x800000) value |= 0xff000000;
      peak = Math.max(peak, Math.abs(value / 8388608));
    }
  }

  return 20 * Math.log10(Math.max(peak, Number.EPSILON));
};

describe('renderHighEndWavOnServer', () => {
  it('renders a backend 24-bit WAV remaster from measured PCM audio', async () => {
    const result = await renderHighEndWavOnServer({
      audioFile: new File([createTestWav()], 'server-song.wav', { type: 'audio/wav' }),
      analysis,
    });
    const view = new DataView(result.wavBuffer);

    expect(result.fileName).toBe('server-song.remastered-24bit.wav');
    expect(result.profile.output.bitDepth).toBe(24);
    expect(result.profile.output.sampleRate).toBe(44100);
    expect(result.profile.eq.airGainDb).toBeGreaterThan(0);
    expect(result.wavBuffer.byteLength).toBe(44 + 44100 * 2 * 3);
    expect(readText(result.wavBuffer, 0, 4)).toBe('RIFF');
    expect(readText(result.wavBuffer, 8, 4)).toBe('WAVE');
    expect(view.getUint16(20, true)).toBe(1);
    expect(view.getUint16(22, true)).toBe(2);
    expect(view.getUint32(24, true)).toBe(44100);
    expect(view.getUint16(34, true)).toBe(24);
    expect(result.qualityReport.input.integratedLoudnessLufs).toBeLessThan(0);
    expect(Math.abs(result.qualityReport.output.integratedLoudnessLufs - result.profile.output.targetIntegratedLufs)).toBeLessThanOrEqual(1);
    expect(result.qualityReport.output.estimatedTruePeakDbfs).toBeLessThanOrEqual(result.profile.output.peakCeilingDbfs + 0.1);
    expect(read24BitPeak(result.wavBuffer)).toBeLessThanOrEqual(result.profile.output.peakCeilingDbfs + 0.1);
    expect(result.qualityReport.releaseReadiness).not.toBe('blocked');
    expect(result.profile.releaseNotes.some((note) => note.includes('Genre-aware remaster'))).toBe(true);
  });

  it('adds measurable density for near-ceiling sources instead of returning matching macro meters', async () => {
    const result = await renderHighEndWavOnServer({
      audioFile: new File([createNearCeilingTransientWav()], 'near-ceiling.wav', { type: 'audio/wav' }),
      analysis: nearCeilingAnalysis,
    });

    expect(result.qualityReport.output.rmsDbfs).toBeGreaterThan(result.qualityReport.input.rmsDbfs + 0.6);
    expect(result.qualityReport.output.estimatedTruePeakDbfs).toBeLessThanOrEqual(result.profile.output.peakCeilingDbfs + 0.1);
    expect(result.qualityReport.delta.rmsDb).toBeGreaterThan(0.6);
    expect(result.qualityReport.materialChange).toBe('clear');
  });

  it('rejects compressed files instead of pretending server DSP was possible', async () => {
    const fakeMp3 = new Uint8Array([0x49, 0x44, 0x33, 0x04, 0x00, 0x00, 0xff, 0xfb]);

    await expect(renderHighEndWavOnServer({
      audioFile: new File([fakeMp3], 'compressed.mp3', { type: 'audio/mpeg' }),
      analysis,
    })).rejects.toMatchObject({
      code: 'PCM_WAV_REQUIRED',
      status: 415,
    } satisfies Partial<RemasterAudioUnsupportedError>);
  });
});

describe('createServerRemasterProfile algorithm selection', () => {
  const wav = {
    sampleRate: 48000,
    channels: 2,
    bitDepth: 24,
    audioFormat: 1,
    samples: [new Float32Array(128), new Float32Array(128)],
  };

  it('selects a club-density algorithm chain for clean bass-forward dance material', () => {
    const profile = createServerRemasterProfile({
      ...analysis,
      measured: {
        ...analysis.measured,
        loudness: {
          integratedLoudnessLufs: { value: -16 },
          truePeakDbfs: { value: -4 },
        },
        spectral: {
          bassIntensity: { value: 0.78 },
          lowMidMuddiness: { value: 0.5 },
          brightness: { value: 0.46 },
          harshnessRisk: { value: 0.24 },
        },
        stereo: {
          stereoWidth: { value: 0.48 },
          phaseCorrelation: { value: 0.7 },
        },
      },
      classification: {
        primaryGenreCandidates: [
          { label: 'electronic / dance', confidence: 0.71, explanation: 'test' },
        ],
        energyScore: { value: 8.2 },
      },
    } as unknown as TrackAnalysisResult, wav);

    expect(profile.algorithmSelection.engineName).toBe('AI Mastering Architect v2');
    expect(Number.isFinite(profile.algorithmSelection.confidence)).toBe(true);
    expect(profile.algorithmSelection.intent).toBe('club_density');
    expect(profile.algorithmSelection.modules.dynamics).toBe('parallel-multiband-punch');
    expect(profile.multibandDynamics.lowCrossoverHz).toBeGreaterThan(120);
    expect(profile.dynamicEq.mud.maxCutDb).toBeLessThanOrEqual(-3);
    expect(profile.limiter.releaseMs).toBeLessThanOrEqual(55);
  });

  it('selects a restoration-safe chain for hot clipped sources even when the genre is energetic', () => {
    const profile = createServerRemasterProfile({
      ...analysis,
      measured: {
        ...analysis.measured,
        loudness: {
          integratedLoudnessLufs: { value: -8.2 },
          truePeakDbfs: { value: -0.1 },
        },
        spectral: {
          bassIntensity: { value: 0.64 },
          lowMidMuddiness: { value: 0.82 },
          brightness: { value: 0.74 },
          harshnessRisk: { value: 0.88 },
        },
        risks: {
          clippingOrOverLimitingRisk: { label: 'high' },
          phaseRisk: { label: 'medium' },
          noiseRisk: { label: 'medium' },
        },
      },
      classification: {
        primaryGenreCandidates: [
          { label: 'metal / hard-rock', confidence: 0.69, explanation: 'test' },
        ],
        energyScore: { value: 9 },
      },
    } as unknown as TrackAnalysisResult, wav);

    expect(profile.algorithmSelection.intent).toBe('restoration_safe');
    expect(profile.algorithmSelection.modules.limiter).toBe('conservative-true-peak');
    expect(profile.saturation.enabled).toBe(false);
    expect(profile.dynamicEq.harsh.maxCutDb).toBeLessThanOrEqual(-7);
    expect(profile.stereo.widthScale).toBeLessThanOrEqual(0.98);
    expect(profile.releaseNotes.some(note => note.includes('AI Mastering Architect v2'))).toBe(true);
  });

  it('does not let a low-confidence genre override the fallback mastering preset', () => {
    const profile = createServerRemasterProfile({
      ...analysis,
      measured: {
        ...analysis.measured,
        loudness: {
          integratedLoudnessLufs: { value: -16 },
          truePeakDbfs: { value: -4 },
        },
        spectral: {
          bassIntensity: { value: 0.8 },
          lowMidMuddiness: { value: 0.42 },
          brightness: { value: 0.44 },
          harshnessRisk: { value: 0.22 },
        },
      },
      classification: {
        primaryGenreCandidates: [
          { label: 'electronic / dance', confidence: 0.29, explanation: 'below cutoff' },
        ],
        energyScore: { value: 8 },
      },
    } as unknown as TrackAnalysisResult, wav);

    expect(profile.genrePreset).toBe('pop / vocal-led');
    expect(profile.algorithmSelection.intent).not.toBe('club_density');
    expect(profile.algorithmSelection.reasons[0]).toContain('pop / vocal-led');
  });
});
