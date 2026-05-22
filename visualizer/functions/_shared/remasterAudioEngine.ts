import type { TrackAnalysisResult } from './audioAnalysisEngine';

// ─── Interfaces ──────────────────────────────────────────────────────────────

export interface ServerRemasterProfile {
  output: {
    sampleRate: number;
    bitDepth: 24;
    peakCeilingDbfs: number;
    targetIntegratedLufs: number;
    maxPostGainDb: number;
  };
  eq: {
    highPassHz: number;
    lowShelfGainDb: number;
    lowMidGainDb: number;
    presenceGainDb: number;
    airGainDb: number;
  };
  dynamics: {
    thresholdDb: number;
    ratio: number;
    kneeDb: number;
    attackSeconds: number;
    releaseSeconds: number;
    makeupGainDb: number;
  };
  stereo: {
    widthScale: number;
  };
  genrePreset: string;
  multibandDynamics: {
    lowCrossoverHz: number;
    highCrossoverHz: number;
    low: BandDynamicsSettings;
    mid: BandDynamicsSettings;
    high: BandDynamicsSettings;
  };
  midSideEq: {
    mid: { lowMidGainDb: number; presenceHz: number; presenceGainDb: number; airGainDb: number };
    side: { lowMidGainDb: number; presenceGainDb: number; airGainDb: number };
  };
  tiltCorrectionDb: number;
  saturation: { enabled: boolean; driveDb: number; mix: number };
  limiter: { lookAheadMs: number; releaseMs: number };
  dynamicEq: DynamicEqProfile;
  algorithmSelection: MasteringAlgorithmSelection;
  releaseNotes: string[];
}

interface BandDynamicsSettings {
  thresholdDb: number;
  ratio: number;
  attackSeconds: number;
  releaseSeconds: number;
  makeupGainDb: number;
}

export type MasteringIntent = 'club_density' | 'vocal_polish' | 'natural_translation' | 'restoration_safe' | 'balanced_release';

export interface MasteringAlgorithmSelection {
  engineName: 'AI Mastering Architect v2';
  intent: MasteringIntent;
  confidence: number;
  modules: {
    eq: 'club-contour-ms-eq' | 'vocal-forward-ms-eq' | 'natural-broadband-ms-eq' | 'surgical-repair-ms-eq' | 'balanced-translation-ms-eq';
    dynamics: 'parallel-multiband-punch' | 'vocal-glue-multiband' | 'transparent-transient-preserve' | 'low-ratio-repair-control' | 'balanced-multiband-glue';
    stereo: 'mono-bass-wide-air' | 'mono-bass-vocal-focus' | 'natural-image-preserve' | 'phase-safe-narrow' | 'translation-safe-width';
    limiter: 'fast-punch-lookahead' | 'medium-vocal-lookahead' | 'slow-transparent-lookahead' | 'conservative-true-peak' | 'balanced-lookahead';
    restoration: 'clean-source' | 'noise-aware' | 'clip-safe';
  };
  scoring: {
    genreConfidence: number;
    sourceRisk: number;
    tonalRepairNeed: number;
    dynamicsOpportunity: number;
  };
  reasons: string[];
}

export interface DynamicEqBandProfile {
  frequencyHz: number;
  q: number;
  thresholdDb: number;
  ratio: number;
  attackSeconds: number;
  releaseSeconds: number;
  maxCutDb: number;
}

export interface DynamicEqProfile {
  mud: DynamicEqBandProfile;
  harsh: DynamicEqBandProfile;
}

export interface GenreMasteringPreset {
  label: string;
  targetLufs: number;
  eq: {
    mid: { lowShelfGainDb: number; lowMidHz: number; lowMidGainDb: number; presenceHz: number; presenceGainDb: number; airGainDb: number };
    side: { lowMidGainDb: number; presenceGainDb: number; airGainDb: number };
    spectralTiltTarget: number;
  };
  dynamics: {
    low: { thresholdDb: number; ratio: number; attackS: number; releaseS: number; makeupDb: number };
    mid: { thresholdDb: number; ratio: number; attackS: number; releaseS: number; makeupDb: number };
    high: { thresholdDb: number; ratio: number; attackS: number; releaseS: number; makeupDb: number };
  };
  stereo: { bassMonoHz: number; midWidth: number; highWidth: number };
  limiter: { lookAheadMs: number; releaseMs: number };
  saturation: { enabled: boolean; driveDb: number; mix: number };
}

export interface RemasterQualityMetrics {
  integratedLoudnessLufs: number;
  rmsDbfs: number;
  estimatedTruePeakDbfs: number;
  samplePeakDbfs: number;
  crestFactorDb: number;
  dynamicRangeEstimateDb: number;
  stereoWidth: number;
  phaseCorrelation: number;
  clippedSampleRatio: number;
}

export interface RemasterQualityReport {
  input: RemasterQualityMetrics;
  output: RemasterQualityMetrics;
  delta: {
    integratedLoudnessLu: number;
    rmsDb: number;
    truePeakDb: number;
    crestFactorDb: number;
    dynamicRangeDb: number;
    stereoWidth: number;
    phaseCorrelation: number;
  };
  targetIntegratedLufs: number;
  peakCeilingDbfs: number;
  loudnessLiftDb: number;
  limiterGainReductionDb: number;
  materialChange: 'clear' | 'subtle' | 'none';
  releaseReadiness: 'ready' | 'review' | 'blocked';
  warnings: string[];
}

interface ParsedWav {
  sampleRate: number;
  channels: number;
  bitDepth: number;
  audioFormat: number;
  samples: Float32Array[];
}

export interface RenderHighEndWavInput {
  audioFile: File;
  analysis: TrackAnalysisResult;
  options?: { referenceAnalysis?: TrackAnalysisResult };
}

export interface RenderHighEndWavResult {
  wavBuffer: ArrayBuffer;
  fileName: string;
  mimeType: 'audio/wav';
  profile: ServerRemasterProfile;
  qualityReport: RemasterQualityReport;
}

export class RemasterAudioUnsupportedError extends Error {
  status = 415;
  code = 'PCM_WAV_REQUIRED';

  constructor(message: string) {
    super(message);
    this.name = 'RemasterAudioUnsupportedError';
  }
}

// ─── Utility Functions ───────────────────────────────────────────────────────

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const round = (value: number, decimals = 2) => Number(value.toFixed(decimals));
const dbToGain = (db: number) => Math.pow(10, db / 20);
const gainToDb = (gain: number) => gain > 0 ? 20 * Math.log10(gain) : -120;

const readMetric = (candidate: any, fallback: number) => {
  const value = candidate?.value ?? candidate;
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
};

const readScore = (candidate: any, fallback: number) => {
  const value = candidate?.value ?? candidate?.score ?? candidate;
  return typeof value === 'number' && Number.isFinite(value) ? clamp(value, 0, 1) : fallback;
};

const readsAsRisk = (candidate: any) => {
  const label = String(candidate?.label ?? '').toLowerCase();
  return label === 'medium' || label === 'high' || label.includes('clip') || label.includes('limit');
};

const bytesToAscii = (bytes: Uint8Array, start: number, end: number) => (
  String.fromCharCode(...bytes.slice(start, end))
);

const writeAscii = (view: DataView, offset: number, value: string) => {
  for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
};

// ─── Genre Mastering Presets ─────────────────────────────────────────────────

