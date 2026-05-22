import type { TrackAnalysisResult } from '../services/trackAnalysis';
import { DynamicEQBand } from '../../functions/_shared/remasterAudioEngine';

export type RemasterBitDepth = 16 | 24 | 32;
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

export interface HighEndRemasterProfile {
  output: {
    sampleRate: number;
    bitDepth: RemasterBitDepth;
    peakCeilingDbfs: number;
    maxPostGainDb: number;
    mimeType: string;
  };
  eq: {
    highPassHz: number;
    lowShelfGainDb: number;
    lowMidFrequencyHz: number;
    lowMidGainDb: number;
    presenceFrequencyHz: number;
    presenceGainDb: number;
    airShelfFrequencyHz: number;
    airGainDb: number;
  };
  dynamics: {
    thresholdDb: number;
    kneeDb: number;
    ratio: number;
    attackSeconds: number;
    releaseSeconds: number;
    makeupGainDb: number;
  };
  multibandDynamics: {
    lowCrossoverHz: number;
    highCrossoverHz: number;
    low: { thresholdDb: number; ratio: number; attackSeconds: number; releaseSeconds: number; makeupGainDb: number };
    mid: { thresholdDb: number; ratio: number; attackSeconds: number; releaseSeconds: number; makeupGainDb: number };
    high: { thresholdDb: number; ratio: number; attackSeconds: number; releaseSeconds: number; makeupGainDb: number };
  };
  stereo: {
    widthScale: number;
    bassMonoHz: number;
  };
  genrePreset: string;
  targetLufs: number;
  dynamicEq: DynamicEqProfile;
  algorithmSelection: MasteringAlgorithmSelection;
  releaseNotes: string[];
}

export interface WavEncodeInput {
  channels: Float32Array[];
  sampleRate: number;
  bitDepth?: RemasterBitDepth;
}

export interface RenderHighEndRemasterOptions {
  targetSampleRate?: number;
  bitDepth?: RemasterBitDepth;
  referenceAnalysis?: TrackAnalysisResult;
}

export interface RenderHighEndRemasterResult {
  blob: Blob;
  fileName: string;
  mimeType: string;
  profile: HighEndRemasterProfile;
  durationSeconds: number;
  sampleRate: number;
  bitDepth: RemasterBitDepth;
}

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

const getAudioContextCtor = () => (
  typeof window === 'undefined' ? null : (window.AudioContext || (window as any).webkitAudioContext || null)
);

const getOfflineAudioContextCtor = () => (
  typeof window === 'undefined' ? null : (window.OfflineAudioContext || (window as any).webkitOfflineAudioContext || null)
);

const connect = (source: AudioNode, destination: AudioNode) => {
  source.connect(destination);
  return destination;
};

const setValue = (param: AudioParam, value: number) => {
  param.setValueAtTime(value, 0);
};

// ─── Genre-Aware Loudness Targets ────────────────────────────────────────────

const GENRE_LUFS_TARGETS: Record<string, number> = {
  'electronic / dance': -11,
  'hip-hop / bass-forward': -10,
  'pop / vocal-led': -13,
  'rock / alternative': -12,
  'ambient / downtempo': -17,
  'r&b / soul': -12,
  'classical / orchestral': -20,
  'jazz': -18,
  'metal / hard-rock': -10,
  'country': -13,
  'singer-songwriter / acoustic': -16,
  'lo-fi / chillhop': -14,
};

