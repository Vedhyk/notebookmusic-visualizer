import { describe, expect, it } from 'vitest';
import {
  createHighEndRemasterProfile,
  encodeWavFromChannels,
  finalizeRemasterChannels,
  nameHighEndRemasterFile,
} from './audioRemaster';
import type { TrackAnalysisResult } from '../services/trackAnalysis';

const makeAnalysis = (overrides: Partial<TrackAnalysisResult> = {}) => ({
  validation: {
    sampleRate: { value: 44100 },
    bitDepth: { value: 16 },
  },
  measured: {
    technical: {
      sampleRate: { value: 44100 },
      bitDepth: { value: 16 },
      channels: { value: 2 },
    },
    loudness: {
      integratedLoudnessLufs: { value: -8.5 },
      truePeakDbfs: { value: -0.2 },
    },
    spectral: {
      bassIntensity: { value: 0.72 },
      lowMidMuddiness: { value: 0.86 },
      brightness: { value: 0.78 },
      harshnessRisk: { value: 0.82 },
    },
    stereo: {
      stereoWidth: { value: 0.7 },
      phaseCorrelation: { value: 0.22 },
    },
    risks: {
      clippingOrOverLimitingRisk: { label: 'high' },
      phaseRisk: { label: 'low' },
      noiseRisk: { label: 'medium' },
    },
  },
  classification: {
    energyScore: { value: 8 },
    danceabilityEstimate: { value: 0.65 },
  },
  remasterStrategy: {
    loudnessTargetGuidance: {
      truePeakCeilingDbtp: -1,
    },
    riskWarnings: [
      { code: 'CLIPPING_RISK', severity: 'warning', message: 'Source is already close to clipping.' },
    ],
  },
  warnings: [],
  ...overrides,
} as unknown as TrackAnalysisResult);

describe('createHighEndRemasterProfile', () => {
  it('derives a conservative high-end release profile from risky backend analysis', () => {
    const profile = createHighEndRemasterProfile(makeAnalysis());

    expect(profile.output.bitDepth).toBe(24);
    expect(profile.output.sampleRate).toBe(48000);
    expect(profile.output.peakCeilingDbfs).toBe(-1);
    expect(profile.eq.lowMidGainDb).toBeLessThan(0);
    expect(profile.eq.presenceGainDb).toBeLessThanOrEqual(0);
    expect(profile.dynamics.ratio).toBeLessThanOrEqual(1.35);
    expect(profile.releaseNotes.some(note => /clipped|limited/i.test(note))).toBe(true);
  });

  it('keeps enhancement stronger for dull, quiet, unclipped material', () => {
    const profile = createHighEndRemasterProfile(makeAnalysis({
      measured: {
        technical: {
          sampleRate: { value: 48000 },
          bitDepth: { value: 24 },
          channels: { value: 2 },
        },
        loudness: {
          integratedLoudnessLufs: { value: -22 },
          truePeakDbfs: { value: -8 },
        },
        spectral: {
          bassIntensity: { value: 0.22 },
          lowMidMuddiness: { value: 0.24 },
          brightness: { value: 0.18 },
          harshnessRisk: { value: 0.12 },
        },
        stereo: {
          stereoWidth: { value: 0.32 },
          phaseCorrelation: { value: 0.8 },
        },
        risks: {
          clippingOrOverLimitingRisk: { label: 'low' },
          phaseRisk: { label: 'low' },
          noiseRisk: { label: 'low' },
        },
      } as any,
    }));

    expect(profile.eq.airGainDb).toBeGreaterThan(0);
    expect(profile.dynamics.makeupGainDb).toBeGreaterThan(0);
    expect(profile.stereo.widthScale).toBeGreaterThan(1);
  });

  it('chooses a best-quality algorithm chain from genre and source risk', () => {
    const clubProfile = createHighEndRemasterProfile(makeAnalysis({
      measured: {
        technical: {
          sampleRate: { value: 48000 },
          bitDepth: { value: 24 },
          channels: { value: 2 },
        },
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
        risks: {
          clippingOrOverLimitingRisk: { label: 'low' },
          phaseRisk: { label: 'low' },
          noiseRisk: { label: 'low' },
        },
      } as any,
      classification: {
        primaryGenreCandidates: [
          { label: 'electronic / dance', confidence: 0.71, explanation: 'test' },
        ],
        energyScore: { value: 8.2 },
      } as any,
    }));
    const repairProfile = createHighEndRemasterProfile(makeAnalysis({
      classification: {
        primaryGenreCandidates: [
          { label: 'metal / hard-rock', confidence: 0.69, explanation: 'test' },
        ],
        energyScore: { value: 9 },
      } as any,
    }));

    expect(clubProfile.algorithmSelection.engineName).toBe('AI Mastering Architect v2');
    expect(Number.isFinite(clubProfile.algorithmSelection.confidence)).toBe(true);
    expect(clubProfile.algorithmSelection.intent).toBe('club_density');
    expect(clubProfile.algorithmSelection.modules.dynamics).toBe('parallel-multiband-punch');
    expect(clubProfile.multibandDynamics.lowCrossoverHz).toBeGreaterThan(120);
    expect(repairProfile.algorithmSelection.intent).toBe('restoration_safe');
    expect(repairProfile.algorithmSelection.modules.limiter).toBe('conservative-true-peak');
    expect(repairProfile.dynamicEq.harsh.maxCutDb).toBeLessThanOrEqual(-7);
    expect(repairProfile.stereo.widthScale).toBeLessThanOrEqual(0.98);
  });

  it('keeps low-confidence genres from selecting a conflicting AI chain', () => {
    const profile = createHighEndRemasterProfile(makeAnalysis({
      measured: {
        technical: {
          sampleRate: { value: 48000 },
          bitDepth: { value: 24 },
          channels: { value: 2 },
        },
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
        stereo: {
          stereoWidth: { value: 0.48 },
          phaseCorrelation: { value: 0.7 },
        },
        risks: {
          clippingOrOverLimitingRisk: { label: 'low' },
          phaseRisk: { label: 'low' },
          noiseRisk: { label: 'low' },
        },
      } as any,
      classification: {
        primaryGenreCandidates: [
          { label: 'electronic / dance', confidence: 0.29, explanation: 'below cutoff' },
        ],
        energyScore: { value: 8 },
      } as any,
    }));

    expect(profile.genrePreset).toBe('pop / vocal-led');
    expect(profile.algorithmSelection.intent).not.toBe('club_density');
    expect(profile.algorithmSelection.reasons[0]).toContain('pop / vocal-led');
  });

  it('uses metal-specific multiband settings in the browser fallback', () => {
    const profile = createHighEndRemasterProfile(makeAnalysis({
      measured: {
        technical: {
          sampleRate: { value: 48000 },
          bitDepth: { value: 24 },
          channels: { value: 2 },
        },
        loudness: {
          integratedLoudnessLufs: { value: -14 },
          truePeakDbfs: { value: -4 },
        },
        spectral: {
          bassIntensity: { value: 0.48 },
          lowMidMuddiness: { value: 0.48 },
          brightness: { value: 0.72 },
          harshnessRisk: { value: 0.4 },
        },
        stereo: {
          stereoWidth: { value: 0.48 },
          phaseCorrelation: { value: 0.7 },
        },
        risks: {
          clippingOrOverLimitingRisk: { label: 'low' },
          phaseRisk: { label: 'low' },
          noiseRisk: { label: 'low' },
        },
      } as any,
      classification: {
        primaryGenreCandidates: [
          { label: 'metal / hard-rock', confidence: 0.72, explanation: 'test' },
        ],
        energyScore: { value: 8.6 },
      } as any,
    }));

    expect(profile.genrePreset).toBe('metal / hard-rock');
    expect(profile.multibandDynamics.mid.ratio).toBe(3.5);
    expect(profile.multibandDynamics.high.attackSeconds).toBe(0.003);
  });
});