const GENRE_MASTERING_PRESETS: Record<string, GenreMasteringPreset> = {
  'electronic / dance': {
    label: 'electronic / dance',
    targetLufs: -11,
    eq: {
      mid: { lowShelfGainDb: 0.8, lowMidHz: 280, lowMidGainDb: -1.8, presenceHz: 3500, presenceGainDb: -0.6, airGainDb: 1.2 },
      side: { lowMidGainDb: -0.4, presenceGainDb: 0.3, airGainDb: 1.8 },
      spectralTiltTarget: -2.5,
    },
    dynamics: {
      low: { thresholdDb: -16, ratio: 2.5, attackS: 0.04, releaseS: 0.12, makeupDb: 1.2 },
      mid: { thresholdDb: -18, ratio: 2.8, attackS: 0.012, releaseS: 0.08, makeupDb: 1.5 },
      high: { thresholdDb: -20, ratio: 2.0, attackS: 0.005, releaseS: 0.15, makeupDb: 0.8 },
    },
    stereo: { bassMonoHz: 120, midWidth: 1.04, highWidth: 1.12 },
    limiter: { lookAheadMs: 5, releaseMs: 50 },
    saturation: { enabled: true, driveDb: 2.5, mix: 0.15 },
  },
  'hip-hop / bass-forward': {
    label: 'hip-hop / bass-forward',
    targetLufs: -10,
    eq: {
      mid: { lowShelfGainDb: 1.4, lowMidHz: 300, lowMidGainDb: -1.2, presenceHz: 3200, presenceGainDb: 1.2, airGainDb: 0.6 },
      side: { lowMidGainDb: -0.8, presenceGainDb: 0.2, airGainDb: 1.0 },
      spectralTiltTarget: -2.0,
    },
    dynamics: {
      low: { thresholdDb: -14, ratio: 3.0, attackS: 0.035, releaseS: 0.1, makeupDb: 1.8 },
      mid: { thresholdDb: -16, ratio: 2.5, attackS: 0.015, releaseS: 0.08, makeupDb: 1.2 },
      high: { thresholdDb: -22, ratio: 1.8, attackS: 0.006, releaseS: 0.12, makeupDb: 0.5 },
    },
    stereo: { bassMonoHz: 100, midWidth: 1.02, highWidth: 1.08 },
    limiter: { lookAheadMs: 5, releaseMs: 40 },
    saturation: { enabled: true, driveDb: 3.0, mix: 0.12 },
  },
  'pop / vocal-led': {
    label: 'pop / vocal-led',
    targetLufs: -13,
    eq: {
      mid: { lowShelfGainDb: 0.4, lowMidHz: 260, lowMidGainDb: -1.5, presenceHz: 4200, presenceGainDb: 1.0, airGainDb: 1.5 },
      side: { lowMidGainDb: -0.6, presenceGainDb: -0.3, airGainDb: 2.0 },
      spectralTiltTarget: -3.0,
    },
    dynamics: {
      low: { thresholdDb: -18, ratio: 2.2, attackS: 0.03, releaseS: 0.12, makeupDb: 0.8 },
      mid: { thresholdDb: -16, ratio: 2.8, attackS: 0.01, releaseS: 0.1, makeupDb: 1.4 },
      high: { thresholdDb: -20, ratio: 2.0, attackS: 0.005, releaseS: 0.14, makeupDb: 0.6 },
    },
    stereo: { bassMonoHz: 100, midWidth: 1.03, highWidth: 1.10 },
    limiter: { lookAheadMs: 5, releaseMs: 60 },
    saturation: { enabled: false, driveDb: 0, mix: 0 },
  },
  'rock / alternative': {
    label: 'rock / alternative',
    targetLufs: -12,
    eq: {
      mid: { lowShelfGainDb: 0.6, lowMidHz: 250, lowMidGainDb: -2.0, presenceHz: 4800, presenceGainDb: 0.8, airGainDb: 1.8 },
      side: { lowMidGainDb: -0.4, presenceGainDb: 0.4, airGainDb: 1.4 },
      spectralTiltTarget: -2.8,
    },
    dynamics: {
      low: { thresholdDb: -16, ratio: 2.8, attackS: 0.035, releaseS: 0.1, makeupDb: 1.0 },
      mid: { thresholdDb: -18, ratio: 3.0, attackS: 0.01, releaseS: 0.08, makeupDb: 1.6 },
      high: { thresholdDb: -18, ratio: 2.2, attackS: 0.004, releaseS: 0.12, makeupDb: 0.8 },
    },
    stereo: { bassMonoHz: 110, midWidth: 1.05, highWidth: 1.14 },
    limiter: { lookAheadMs: 4, releaseMs: 45 },
    saturation: { enabled: true, driveDb: 2.0, mix: 0.18 },
  },
  'ambient / downtempo': {
    label: 'ambient / downtempo',
    targetLufs: -17,
    eq: {
      mid: { lowShelfGainDb: 0.3, lowMidHz: 240, lowMidGainDb: -0.6, presenceHz: 3800, presenceGainDb: 0.3, airGainDb: 1.6 },
      side: { lowMidGainDb: -0.2, presenceGainDb: 0.2, airGainDb: 2.2 },
      spectralTiltTarget: -4.0,
    },
    dynamics: {
      low: { thresholdDb: -22, ratio: 1.6, attackS: 0.05, releaseS: 0.18, makeupDb: 0.3 },
      mid: { thresholdDb: -24, ratio: 1.5, attackS: 0.025, releaseS: 0.2, makeupDb: 0.2 },
      high: { thresholdDb: -26, ratio: 1.4, attackS: 0.01, releaseS: 0.22, makeupDb: 0.1 },
    },
    stereo: { bassMonoHz: 80, midWidth: 1.06, highWidth: 1.16 },
    limiter: { lookAheadMs: 8, releaseMs: 120 },
    saturation: { enabled: false, driveDb: 0, mix: 0 },
  },
  'r&b / soul': {
    label: 'r&b / soul',
    targetLufs: -12,
    eq: {
      mid: { lowShelfGainDb: 1.0, lowMidHz: 280, lowMidGainDb: -1.0, presenceHz: 3600, presenceGainDb: 1.2, airGainDb: 1.0 },
      side: { lowMidGainDb: -0.5, presenceGainDb: 0, airGainDb: 1.4 },
      spectralTiltTarget: -2.8,
    },
    dynamics: {
      low: { thresholdDb: -16, ratio: 2.4, attackS: 0.035, releaseS: 0.12, makeupDb: 1.0 },
      mid: { thresholdDb: -16, ratio: 2.6, attackS: 0.012, releaseS: 0.1, makeupDb: 1.2 },
      high: { thresholdDb: -22, ratio: 1.8, attackS: 0.006, releaseS: 0.14, makeupDb: 0.4 },
    },
    stereo: { bassMonoHz: 100, midWidth: 1.04, highWidth: 1.10 },
    limiter: { lookAheadMs: 5, releaseMs: 55 },
    saturation: { enabled: true, driveDb: 1.5, mix: 0.10 },
  },
  'classical / orchestral': {
    label: 'classical / orchestral',
    targetLufs: -20,
    eq: {
      mid: { lowShelfGainDb: 0.2, lowMidHz: 220, lowMidGainDb: -0.4, presenceHz: 4000, presenceGainDb: 0.3, airGainDb: 1.2 },
      side: { lowMidGainDb: -0.2, presenceGainDb: 0.3, airGainDb: 1.6 },
      spectralTiltTarget: -4.5,
    },
    dynamics: {
      low: { thresholdDb: -24, ratio: 1.4, attackS: 0.06, releaseS: 0.25, makeupDb: 0.2 },
      mid: { thresholdDb: -26, ratio: 1.3, attackS: 0.03, releaseS: 0.3, makeupDb: 0.1 },
      high: { thresholdDb: -28, ratio: 1.2, attackS: 0.015, releaseS: 0.3, makeupDb: 0.1 },
    },
    stereo: { bassMonoHz: 80, midWidth: 1.0, highWidth: 1.04 },
    limiter: { lookAheadMs: 10, releaseMs: 200 },
    saturation: { enabled: false, driveDb: 0, mix: 0 },
  },
  'jazz': {
    label: 'jazz',
    targetLufs: -18,
    eq: {
      mid: { lowShelfGainDb: 0.3, lowMidHz: 240, lowMidGainDb: -0.5, presenceHz: 3800, presenceGainDb: 0.5, airGainDb: 1.4 },
      side: { lowMidGainDb: -0.3, presenceGainDb: 0.3, airGainDb: 1.8 },
      spectralTiltTarget: -3.8,
    },
    dynamics: {
      low: { thresholdDb: -20, ratio: 1.8, attackS: 0.04, releaseS: 0.18, makeupDb: 0.4 },
      mid: { thresholdDb: -22, ratio: 1.6, attackS: 0.02, releaseS: 0.2, makeupDb: 0.3 },
      high: { thresholdDb: -24, ratio: 1.5, attackS: 0.01, releaseS: 0.22, makeupDb: 0.2 },
    },
    stereo: { bassMonoHz: 80, midWidth: 1.03, highWidth: 1.08 },
    limiter: { lookAheadMs: 8, releaseMs: 150 },
    saturation: { enabled: false, driveDb: 0, mix: 0 },
  },
  'metal / hard-rock': {
    label: 'metal / hard-rock',
    targetLufs: -10,
    eq: {
      mid: { lowShelfGainDb: 0.8, lowMidHz: 300, lowMidGainDb: -2.5, presenceHz: 5200, presenceGainDb: 0.6, airGainDb: 1.4 },
      side: { lowMidGainDb: -0.6, presenceGainDb: 0.5, airGainDb: 1.2 },
      spectralTiltTarget: -2.2,
    },
    dynamics: {
      low: { thresholdDb: -14, ratio: 3.2, attackS: 0.03, releaseS: 0.08, makeupDb: 1.4 },
      mid: { thresholdDb: -14, ratio: 3.5, attackS: 0.008, releaseS: 0.06, makeupDb: 2.0 },
      high: { thresholdDb: -16, ratio: 2.5, attackS: 0.003, releaseS: 0.1, makeupDb: 1.0 },
    },
    stereo: { bassMonoHz: 120, midWidth: 1.06, highWidth: 1.16 },
    limiter: { lookAheadMs: 3, releaseMs: 30 },
    saturation: { enabled: true, driveDb: 4.0, mix: 0.20 },
  },
  'country': {
    label: 'country',
    targetLufs: -13,
    eq: {
      mid: { lowShelfGainDb: 0.4, lowMidHz: 250, lowMidGainDb: -1.2, presenceHz: 4400, presenceGainDb: 0.8, airGainDb: 1.6 },
      side: { lowMidGainDb: -0.3, presenceGainDb: 0.2, airGainDb: 1.8 },
      spectralTiltTarget: -3.2,
    },
    dynamics: {
      low: { thresholdDb: -18, ratio: 2.0, attackS: 0.035, releaseS: 0.12, makeupDb: 0.6 },
      mid: { thresholdDb: -18, ratio: 2.4, attackS: 0.012, releaseS: 0.1, makeupDb: 1.0 },
      high: { thresholdDb: -20, ratio: 1.8, attackS: 0.005, releaseS: 0.14, makeupDb: 0.4 },
    },
    stereo: { bassMonoHz: 100, midWidth: 1.03, highWidth: 1.10 },
    limiter: { lookAheadMs: 5, releaseMs: 70 },
    saturation: { enabled: false, driveDb: 0, mix: 0 },
  },
  'singer-songwriter / acoustic': {
    label: 'singer-songwriter / acoustic',
    targetLufs: -16,
    eq: {
      mid: { lowShelfGainDb: 0.2, lowMidHz: 240, lowMidGainDb: -0.8, presenceHz: 4000, presenceGainDb: 0.6, airGainDb: 1.8 },
      side: { lowMidGainDb: -0.3, presenceGainDb: -0.2, airGainDb: 2.0 },
      spectralTiltTarget: -3.5,
    },
    dynamics: {
      low: { thresholdDb: -20, ratio: 1.8, attackS: 0.04, releaseS: 0.16, makeupDb: 0.4 },
      mid: { thresholdDb: -20, ratio: 2.0, attackS: 0.015, releaseS: 0.14, makeupDb: 0.6 },
      high: { thresholdDb: -22, ratio: 1.6, attackS: 0.008, releaseS: 0.18, makeupDb: 0.3 },
    },
    stereo: { bassMonoHz: 80, midWidth: 1.02, highWidth: 1.06 },
    limiter: { lookAheadMs: 6, releaseMs: 100 },
    saturation: { enabled: false, driveDb: 0, mix: 0 },
  },
  'lo-fi / chillhop': {
    label: 'lo-fi / chillhop',
    targetLufs: -14,
    eq: {
      mid: { lowShelfGainDb: 0.8, lowMidHz: 280, lowMidGainDb: -0.6, presenceHz: 3400, presenceGainDb: -0.4, airGainDb: -0.2 },
      side: { lowMidGainDb: -0.2, presenceGainDb: -0.2, airGainDb: 0.6 },
      spectralTiltTarget: -2.5,
    },
    dynamics: {
      low: { thresholdDb: -16, ratio: 2.2, attackS: 0.035, releaseS: 0.12, makeupDb: 0.8 },
      mid: { thresholdDb: -18, ratio: 2.0, attackS: 0.015, releaseS: 0.1, makeupDb: 0.6 },
      high: { thresholdDb: -24, ratio: 1.4, attackS: 0.01, releaseS: 0.16, makeupDb: 0.2 },
    },
    stereo: { bassMonoHz: 100, midWidth: 1.04, highWidth: 1.08 },
    limiter: { lookAheadMs: 6, releaseMs: 80 },
    saturation: { enabled: true, driveDb: 2.0, mix: 0.22 },
  },
};