const GENRE_MULTIBAND_PRESETS: Record<string, HighEndRemasterProfile['multibandDynamics']> = {
  'electronic / dance': {
    lowCrossoverHz: 120, highCrossoverHz: 5000,
    low: { thresholdDb: -16, ratio: 2.5, attackSeconds: 0.04, releaseSeconds: 0.12, makeupGainDb: 1.2 },
    mid: { thresholdDb: -18, ratio: 2.8, attackSeconds: 0.012, releaseSeconds: 0.08, makeupGainDb: 1.5 },
    high: { thresholdDb: -20, ratio: 2.0, attackSeconds: 0.005, releaseSeconds: 0.15, makeupGainDb: 0.8 },
  },
  'hip-hop / bass-forward': {
    lowCrossoverHz: 120, highCrossoverHz: 5000,
    low: { thresholdDb: -14, ratio: 3.0, attackSeconds: 0.035, releaseSeconds: 0.1, makeupGainDb: 1.8 },
    mid: { thresholdDb: -16, ratio: 2.5, attackSeconds: 0.015, releaseSeconds: 0.08, makeupGainDb: 1.2 },
    high: { thresholdDb: -22, ratio: 1.8, attackSeconds: 0.006, releaseSeconds: 0.12, makeupGainDb: 0.5 },
  },
  'pop / vocal-led': {
    lowCrossoverHz: 120, highCrossoverHz: 5000,
    low: { thresholdDb: -18, ratio: 2.2, attackSeconds: 0.03, releaseSeconds: 0.12, makeupGainDb: 0.8 },
    mid: { thresholdDb: -16, ratio: 2.8, attackSeconds: 0.01, releaseSeconds: 0.1, makeupGainDb: 1.4 },
    high: { thresholdDb: -20, ratio: 2.0, attackSeconds: 0.005, releaseSeconds: 0.14, makeupGainDb: 0.6 },
  },
  'rock / alternative': {
    lowCrossoverHz: 120, highCrossoverHz: 5000,
    low: { thresholdDb: -16, ratio: 2.8, attackSeconds: 0.035, releaseSeconds: 0.1, makeupGainDb: 1.0 },
    mid: { thresholdDb: -18, ratio: 3.0, attackSeconds: 0.01, releaseSeconds: 0.08, makeupGainDb: 1.6 },
    high: { thresholdDb: -18, ratio: 2.2, attackSeconds: 0.004, releaseSeconds: 0.12, makeupGainDb: 0.8 },
  },
  'ambient / downtempo': {
    lowCrossoverHz: 120, highCrossoverHz: 5000,
    low: { thresholdDb: -22, ratio: 1.6, attackSeconds: 0.05, releaseSeconds: 0.18, makeupGainDb: 0.3 },
    mid: { thresholdDb: -24, ratio: 1.5, attackSeconds: 0.025, releaseSeconds: 0.2, makeupGainDb: 0.2 },
    high: { thresholdDb: -26, ratio: 1.4, attackSeconds: 0.01, releaseSeconds: 0.22, makeupGainDb: 0.1 },
  },
  'r&b / soul': {
    lowCrossoverHz: 120, highCrossoverHz: 5000,
    low: { thresholdDb: -16, ratio: 2.4, attackSeconds: 0.035, releaseSeconds: 0.12, makeupGainDb: 1.0 },
    mid: { thresholdDb: -16, ratio: 2.6, attackSeconds: 0.012, releaseSeconds: 0.1, makeupGainDb: 1.2 },
    high: { thresholdDb: -22, ratio: 1.8, attackSeconds: 0.006, releaseSeconds: 0.14, makeupGainDb: 0.4 },
  },
  'classical / orchestral': {
    lowCrossoverHz: 120, highCrossoverHz: 5000,
    low: { thresholdDb: -24, ratio: 1.4, attackSeconds: 0.06, releaseSeconds: 0.25, makeupGainDb: 0.2 },
    mid: { thresholdDb: -26, ratio: 1.3, attackSeconds: 0.03, releaseSeconds: 0.3, makeupGainDb: 0.1 },
    high: { thresholdDb: -28, ratio: 1.2, attackSeconds: 0.015, releaseSeconds: 0.3, makeupGainDb: 0.1 },
  },
  'jazz': {
    lowCrossoverHz: 120, highCrossoverHz: 5000,
    low: { thresholdDb: -20, ratio: 1.8, attackSeconds: 0.04, releaseSeconds: 0.18, makeupGainDb: 0.4 },
    mid: { thresholdDb: -22, ratio: 1.6, attackSeconds: 0.02, releaseSeconds: 0.2, makeupGainDb: 0.3 },
    high: { thresholdDb: -24, ratio: 1.5, attackSeconds: 0.01, releaseSeconds: 0.22, makeupGainDb: 0.2 },
  },
  'metal / hard-rock': {
    lowCrossoverHz: 120, highCrossoverHz: 5000,
    low: { thresholdDb: -14, ratio: 3.2, attackSeconds: 0.03, releaseSeconds: 0.08, makeupGainDb: 1.4 },
    mid: { thresholdDb: -14, ratio: 3.5, attackSeconds: 0.008, releaseSeconds: 0.06, makeupGainDb: 2.0 },
    high: { thresholdDb: -16, ratio: 2.5, attackSeconds: 0.003, releaseSeconds: 0.1, makeupGainDb: 1.0 },
  },
  'country': {
    lowCrossoverHz: 120, highCrossoverHz: 5000,
    low: { thresholdDb: -18, ratio: 2.0, attackSeconds: 0.035, releaseSeconds: 0.12, makeupGainDb: 0.6 },
    mid: { thresholdDb: -18, ratio: 2.4, attackSeconds: 0.012, releaseSeconds: 0.1, makeupGainDb: 1.0 },
    high: { thresholdDb: -20, ratio: 1.8, attackSeconds: 0.005, releaseSeconds: 0.14, makeupGainDb: 0.4 },
  },
  'singer-songwriter / acoustic': {
    lowCrossoverHz: 120, highCrossoverHz: 5000,
    low: { thresholdDb: -20, ratio: 1.8, attackSeconds: 0.04, releaseSeconds: 0.16, makeupGainDb: 0.4 },
    mid: { thresholdDb: -20, ratio: 2.0, attackSeconds: 0.015, releaseSeconds: 0.14, makeupGainDb: 0.6 },
    high: { thresholdDb: -22, ratio: 1.6, attackSeconds: 0.008, releaseSeconds: 0.18, makeupGainDb: 0.3 },
  },
  'lo-fi / chillhop': {
    lowCrossoverHz: 120, highCrossoverHz: 5000,
    low: { thresholdDb: -16, ratio: 2.2, attackSeconds: 0.035, releaseSeconds: 0.12, makeupGainDb: 0.8 },
    mid: { thresholdDb: -18, ratio: 2.0, attackSeconds: 0.015, releaseSeconds: 0.1, makeupGainDb: 0.6 },
    high: { thresholdDb: -24, ratio: 1.4, attackSeconds: 0.01, releaseSeconds: 0.16, makeupGainDb: 0.2 },
  },
};