describe('encodeWavFromChannels', () => {
  it('writes a valid 24-bit PCM WAV for release download', () => {
    const wav = encodeWavFromChannels({
      channels: [
        new Float32Array([0, 0.5, -0.5]),
        new Float32Array([0.25, -0.25, 0]),
      ],
      sampleRate: 48000,
      bitDepth: 24,
    });
    const view = new DataView(wav);
    const text = (start: number, length: number) => String.fromCharCode(...new Uint8Array(wav, start, length));

    expect(text(0, 4)).toBe('RIFF');
    expect(text(8, 4)).toBe('WAVE');
    expect(text(12, 4)).toBe('fmt ');
    expect(view.getUint16(20, true)).toBe(1);
    expect(view.getUint16(22, true)).toBe(2);
    expect(view.getUint32(24, true)).toBe(48000);
    expect(view.getUint16(34, true)).toBe(24);
    expect(text(36, 4)).toBe('data');
    expect(view.getUint32(40, true)).toBe(18);
    expect(wav.byteLength).toBe(62);
  });
});

describe('finalizeRemasterChannels', () => {
  const rmsDb = (channel: Float32Array) => {
    let sumSquares = 0;
    for (const sample of channel) sumSquares += sample * sample;
    return 20 * Math.log10(Math.sqrt(sumSquares / channel.length));
  };

  const peakDb = (channels: Float32Array[]) => {
    let peak = 0;
    for (const channel of channels) {
      for (const sample of channel) peak = Math.max(peak, Math.abs(sample));
    }
    return 20 * Math.log10(Math.max(peak, Number.EPSILON));
  };

  it('uses soft limiting so near-ceiling browser fallback remasters gain density', () => {
    const profile = createHighEndRemasterProfile(makeAnalysis({
      measured: {
        technical: {
          sampleRate: { value: 48000 },
          bitDepth: { value: 16 },
          channels: { value: 2 },
        },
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
        stereo: {
          stereoWidth: { value: 0.25 },
          phaseCorrelation: { value: 0.75 },
        },
        risks: {
          clippingOrOverLimitingRisk: { label: 'low' },
          phaseRisk: { label: 'low' },
          noiseRisk: { label: 'low' },
        },
      } as any,
    }));
    const left = new Float32Array(48000);
    const right = new Float32Array(48000);
    for (let i = 0; i < left.length; i++) {
      const t = i / 48000;
      const transient = t % 0.5 < 0.002 ? 0.88 * Math.exp(-(t % 0.5) * 1200) : 0;
      const body = Math.sin(2 * Math.PI * 110 * t) * 0.105;
      left[i] = Math.max(-0.88, Math.min(0.88, body + transient));
      right[i] = Math.max(-0.88, Math.min(0.88, body * 0.94 + transient * 0.96));
    }

    const inputRms = rmsDb(left);
    const finalized = finalizeRemasterChannels([left, right], profile);

    expect(rmsDb(finalized[0])).toBeGreaterThan(inputRms + 0.4);
    expect(peakDb(finalized)).toBeLessThanOrEqual(profile.output.peakCeilingDbfs + 0.1);
  });
});

describe('nameHighEndRemasterFile', () => {
  it('normalizes track names into remastered WAV filenames', () => {
    expect(nameHighEndRemasterFile('Night Drive.final.mp3')).toBe('Night Drive.final.remastered-24bit.wav');
    expect(nameHighEndRemasterFile('///')).toBe('remastered-24bit.wav');
  });
});