const DEFAULT_PRESET = GENRE_MASTERING_PRESETS['pop / vocal-led'];

const splitGenreLabel = (label: string) => label.toLowerCase().split(' / ').map(part => part.trim()).filter(Boolean);
const genrePartMatches = (keyPart: string, labelPart: string) => (
  keyPart === labelPart ||
  (keyPart.length >= 5 && labelPart.includes(keyPart)) ||
  (labelPart.length >= 5 && keyPart.includes(labelPart))
);
const genreKeyMatchesLabel = (key: string, label: string) => {
  const keyParts = splitGenreLabel(key);
  const labelParts = splitGenreLabel(label);
  return keyParts.some(keyPart => labelParts.some(labelPart => genrePartMatches(keyPart, labelPart)));
};

export const resolveGenrePreset = (analysis: TrackAnalysisResult): GenreMasteringPreset => {
  const candidates = analysis.classification?.primaryGenreCandidates || [];
  const topGenre = candidates[0];
  if (!topGenre || topGenre.confidence < 0.30) return DEFAULT_PRESET;
  const label = topGenre.label.toLowerCase();
  for (const [key, preset] of Object.entries(GENRE_MASTERING_PRESETS)) {
    if (genreKeyMatchesLabel(key, label)) return preset;
  }
  return DEFAULT_PRESET;
};

const isGenre = (label: string, fragments: string[]) => (
  fragments.some(fragment => label.includes(fragment))
);

const selectMasteringAlgorithms = (
  analysis: TrackAnalysisResult,
  preset: GenreMasteringPreset,
  metrics: {
    bass: number;
    muddiness: number;
    brightness: number;
    harshness: number;
    integratedLufs: number;
    truePeakDbfs: number;
    dynamicRangeDb: number;
    stereoWidth: number;
    phaseCorrelation: number;
    clippingOrLimited: boolean;
    phaseRisk: boolean;
    noisy: boolean;
    hotSource: boolean;
    quietSource: boolean;
  }
): MasteringAlgorithmSelection => {
  const topGenre = analysis.classification?.primaryGenreCandidates?.[0];
  const confidentGenre = topGenre && topGenre.confidence >= 0.30 ? topGenre : null;
  const label = String(confidentGenre?.label || preset.label).toLowerCase();
  const genreConfidence = clamp(confidentGenre?.confidence ?? 0.30, 0, 1);
  const energy = clamp(readMetric(analysis.classification?.energyScore?.value, 5) / 10, 0, 1);
  const sourceRisk = clamp(
    (metrics.hotSource ? 0.36 : 0) +
    (metrics.clippingOrLimited ? 0.28 : 0) +
    (metrics.truePeakDbfs > -0.7 ? 0.14 : 0) +
    (metrics.phaseRisk ? 0.12 : 0) +
    (metrics.noisy ? 0.10 : 0),
    0,
    1
  );
  const tonalRepairNeed = clamp(
    metrics.muddiness * 0.34 +
    metrics.harshness * 0.34 +
    Math.max(0, 0.32 - metrics.brightness) * 0.8 +
    (metrics.noisy ? 0.1 : 0),
    0,
    1
  );
  const dynamicsOpportunity = clamp(
    (metrics.quietSource ? 0.22 : 0) +
    Math.max(0, 0.62 - sourceRisk) * 0.32 +
    clamp(metrics.dynamicRangeDb / 18, 0, 1) * 0.26 +
    energy * 0.2,
    0,
    1
  );
  const clubGenre = isGenre(label, ['electronic', 'dance', 'hip-hop', 'bass-forward', 'metal', 'hard-rock']);
  const vocalGenre = isGenre(label, ['pop', 'vocal', 'r&b', 'soul', 'country', 'singer-songwriter']);
  const naturalGenre = isGenre(label, ['classical', 'orchestral', 'jazz', 'acoustic', 'ambient', 'downtempo']);

  let intent: MasteringIntent = 'balanced_release';
  if (sourceRisk >= 0.56) intent = 'restoration_safe';
  else if (clubGenre && metrics.bass > 0.45 && energy > 0.52) intent = 'club_density';
  else if (naturalGenre && metrics.dynamicRangeDb > 8) intent = 'natural_translation';
  else if (vocalGenre) intent = 'vocal_polish';

  const modules: MasteringAlgorithmSelection['modules'] = intent === 'restoration_safe'
    ? {
      eq: 'surgical-repair-ms-eq',
      dynamics: 'low-ratio-repair-control',
      stereo: 'phase-safe-narrow',
      limiter: 'conservative-true-peak',
      restoration: metrics.clippingOrLimited ? 'clip-safe' : metrics.noisy ? 'noise-aware' : 'clean-source',
    }
    : intent === 'club_density'
      ? {
        eq: 'club-contour-ms-eq',
        dynamics: 'parallel-multiband-punch',
        stereo: 'mono-bass-wide-air',
        limiter: 'fast-punch-lookahead',
        restoration: metrics.noisy ? 'noise-aware' : 'clean-source',
      }
      : intent === 'vocal_polish'
        ? {
          eq: 'vocal-forward-ms-eq',
          dynamics: 'vocal-glue-multiband',
          stereo: 'mono-bass-vocal-focus',
          limiter: 'medium-vocal-lookahead',
          restoration: metrics.noisy ? 'noise-aware' : 'clean-source',
        }
        : intent === 'natural_translation'
          ? {
            eq: 'natural-broadband-ms-eq',
            dynamics: 'transparent-transient-preserve',
            stereo: 'natural-image-preserve',
            limiter: 'slow-transparent-lookahead',
            restoration: metrics.noisy ? 'noise-aware' : 'clean-source',
          }
          : {
            eq: 'balanced-translation-ms-eq',
            dynamics: 'balanced-multiband-glue',
            stereo: 'translation-safe-width',
            limiter: 'balanced-lookahead',
            restoration: metrics.noisy ? 'noise-aware' : 'clean-source',
          };

  const confidence = round(clamp(
    0.38 +
    genreConfidence * 0.26 +
    Math.max(sourceRisk, tonalRepairNeed, dynamicsOpportunity) * 0.18 +
    (confidentGenre ? 0.08 : 0) +
    (metrics.phaseCorrelation > 0.2 ? 0.05 : 0),
    0,
    1
  ), 3);

  const reasons = [
    `genre=${label} (${round(genreConfidence, 2)} confidence)`,
    `sourceRisk=${round(sourceRisk, 2)}`,
    `tonalRepair=${round(tonalRepairNeed, 2)}`,
    `dynamicsOpportunity=${round(dynamicsOpportunity, 2)}`,
  ];

  if (intent === 'restoration_safe') reasons.push('hot, clipped, noisy, or phase-risk material forces conservative repair-first processing');
  if (intent === 'club_density') reasons.push('bass-forward energetic material gets punch-focused multiband control and a faster limiter');
  if (intent === 'natural_translation') reasons.push('dynamic acoustic-style material keeps slower, transparent dynamics and wider transient preservation');
  if (intent === 'vocal_polish') reasons.push('vocal-led material gets presence-focused M/S EQ and medium-release glue');

  return {
    engineName: 'AI Mastering Architect v2',
    intent,
    confidence,
    modules,
    scoring: {
      genreConfidence: round(genreConfidence, 3),
      sourceRisk: round(sourceRisk, 3),
      tonalRepairNeed: round(tonalRepairNeed, 3),
      dynamicsOpportunity: round(dynamicsOpportunity, 3),
    },
    reasons,
  };
};

const createDynamicEqProfile = (
  selection: MasteringAlgorithmSelection,
  muddiness: number,
  harshness: number,
  noisy: boolean
): DynamicEqProfile => {
  const repair = selection.intent === 'restoration_safe';
  const club = selection.intent === 'club_density';
  const natural = selection.intent === 'natural_translation';
  const mudCut = repair
    ? -6.5
    : club
      ? -4.5
      : natural
        ? -2.6
        : -3.2 - muddiness * 1.8;
  const harshCut = repair
    ? -8
    : noisy
      ? -6.5
      : natural
        ? -3.2
        : -4.2 - harshness * 2.6;

  return {
    mud: {
      frequencyHz: club ? 280 : 250,
      q: repair ? 1.18 : 1.0,
      thresholdDb: round(-20 - muddiness * 5 - (repair ? 2 : 0), 1),
      ratio: round(repair ? 3.4 : club ? 2.8 : 2.2 + muddiness * 0.9, 2),
      attackSeconds: repair ? 0.012 : 0.02,
      releaseSeconds: repair ? 0.22 : 0.15,
      maxCutDb: round(clamp(mudCut, -8, -1.8), 2),
    },
    harsh: {
      frequencyHz: repair ? 3800 : 4000,
      q: repair ? 1.35 : 1.2,
      thresholdDb: round(-23 - harshness * 5 - (repair ? 2 : 0), 1),
      ratio: round(repair ? 3.8 : 2.5 + harshness, 2),
      attackSeconds: 0.005,
      releaseSeconds: repair ? 0.08 : 0.06,
      maxCutDb: round(clamp(harshCut, -9, -2), 2),
    },
  };
};

// ─── WAV Parsing ─────────────────────────────────────────────────────────────