const DEFAULT_MULTIBAND: HighEndRemasterProfile['multibandDynamics'] = GENRE_MULTIBAND_PRESETS['pop / vocal-led'];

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

const resolveGenreLufs = (analysis: TrackAnalysisResult): number => {
  const candidates = analysis.classification?.primaryGenreCandidates || [];
  const topGenre = candidates[0];
  if (!topGenre || topGenre.confidence < 0.30) return -14;
  const label = topGenre.label.toLowerCase();
  for (const [key, lufs] of Object.entries(GENRE_LUFS_TARGETS)) {
    if (genreKeyMatchesLabel(key, label)) return lufs;
  }
  return -14;
};

const resolveGenreLabel = (analysis: TrackAnalysisResult): string => {
  const candidates = analysis.classification?.primaryGenreCandidates || [];
  const topGenre = candidates[0];
  if (!topGenre || topGenre.confidence < 0.30) return 'pop / vocal-led';
  return topGenre.label.toLowerCase();
};

const resolveMultibandPreset = (genreLabel: string): HighEndRemasterProfile['multibandDynamics'] => {
  for (const [key, preset] of Object.entries(GENRE_MULTIBAND_PRESETS)) {
    if (genreKeyMatchesLabel(key, genreLabel)) return preset;
  }
  return DEFAULT_MULTIBAND;
};

const GENRE_BASS_MONO: Record<string, number> = {
  'electronic / dance': 120,
  'hip-hop / bass-forward': 100,
  'metal / hard-rock': 120,
  'ambient / downtempo': 80,
  'classical / orchestral': 80,
  'jazz': 80,
};

const resolveBassMono = (genreLabel: string): number => {
  for (const [key, hz] of Object.entries(GENRE_BASS_MONO)) {
    if (genreLabel.includes(key.split(' / ')[0])) return hz;
  }
  return 100;
};

const isGenre = (label: string, fragments: string[]) => (
  fragments.some(fragment => label.includes(fragment))
);