const readPcmSample = (view: DataView, offset: number, bitDepth: number, audioFormat: number) => {
  if (audioFormat === 3 && bitDepth === 32) return clamp(view.getFloat32(offset, true), -1, 1);
  if (bitDepth === 8) return (view.getUint8(offset) - 128) / 128;
  if (bitDepth === 16) return view.getInt16(offset, true) / 32768;
  if (bitDepth === 24) {
    let value = view.getUint8(offset) | (view.getUint8(offset + 1) << 8) | (view.getUint8(offset + 2) << 16);
    if (value & 0x800000) value |= 0xff000000;
    return value / 8388608;
  }
  return view.getInt32(offset, true) / 2147483648;
};

const parsePcmWav = (buffer: ArrayBuffer): ParsedWav => {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 44 || bytesToAscii(bytes, 0, 4) !== 'RIFF' || bytesToAscii(bytes, 8, 12) !== 'WAVE') {
    throw new RemasterAudioUnsupportedError('Server remaster currently requires a readable PCM WAV source.');
  }

  let offset = 12;
  let audioFormat = 0;
  let channels = 0;
  let sampleRate = 0;
  let bitDepth = 0;
  let blockAlign = 0;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= bytes.length) {
    const chunkId = bytesToAscii(bytes, offset, offset + 4);
    const chunkSize = view.getUint32(offset + 4, true);
    const chunkDataOffset = offset + 8;

    if (chunkId === 'fmt ') {
      audioFormat = view.getUint16(chunkDataOffset, true);
      channels = view.getUint16(chunkDataOffset + 2, true);
      sampleRate = view.getUint32(chunkDataOffset + 4, true);
      blockAlign = view.getUint16(chunkDataOffset + 12, true);
      bitDepth = view.getUint16(chunkDataOffset + 14, true);
    } else if (chunkId === 'data') {
      dataOffset = chunkDataOffset;
      dataSize = chunkSize;
      break;
    }

    offset = chunkDataOffset + chunkSize + (chunkSize % 2);
  }

  if (!channels || !sampleRate || !bitDepth || dataOffset < 0 || !dataSize || !blockAlign) {
    throw new RemasterAudioUnsupportedError('WAV source is missing required audio chunks.');
  }
  if (audioFormat !== 1 && audioFormat !== 3) {
    throw new RemasterAudioUnsupportedError('Server remaster supports PCM and 32-bit float WAV only.');
  }
  if (![8, 16, 24, 32].includes(bitDepth)) {
    throw new RemasterAudioUnsupportedError(`Unsupported WAV bit depth: ${bitDepth}.`);
  }

  const bytesPerSample = bitDepth / 8;
  const sampleCount = Math.floor(dataSize / blockAlign);
  const samples = Array.from({ length: channels }, () => new Float32Array(sampleCount));

  for (let frame = 0; frame < sampleCount; frame++) {
    for (let channel = 0; channel < channels; channel++) {
      samples[channel][frame] = readPcmSample(
        view,
        dataOffset + frame * blockAlign + channel * bytesPerSample,
        bitDepth,
        audioFormat
      );
    }
  }

  return { sampleRate, channels, bitDepth, audioFormat, samples };
};

// ─── DSP Core: Biquad Filter ────────────────────────────────────────────────

export class Biquad {
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private z1 = 0;
  private z2 = 0;

  private type: 'highpass' | 'lowpass' | 'lowshelf' | 'peaking' | 'highshelf' | 'bandpass';
  private sampleRate: number;
  private frequency: number;
  private q: number;

  constructor(type: 'highpass' | 'lowpass' | 'lowshelf' | 'peaking' | 'highshelf' | 'bandpass', sampleRate: number, frequency: number, q = 0.707, gainDb = 0) {
    this.type = type;
    this.sampleRate = sampleRate;
    this.frequency = frequency;
    this.q = q;
    this.updateCoefficients(gainDb);
  }

  public setGain(gainDb: number) {
    this.updateCoefficients(gainDb);
  }

  private updateCoefficients(gainDb: number) {
    const omega = 2 * Math.PI * clamp(this.frequency, 10, this.sampleRate * 0.45) / this.sampleRate;
    const sin = Math.sin(omega);
    const cos = Math.cos(omega);
    let b0 = 1;
    let b1 = 0;
    let b2 = 0;
    let a0 = 1;
    let a1 = 0;
    let a2 = 0;

    if (this.type === 'highpass') {
      const alpha = sin / (2 * this.q);
      b0 = (1 + cos) / 2;
      b1 = -(1 + cos);
      b2 = (1 + cos) / 2;
      a0 = 1 + alpha;
      a1 = -2 * cos;
      a2 = 1 - alpha;
    } else if (this.type === 'bandpass') {
      const alpha = sin / (2 * this.q);
      b0 = alpha;
      b1 = 0;
      b2 = -alpha;
      a0 = 1 + alpha;
      a1 = -2 * cos;
      a2 = 1 - alpha;
    } else if (this.type === 'lowpass') {
      const alpha = sin / (2 * this.q);
      b0 = (1 - cos) / 2;
      b1 = 1 - cos;
      b2 = (1 - cos) / 2;
      a0 = 1 + alpha;
      a1 = -2 * cos;
      a2 = 1 - alpha;
    } else if (this.type === 'peaking') {
      const alpha = sin / (2 * this.q);
      const amp = Math.pow(10, gainDb / 40);
      b0 = 1 + alpha * amp;
      b1 = -2 * cos;
      b2 = 1 - alpha * amp;
      a0 = 1 + alpha / amp;
      a1 = -2 * cos;
      a2 = 1 - alpha / amp;
    } else {
      const amp = Math.pow(10, gainDb / 40);
      const alpha = sin / Math.SQRT2;
      const shelf = 2 * Math.sqrt(amp) * alpha;
      if (this.type === 'lowshelf') {
        b0 = amp * ((amp + 1) - (amp - 1) * cos + shelf);
        b1 = 2 * amp * ((amp - 1) - (amp + 1) * cos);
        b2 = amp * ((amp + 1) - (amp - 1) * cos - shelf);
        a0 = (amp + 1) + (amp - 1) * cos + shelf;
        a1 = -2 * ((amp - 1) + (amp + 1) * cos);
        a2 = (amp + 1) + (amp - 1) * cos - shelf;
      } else {
        b0 = amp * ((amp + 1) + (amp - 1) * cos + shelf);
        b1 = -2 * amp * ((amp - 1) + (amp + 1) * cos);
        b2 = amp * ((amp + 1) + (amp - 1) * cos - shelf);
        a0 = (amp + 1) - (amp - 1) * cos + shelf;
        a1 = 2 * ((amp - 1) - (amp + 1) * cos);
        a2 = (amp + 1) - (amp - 1) * cos - shelf;
      }
    }

    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = a1 / a0;
    this.a2 = a2 / a0;
  }

  process(sample: number) {
    const out = this.b0 * sample + this.z1;
    this.z1 = this.b1 * sample - this.a1 * out + this.z2;
    this.z2 = this.b2 * sample - this.a2 * out;
    return out;
  }
}

// ─── DSP: Adaptive Dynamic EQ ─────────────────────────────────────────────────

export class DynamicEQBand {
  private filter: Biquad;
  private detector: Biquad;
  private thresholdDb: number;
  private ratio: number;
  private attackCoef: number;
  private releaseCoef: number;
  private envelope = 0;
  private maxCutDb: number;
  private currentGainDb = 0;
  private sampleCounter = 0;
  private updateRate = 32;

  constructor(sampleRate: number, frequency: number, q: number, thresholdDb: number, ratio: number, attackS: number, releaseS: number, maxCutDb: number) {
    this.filter = new Biquad('peaking', sampleRate, frequency, q, 0);
    this.detector = new Biquad('bandpass', sampleRate, frequency, q, 0);
    this.thresholdDb = thresholdDb;
    this.ratio = ratio;
    this.attackCoef = Math.exp(-1 / (attackS * sampleRate));
    this.releaseCoef = Math.exp(-1 / (releaseS * sampleRate));
    this.maxCutDb = maxCutDb;
  }

  process(sample: number): number {
    // Envelope follower on the bandpass detector
    const det = this.detector.process(sample);
    const absDet = Math.abs(det);
    
    if (absDet > this.envelope) {
      this.envelope = this.attackCoef * this.envelope + (1 - this.attackCoef) * absDet;
    } else {
      this.envelope = this.releaseCoef * this.envelope + (1 - this.releaseCoef) * absDet;
    }

    if (this.sampleCounter++ >= this.updateRate) {
      this.sampleCounter = 0;
      const envDb = this.envelope > 0.000001 ? 20 * Math.log10(this.envelope) : -100;
      let targetGainDb = 0;
      
      if (envDb > this.thresholdDb) {
        const excess = envDb - this.thresholdDb;
        targetGainDb = -(excess * (1 - 1 / this.ratio));
        if (targetGainDb < this.maxCutDb) targetGainDb = this.maxCutDb;
      }
      
      // Update filter coefficients smoothly if changed
      if (Math.abs(targetGainDb - this.currentGainDb) > 0.05) {
        // Simple smoothing for coefficient updates
        this.currentGainDb = this.currentGainDb * 0.8 + targetGainDb * 0.2;
        this.filter.setGain(this.currentGainDb);
      }
    }

    return this.filter.process(sample);
  }
}

// ─── DSP: Linkwitz-Riley 4th-Order Crossover ────────────────────────────────

class LinkwitzRileyFilter {
  private f1: Biquad;
  private f2: Biquad;

  constructor(type: 'highpass' | 'lowpass', sampleRate: number, frequency: number) {
    this.f1 = new Biquad(type, sampleRate, frequency, 0.707);
    this.f2 = new Biquad(type, sampleRate, frequency, 0.707);
  }

  process(sample: number): number {
    return this.f2.process(this.f1.process(sample));
  }
}

// ─── DSP: 3-Band Multiband Compressor ───────────────────────────────────────

class MultibandCompressor {
  private lowLP: LinkwitzRileyFilter;
  private midHP: LinkwitzRileyFilter;
  private midLP: LinkwitzRileyFilter;
  private highHP: LinkwitzRileyFilter;
  private lowDetector = 0;
  private midDetector = 0;
  private highDetector = 0;
  private lowReduction = 0;
  private midReduction = 0;
  private highReduction = 0;
  private lowAttack: number;
  private lowRelease: number;
  private midAttack: number;
  private midRelease: number;
  private highAttack: number;
  private highRelease: number;
  private lowSettings: BandDynamicsSettings;
  private midSettings: BandDynamicsSettings;
  private highSettings: BandDynamicsSettings;

  constructor(sampleRate: number, lowCrossover: number, highCrossover: number, settings: ServerRemasterProfile['multibandDynamics']) {
    this.lowLP = new LinkwitzRileyFilter('lowpass', sampleRate, lowCrossover);
    this.midHP = new LinkwitzRileyFilter('highpass', sampleRate, lowCrossover);
    this.midLP = new LinkwitzRileyFilter('lowpass', sampleRate, highCrossover);
    this.highHP = new LinkwitzRileyFilter('highpass', sampleRate, highCrossover);
    this.lowSettings = settings.low;
    this.midSettings = settings.mid;
    this.highSettings = settings.high;
    this.lowAttack = Math.exp(-1 / Math.max(1, sampleRate * settings.low.attackSeconds));
    this.lowRelease = Math.exp(-1 / Math.max(1, sampleRate * settings.low.releaseSeconds));
    this.midAttack = Math.exp(-1 / Math.max(1, sampleRate * settings.mid.attackSeconds));
    this.midRelease = Math.exp(-1 / Math.max(1, sampleRate * settings.mid.releaseSeconds));
    this.highAttack = Math.exp(-1 / Math.max(1, sampleRate * settings.high.attackSeconds));
    this.highRelease = Math.exp(-1 / Math.max(1, sampleRate * settings.high.releaseSeconds));
  }

  process(sample: number): number {
    const low = this.lowLP.process(sample);
    const mid = this.midLP.process(this.midHP.process(sample));
    const high = this.highHP.process(sample);
    return this.compressBand(low, 'low') + this.compressBand(mid, 'mid') + this.compressBand(high, 'high');
  }

  private compressBand(sample: number, band: 'low' | 'mid' | 'high'): number {
    const level = Math.abs(sample);
    const settings = band === 'low' ? this.lowSettings : band === 'mid' ? this.midSettings : this.highSettings;
    const attackCoeff = band === 'low' ? this.lowAttack : band === 'mid' ? this.midAttack : this.highAttack;
    const releaseCoeff = band === 'low' ? this.lowRelease : band === 'mid' ? this.midRelease : this.highRelease;

    let detector = band === 'low' ? this.lowDetector : band === 'mid' ? this.midDetector : this.highDetector;
    detector = level > detector
      ? attackCoeff * detector + (1 - attackCoeff) * level
      : releaseCoeff * detector + (1 - releaseCoeff) * level;

    if (band === 'low') this.lowDetector = detector;
    else if (band === 'mid') this.midDetector = detector;
    else this.highDetector = detector;

    const levelDb = gainToDb(detector);
    const over = levelDb - settings.thresholdDb;
    let reductionDb = 0;
    if (over > 0) reductionDb = over - over / Math.max(1, settings.ratio);

    let smoothed = band === 'low' ? this.lowReduction : band === 'mid' ? this.midReduction : this.highReduction;
    const smoothCoeff = reductionDb > smoothed ? attackCoeff : releaseCoeff;
    smoothed = smoothCoeff * smoothed + (1 - smoothCoeff) * reductionDb;

    if (band === 'low') this.lowReduction = smoothed;
    else if (band === 'mid') this.midReduction = smoothed;
    else this.highReduction = smoothed;

    return sample * dbToGain(-smoothed) * dbToGain(settings.makeupGainDb);
  }
}

// ─── DSP: Look-Ahead Brickwall Limiter ──────────────────────────────────────

class LookAheadLimiter {
  private buffer: Float32Array;
  private gainBuffer: Float32Array;
  private bufferSize: number;
  private writePos = 0;
  private readPos = 0;
  private ceiling: number;
  private releaseCoeff: number;
  private currentGain = 1;
  private maxReductionDb = 0;
  private filled = 0;

  constructor(sampleRate: number, ceilingDbfs: number, lookAheadMs: number, releaseMs: number) {
    this.bufferSize = Math.max(1, Math.ceil(sampleRate * lookAheadMs / 1000));
    this.buffer = new Float32Array(this.bufferSize);
    this.gainBuffer = new Float32Array(this.bufferSize).fill(1);
    this.ceiling = dbToGain(ceilingDbfs);
    this.releaseCoeff = Math.exp(-1 / Math.max(1, sampleRate * releaseMs / 1000));
  }

  process(sample: number): number {
    this.buffer[this.writePos] = sample;
    this.filled = Math.min(this.filled + 1, this.bufferSize);

    // Find peak in look-ahead window
    let peak = 0;
    for (let i = 0; i < this.filled; i++) {
      peak = Math.max(peak, Math.abs(this.buffer[i]));
    }

    const targetGain = peak > this.ceiling ? this.ceiling / peak : 1;

    // Instant attack, smooth release
    if (targetGain < this.currentGain) {
      this.currentGain = targetGain;
    } else {
      this.currentGain = this.releaseCoeff * this.currentGain + (1 - this.releaseCoeff) * targetGain;
    }
    this.currentGain = Math.min(1, this.currentGain);
    this.gainBuffer[this.writePos] = this.currentGain;

    const delayed = this.buffer[this.readPos];
    const gain = this.gainBuffer[this.readPos];
    if (gain < 1) {
      const reductionDb = Math.abs(gainToDb(gain));
      this.maxReductionDb = Math.max(this.maxReductionDb, reductionDb);
    }

    this.writePos = (this.writePos + 1) % this.bufferSize;
    this.readPos = (this.readPos + 1) % this.bufferSize;

    return delayed * gain;
  }

  getMaxReductionDb(): number { return this.maxReductionDb; }
}

// ─── DSP: TPDF Dithering ────────────────────────────────────────────────────

let ditherState = 1;
const xorshift32 = () => {
  ditherState ^= ditherState << 13;
  ditherState ^= ditherState >> 17;
  ditherState ^= ditherState << 5;
  return ditherState;
};

const tpdfDither = (bitDepth: number): number => {
  const scale = 1.0 / (1 << (bitDepth - 1));
  const r1 = xorshift32() / 2147483648;
  const r2 = xorshift32() / 2147483648;
  return (r1 + r2 - 1) * scale;
};

// ─── DSP: Harmonic Saturation ───────────────────────────────────────────────

const applySaturation = (sample: number, driveDb: number, mix: number): number => {
  if (mix <= 0 || driveDb <= 0) return sample;
  const drive = dbToGain(driveDb);
  const driven = sample * drive;
  const tanhDrive = Math.tanh(drive);
  const saturated = tanhDrive > 0 ? Math.tanh(driven) / tanhDrive : driven;
  return sample * (1 - mix) + saturated * mix;
};

// ─── DSP: Spectral Tilt Correction ──────────────────────────────────────────

const applySpectralTilt = (channel: Float32Array, sampleRate: number, tiltCorrectionDb: number): Float32Array => {
  if (Math.abs(tiltCorrectionDb) < 0.1) return channel;
  const gainDb = clamp(tiltCorrectionDb * 2.5, -4, 4);
  const tiltFilter = new Biquad('highshelf', sampleRate, 1000, 0.707, gainDb);
  const output = new Float32Array(channel.length);
  for (let i = 0; i < channel.length; i++) output[i] = tiltFilter.process(channel[i]);
  return output;
};

// ─── DSP: 4× Sinc True Peak Detection ──────────────────────────────────────

const SINC_KERNEL_HALF = 4;
const sincKernels = (() => {
  const phases = 3; // 3 intermediate phases → 4× total
  const kernels: Float32Array[] = [];
  for (let p = 0; p < phases; p++) {
    const kernel = new Float32Array(SINC_KERNEL_HALF * 2);
    const offset = (p + 1) / (phases + 1);
    for (let i = 0; i < kernel.length; i++) {
      const x = i - SINC_KERNEL_HALF + offset;
      const sinc = Math.abs(x) < 1e-6 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
      const win = 0.5 * (1 + Math.cos(Math.PI * (i - SINC_KERNEL_HALF + offset) / SINC_KERNEL_HALF));
      kernel[i] = sinc * win;
    }
    kernels.push(kernel);
  }
  return kernels;
})();

const estimatePeakLinear = (channels: Float32Array[], oversample = false) => {
  let peak = 0;
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) {
      peak = Math.max(peak, Math.abs(channel[i]));
      if (oversample && i >= SINC_KERNEL_HALF && i + SINC_KERNEL_HALF < channel.length) {
        for (const kernel of sincKernels) {
          let acc = 0;
          for (let k = 0; k < kernel.length; k++) {
            acc += channel[i - SINC_KERNEL_HALF + k] * kernel[k];
          }
          peak = Math.max(peak, Math.abs(acc));
        }
      }
    }
  }
  return peak;
};

// ─── Profile Creation ────────────────────────────────────────────────────────