const selectMasteringAlgorithms = (
  analysis: TrackAnalysisResult,
  genreLabel: string,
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
  const label = String(confidentGenre?.label || genreLabel).toLowerCase();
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
    reasons: [
      `genre=${label} (${round(genreConfidence, 2)} confidence)`,
      `sourceRisk=${round(sourceRisk, 2)}`,
      `tonalRepair=${round(tonalRepairNeed, 2)}`,
      `dynamicsOpportunity=${round(dynamicsOpportunity, 2)}`,
    ],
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

// ─── Profile Creation ────────────────────────────────────────────────────────

export const createHighEndRemasterProfile = (
  analysis: TrackAnalysisResult,
  options: RenderHighEndRemasterOptions = {}
): HighEndRemasterProfile => {
  const measured = analysis.measured;
  const technical = measured?.technical;
  const loudness = measured?.loudness;
  const dynamics = measured?.dynamics;
  const spectral = measured?.spectral;
  const stereo = measured?.stereo;
  const risks = measured?.risks;
  const sourceSampleRate = readMetric(technical?.sampleRate, readMetric(analysis.validation?.sampleRate, 44100));
  const sourceBitDepth = readMetric(technical?.bitDepth, readMetric(analysis.validation?.bitDepth, 16));
  const bass = readScore(spectral?.bassIntensity, 0.45);
  const muddiness = readScore(spectral?.lowMidMuddiness, 0.35);
  const brightness = readScore(spectral?.brightness, 0.4);
  const harshness = readScore(spectral?.harshnessRisk, 0.3);
  const energy = clamp(readMetric(analysis.classification?.energyScore?.value, 5) / 10, 0, 1);
  const integratedLufs = readMetric(loudness?.integratedLoudnessLufs, -16);
  const truePeakDbfs = readMetric(loudness?.truePeakDbfs, -3);
  const dynamicRangeDb = readMetric(dynamics?.dynamicRangeEstimateDb, 8);
  const stereoWidth = readMetric(stereo?.stereoWidth, 0.5);
  const phaseCorrelation = readMetric(stereo?.phaseCorrelation, 0.55);
  const clippingOrLimited = readsAsRisk(risks?.clippingOrOverLimitingRisk) || truePeakDbfs > -0.5;
  const phaseRisk = readsAsRisk(risks?.phaseRisk) || phaseCorrelation < 0.12;
  const noisy = readsAsRisk(risks?.noiseRisk);
  const targetSampleRate = options.targetSampleRate
    ?? (sourceSampleRate >= 88200 ? 96000 : Math.max(48000, sourceSampleRate));
  const ceiling = analysis.remasterStrategy?.loudnessTargetGuidance?.truePeakCeilingDbtp;
  const peakCeilingDbfs = typeof ceiling === 'number' && Number.isFinite(ceiling)
    ? clamp(ceiling, -2, -0.8)
    : -1;

  const genreLabel = options.referenceAnalysis ? 'reference match' : resolveGenreLabel(analysis);
  let genreLufs = resolveGenreLufs(analysis);
  
  if (options.referenceAnalysis) {
    const refLufs = readMetric(options.referenceAnalysis.measured?.loudness?.integratedLoudnessLufs, -14);
    genreLufs = clamp(refLufs, -20, -9);
  }

  const quietSource = integratedLufs < -18;
  const hotSource = integratedLufs > -11 || clippingOrLimited;
  const algorithmSelection = selectMasteringAlgorithms(analysis, genreLabel, {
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
  const targetLufs = hotSource && !options.referenceAnalysis ? Math.min(-15, genreLufs) : genreLufs;

  const lowShelfGainDb = round(clamp((0.42 - bass) * 3.2 - (muddiness > 0.65 ? 0.4 : 0), -1.4, 2.2), 2);
  const lowMidGainDb = round(clamp(-muddiness * 3.2 + (bass < 0.28 ? 0.35 : 0), -3.4, 0.25), 2);
  const presenceGainDb = round(clamp((0.42 - harshness) * 2.6 + (brightness < 0.32 ? 0.4 : 0), -1.5, 1.6), 2);
  const airGainDb = round(clamp((0.52 - brightness) * 3.4 - harshness * 0.7, -0.8, 2.4), 2);
  const makeupGainDb = round(clamp(
    quietSource ? 1.4 + (Math.abs(integratedLufs) - 18) * 0.14 : hotSource ? 0.15 : 0.65 + energy * 0.55,
    0,
    hotSource ? 0.45 : 2.6
  ), 2);
  const widthScale = phaseRisk
    ? 0.94
    : stereoWidth < 0.38
      ? round(clamp(1.08 + (0.38 - stereoWidth) * 0.28, 1, 1.18), 2)
      : round(clamp(1.02 - Math.max(0, stereoWidth - 0.78) * 0.2, 0.98, 1.06), 2);

  const multibandPreset = resolveMultibandPreset(genreLabel);
  const hotScale = hotSource ? 0.5 : 1;
  const intentScale = algorithmSelection.intent === 'club_density'
    ? 1.12
    : algorithmSelection.intent === 'natural_translation'
      ? 0.72
      : algorithmSelection.intent === 'restoration_safe'
        ? 0.52
        : algorithmSelection.intent === 'vocal_polish'
          ? 0.92
          : 1;
  const dynamicsScale = (hotSource ? hotScale : quietSource ? 1.3 : 1) * intentScale;
  const lowCrossoverHz = algorithmSelection.intent === 'club_density'
    ? 135
    : algorithmSelection.intent === 'natural_translation'
      ? 90
      : algorithmSelection.intent === 'restoration_safe'
        ? 120
        : multibandPreset.lowCrossoverHz;
  const highCrossoverHz = algorithmSelection.intent === 'natural_translation'
    ? 6400
    : algorithmSelection.intent === 'restoration_safe'
      ? 4500
      : algorithmSelection.intent === 'club_density'
        ? 5400
        : multibandPreset.highCrossoverHz;

  const releaseNotes = [
    `AI Mastering Architect v2 selected ${algorithmSelection.intent} (${algorithmSelection.confidence} confidence): ${algorithmSelection.modules.eq}, ${algorithmSelection.modules.dynamics}, ${algorithmSelection.modules.limiter}.`,
    `Genre-aware release WAV (${genreLabel}): ${Math.round(targetSampleRate / 1000)} kHz / ${options.bitDepth ?? 24}-bit, ${targetLufs} LUFS target.`,
    sourceBitDepth < 24 ? 'Source bit depth is below release target; export uses 24-bit WAV but cannot recreate lost resolution.' : 'Source bit depth supports a high-resolution release render.',
  ];

  if (clippingOrLimited) releaseNotes.push('Source appears clipped or already limited, so gain, compression, and limiter lift stay conservative.');
  if (noisy) releaseNotes.push('Noise risk is present; EQ avoids excessive air boost that would expose noise.');
  if (phaseRisk) releaseNotes.push('Phase risk is present; stereo widening is reduced for mono compatibility.');

  return {
    output: {
      sampleRate: Math.round(clamp(targetSampleRate, 44100, 96000)),
      bitDepth: options.bitDepth ?? 24,
      peakCeilingDbfs,
      maxPostGainDb: hotSource ? 0.75 : quietSource ? 8 : 4,
      mimeType: 'audio/wav',
    },
    eq: {
      highPassHz: round(clamp(22 + muddiness * 18 + (bass > 0.75 ? 8 : 0), 22, 42), 1),
      lowShelfGainDb,
      lowMidFrequencyHz: 260,
      lowMidGainDb,
      presenceFrequencyHz: harshness > 0.65 ? 3600 : 4200,
      presenceGainDb,
      airShelfFrequencyHz: 10400,
      airGainDb: noisy ? Math.min(airGainDb, 0.75) : airGainDb,
    },
    dynamics: {
      thresholdDb: hotSource ? -12 : quietSource ? -22 : -18,
      kneeDb: hotSource ? 18 : 24,
      ratio: hotSource ? 1.25 : quietSource ? 1.9 : round(1.45 + energy * 0.25, 2),
      attackSeconds: hotSource ? 0.012 : 0.008,
      releaseSeconds: 0.18,
      makeupGainDb,
    },
    multibandDynamics: {
      lowCrossoverHz,
      highCrossoverHz,
      low: {
        thresholdDb: round(multibandPreset.low.thresholdDb * dynamicsScale, 1),
        ratio: round(multibandPreset.low.ratio * (hotSource ? 0.7 : 1), 2),
        attackSeconds: multibandPreset.low.attackSeconds,
        releaseSeconds: multibandPreset.low.releaseSeconds,
        makeupGainDb: round(multibandPreset.low.makeupGainDb * dynamicsScale, 2),
      },
      mid: {
        thresholdDb: round(multibandPreset.mid.thresholdDb * dynamicsScale, 1),
        ratio: round(multibandPreset.mid.ratio * (hotSource ? 0.7 : 1), 2),
        attackSeconds: multibandPreset.mid.attackSeconds,
        releaseSeconds: multibandPreset.mid.releaseSeconds,
        makeupGainDb: round(multibandPreset.mid.makeupGainDb * dynamicsScale, 2),
      },
      high: {
        thresholdDb: round(multibandPreset.high.thresholdDb * dynamicsScale, 1),
        ratio: round(multibandPreset.high.ratio * (hotSource ? 0.7 : 1), 2),
        attackSeconds: multibandPreset.high.attackSeconds,
        releaseSeconds: multibandPreset.high.releaseSeconds,
        makeupGainDb: round(multibandPreset.high.makeupGainDb * dynamicsScale, 2),
      },
    },
    stereo: {
      widthScale: algorithmSelection.intent === 'restoration_safe' ? Math.min(widthScale, 0.96) : widthScale,
      bassMonoHz: phaseRisk ? 120 : algorithmSelection.intent === 'natural_translation' ? Math.min(resolveBassMono(genreLabel), 90) : resolveBassMono(genreLabel),
    },
    genrePreset: genreLabel,
    targetLufs,
    dynamicEq,
    algorithmSelection,
    releaseNotes,
  };
};

export const nameHighEndRemasterFile = (fileName: string) => {
  const baseName = fileName
    .replace(/\.[^/.]+$/, '')
    .replace(/[\\/:*?"<>|]+/g, '')
    .trim();
  return baseName ? `${baseName}.remastered-24bit.wav` : 'remastered-24bit.wav';
};

// ─── TPDF Dithering ──────────────────────────────────────────────────────────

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

// ─── Finalization with M/S Mono Bass and Loudness Normalization ──────────────

const estimateSimpleLufs = (channels: Float32Array[], sampleRate: number): number => {
  const frameCount = Math.min(...channels.map(c => c.length));
  let sum = 0;
  for (let i = 0; i < frameCount; i++) {
    let mixed = 0;
    for (const ch of channels) mixed += ch[i] || 0;
    mixed /= Math.max(1, channels.length);
    sum += mixed * mixed;
  }
  const meanSquare = sum / Math.max(1, frameCount);
  return -0.691 + 10 * Math.log10(Math.max(meanSquare, Number.EPSILON));
};

export const finalizeRemasterChannels = (
  channels: Float32Array[],
  profile: HighEndRemasterProfile
) => {
  const finalized = channels.map(channel => new Float32Array(channel));

  const sampleRate = profile.output.sampleRate || 48000;
  for (let c = 0; c < finalized.length; c++) {
    const channel = finalized[c];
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
    for (let i = 0; i < channel.length; i++) {
      channel[i] = dynHarsh.process(dynMud.process(channel[i]));
    }
  }

  // M/S processing: mono bass and width scaling
  if (finalized.length >= 2 && (profile.stereo.widthScale !== 1 || profile.stereo.bassMonoHz > 0)) {
    const left = finalized[0];
    const right = finalized[1];
    const length = Math.min(left.length, right.length);
    const bassMonoHz = profile.stereo.bassMonoHz || 100;

    for (let i = 0; i < length; i++) {
      const mid = (left[i] + right[i]) * 0.5;
      const side = (left[i] - right[i]) * 0.5 * profile.stereo.widthScale;
      left[i] = mid + side;
      right[i] = mid - side;
    }

    // Simple low-frequency mono summing via 1st-order HP on the side channel
    // This is an approximation; server-side uses a proper LR4 crossover
    const omega = 2 * Math.PI * bassMonoHz / (profile.output.sampleRate || 48000);
    const alpha = Math.cos(omega) > 0 ? (1 - Math.sin(omega)) / Math.cos(omega) : 0.9;
    let prevSide = 0;
    let prevFiltered = 0;

    for (let i = 0; i < length; i++) {
      const mid = (left[i] + right[i]) * 0.5;
      const side = (left[i] - right[i]) * 0.5;
      // 1st-order HP: remove bass from side channel
      const filteredSide = alpha * (prevFiltered + side - prevSide);
      prevSide = side;
      prevFiltered = filteredSide;
      left[i] = mid + filteredSide;
      right[i] = mid - filteredSide;
    }
  }

  const measurePeak = () => {
    let peak = 0;
    for (const channel of finalized) {
      for (let i = 0; i < channel.length; i++) {
        peak = Math.max(peak, Math.abs(channel[i]));
      }
    }
    return peak;
  };

  const ceiling = dbToGain(profile.output.peakCeilingDbfs);

  // Loudness normalization loop (up to 3 iterations)
  for (let iteration = 0; iteration < 3; iteration++) {
    const currentLufs = estimateSimpleLufs(finalized, profile.output.sampleRate);
    const neededGainDb = clamp(
      profile.targetLufs - currentLufs,
      -6,
      profile.output.maxPostGainDb
    );

    if (Math.abs(neededGainDb) < 0.3 && iteration > 0) break;
    if (Math.abs(neededGainDb) >= 0.3) {
      const gain = dbToGain(neededGainDb);
      for (const channel of finalized) {
        for (let i = 0; i < channel.length; i++) channel[i] *= gain;
      }
    }

    // Soft limiter (improved: use tanh with adaptive knee)
    const peak = measurePeak();
    if (peak > ceiling) {
      const kneeStart = ceiling * 0.72;
      const kneeDepth = Math.max(0.0001, ceiling - kneeStart);
      const shape = Math.tanh(1.8);

      for (const channel of finalized) {
        for (let i = 0; i < channel.length; i++) {
          const sample = channel[i];
          const abs = Math.abs(sample);
          if (abs <= kneeStart) continue;
          const normalized = (abs - kneeStart) / kneeDepth;
          const limitedAbs = Math.min(
            ceiling,
            kneeStart + kneeDepth * (Math.tanh(normalized * 1.8) / shape)
          );
          channel[i] = Math.sign(sample) * limitedAbs;
        }
      }
    }
  }

  // Safety scale
  const finalPeak = measurePeak();
  if (finalPeak > ceiling) {
    const safetyScale = ceiling / finalPeak;
    for (const channel of finalized) {
      for (let i = 0; i < channel.length; i++) channel[i] *= safetyScale;
    }
  }

  // Hard clamp
  for (const channel of finalized) {
    for (let i = 0; i < channel.length; i++) channel[i] = clamp(channel[i], -1, 1);
  }

  return finalized;
};

// ─── WAV Encoding with TPDF Dither ──────────────────────────────────────────

export const encodeWavFromChannels = ({
  channels,
  sampleRate,
  bitDepth = 24,
}: WavEncodeInput) => {
  if (!channels.length) throw new Error('Cannot encode a WAV without audio channels.');
  if (![16, 24, 32].includes(bitDepth)) throw new Error(`Unsupported WAV bit depth: ${bitDepth}`);

  const channelCount = channels.length;
  const frameCount = Math.min(...channels.map(channel => channel.length));
  const bytesPerSample = bitDepth / 8;
  const blockAlign = channelCount * bytesPerSample;
  const dataSize = frameCount * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  const writeString = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) bytes[offset + i] = text.charCodeAt(i);
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, bitDepth === 32 ? 3 : 1, true);
  view.setUint16(22, channelCount, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  // Reset dither PRNG for reproducibility
  ditherState = 1;

  let offset = 44;
  for (let frame = 0; frame < frameCount; frame++) {
    for (let channel = 0; channel < channelCount; channel++) {
      let sample = channels[channel][frame];

      // TPDF dithering before quantization (for 16-bit and 24-bit)
      if (bitDepth <= 24) sample = clamp(sample + tpdfDither(bitDepth), -1, 1);

      if (bitDepth === 16) {
        const int = sample < 0 ? Math.round(sample * 32768) : Math.round(sample * 32767);
        view.setInt16(offset, int, true);
        offset += 2;
      } else if (bitDepth === 24) {
        let int = sample < 0 ? Math.round(sample * 8388608) : Math.round(sample * 8388607);
        int = clamp(int, -8388608, 8388607);
        if (int < 0) int += 0x1000000;
        view.setUint8(offset, int & 0xff);
        view.setUint8(offset + 1, (int >> 8) & 0xff);
        view.setUint8(offset + 2, (int >> 16) & 0xff);
        offset += 3;
      } else {
        view.setFloat32(offset, sample, true);
        offset += 4;
      }
    }
  }

  return buffer;
};

// ─── Web Audio Multiband Dynamics ────────────────────────────────────────────

const createMultibandChain = (
  context: OfflineAudioContext,
  source: AudioNode,
  profile: HighEndRemasterProfile
): AudioNode => {
  const mb = profile.multibandDynamics;

  // 3-band crossover using Web Audio filter pairs
  const lowLP = context.createBiquadFilter();
  const lowLP2 = context.createBiquadFilter();
  const midHP = context.createBiquadFilter();
  const midHP2 = context.createBiquadFilter();
  const midLP = context.createBiquadFilter();
  const midLP2 = context.createBiquadFilter();
  const highHP = context.createBiquadFilter();
  const highHP2 = context.createBiquadFilter();

  // Low band: LP at lowCrossoverHz (LR4 = 2× Butterworth)
  [lowLP, lowLP2].forEach(f => {
    f.type = 'lowpass';
    setValue(f.frequency, mb.lowCrossoverHz);
    setValue(f.Q, 0.707);
  });

  // Mid band: HP at lowCrossover, LP at highCrossover (LR4 each)
  [midHP, midHP2].forEach(f => {
    f.type = 'highpass';
    setValue(f.frequency, mb.lowCrossoverHz);
    setValue(f.Q, 0.707);
  });
  [midLP, midLP2].forEach(f => {
    f.type = 'lowpass';
    setValue(f.frequency, mb.highCrossoverHz);
    setValue(f.Q, 0.707);
  });

  // High band: HP at highCrossoverHz (LR4)
  [highHP, highHP2].forEach(f => {
    f.type = 'highpass';
    setValue(f.frequency, mb.highCrossoverHz);
    setValue(f.Q, 0.707);
  });

  // Per-band compressors
  const lowComp = context.createDynamicsCompressor();
  setValue(lowComp.threshold, mb.low.thresholdDb);
  setValue(lowComp.ratio, mb.low.ratio);
  setValue(lowComp.attack, mb.low.attackSeconds);
  setValue(lowComp.release, mb.low.releaseSeconds);
  setValue(lowComp.knee, 6);

  const lowMakeup = context.createGain();
  setValue(lowMakeup.gain, dbToGain(mb.low.makeupGainDb));

  const midComp = context.createDynamicsCompressor();
  setValue(midComp.threshold, mb.mid.thresholdDb);
  setValue(midComp.ratio, mb.mid.ratio);
  setValue(midComp.attack, mb.mid.attackSeconds);
  setValue(midComp.release, mb.mid.releaseSeconds);
  setValue(midComp.knee, 6);

  const midMakeup = context.createGain();
  setValue(midMakeup.gain, dbToGain(mb.mid.makeupGainDb));

  const highComp = context.createDynamicsCompressor();
  setValue(highComp.threshold, mb.high.thresholdDb);
  setValue(highComp.ratio, mb.high.ratio);
  setValue(highComp.attack, mb.high.attackSeconds);
  setValue(highComp.release, mb.high.releaseSeconds);
  setValue(highComp.knee, 6);

  const highMakeup = context.createGain();
  setValue(highMakeup.gain, dbToGain(mb.high.makeupGainDb));

  // Wire the 3-band crossover
  // Low band path: source → LP → LP2 → lowComp → lowMakeup → merger
  source.connect(lowLP);
  connect(lowLP, lowLP2);
  connect(lowLP2, lowComp);
  connect(lowComp, lowMakeup);

  // Mid band path: source → HP → HP2 → LP → LP2 → midComp → midMakeup → merger
  source.connect(midHP);
  connect(midHP, midHP2);
  connect(midHP2, midLP);
  connect(midLP, midLP2);
  connect(midLP2, midComp);
  connect(midComp, midMakeup);

  // High band path: source → HP → HP2 → highComp → highMakeup → merger
  source.connect(highHP);
  connect(highHP, highHP2);
  connect(highHP2, highComp);
  connect(highComp, highMakeup);

  // Sum the bands into a gain node
  const sumNode = context.createGain();
  setValue(sumNode.gain, 1);
  lowMakeup.connect(sumNode);
  midMakeup.connect(sumNode);
  highMakeup.connect(sumNode);

  return sumNode;
};

// ─── Main Render Function ────────────────────────────────────────────────────

export const renderHighEndRemaster = async (
  file: File,
  analysis: TrackAnalysisResult,
  options: RenderHighEndRemasterOptions = {}
): Promise<RenderHighEndRemasterResult> => {
  const AudioContextCtor = getAudioContextCtor();
  const OfflineAudioContextCtor = getOfflineAudioContextCtor();
  if (!AudioContextCtor || !OfflineAudioContextCtor) {
    throw new Error('High-end remaster rendering requires Web Audio support in this browser.');
  }

  const profile = createHighEndRemasterProfile(analysis, options);
  const decodingContext = new AudioContextCtor();
  let decoded: AudioBuffer;

  try {
    const inputBuffer = await file.arrayBuffer();
    decoded = await decodingContext.decodeAudioData(inputBuffer.slice(0));
  } finally {
    if (typeof decodingContext.close === 'function') {
      await decodingContext.close().catch(() => undefined);
    }
  }

  const channelCount = Math.max(1, decoded.numberOfChannels);
  const frameCount = Math.ceil(decoded.duration * profile.output.sampleRate);
  const offline = new OfflineAudioContextCtor(channelCount, frameCount, profile.output.sampleRate);
  const source = offline.createBufferSource();
  const highPass = offline.createBiquadFilter();
  const lowShelf = offline.createBiquadFilter();
  const lowMid = offline.createBiquadFilter();
  const presence = offline.createBiquadFilter();
  const air = offline.createBiquadFilter();

  source.buffer = decoded;
  highPass.type = 'highpass';
  setValue(highPass.frequency, profile.eq.highPassHz);
  setValue(highPass.Q, 0.7);

  lowShelf.type = 'lowshelf';
  setValue(lowShelf.frequency, 95);
  setValue(lowShelf.gain, profile.eq.lowShelfGainDb);

  lowMid.type = 'peaking';
  setValue(lowMid.frequency, profile.eq.lowMidFrequencyHz);
  setValue(lowMid.Q, 0.9);
  setValue(lowMid.gain, profile.eq.lowMidGainDb);

  presence.type = 'peaking';
  setValue(presence.frequency, profile.eq.presenceFrequencyHz);
  setValue(presence.Q, 1.15);
  setValue(presence.gain, profile.eq.presenceGainDb);

  air.type = 'highshelf';
  setValue(air.frequency, profile.eq.airShelfFrequencyHz);
  setValue(air.gain, profile.eq.airGainDb);

  // Chain: source → EQ → multiband compression → output
  connect(source, highPass);
  connect(highPass, lowShelf);
  connect(lowShelf, lowMid);
  connect(lowMid, presence);
  connect(presence, air);

  const multibandOut = createMultibandChain(offline, air, profile);
  multibandOut.connect(offline.destination);

  source.start(0);
  const rendered = await offline.startRendering();
  const channels = finalizeRemasterChannels(
    Array.from({ length: rendered.numberOfChannels }, (_, channel) => rendered.getChannelData(channel)),
    profile
  );
  const wav = encodeWavFromChannels({
    channels,
    sampleRate: rendered.sampleRate,
    bitDepth: profile.output.bitDepth,
  });
  const blob = new Blob([wav], { type: profile.output.mimeType });

  return {
    blob,
    fileName: nameHighEndRemasterFile(file.name),
    mimeType: profile.output.mimeType,
    profile,
    durationSeconds: rendered.duration,
    sampleRate: rendered.sampleRate,
    bitDepth: profile.output.bitDepth,
  };
};