export const createServerRemasterProfile = (
  analysis: TrackAnalysisResult,
  wav: ParsedWav,
  options?: { referenceAnalysis?: TrackAnalysisResult }
): ServerRemasterProfile => {
  const preset = resolveGenrePreset(analysis);
  const spectral = analysis.measured?.spectral;
  const loudness = analysis.measured?.loudness;
  const dynamics = analysis.measured?.dynamics;
  const stereo = analysis.measured?.stereo;
  const risks = analysis.measured?.risks;
  const bass = readScore(spectral?.bassIntensity, 0.45);
  const muddiness = readScore(spectral?.lowMidMuddiness, 0.35);
  const brightness = readScore(spectral?.brightness, 0.4);
  const harshness = readScore(spectral?.harshnessRisk, 0.3);
  const integratedLufs = readMetric(loudness?.integratedLoudnessLufs, -16);
  const truePeakDbfs = readMetric(loudness?.truePeakDbfs, -3);
  const dynamicRangeDb = readMetric(dynamics?.dynamicRangeEstimateDb, 8);
  const stereoWidth = readMetric(stereo?.stereoWidth, 0.5);
  const phaseCorrelation = readMetric(stereo?.phaseCorrelation, 0.55);
  const clippingOrLimited = readsAsRisk(risks?.clippingOrOverLimitingRisk) || truePeakDbfs > -0.5;
  const phaseRisk = readsAsRisk(risks?.phaseRisk) || phaseCorrelation < 0.12;
  const noisy = readsAsRisk(risks?.noiseRisk);
  const quietSource = integratedLufs < -18;
  const hotSource = integratedLufs > -11 || clippingOrLimited;
  const algorithmSelection = selectMasteringAlgorithms(analysis, preset, {
    bass,
    muddiness,
    brightness,
    harshness,
    integratedLufs,
    truePeakDbfs,
    dynamicRangeDb,
    stereoWidth,
    phaseCorrelation,
    clippingOrLimited,
    phaseRisk,
    noisy,
    hotSource,
    quietSource,
  });
  const dynamicEq = createDynamicEqProfile(algorithmSelection, muddiness, harshness, noisy);
  const ceiling = analysis.remasterStrategy?.loudnessTargetGuidance?.truePeakCeilingDbtp;
  const peakCeilingDbfs = typeof ceiling === 'number' && Number.isFinite(ceiling)
    ? clamp(ceiling, -2, -0.8)
    : -1;

  let baseTargetLufs = preset.targetLufs;
  if (options?.referenceAnalysis) {
    const refLufs = readMetric(options.referenceAnalysis.measured?.loudness?.integratedLoudnessLufs, -14);
    baseTargetLufs = clamp(refLufs, -20, -9);
  }

  // Genre-aware (or reference) loudness target with hot/quiet source override
  const targetIntegratedLufs = hotSource && !options?.referenceAnalysis
    ? Math.min(-15, baseTargetLufs)
    : algorithmSelection.intent === 'natural_translation' && !options?.referenceAnalysis
      ? Math.min(-16, baseTargetLufs)
    : baseTargetLufs;

  const maxPostGainDb = hotSource ? 0.75 : quietSource ? 8 : 4;

  // Genre-aware EQ with measured-feature corrections
  const midPreset = preset.eq.mid;
  const sidePreset = preset.eq.side;
  const muddinessCorrection = muddiness > 0.55 ? -(muddiness - 0.55) * 3.0 : 0;
  const brightnessCorrection = brightness < 0.28 ? (0.28 - brightness) * 2.0 : 0;
  const harshCorrection = harshness > 0.6 ? -(harshness - 0.6) * 2.0 : 0;

  const airGainDb = round(clamp(midPreset.airGainDb + brightnessCorrection - harshness * 0.3, -0.8, 2.8), 2);

  // Stereo: phase-safe, frequency-dependent width from preset
  const midWidth = phaseRisk ? 0.96 : preset.stereo.midWidth;
  const highWidth = phaseRisk ? 0.94 : preset.stereo.highWidth;
  const algorithmWidthBias = algorithmSelection.intent === 'restoration_safe'
    ? -0.04
    : algorithmSelection.intent === 'club_density'
      ? 0.03
      : algorithmSelection.intent === 'natural_translation'
        ? -0.02
        : 0;
  const widthScale = phaseRisk || algorithmSelection.intent === 'restoration_safe' ? 0.96
    : wav.channels < 2 ? 1
    : round(clamp((midWidth + highWidth) / 2 + algorithmWidthBias, 0.94, 1.18), 2);

  // Spectral tilt correction (target - estimated measured)
  const measuredTilt = readMetric((analysis.measured?.spectral as any)?.spectralTilt, -3.0);
  const tiltCorrectionDb = round(clamp(preset.eq.spectralTiltTarget - measuredTilt, -3, 3), 2);

  // Multiband dynamics from preset, adjusted for source condition
  const hotScale = hotSource ? 0.5 : 1;
  const quietScale = quietSource ? 1.3 : 1;
  const intentScale = algorithmSelection.intent === 'club_density'
    ? 1.12
    : algorithmSelection.intent === 'natural_translation'
      ? 0.72
      : algorithmSelection.intent === 'restoration_safe'
        ? 0.52
        : algorithmSelection.intent === 'vocal_polish'
          ? 0.92
          : 1;
  const dynamicsScale = (hotSource ? hotScale : quietScale) * intentScale;
  const lowCrossoverHz = algorithmSelection.intent === 'club_density'
    ? 135
    : algorithmSelection.intent === 'natural_translation'
      ? 90
      : algorithmSelection.intent === 'restoration_safe'
        ? 120
        : 110;
  const highCrossoverHz = algorithmSelection.intent === 'natural_translation'
    ? 6400
    : algorithmSelection.intent === 'restoration_safe'
      ? 4500
      : algorithmSelection.intent === 'club_density'
        ? 5400
        : 5000;
  const limiterTiming = algorithmSelection.intent === 'restoration_safe'
    ? { lookAheadMs: Math.max(8, preset.limiter.lookAheadMs), releaseMs: Math.max(120, preset.limiter.releaseMs) }
    : algorithmSelection.intent === 'club_density'
      ? { lookAheadMs: Math.min(5, preset.limiter.lookAheadMs), releaseMs: Math.min(55, preset.limiter.releaseMs) }
      : algorithmSelection.intent === 'natural_translation'
        ? { lookAheadMs: Math.max(8, preset.limiter.lookAheadMs), releaseMs: Math.max(140, preset.limiter.releaseMs) }
        : preset.limiter;
  const saturationEnabled = preset.saturation.enabled
    && !hotSource
    && algorithmSelection.intent !== 'restoration_safe'
    && algorithmSelection.modules.restoration !== 'noise-aware';

  return {
    output: {
      sampleRate: wav.sampleRate,
      bitDepth: 24,
      peakCeilingDbfs,
      targetIntegratedLufs,
      maxPostGainDb,
    },
    eq: {
      highPassHz: round(clamp(22 + muddiness * 18 + (bass > 0.75 ? 8 : 0), 22, 42), 1),
      lowShelfGainDb: round(clamp(midPreset.lowShelfGainDb + (0.42 - bass) * 1.5, -1.4, 2.2), 2),
      lowMidGainDb: round(clamp(midPreset.lowMidGainDb + muddinessCorrection, -4.0, 0.5), 2),
      presenceGainDb: round(clamp(midPreset.presenceGainDb + harshCorrection + brightnessCorrection * 0.5, -2.0, 2.0), 2),
      airGainDb: noisy ? Math.min(airGainDb, 0.75) : airGainDb,
    },
    dynamics: {
      thresholdDb: hotSource ? -12 : quietSource ? -22 : -18,
      ratio: hotSource ? 1.25 : quietSource ? 1.9 : 1.55,
      kneeDb: hotSource ? 8 : 6,
      attackSeconds: hotSource ? 0.035 : 0.025,
      releaseSeconds: quietSource ? 0.22 : 0.18,
      makeupGainDb: round(clamp(
        quietSource ? 1.4 + (Math.abs(integratedLufs) - 18) * 0.14 : hotSource ? 0.15 : 0.95,
        0, hotSource ? 0.45 : 2.6
      ), 2),
    },
    stereo: { widthScale },
    genrePreset: preset.label,
    multibandDynamics: {
      lowCrossoverHz,
      highCrossoverHz,
      low: {
        thresholdDb: round(preset.dynamics.low.thresholdDb * dynamicsScale, 1),
        ratio: round(preset.dynamics.low.ratio * (hotSource ? 0.7 : 1), 2),
        attackSeconds: preset.dynamics.low.attackS,
        releaseSeconds: preset.dynamics.low.releaseS,
        makeupGainDb: round(preset.dynamics.low.makeupDb * dynamicsScale, 2),
      },
      mid: {
        thresholdDb: round(preset.dynamics.mid.thresholdDb * dynamicsScale, 1),
        ratio: round(preset.dynamics.mid.ratio * (hotSource ? 0.7 : 1), 2),
        attackSeconds: preset.dynamics.mid.attackS,
        releaseSeconds: preset.dynamics.mid.releaseS,
        makeupGainDb: round(preset.dynamics.mid.makeupDb * dynamicsScale, 2),
      },
      high: {
        thresholdDb: round(preset.dynamics.high.thresholdDb * dynamicsScale, 1),
        ratio: round(preset.dynamics.high.ratio * (hotSource ? 0.7 : 1), 2),
        attackSeconds: preset.dynamics.high.attackS,
        releaseSeconds: preset.dynamics.high.releaseS,
        makeupGainDb: round(preset.dynamics.high.makeupDb * dynamicsScale, 2),
      },
    },
    midSideEq: {
      mid: {
        lowMidGainDb: round(midPreset.lowMidGainDb + muddinessCorrection, 2),
        presenceHz: midPreset.presenceHz,
        presenceGainDb: round(midPreset.presenceGainDb + harshCorrection, 2),
        airGainDb: round(noisy ? Math.min(midPreset.airGainDb, 0.75) : midPreset.airGainDb, 2),
      },
      side: {
        lowMidGainDb: round(sidePreset.lowMidGainDb + muddinessCorrection * 0.5, 2),
        presenceGainDb: round(sidePreset.presenceGainDb + harshCorrection * 0.5, 2),
        airGainDb: round(noisy ? Math.min(sidePreset.airGainDb, 0.75) : sidePreset.airGainDb, 2),
      },
    },
    tiltCorrectionDb,
    saturation: {
      enabled: saturationEnabled,
      driveDb: preset.saturation.driveDb,
      mix: preset.saturation.mix,
    },
    limiter: {
      lookAheadMs: limiterTiming.lookAheadMs,
      releaseMs: limiterTiming.releaseMs,
    },
    dynamicEq,
    algorithmSelection,
    releaseNotes: [
      `AI Mastering Architect v2 selected ${algorithmSelection.intent} (${algorithmSelection.confidence} confidence): ${algorithmSelection.modules.eq}, ${algorithmSelection.modules.dynamics}, ${algorithmSelection.modules.limiter}.`,
      `Genre-aware remaster (${preset.label}): M/S EQ, 3-band multiband dynamics, mono bass, look-ahead limiter, 24-bit TPDF dithered WAV.`,
      `Target loudness: ${targetIntegratedLufs} LUFS (${preset.label} reference).`,
      wav.bitDepth < 24 ? 'Source bit depth is below release target; export cannot recreate lost resolution.' : 'Source bit depth supports a high-resolution release render.',
      clippingOrLimited ? 'Source appears clipped or already limited, so processing stays conservative.' : 'Source has enough peak headroom for a controlled release render.',
      saturationEnabled ? 'Harmonic saturation applied for genre-appropriate warmth.' : 'Saturation disabled for transparency.',
    ],
  };
};

// ─── Processing Pipeline ─────────────────────────────────────────────────────

const processChannelWithMultiband = (
  channel: Float32Array,
  profile: ServerRemasterProfile,
  sampleRate: number
): Float32Array => {
  // EQ stage (per-channel, pre-multiband)
  const highPass = new Biquad('highpass', sampleRate, profile.eq.highPassHz, 0.7);
  const lowShelf = new Biquad('lowshelf', sampleRate, 95, 0.7, profile.eq.lowShelfGainDb);
  
  const dynMud = new DynamicEQBand(
    sampleRate,
    profile.dynamicEq.mud.frequencyHz,
    profile.dynamicEq.mud.q,
    profile.dynamicEq.mud.thresholdDb,
    profile.dynamicEq.mud.ratio,
    profile.dynamicEq.mud.attackSeconds,
    profile.dynamicEq.mud.releaseSeconds,
    profile.dynamicEq.mud.maxCutDb
  );
  const dynHarsh = new DynamicEQBand(
    sampleRate,
    profile.dynamicEq.harsh.frequencyHz,
    profile.dynamicEq.harsh.q,
    profile.dynamicEq.harsh.thresholdDb,
    profile.dynamicEq.harsh.ratio,
    profile.dynamicEq.harsh.attackSeconds,
    profile.dynamicEq.harsh.releaseSeconds,
    profile.dynamicEq.harsh.maxCutDb
  );
  
  const output = new Float32Array(channel.length);

  for (let i = 0; i < channel.length; i++) {
    output[i] = dynHarsh.process(dynMud.process(lowShelf.process(highPass.process(channel[i]))));
  }

  // Multiband compression
  const mb = new MultibandCompressor(
    sampleRate,
    profile.multibandDynamics.lowCrossoverHz,
    profile.multibandDynamics.highCrossoverHz,
    profile.multibandDynamics
  );

  for (let i = 0; i < output.length; i++) {
    output[i] = mb.process(output[i]);
  }

  // Harmonic saturation on the signal (applied full-band for simplicity; preset controls drive/mix)
  if (profile.saturation.enabled) {
    for (let i = 0; i < output.length; i++) {
      output[i] = applySaturation(output[i], profile.saturation.driveDb, profile.saturation.mix);
    }
  }

  return output;
};

const processStereoPairMS = (
  left: Float32Array,
  right: Float32Array,
  profile: ServerRemasterProfile,
  sampleRate: number
): { left: Float32Array; right: Float32Array } => {
  const length = Math.min(left.length, right.length);
  const mid = new Float32Array(length);
  const side = new Float32Array(length);

  // 1. M/S encode
  for (let i = 0; i < length; i++) {
    mid[i] = (left[i] + right[i]) * 0.5;
    side[i] = (left[i] - right[i]) * 0.5;
  }

  // 2. Mid-channel EQ (genre-specific)
  const midLowMid = new Biquad('peaking', sampleRate, profile.midSideEq.mid.presenceHz > 3500 ? 260 : 280, 0.9, profile.midSideEq.mid.lowMidGainDb);
  const midPresence = new Biquad('peaking', sampleRate, profile.midSideEq.mid.presenceHz, 1.15, profile.midSideEq.mid.presenceGainDb);
  const midAir = new Biquad('highshelf', sampleRate, 10400, 0.7, profile.midSideEq.mid.airGainDb);

  for (let i = 0; i < length; i++) {
    mid[i] = midAir.process(midPresence.process(midLowMid.process(mid[i])));
  }

  // 3. Side-channel EQ (genre-specific)
  const sideLowMid = new Biquad('peaking', sampleRate, 260, 0.9, profile.midSideEq.side.lowMidGainDb);
  const sidePresence = new Biquad('peaking', sampleRate, 3900, 1.15, profile.midSideEq.side.presenceGainDb);
  const sideAir = new Biquad('highshelf', sampleRate, 10400, 0.7, profile.midSideEq.side.airGainDb);

  for (let i = 0; i < length; i++) {
    side[i] = sideAir.process(sidePresence.process(sideLowMid.process(side[i])));
  }

  // 4. Mono bass: HP the side channel at bassMonoHz
  const bassMonoHP = new LinkwitzRileyFilter('highpass', sampleRate, profile.multibandDynamics.lowCrossoverHz);
  for (let i = 0; i < length; i++) {
    side[i] = bassMonoHP.process(side[i]);
  }

  // 5. Width scaling on side (use profile.stereo.widthScale)
  const widthScale = profile.stereo.widthScale;
  if (widthScale !== 1) {
    for (let i = 0; i < length; i++) {
      side[i] *= widthScale;
    }
  }

  // 6. M/S decode back to L/R
  const outLeft = new Float32Array(length);
  const outRight = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    outLeft[i] = mid[i] + side[i];
    outRight[i] = mid[i] - side[i];
  }

  return { left: outLeft, right: outRight };
};

// ─── Loudness Measurement ────────────────────────────────────────────────────

const createMix = (channels: Float32Array[]) => {
  const frameCount = Math.min(...channels.map(channel => channel.length));
  const mix = new Float32Array(frameCount);
  for (let i = 0; i < frameCount; i++) {
    let sum = 0;
    for (const channel of channels) sum += channel[i] || 0;
    mix[i] = sum / Math.max(1, channels.length);
  }
  return mix;
};

const percentile = (values: number[], p: number) => {
  const finite = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (finite.length === 0) return 0;
  const index = clamp(p, 0, 1) * (finite.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return finite[lower];
  const weight = index - lower;
  return finite[lower] * (1 - weight) + finite[upper] * weight;
};

const estimateGatedIntegratedLufs = (mix: Float32Array, sampleRate: number) => {
  const highPass = new Biquad('highpass', sampleRate, 38, 0.5);
  const highShelf = new Biquad('highshelf', sampleRate, 1500, 0.707, 4);
  const filtered = new Float32Array(mix.length);
  for (let i = 0; i < mix.length; i++) filtered[i] = highShelf.process(highPass.process(mix[i]));

  const windowSize = Math.max(1, Math.floor(sampleRate * 0.4));
  const hop = Math.max(1, Math.floor(sampleRate * 0.1));
  const framePowers: number[] = [];
  for (let start = 0; start < filtered.length; start += hop) {
    const end = Math.min(filtered.length, start + windowSize);
    let sumSquares = 0;
    for (let i = start; i < end; i++) sumSquares += filtered[i] * filtered[i];
    const meanSquare = sumSquares / Math.max(1, end - start);
    const loudness = -0.691 + 10 * Math.log10(Math.max(meanSquare, Number.EPSILON));
    if (loudness > -70) framePowers.push(meanSquare);
    if (end === filtered.length) break;
  }

  if (framePowers.length === 0) return -120;
  const ungatedPower = framePowers.reduce((sum, value) => sum + value, 0) / framePowers.length;
  const relativeGate = -0.691 + 10 * Math.log10(Math.max(ungatedPower, Number.EPSILON)) - 10;
  const gated = framePowers.filter((power) => {
    const loudness = -0.691 + 10 * Math.log10(Math.max(power, Number.EPSILON));
    return loudness >= relativeGate;
  });
  const finalPowers = gated.length > 0 ? gated : framePowers;
  const integratedPower = finalPowers.reduce((sum, value) => sum + value, 0) / finalPowers.length;
  return -0.691 + 10 * Math.log10(Math.max(integratedPower, Number.EPSILON));
};

const estimateDynamicRangeDb = (mix: Float32Array, sampleRate: number) => {
  const frameSize = Math.max(1, Math.floor(sampleRate * 0.1));
  const values: number[] = [];
  for (let start = 0; start < mix.length; start += frameSize) {
    const end = Math.min(mix.length, start + frameSize);
    let sumSquares = 0;
    for (let i = start; i < end; i++) sumSquares += mix[i] * mix[i];
    const rms = Math.sqrt(sumSquares / Math.max(1, end - start));
    const db = gainToDb(rms);
    if (db > -60) values.push(db);
  }
  return values.length > 1 ? percentile(values, 0.95) - percentile(values, 0.1) : 0;
};

const estimateStereo = (channels: Float32Array[]) => {
  if (channels.length < 2) return { stereoWidth: 0, phaseCorrelation: 1 };
  const left = channels[0];
  const right = channels[1];
  const length = Math.min(left.length, right.length);
  let sumL = 0;
  let sumR = 0;
  let sumLR = 0;
  let midSquares = 0;
  let sideSquares = 0;
  for (let i = 0; i < length; i++) {
    const l = left[i];
    const r = right[i];
    sumL += l * l;
    sumR += r * r;
    sumLR += l * r;
    const mid = (l + r) * 0.5;
    const side = (l - r) * 0.5;
    midSquares += mid * mid;
    sideSquares += side * side;
  }
  return {
    stereoWidth: clamp(Math.sqrt(sideSquares / Math.max(Number.EPSILON, midSquares + sideSquares)), 0, 1),
    phaseCorrelation: clamp(sumLR / Math.sqrt(Math.max(Number.EPSILON, sumL * sumR)), -1, 1),
  };
};

// ─── Quality Metrics ─────────────────────────────────────────────────────────

const analyzeQualityMetrics = (channels: Float32Array[], sampleRate: number): RemasterQualityMetrics => {
  const mix = createMix(channels);
  let sumSquares = 0;
  let clipped = 0;
  for (let i = 0; i < mix.length; i++) {
    const value = mix[i];
    sumSquares += value * value;
    if (Math.abs(value) >= 0.999) clipped++;
  }
  const rms = Math.sqrt(sumSquares / Math.max(1, mix.length));
  const samplePeakLinear = estimatePeakLinear(channels, false);
  const truePeakLinear = estimatePeakLinear(channels, true);
  const rmsDbfs = gainToDb(rms);
  const samplePeakDbfs = gainToDb(samplePeakLinear);
  const estimatedTruePeakDbfs = gainToDb(truePeakLinear);
  const stereoResult = estimateStereo(channels);

  return {
    integratedLoudnessLufs: round(estimateGatedIntegratedLufs(mix, sampleRate), 2),
    rmsDbfs: round(rmsDbfs, 2),
    estimatedTruePeakDbfs: round(estimatedTruePeakDbfs, 2),
    samplePeakDbfs: round(samplePeakDbfs, 2),
    crestFactorDb: round(estimatedTruePeakDbfs - rmsDbfs, 2),
    dynamicRangeEstimateDb: round(estimateDynamicRangeDb(mix, sampleRate), 2),
    stereoWidth: round(stereoResult.stereoWidth, 3),
    phaseCorrelation: round(stereoResult.phaseCorrelation, 3),
    clippedSampleRatio: round(clipped / Math.max(1, mix.length), 6),
  };
};

const applyGain = (channels: Float32Array[], gain: number) => {
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) channel[i] *= gain;
  }
};

// ─── Finalize with Loudness Normalization Loop ──────────────────────────────

const createQualityDelta = (
  input: RemasterQualityMetrics,
  output: RemasterQualityMetrics
): RemasterQualityReport['delta'] => ({
  integratedLoudnessLu: round(output.integratedLoudnessLufs - input.integratedLoudnessLufs, 2),
  rmsDb: round(output.rmsDbfs - input.rmsDbfs, 2),
  truePeakDb: round(output.estimatedTruePeakDbfs - input.estimatedTruePeakDbfs, 2),
  crestFactorDb: round(output.crestFactorDb - input.crestFactorDb, 2),
  dynamicRangeDb: round(output.dynamicRangeEstimateDb - input.dynamicRangeEstimateDb, 2),
  stereoWidth: round(output.stereoWidth - input.stereoWidth, 3),
  phaseCorrelation: round(output.phaseCorrelation - input.phaseCorrelation, 3),
});

const classifyMaterialChange = (delta: RemasterQualityReport['delta']): RemasterQualityReport['materialChange'] => {
  if (
    Math.abs(delta.integratedLoudnessLu) >= 0.75 ||
    Math.abs(delta.rmsDb) >= 0.6 ||
    Math.abs(delta.stereoWidth) >= 0.025 ||
    Math.abs(delta.dynamicRangeDb) >= 0.75
  ) return 'clear';
  if (
    Math.abs(delta.integratedLoudnessLu) >= 0.25 ||
    Math.abs(delta.rmsDb) >= 0.2 ||
    Math.abs(delta.stereoWidth) >= 0.01 ||
    Math.abs(delta.dynamicRangeDb) >= 0.25 ||
    Math.abs(delta.truePeakDb) >= 0.25
  ) return 'subtle';
  return 'none';
};

const finalizeChannels = (
  channels: Float32Array[],
  profile: ServerRemasterProfile,
  inputMetrics: RemasterQualityMetrics,
  sampleRate: number
) => {
  // Spectral tilt correction
  for (let ch = 0; ch < channels.length; ch++) {
    channels[ch] = applySpectralTilt(channels[ch], sampleRate, profile.tiltCorrectionDb);
  }

  // Loudness normalization loop (measure → gain → limit → re-check, up to 3 iterations)
  const ceiling = dbToGain(profile.output.peakCeilingDbfs);
  let totalLimiterReduction = 0;
  let loudnessLiftDb = 0;

  for (let iteration = 0; iteration < 3; iteration++) {
    const mix = createMix(channels);
    const currentLufs = estimateGatedIntegratedLufs(mix, sampleRate);
    const neededGainDb = clamp(
      profile.output.targetIntegratedLufs - currentLufs,
      -6,
      profile.output.maxPostGainDb
    );

    if (Math.abs(neededGainDb) < 0.3 && iteration > 0) break;
    if (Math.abs(neededGainDb) >= 0.3) {
      applyGain(channels, dbToGain(neededGainDb));
      loudnessLiftDb += neededGainDb;
    }

    // Apply look-ahead limiter per channel
    const limiters = channels.map(() =>
      new LookAheadLimiter(sampleRate, profile.output.peakCeilingDbfs, profile.limiter.lookAheadMs, profile.limiter.releaseMs)
    );

    for (let ch = 0; ch < channels.length; ch++) {
      const limiter = limiters[ch];
      for (let i = 0; i < channels[ch].length; i++) {
        channels[ch][i] = limiter.process(channels[ch][i]);
      }
      totalLimiterReduction = Math.max(totalLimiterReduction, limiter.getMaxReductionDb());
    }
  }

  // Safety scale: ensure no sample exceeds ceiling
  const postPeak = estimatePeakLinear(channels, true);
  if (postPeak > ceiling) {
    const safetyScale = ceiling / postPeak;
    for (const channel of channels) {
      for (let i = 0; i < channel.length; i++) channel[i] *= safetyScale;
    }
    totalLimiterReduction = Math.max(totalLimiterReduction, Math.abs(gainToDb(safetyScale)));
  }

  // Hard clamp
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) channel[i] = clamp(channel[i], -1, 1);
  }

  // Generate quality report
  const outputMetrics = analyzeQualityMetrics(channels, sampleRate);
  const delta = createQualityDelta(inputMetrics, outputMetrics);
  const materialChange = classifyMaterialChange(delta);
  const warnings: string[] = [];
  if (inputMetrics.clippedSampleRatio > 0.001) warnings.push('Input has digital clipping; release should be reviewed by ear.');
  if (inputMetrics.phaseCorrelation < 0.15) warnings.push('Input stereo phase is risky; mono compatibility should be checked.');
  if (totalLimiterReduction > 3) warnings.push('Limiter reduction exceeded 3 dB; output may lose punch.');
  if (outputMetrics.estimatedTruePeakDbfs > profile.output.peakCeilingDbfs + 0.1) warnings.push('Estimated true peak is above the requested ceiling.');
  if (outputMetrics.integratedLoudnessLufs > profile.output.targetIntegratedLufs + 1.5) warnings.push('Output is louder than the selected target and may normalize down on streaming platforms.');
  if (materialChange === 'none') warnings.push('Measured remaster delta is very small; source may already be mastered or processing may need a stronger profile.');

  const releaseReadiness: RemasterQualityReport['releaseReadiness'] = outputMetrics.estimatedTruePeakDbfs > profile.output.peakCeilingDbfs + 0.2
    || outputMetrics.clippedSampleRatio > 0.001
    ? 'blocked'
    : warnings.length > 0
      ? 'review'
      : 'ready';

  return {
    channels,
    qualityReport: {
      input: inputMetrics,
      output: outputMetrics,
      delta,
      targetIntegratedLufs: profile.output.targetIntegratedLufs,
      peakCeilingDbfs: profile.output.peakCeilingDbfs,
      loudnessLiftDb: round(loudnessLiftDb, 2),
      limiterGainReductionDb: round(totalLimiterReduction, 2),
      materialChange,
      releaseReadiness,
      warnings,
    },
  };
};

// ─── WAV Encoding with TPDF Dither ──────────────────────────────────────────

const encode24BitWav = (channels: Float32Array[], sampleRate: number) => {
  const channelCount = channels.length;
  const frameCount = Math.min(...channels.map(channel => channel.length));
  const bytesPerSample = 3;
  const blockAlign = channelCount * bytesPerSample;
  const dataSize = frameCount * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channelCount, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 24, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  // Reset dither PRNG for reproducibility within a render
  ditherState = 1;

  let offset = 44;
  for (let frame = 0; frame < frameCount; frame++) {
    for (let channel = 0; channel < channelCount; channel++) {
      // TPDF dithering before quantization
      const sample = clamp(channels[channel][frame] + tpdfDither(24), -1, 1);
      let int = sample < 0 ? Math.round(sample * 8388608) : Math.round(sample * 8388607);
      int = clamp(int, -8388608, 8388607);
      if (int < 0) int += 0x1000000;
      view.setUint8(offset, int & 0xff);
      view.setUint8(offset + 1, (int >> 8) & 0xff);
      view.setUint8(offset + 2, (int >> 16) & 0xff);
      offset += 3;
    }
  }

  return buffer;
};

// ─── Main Render Function ────────────────────────────────────────────────────

export const nameRemasteredWav = (fileName: string) => {
  const baseName = fileName
    .replace(/\.[^/.]+$/, '')
    .replace(/[\\/:*?"<>|]+/g, '')
    .trim();
  return baseName ? `${baseName}.remastered-24bit.wav` : 'remastered-24bit.wav';
};

export const renderHighEndWavOnServer = async ({
  audioFile,
  analysis,
  options,
}: RenderHighEndWavInput): Promise<RenderHighEndWavResult> => {
  const wav = parsePcmWav(await audioFile.arrayBuffer());
  const profile = createServerRemasterProfile(analysis, wav, options);
  const inputMetrics = analyzeQualityMetrics(wav.samples, wav.sampleRate);

  let processedChannels: Float32Array[];

  if (wav.channels >= 2) {
    // Stereo path: M/S processing → per-channel multiband compression
    const msResult = processStereoPairMS(
      wav.samples[0],
      wav.samples[1],
      profile,
      wav.sampleRate
    );

    const leftProcessed = processChannelWithMultiband(msResult.left, profile, wav.sampleRate);
    const rightProcessed = processChannelWithMultiband(msResult.right, profile, wav.sampleRate);

    processedChannels = [leftProcessed, rightProcessed];

    // Process remaining channels (3+) if multichannel
    for (let ch = 2; ch < wav.channels; ch++) {
      processedChannels.push(processChannelWithMultiband(wav.samples[ch], profile, wav.sampleRate));
    }
  } else {
    // Mono path: direct multiband processing
    processedChannels = [processChannelWithMultiband(wav.samples[0], profile, wav.sampleRate)];
  }

  const finalized = finalizeChannels(processedChannels, profile, inputMetrics, wav.sampleRate);

  return {
    wavBuffer: encode24BitWav(finalized.channels, profile.output.sampleRate),
    fileName: nameRemasteredWav(audioFile.name),
    mimeType: 'audio/wav',
    profile,
    qualityReport: finalized.qualityReport,
  };
};
