export type ConfidenceLabel = 'low' | 'medium' | 'high';
export type WarningSeverity = 'info' | 'warning' | 'critical';

export interface AnalysisWarning {
  code: string;
  severity: WarningSeverity;
  message: string;
}

export interface Metric<T> {
  value: T | null;
  unit?: string;
  confidence: number;
  source: 'measured' | 'estimated' | 'inferred' | 'unavailable';
  reason?: string;
}

export interface LabelCandidate {
  label: string;
  confidence: number;
  explanation: string;
}

export interface NumericScore {
  value: number;
  score: number;
  scale: string;
  confidence: number;
  explanation: string;
}

export interface SectionTimestamp {
  label: 'intro' | 'verse' | 'chorus' | 'drop' | 'breakdown' | 'bridge' | 'outro' | 'unclear';
  startSeconds: number;
  endSeconds: number;
  confidence: number;
  explanation: string;
}

export interface IntensityPoint {
  timeSeconds: number;
  value: number;
}

export interface VisualizerSectionBehavior {
  paletteRole: 'primary' | 'secondary' | 'accent';
  motionIntensity: number;
  particleDensity: number;
  cameraMotion: string;
  beatResponse: number;
  loudnessResponse: number;
  notes: string;
}

export interface TrackAnalysisResult {
  analysisVersion: string;
  modelVersion: string;
  processingTimestamp: string;
  sourcePolicy: {
    primarySource: 'audio_file';
    metadataUse: string;
    lyricsUse: string;
    overridePolicy: string;
  };
  validation: {
    fileValidity: {
      valid: boolean;
      fileName: string;
      fileSizeBytes: number;
      mimeType: string;
      detectedContainer: string | null;
      reason?: string;
    };
    duration: Metric<number>;
    sampleRate: Metric<number>;
    bitDepth: Metric<number>;
    channelCount: Metric<number>;
    codecContainer: {
      codec: string | null;
      container: string | null;
      confidence: number;
      source: 'measured' | 'estimated' | 'unavailable';
      reason?: string;
    };
    monoStereoDetection: {
      label: 'mono' | 'dual_mono' | 'stereo' | 'multichannel' | 'unknown';
      confidence: number;
      explanation: string;
    };
    silenceDetection: {
      totalSilentRatio: Metric<number>;
      leadingSilenceSeconds: Metric<number>;
      trailingSilenceSeconds: Metric<number>;
      likelySilent: boolean;
      explanation: string;
    };
    clippingDetection: {
      clippedSampleRatio: Metric<number>;
      clippedSampleCount: Metric<number>;
      risk: 'none' | 'low' | 'medium' | 'high' | 'unknown';
      explanation: string;
    };
    corruptedOrUnreadable: {
      warning: string | null;
    };
    minimumViableDuration: {
      minimumSeconds: number;
      passed: boolean | null;
      explanation: string;
    };
  };
  measured: {
    technical: {
      durationSeconds: Metric<number>;
      sampleRate: Metric<number>;
      channels: Metric<number>;
      bitDepth: Metric<number>;
      codecContainer: {
        codec: string | null;
        container: string | null;
        confidence: number;
        source: 'measured' | 'estimated' | 'unavailable';
        reason?: string;
      };
    };
    loudness: {
      integratedLoudnessLufs: Metric<number>;
      shortTermLoudnessRangeLu: Metric<number>;
      truePeakDbfs: Metric<number>;
      rmsLevelDbfs: Metric<number>;
    };
    dynamics: {
      dynamicRangeEstimateDb: Metric<number>;
      crestFactorDb: Metric<number>;
    };
    spectral: {
      spectralBalance: {
        sub: number | null;
        bass: number | null;
        lowMid: number | null;
        mid: number | null;
        presence: number | null;
        brilliance: number | null;
        explanation: string;
      };
      bassIntensity: NumericScore;
      lowMidMuddiness: NumericScore;
      brightness: NumericScore;
      harshnessRisk: NumericScore;
      spectralTilt?: Metric<number>;
    };
    stereo: {
      stereoWidth: Metric<number>;
      phaseCorrelation: Metric<number>;
    };
    noise: {
      noiseFloorDbfs: Metric<number>;
    };
    risks: {
      clippingOrOverLimitingRisk: LabelCandidate;
      phaseRisk: LabelCandidate;
      noiseRisk: LabelCandidate;
    };
  };
  musical: {
    bpmCandidates: Array<{ value: number; confidence: number; explanation: string }>;
    rhythmicFeel: LabelCandidate | null;
    keyCandidates: Array<{ key: string; confidence: number; explanation: string }>;
    modeCandidates: Array<{ mode: 'major' | 'minor'; confidence: number; explanation: string }>;
    vocalPresence: LabelCandidate;
    instrumentalVocalSectionEstimates: SectionTimestamp[];
    sectionTimestamps: SectionTimestamp[];
    highIntensityMoments: SectionTimestamp[];
    lowIntensityMoments: SectionTimestamp[];
    repeatedHookOrChorusLikeSections: SectionTimestamp[];
  };
  classification: {
    primaryGenreCandidates: LabelCandidate[];
    possibleSubgenres: LabelCandidate[];
    moodTags: LabelCandidate[];
    energyScore: NumericScore;
    danceabilityEstimate: NumericScore;
    emotionalIntensityEstimate: NumericScore;
    uncertaintyExplanations: string[];
  };
  remasterStrategy: {
    clarityImprovementRecommendation: string;
    bassTighteningRecommendation: string;
    vocalOrLeadPresenceRecommendation: string;
    eqDirection: string[];
    compressionDynamicsGuidance: string;
    stereoImageGuidance: string;
    loudnessTargetGuidance: {
      streamingTargetLufs: number;
      clubOrShortFormTargetLufs: number;
      truePeakCeilingDbtp: number;
      explanation: string;
    };
    limiterRiskGuidance: string;
    platformOrientedLoudnessSuggestion: string;
    riskWarnings: AnalysisWarning[];
  };
  visualizerMetadata: {
    recommendedVisualizerType: LabelCandidate;
    primaryColorPalette: string[];
    secondaryColorPalette: string[];
    backgroundStyle: string;
    motionStyle: string;
    particleBehavior: string;
    cameraMovementStyle: string;
    intensityCurve: IntensityPoint[];
    sectionBehaviors: {
      intro: VisualizerSectionBehavior | null;
      verse: VisualizerSectionBehavior | null;
      chorus: VisualizerSectionBehavior | null;
      drop: VisualizerSectionBehavior | null;
      breakdown: VisualizerSectionBehavior | null;
      bridge: VisualizerSectionBehavior | null;
      outro: VisualizerSectionBehavior | null;
      fallback: VisualizerSectionBehavior;
    };
    fallbackBehavior: {
      enabled: boolean;
      reason: string;
      behavior: VisualizerSectionBehavior;
    };
    recommendedTransitionStyleForQueuePlayback: LabelCandidate;
    beatReactiveParameters: Record<string, number | string | boolean>;
    loudnessReactiveParameters: Record<string, number | string | boolean>;
    moodReactiveParameters: Record<string, number | string | boolean | string[]>;
  };
  warnings: AnalysisWarning[];
}

export interface AnalyzeUploadedTrackInput {
  audioFile: File;
  optionalMetadata?: Record<string, unknown> | null;
  optionalLyrics?: string | null;
  now?: () => Date;
}

interface ParsedContainer {
  valid: boolean;
  container: string | null;
  codec: string | null;
  confidence: number;
  reason?: string;
  wav?: ParsedWav;
}

interface ParsedWav {
  sampleRate: number;
  channels: number;
  bitDepth: number;
  codec: string;
  durationSeconds: number;
  samples: Float32Array[];
}

interface FrameStat {
  startSeconds: number;
  endSeconds: number;
  rms: number;
  dbfs: number;
  peak: number;
}

interface SignalFeatures {
  durationSeconds: number;
  sampleRate: number;
  channels: number;
  bitDepth: number;
  codec: string;
  container: string;
  frameStats: FrameStat[];
  intensityCurve: IntensityPoint[];
  integratedLoudnessLufs: number;
  shortTermLoudnessRangeLu: number;
  truePeakDbfs: number;
  rmsLevelDbfs: number;
  dynamicRangeEstimateDb: number;
  crestFactorDb: number;
  peakLinear: number;
  clippedSampleRatio: number;
  clippedSampleCount: number;
  totalSilentRatio: number;
  leadingSilenceSeconds: number;
  trailingSilenceSeconds: number;
  spectral: {
    sub: number;
    bass: number;
    lowMid: number;
    mid: number;
    presence: number;
    brilliance: number;
    spectralCentroidHz: number;
    chroma: number[];
  };
  bassIntensity: number;
  lowMidMuddiness: number;
  brightness: number;
  harshnessRisk: number;
  stereoWidth: number;
  phaseCorrelation: number;
  noiseFloorDbfs: number;
  mfcc: number[];
  spectralFlux: number;
  onsetDensity: number;
  spectralTiltDbPerOctave: number;
}

const ANALYSIS_VERSION = '1.1.0';
const MODEL_VERSION = 'deterministic-signal-analysis-v1.1';
const MIN_VIABLE_DURATION_SECONDS = 5;
const SILENCE_DBFS = -60;
const FFT_SIZE = 2048;
const FFT_BINS = FFT_SIZE / 2;
const HANN_WINDOW = new Float32Array(FFT_SIZE);

for (let i = 0; i < FFT_SIZE; i++) {
  HANN_WINDOW[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1)));
}

const FFT_TABLES = (() => {
  const cos = new Float32Array(FFT_SIZE / 2);
  const sin = new Float32Array(FFT_SIZE / 2);
  for (let i = 0; i < FFT_SIZE / 2; i++) {
    const angle = (-2 * Math.PI * i) / FFT_SIZE;
    cos[i] = Math.cos(angle);
    sin[i] = Math.sin(angle);
  }
  return { cos, sin };
})();

const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const round = (value: number, decimals = 3) => Number(value.toFixed(decimals));
const bytesToAscii = (bytes: Uint8Array, start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));
const dbFromLinear = (value: number) => value > 0 ? 20 * Math.log10(value) : -120;
const linearFromDb = (db: number) => Math.pow(10, db / 20);

// ─── MIR Feature Computation ─────────────────────────────────────────────────

const MEL_BANDS = 40;
const MFCC_COEFFICIENTS = 13;

const melFromHz = (hz: number) => 2595 * Math.log10(1 + hz / 700);
const hzFromMel = (mel: number) => 700 * (Math.pow(10, mel / 2595) - 1);

const createMelFilterbank = (fftBins: number, sampleRate: number, numBands: number): Float32Array[] => {
  const maxMel = melFromHz(sampleRate / 2);
  const minMel = melFromHz(20);
  const melPoints = new Float32Array(numBands + 2);
  for (let i = 0; i < numBands + 2; i++) melPoints[i] = hzFromMel(minMel + (maxMel - minMel) * i / (numBands + 1));

  const filterbank: Float32Array[] = [];
  for (let band = 0; band < numBands; band++) {
    const filter = new Float32Array(fftBins);
    const startHz = melPoints[band];
    const centerHz = melPoints[band + 1];
    const endHz = melPoints[band + 2];
    for (let bin = 0; bin < fftBins; bin++) {
      const hz = (bin * sampleRate) / (fftBins * 2);
      if (hz >= startHz && hz <= centerHz) {
        filter[bin] = (hz - startHz) / Math.max(1e-6, centerHz - startHz);
      } else if (hz > centerHz && hz <= endHz) {
        filter[bin] = (endHz - hz) / Math.max(1e-6, endHz - centerHz);
      }
    }
    filterbank.push(filter);
  }
  return filterbank;
};

const computeMfcc = (mix: Float32Array, sampleRate: number): number[] => {
  const filterbank = createMelFilterbank(FFT_BINS, sampleRate, MEL_BANDS);
  const hopSize = FFT_SIZE / 2;
  const numFrames = Math.max(1, Math.floor((mix.length - FFT_SIZE) / hopSize));
  const mfccAccum = new Float64Array(MFCC_COEFFICIENTS);
  const real = new Float32Array(FFT_SIZE);
  const imag = new Float32Array(FFT_SIZE);

  for (let frame = 0; frame < numFrames; frame++) {
    const offset = frame * hopSize;
    real.fill(0); imag.fill(0);
    for (let i = 0; i < FFT_SIZE && offset + i < mix.length; i++) {
      real[i] = mix[offset + i] * HANN_WINDOW[i];
    }
    applyFft(real, imag);

    // Compute magnitude spectrum
    const magnitudes = new Float32Array(FFT_BINS);
    for (let i = 0; i < FFT_BINS; i++) {
      magnitudes[i] = Math.sqrt(real[i] * real[i] + imag[i] * imag[i]);
    }

    // Apply mel filterbank
    const melEnergies = new Float32Array(MEL_BANDS);
    for (let band = 0; band < MEL_BANDS; band++) {
      let energy = 0;
      for (let bin = 0; bin < FFT_BINS; bin++) energy += magnitudes[bin] * filterbank[band][bin];
      melEnergies[band] = Math.log(Math.max(energy, 1e-10));
    }

    // DCT-II to get MFCCs
    for (let k = 0; k < MFCC_COEFFICIENTS; k++) {
      let sum = 0;
      for (let n = 0; n < MEL_BANDS; n++) {
        sum += melEnergies[n] * Math.cos(Math.PI * k * (n + 0.5) / MEL_BANDS);
      }
      mfccAccum[k] += sum;
    }
  }

  // Average across frames
  const mfcc: number[] = [];
  for (let k = 0; k < MFCC_COEFFICIENTS; k++) mfcc.push(round(mfccAccum[k] / Math.max(1, numFrames), 4));
  return mfcc;
};

const computeSpectralFluxAndOnsets = (mix: Float32Array, sampleRate: number): { flux: number; onsetDensity: number } => {
  const hopSize = FFT_SIZE / 2;
  const numFrames = Math.max(1, Math.floor((mix.length - FFT_SIZE) / hopSize));
  if (numFrames < 2) return { flux: 0, onsetDensity: 0 };

  const real = new Float32Array(FFT_SIZE);
  const imag = new Float32Array(FFT_SIZE);
  let prevMagnitudes = new Float32Array(FFT_BINS);
  const fluxValues: number[] = [];

  for (let frame = 0; frame < numFrames; frame++) {
    const offset = frame * hopSize;
    real.fill(0); imag.fill(0);
    for (let i = 0; i < FFT_SIZE && offset + i < mix.length; i++) {
      real[i] = mix[offset + i] * HANN_WINDOW[i];
    }
    applyFft(real, imag);

    const magnitudes = new Float32Array(FFT_BINS);
    for (let i = 0; i < FFT_BINS; i++) magnitudes[i] = Math.sqrt(real[i] * real[i] + imag[i] * imag[i]);

    if (frame > 0) {
      let flux = 0;
      for (let i = 0; i < FFT_BINS; i++) {
        const diff = magnitudes[i] - prevMagnitudes[i];
        if (diff > 0) flux += diff; // half-wave rectified
      }
      fluxValues.push(flux);
    }
    prevMagnitudes = magnitudes;
  }

  if (fluxValues.length === 0) return { flux: 0, onsetDensity: 0 };

  const sortedFlux = [...fluxValues].sort((a, b) => a - b);
  const medianFlux = sortedFlux[Math.floor(sortedFlux.length / 2)];
  const meanFlux = fluxValues.reduce((s, v) => s + v, 0) / fluxValues.length;
  const threshold = medianFlux * 1.5;
  const onsetCount = fluxValues.filter(v => v > threshold).length;
  const durationSeconds = mix.length / sampleRate;

  return {
    flux: round(meanFlux, 4),
    onsetDensity: round(onsetCount / Math.max(1, durationSeconds), 3),
  };
};

const computeSpectralTilt = (
  spectral: SignalFeatures['spectral'],
): number => {
  // Linear regression of log-energy vs log-frequency
  const bands = [
    { hz: 40, energy: spectral.sub },
    { hz: 150, energy: spectral.bass },
    { hz: 375, energy: spectral.lowMid },
    { hz: 1000, energy: spectral.mid },
    { hz: 3500, energy: spectral.presence },
    { hz: 10000, energy: spectral.brilliance },
  ];

  const points = bands
    .filter(b => b.energy > 1e-10)
    .map(b => ({ x: Math.log2(b.hz), y: 10 * Math.log10(Math.max(b.energy, 1e-10)) }));

  if (points.length < 3) return -3; // default pink noise assumption

  const n = points.length;
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  for (const p of points) {
    sumX += p.x;
    sumY += p.y;
    sumXY += p.x * p.y;
    sumX2 += p.x * p.x;
  }
  const slope = (n * sumXY - sumX * sumY) / Math.max(1e-10, n * sumX2 - sumX * sumX);
  return round(slope, 2);
};

const metric = <T>(
  value: T | null,
  unit: string | undefined,
  confidence: number,
  source: Metric<T>['source'],
  reason?: string
): Metric<T> => ({
  value,
  unit,
  confidence: round(clamp(confidence), 3),
  source,
  ...(reason ? { reason } : {}),
});

const unavailableMetric = <T>(unit: string | undefined, reason: string): Metric<T> => (
  metric<T>(null, unit, 0, 'unavailable', reason)
);

const score = (value: number, confidence: number, explanation: string): NumericScore => ({
  value: round(clamp(value), 3),
  score: round(clamp(value), 3),
  scale: '0-1',
  confidence: round(clamp(confidence), 3),
  explanation,
});

const scoreTen = (value: number, confidence: number, explanation: string): NumericScore => ({
  value: Math.max(1, Math.min(10, Math.round(value))),
  score: Math.max(1, Math.min(10, Math.round(value))),
  scale: '1-10',
  confidence: round(clamp(confidence), 3),
  explanation,
});

class AnalysisBiquad {
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private z1 = 0;
  private z2 = 0;

  constructor(type: 'highpass' | 'highshelf', sampleRate: number, frequency: number, q = 0.707, gainDb = 0) {
    const omega = 2 * Math.PI * clamp(frequency, 10, sampleRate * 0.45) / sampleRate;
    const sin = Math.sin(omega);
    const cos = Math.cos(omega);
    let b0 = 1;
    let b1 = 0;
    let b2 = 0;
    let a0 = 1;
    let a1 = 0;
    let a2 = 0;

    if (type === 'highpass') {
      const alpha = sin / (2 * q);
      b0 = (1 + cos) / 2;
      b1 = -(1 + cos);
      b2 = (1 + cos) / 2;
      a0 = 1 + alpha;
      a1 = -2 * cos;
      a2 = 1 - alpha;
    } else {
      const amp = Math.pow(10, gainDb / 40);
      const alpha = sin / Math.SQRT2;
      const shelf = 2 * Math.sqrt(amp) * alpha;
      b0 = amp * ((amp + 1) + (amp - 1) * cos + shelf);
      b1 = -2 * amp * ((amp - 1) + (amp + 1) * cos);
      b2 = amp * ((amp + 1) + (amp - 1) * cos - shelf);
      a0 = (amp + 1) - (amp - 1) * cos + shelf;
      a1 = 2 * ((amp - 1) - (amp + 1) * cos);
      a2 = (amp + 1) - (amp - 1) * cos - shelf;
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

export const analyzeUploadedTrack = async ({
  audioFile,
  optionalMetadata = null,
  optionalLyrics = null,
  now = () => new Date(),
}: AnalyzeUploadedTrackInput): Promise<TrackAnalysisResult> => {
  const warnings: AnalysisWarning[] = [];
  const arrayBuffer = await audioFile.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const parsed = parseContainer(arrayBuffer, audioFile.type);

  if (!parsed.valid) {
    warnings.push({
      code: 'UNREADABLE_AUDIO',
      severity: 'critical',
      message: parsed.reason || 'The uploaded file is not a recognized audio container.',
    });
    return createUnavailableResult(audioFile, parsed, now(), warnings, parsed.reason || 'File is not a recognized audio container.');
  }

  if (!parsed.wav?.samples) {
    warnings.push({
      code: 'PCM_DECODE_UNAVAILABLE',
      severity: 'warning',
      message: `${parsed.container || 'This container'} was recognized, but this server-side analyzer can only measure decoded PCM WAV samples without an external decoder.`,
    });
    return createCompressedContainerResult(audioFile, parsed, now(), warnings, optionalMetadata, optionalLyrics);
  }

  const features = extractSignalFeatures(parsed.wav);
  appendValidationWarnings(features, warnings);

  return createMeasuredResult(audioFile, parsed, features, now(), warnings, optionalMetadata, optionalLyrics, bytes.length);
};

const parseContainer = (buffer: ArrayBuffer, mimeType: string): ParsedContainer => {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 12) {
    return { valid: false, container: null, codec: null, confidence: 0, reason: 'No recognized audio header was found; file is too small to contain a recognizable audio container.' };
  }

  const riff = bytesToAscii(bytes, 0, 4);
  const wave = bytesToAscii(bytes, 8, 12);
  if (riff === 'RIFF' && wave === 'WAVE') {
    const wav = parseWav(buffer);
    if (!wav) {
      return { valid: false, container: 'wav', codec: null, confidence: 0.85, reason: 'WAV header was present but required fmt/data chunks were missing or unsupported.' };
    }
    return { valid: true, container: 'wav', codec: wav.codec, confidence: 0.98, wav };
  }

  if (bytesToAscii(bytes, 0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)) {
    return { valid: true, container: 'mp3', codec: 'mpeg_audio', confidence: 0.88, reason: 'MP3 container recognized from ID3 or MPEG frame sync.' };
  }

  if (bytesToAscii(bytes, 0, 4) === 'fLaC') {
    return { valid: true, container: 'flac', codec: 'flac', confidence: 0.96, reason: 'FLAC stream marker recognized.' };
  }

  if (bytesToAscii(bytes, 0, 4) === 'OggS') {
    const header = bytesToAscii(bytes, 28, Math.min(bytes.length, 64)).toLowerCase();
    const codec = header.includes('opus') ? 'opus' : header.includes('vorbis') ? 'vorbis' : 'ogg_audio';
    return { valid: true, container: 'ogg', codec, confidence: 0.9, reason: 'Ogg container marker recognized.' };
  }

  if (bytesToAscii(bytes, 4, 8) === 'ftyp') {
    const brand = bytesToAscii(bytes, 8, Math.min(bytes.length, 16)).toLowerCase();
    const container = brand.includes('m4a') || mimeType.includes('mp4') ? 'mp4/m4a' : 'mp4';
    return { valid: true, container, codec: 'aac_or_alac', confidence: 0.86, reason: 'ISO BMFF ftyp marker recognized.' };
  }

  return { valid: false, container: null, codec: null, confidence: 0, reason: 'No recognized audio container signature was found.' };
};

const parseWav = (buffer: ArrayBuffer): ParsedWav | null => {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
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

  if (!channels || !sampleRate || !bitDepth || dataOffset < 0 || !dataSize || !blockAlign) return null;
  if (audioFormat !== 1 && audioFormat !== 3) return null;
  if (![8, 16, 24, 32].includes(bitDepth)) return null;

  const bytesPerSample = bitDepth / 8;
  const sampleCount = Math.floor(dataSize / blockAlign);
  const samples = Array.from({ length: channels }, () => new Float32Array(sampleCount));

  for (let i = 0; i < sampleCount; i++) {
    for (let ch = 0; ch < channels; ch++) {
      const sampleOffset = dataOffset + i * blockAlign + ch * bytesPerSample;
      samples[ch][i] = readPcmSample(view, sampleOffset, bitDepth, audioFormat);
    }
  }

  const codec = audioFormat === 3 ? 'pcm_f32le' : `pcm_s${bitDepth}le`;
  return {
    sampleRate,
    channels,
    bitDepth,
    codec,
    durationSeconds: sampleCount / sampleRate,
    samples,
  };
};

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

const extractSignalFeatures = (wav: ParsedWav): SignalFeatures => {
  const sampleCount = wav.samples[0]?.length || 0;
  const mix = new Float32Array(sampleCount);
  let sumSquares = 0;
  let peak = 0;
  let clippedSampleCount = 0;

  for (let i = 0; i < sampleCount; i++) {
    let value = 0;
    for (let ch = 0; ch < wav.channels; ch++) {
      const channelValue = wav.samples[ch][i] || 0;
      value += channelValue;
      const channelAbs = Math.abs(channelValue);
      if (channelAbs > peak) peak = channelAbs;
      if (channelAbs >= 0.999) clippedSampleCount++;
    }
    value /= Math.max(1, wav.channels);
    mix[i] = value;
    sumSquares += value * value;
  }

  const rms = Math.sqrt(sumSquares / Math.max(1, sampleCount));
  const frameStats = createFrameStats(mix, wav.sampleRate, 0.1);
  const loudFrameDb = frameStats.map((frame) => frame.dbfs).filter((value) => value > SILENCE_DBFS);
  const kWeightedMix = createKWeightedMix(mix, wav.sampleRate);
  const integratedLoudnessLufs = computeGatedIntegratedLoudness(kWeightedMix, wav.sampleRate);
  const shortTermLoudnessRangeLu = computeShortTermLoudnessRange(kWeightedMix, wav.sampleRate);
  const dynamicRangeEstimateDb = percentile(loudFrameDb, 0.95) - percentile(loudFrameDb, 0.1);
  const truePeakDbfs = dbFromLinear(estimateTruePeakLinear(wav.samples));
  const rmsLevelDbfs = dbFromLinear(rms);
  const crestFactorDb = truePeakDbfs - rmsLevelDbfs;
  const silence = computeSilence(frameStats);
  const spectral = computeSpectralFeatures(mix, wav.sampleRate);
  const stereo = computeStereoFeatures(wav.samples);
  const noiseFloorDbfs = percentile(frameStats.map((frame) => frame.dbfs), 0.1);
  const intensityCurve = createIntensityCurve(frameStats, 48);

  const mfcc = computeMfcc(mix, wav.sampleRate);
  const spectralFluxResult = computeSpectralFluxAndOnsets(mix, wav.sampleRate);
  const spectralTiltDbPerOctave = computeSpectralTilt(spectral);

  return {
    durationSeconds: wav.durationSeconds,
    sampleRate: wav.sampleRate,
    channels: wav.channels,
    bitDepth: wav.bitDepth,
    codec: wav.codec,
    container: 'wav',
    frameStats,
    intensityCurve,
    integratedLoudnessLufs,
    shortTermLoudnessRangeLu,
    truePeakDbfs,
    rmsLevelDbfs,
    dynamicRangeEstimateDb: Number.isFinite(dynamicRangeEstimateDb) ? dynamicRangeEstimateDb : 0,
    crestFactorDb,
    peakLinear: peak,
    clippedSampleRatio: clippedSampleCount / Math.max(1, sampleCount * wav.channels),
    clippedSampleCount,
    totalSilentRatio: silence.totalSilentRatio,
    leadingSilenceSeconds: silence.leadingSilenceSeconds,
    trailingSilenceSeconds: silence.trailingSilenceSeconds,
    spectral,
    bassIntensity: clamp((spectral.sub * 0.7 + spectral.bass) / 0.36),
    lowMidMuddiness: clamp(spectral.lowMid / 0.26),
    brightness: clamp((spectral.presence * 0.6 + spectral.brilliance) / 0.24),
    harshnessRisk: clamp(spectral.presence / 0.28),
    stereoWidth: stereo.width,
    phaseCorrelation: stereo.correlation,
    noiseFloorDbfs,
    mfcc,
    spectralFlux: spectralFluxResult.flux,
    onsetDensity: spectralFluxResult.onsetDensity,
    spectralTiltDbPerOctave,
  };
};

const createFrameStats = (mix: Float32Array, sampleRate: number, frameSeconds: number): FrameStat[] => {
  const frameSize = Math.max(1, Math.floor(sampleRate * frameSeconds));
  const frames: FrameStat[] = [];
  for (let start = 0; start < mix.length; start += frameSize) {
    const end = Math.min(mix.length, start + frameSize);
    let sumSquares = 0;
    let peak = 0;
    for (let i = start; i < end; i++) {
      const value = mix[i];
      sumSquares += value * value;
      peak = Math.max(peak, Math.abs(value));
    }
    const rms = Math.sqrt(sumSquares / Math.max(1, end - start));
    frames.push({
      startSeconds: start / sampleRate,
      endSeconds: end / sampleRate,
      rms,
      dbfs: dbFromLinear(rms),
      peak,
    });
  }
  return frames;
};

const createKWeightedMix = (mix: Float32Array, sampleRate: number) => {
  const highPass = new AnalysisBiquad('highpass', sampleRate, 38, 0.5);
  const highShelf = new AnalysisBiquad('highshelf', sampleRate, 1500, 0.707, 4);
  const weighted = new Float32Array(mix.length);
  for (let i = 0; i < mix.length; i++) weighted[i] = highShelf.process(highPass.process(mix[i]));
  return weighted;
};

const computeGatedIntegratedLoudness = (weightedMix: Float32Array, sampleRate: number) => {
  const windowSize = Math.max(1, Math.floor(sampleRate * 0.4));
  const hop = Math.max(1, Math.floor(sampleRate * 0.1));
  const framePowers: number[] = [];

  for (let start = 0; start < weightedMix.length; start += hop) {
    const end = Math.min(weightedMix.length, start + windowSize);
    let sumSquares = 0;
    for (let i = start; i < end; i++) sumSquares += weightedMix[i] * weightedMix[i];
    const meanSquare = sumSquares / Math.max(1, end - start);
    const loudness = -0.691 + 10 * Math.log10(Math.max(meanSquare, Number.EPSILON));
    if (loudness > -70) framePowers.push(meanSquare);
    if (end === weightedMix.length) break;
  }

  if (framePowers.length === 0) return -120;
  const ungatedPower = framePowers.reduce((sum, value) => sum + value, 0) / framePowers.length;
  const relativeGate = -0.691 + 10 * Math.log10(Math.max(ungatedPower, Number.EPSILON)) - 10;
  const gated = framePowers.filter((power) => {
    const loudness = -0.691 + 10 * Math.log10(Math.max(power, Number.EPSILON));
    return loudness >= relativeGate;
  });
  const selected = gated.length > 0 ? gated : framePowers;
  const integratedPower = selected.reduce((sum, value) => sum + value, 0) / selected.length;
  return -0.691 + 10 * Math.log10(Math.max(integratedPower, Number.EPSILON));
};

const cubicInterpolate = (p0: number, p1: number, p2: number, p3: number, t: number) => {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    (2 * p1)
    + (-p0 + p2) * t
    + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
    + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
};

const estimateTruePeakLinear = (channels: Float32Array[]) => {
  let peak = 0;
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) {
      peak = Math.max(peak, Math.abs(channel[i]));
      if (i >= 1 && i + 2 < channel.length) {
        peak = Math.max(
          peak,
          Math.abs(cubicInterpolate(channel[i - 1], channel[i], channel[i + 1], channel[i + 2], 0.25)),
          Math.abs(cubicInterpolate(channel[i - 1], channel[i], channel[i + 1], channel[i + 2], 0.5)),
          Math.abs(cubicInterpolate(channel[i - 1], channel[i], channel[i + 1], channel[i + 2], 0.75))
        );
      }
    }
  }
  return peak;
};

const computeShortTermLoudnessRange = (mix: Float32Array, sampleRate: number) => {
  const windowSize = Math.max(1, Math.floor(sampleRate * 3));
  const hop = Math.max(1, Math.floor(sampleRate * 1.5));
  const values: number[] = [];
  for (let start = 0; start < mix.length; start += hop) {
    const end = Math.min(mix.length, start + windowSize);
    let sumSquares = 0;
    for (let i = start; i < end; i++) sumSquares += mix[i] * mix[i];
    const rms = Math.sqrt(sumSquares / Math.max(1, end - start));
    const db = dbFromLinear(rms);
    if (db > SILENCE_DBFS) values.push(db);
    if (end === mix.length) break;
  }
  if (values.length < 2) return 0;
  return percentile(values, 0.95) - percentile(values, 0.1);
};

const computeSilence = (frames: FrameStat[]) => {
  const silent = frames.map((frame) => frame.dbfs <= SILENCE_DBFS);
  const silentCount = silent.filter(Boolean).length;
  let leading = 0;
  for (const isSilent of silent) {
    if (!isSilent) break;
    leading++;
  }
  let trailing = 0;
  for (let i = silent.length - 1; i >= 0; i--) {
    if (!silent[i]) break;
    trailing++;
  }
  const frameDuration = frames[0] ? frames[0].endSeconds - frames[0].startSeconds : 0;
  return {
    totalSilentRatio: silentCount / Math.max(1, frames.length),
    leadingSilenceSeconds: leading * frameDuration,
    trailingSilenceSeconds: trailing * frameDuration,
  };
};

const computeSpectralFeatures = (mix: Float32Array, sampleRate: number): SignalFeatures['spectral'] => {
  const frameCount = Math.min(96, Math.max(1, Math.floor(mix.length / FFT_SIZE)));
  const real = new Float32Array(FFT_SIZE);
  const imag = new Float32Array(FFT_SIZE);
  const bandEnergy = {
    sub: 0,
    bass: 0,
    lowMid: 0,
    mid: 0,
    presence: 0,
    brilliance: 0,
  };
  const chroma = new Array(12).fill(0);
  let totalEnergy = 0;
  let centroidNumerator = 0;

  for (let frame = 0; frame < frameCount; frame++) {
    const center = Math.floor(((frame + 0.5) / frameCount) * mix.length);
    const start = center - Math.floor(FFT_SIZE / 2);
    real.fill(0);
    imag.fill(0);

    for (let i = 0; i < FFT_SIZE; i++) {
      const sample = mix[start + i] || 0;
      real[i] = sample * HANN_WINDOW[i];
    }

    applyFft(real, imag);

    for (let bin = 1; bin < FFT_BINS; bin++) {
      const freq = (bin * sampleRate) / FFT_SIZE;
      if (freq < 20 || freq > 16000) continue;
      const magnitude = Math.sqrt(real[bin] * real[bin] + imag[bin] * imag[bin]);
      const energy = magnitude * magnitude;
      totalEnergy += energy;
      centroidNumerator += freq * energy;

      if (freq < 60) bandEnergy.sub += energy;
      else if (freq < 250) bandEnergy.bass += energy;
      else if (freq < 500) bandEnergy.lowMid += energy;
      else if (freq < 2000) bandEnergy.mid += energy;
      else if (freq < 5000) bandEnergy.presence += energy;
      else bandEnergy.brilliance += energy;

      if (freq >= 80 && freq <= 5000) {
        const midi = Math.round(69 + 12 * Math.log2(freq / 440));
        const pitchClass = ((midi % 12) + 12) % 12;
        chroma[pitchClass] += magnitude;
      }
    }
  }

  const safeTotal = Math.max(totalEnergy, Number.EPSILON);
  const chromaTotal = chroma.reduce((sum, value) => sum + value, 0) || 1;
  return {
    sub: bandEnergy.sub / safeTotal,
    bass: bandEnergy.bass / safeTotal,
    lowMid: bandEnergy.lowMid / safeTotal,
    mid: bandEnergy.mid / safeTotal,
    presence: bandEnergy.presence / safeTotal,
    brilliance: bandEnergy.brilliance / safeTotal,
    spectralCentroidHz: centroidNumerator / safeTotal,
    chroma: chroma.map((value) => value / chromaTotal),
  };
};

const applyFft = (real: Float32Array, imag: Float32Array) => {
  const n = real.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = real[i];
      real[i] = real[j];
      real[j] = tr;
      const ti = imag[i];
      imag[i] = imag[j];
      imag[j] = ti;
    }
  }

  for (let size = 2; size <= n; size <<= 1) {
    const halfSize = size >> 1;
    const tableStep = n / size;
    for (let offset = 0; offset < n; offset += size) {
      for (let j = 0, tableIndex = 0; j < halfSize; j++, tableIndex += tableStep) {
        const left = offset + j;
        const right = left + halfSize;
        const wr = FFT_TABLES.cos[tableIndex];
        const wi = FFT_TABLES.sin[tableIndex];
        const tr = wr * real[right] - wi * imag[right];
        const ti = wr * imag[right] + wi * real[right];
        real[right] = real[left] - tr;
        imag[right] = imag[left] - ti;
        real[left] += tr;
        imag[left] += ti;
      }
    }
  }
};

const computeStereoFeatures = (samples: Float32Array[]) => {
  if (samples.length < 2) return { width: 0, correlation: 1 };
  const left = samples[0];
  const right = samples[1];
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

  const correlation = sumLR / Math.sqrt(Math.max(Number.EPSILON, sumL * sumR));
  const width = Math.sqrt(sideSquares / Math.max(Number.EPSILON, midSquares + sideSquares));
  return { width: clamp(width), correlation: clamp(correlation, -1, 1) };
};

const createIntensityCurve = (frames: FrameStat[], targetPoints: number): IntensityPoint[] => {
  if (frames.length === 0) return [];
  const minDb = percentile(frames.map((frame) => frame.dbfs), 0.05);
  const maxDb = percentile(frames.map((frame) => frame.dbfs), 0.95);
  const bucketSize = Math.max(1, Math.ceil(frames.length / targetPoints));
  const points: IntensityPoint[] = [];

  for (let i = 0; i < frames.length; i += bucketSize) {
    const bucket = frames.slice(i, i + bucketSize);
    const averageDb = bucket.reduce((sum, frame) => sum + frame.dbfs, 0) / bucket.length;
    points.push({
      timeSeconds: round(bucket[0].startSeconds, 2),
      value: round(clamp((averageDb - minDb) / Math.max(1, maxDb - minDb)), 3),
    });
  }

  return points;
};

const percentile = (values: number[], p: number) => {
  const finite = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (finite.length === 0) return 0;
  const index = clamp(p) * (finite.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return finite[lower];
  const weight = index - lower;
  return finite[lower] * (1 - weight) + finite[upper] * weight;
};

const appendValidationWarnings = (features: SignalFeatures, warnings: AnalysisWarning[]) => {
  if (features.durationSeconds < MIN_VIABLE_DURATION_SECONDS) {
    warnings.push({
      code: 'SHORT_DURATION',
      severity: 'warning',
      message: `Track duration is ${round(features.durationSeconds, 2)}s, below the ${MIN_VIABLE_DURATION_SECONDS}s minimum for reliable music classification.`,
    });
  }
  if (features.clippedSampleRatio > 0.001) {
    warnings.push({
      code: 'CLIPPING_DETECTED',
      severity: 'warning',
      message: 'Samples at or near digital full scale were detected; limiter and EQ recommendations should be conservative.',
    });
  }
  if (features.phaseCorrelation < -0.15) {
    warnings.push({
      code: 'PHASE_RISK',
      severity: 'warning',
      message: 'Stereo phase correlation is negative enough to risk mono cancellation.',
    });
  }
  if (features.crestFactorDb < 5 && features.integratedLoudnessLufs > -10) {
    warnings.push({
      code: 'OVER_LIMITING_RISK',
      severity: 'warning',
      message: 'Low crest factor and high loudness suggest the source may already be heavily limited.',
    });
  }
};

const createMeasuredResult = (
  audioFile: File,
  parsed: ParsedContainer,
  features: SignalFeatures,
  timestamp: Date,
  warnings: AnalysisWarning[],
  optionalMetadata: Record<string, unknown> | null,
  optionalLyrics: string | null,
  fileSizeBytes: number
): TrackAnalysisResult => {
  const bpmCandidates = estimateBpm(features);
  const keyCandidates = estimateKeys(features);
  const sections = estimateSections(features);
  const highIntensityMoments = selectIntensityMoments(features, 'high');
  const lowIntensityMoments = selectIntensityMoments(features, 'low');
  const vocalPresence = inferVocalPresence(features, optionalLyrics);
  const classification = classifyTrack(features, bpmCandidates, keyCandidates, vocalPresence, optionalMetadata, optionalLyrics);
  const remasterStrategy = createRemasterStrategy(features, warnings, vocalPresence);
  const visualizerMetadata = createVisualizerMetadata(features, bpmCandidates, sections, classification);
  const codecContainer = {
    codec: parsed.codec,
    container: parsed.container,
    confidence: parsed.confidence,
    source: 'measured' as const,
  };

  return {
    analysisVersion: ANALYSIS_VERSION,
    modelVersion: MODEL_VERSION,
    processingTimestamp: timestamp.toISOString(),
    sourcePolicy: sourcePolicy(),
    validation: {
      fileValidity: {
        valid: true,
        fileName: audioFile.name,
        fileSizeBytes,
        mimeType: audioFile.type || 'application/octet-stream',
        detectedContainer: parsed.container,
      },
      duration: metric(round(features.durationSeconds, 3), 'seconds', 0.99, 'measured'),
      sampleRate: metric(features.sampleRate, 'Hz', 0.99, 'measured'),
      bitDepth: metric(features.bitDepth, 'bits', 0.98, 'measured'),
      channelCount: metric(features.channels, 'channels', 0.99, 'measured'),
      codecContainer,
      monoStereoDetection: monoStereoDetection(features),
      silenceDetection: {
        totalSilentRatio: metric(round(features.totalSilentRatio, 4), 'ratio', 0.9, 'measured'),
        leadingSilenceSeconds: metric(round(features.leadingSilenceSeconds, 3), 'seconds', 0.9, 'measured'),
        trailingSilenceSeconds: metric(round(features.trailingSilenceSeconds, 3), 'seconds', 0.9, 'measured'),
        likelySilent: features.totalSilentRatio > 0.95,
        explanation: 'Silence is estimated from 100 ms frame RMS below -60 dBFS.',
      },
      clippingDetection: {
        clippedSampleRatio: metric(round(features.clippedSampleRatio, 6), 'ratio', 0.95, 'measured'),
        clippedSampleCount: metric(features.clippedSampleCount, 'samples', 0.95, 'measured'),
        risk: clippingRisk(features),
        explanation: 'Clipping risk is based on mixed samples at or above -0.01 dBFS plus crest-factor context.',
      },
      corruptedOrUnreadable: { warning: null },
      minimumViableDuration: {
        minimumSeconds: MIN_VIABLE_DURATION_SECONDS,
        passed: features.durationSeconds >= MIN_VIABLE_DURATION_SECONDS,
        explanation: features.durationSeconds >= MIN_VIABLE_DURATION_SECONDS
          ? 'Duration is long enough for baseline musical and visualizer inference.'
          : 'Duration is too short for reliable genre, structure, and BPM inference.',
      },
    },
    measured: {
      technical: {
        durationSeconds: metric(round(features.durationSeconds, 3), 'seconds', 0.99, 'measured'),
        sampleRate: metric(features.sampleRate, 'Hz', 0.99, 'measured'),
        channels: metric(features.channels, 'channels', 0.99, 'measured'),
        bitDepth: metric(features.bitDepth, 'bits', 0.98, 'measured'),
        codecContainer,
      },
      loudness: {
        integratedLoudnessLufs: metric(round(features.integratedLoudnessLufs, 2), 'LUFS', 0.82, 'estimated', 'K-weighted 400 ms gated loudness approximation; useful for automation but not a certified EBU R128 meter.'),
        shortTermLoudnessRangeLu: metric(round(features.shortTermLoudnessRangeLu, 2), 'LU', 0.74, 'estimated', 'Estimated from K-weighted 3 second RMS windows.'),
        truePeakDbfs: metric(round(features.truePeakDbfs, 2), 'dBFS', 0.82, 'estimated', 'Estimated true peak from 4x cubic oversampling across decoded PCM channels.'),
        rmsLevelDbfs: metric(round(features.rmsLevelDbfs, 2), 'dBFS', 0.9, 'measured'),
      },
      dynamics: {
        dynamicRangeEstimateDb: metric(round(features.dynamicRangeEstimateDb, 2), 'dB', 0.72, 'estimated', 'Estimated from 100 ms loudness percentile spread.'),
        crestFactorDb: metric(round(features.crestFactorDb, 2), 'dB', 0.9, 'measured'),
      },
      spectral: {
        spectralBalance: {
          sub: round(features.spectral.sub, 4),
          bass: round(features.spectral.bass, 4),
          lowMid: round(features.spectral.lowMid, 4),
          mid: round(features.spectral.mid, 4),
          presence: round(features.spectral.presence, 4),
          brilliance: round(features.spectral.brilliance, 4),
          explanation: 'Band ratios are derived from FFT energy across sampled frames.',
        },
        bassIntensity: score(features.bassIntensity, 0.78, 'Sub and bass-band FFT energy relative to the full spectrum.'),
        lowMidMuddiness: score(features.lowMidMuddiness, 0.74, 'Low-mid energy around 250-500 Hz that can mask clarity.'),
        brightness: score(features.brightness, 0.74, 'Presence and brilliance-band energy above 2 kHz.'),
        harshnessRisk: score(features.harshnessRisk, 0.68, 'Presence-band concentration that may become sharp after limiting.'),
        spectralTilt: metric(round(features.spectralTiltDbPerOctave, 2), 'dB/octave', 0.72, 'measured', 'Spectral slope from linear regression of band energies across the frequency spectrum.'),
      },
      stereo: {
        stereoWidth: metric(round(features.stereoWidth, 3), 'ratio', features.channels > 1 ? 0.86 : 0.99, 'measured'),
        phaseCorrelation: metric(round(features.phaseCorrelation, 3), 'correlation', features.channels > 1 ? 0.86 : 0.99, 'measured'),
      },
      noise: {
        noiseFloorDbfs: metric(round(features.noiseFloorDbfs, 2), 'dBFS', 0.58, 'estimated', 'Estimated from the 10th percentile of short-frame RMS levels.'),
      },
      risks: {
        clippingOrOverLimitingRisk: overLimitingRisk(features),
        phaseRisk: phaseRisk(features),
        noiseRisk: noiseRisk(features),
      },
    },
    musical: {
      bpmCandidates,
      rhythmicFeel: inferRhythmicFeel(bpmCandidates, classification.danceabilityEstimate.value),
      keyCandidates,
      modeCandidates: keyCandidates.slice(0, 2).map((candidate) => ({
        mode: candidate.key.endsWith('minor') ? 'minor' : 'major',
        confidence: candidate.confidence,
        explanation: candidate.explanation,
      })),
      vocalPresence,
      instrumentalVocalSectionEstimates: estimateVocalSections(sections, vocalPresence),
      sectionTimestamps: sections,
      highIntensityMoments,
      lowIntensityMoments,
      repeatedHookOrChorusLikeSections: estimateHookSections(sections, highIntensityMoments),
    },
    classification,
    remasterStrategy,
    visualizerMetadata,
    warnings,
  };
};

const createCompressedContainerResult = (
  audioFile: File,
  parsed: ParsedContainer,
  timestamp: Date,
  warnings: AnalysisWarning[],
  optionalMetadata: Record<string, unknown> | null,
  optionalLyrics: string | null
): TrackAnalysisResult => {
  const reason = 'Requires server-side PCM decode before this feature can be measured; no frontend audio analysis was used.';
  const classification = createUnavailableClassification(optionalMetadata, optionalLyrics);
  const visualizerMetadata = createFallbackVisualizerMetadata('Compressed audio was recognized, but measured structure was unavailable because PCM decode is not available.');

  return createBaseUnavailableResult(audioFile, parsed, timestamp, warnings, null, reason, classification, visualizerMetadata, true);
};

const createUnavailableResult = (
  audioFile: File,
  parsed: ParsedContainer,
  timestamp: Date,
  warnings: AnalysisWarning[],
  reason: string
): TrackAnalysisResult => {
  const classification = createUnavailableClassification(null, null);
  const visualizerMetadata = createFallbackVisualizerMetadata('No measured structure is available because the audio file could not be recognized.');
  return createBaseUnavailableResult(audioFile, parsed, timestamp, warnings, reason, reason, classification, visualizerMetadata, false);
};

const createBaseUnavailableResult = (
  audioFile: File,
  parsed: ParsedContainer,
  timestamp: Date,
  warnings: AnalysisWarning[],
  unreadableWarning: string | null,
  unavailableReason: string,
  classification: TrackAnalysisResult['classification'],
  visualizerMetadata: TrackAnalysisResult['visualizerMetadata'],
  fileValid: boolean
): TrackAnalysisResult => {
  const codecContainer = {
    codec: parsed.codec,
    container: parsed.container,
    confidence: parsed.confidence,
    source: parsed.valid ? 'estimated' as const : 'unavailable' as const,
    ...(parsed.reason ? { reason: parsed.reason } : {}),
  };

  return {
    analysisVersion: ANALYSIS_VERSION,
    modelVersion: MODEL_VERSION,
    processingTimestamp: timestamp.toISOString(),
    sourcePolicy: sourcePolicy(),
    validation: {
      fileValidity: {
        valid: fileValid,
        fileName: audioFile.name,
        fileSizeBytes: audioFile.size,
        mimeType: audioFile.type || 'application/octet-stream',
        detectedContainer: parsed.container,
        ...(parsed.reason ? { reason: parsed.reason } : {}),
      },
      duration: unavailableMetric('seconds', unavailableReason),
      sampleRate: unavailableMetric('Hz', unavailableReason),
      bitDepth: unavailableMetric('bits', unavailableReason),
      channelCount: unavailableMetric('channels', unavailableReason),
      codecContainer,
      monoStereoDetection: {
        label: 'unknown',
        confidence: 0,
        explanation: unavailableReason,
      },
      silenceDetection: {
        totalSilentRatio: unavailableMetric('ratio', unavailableReason),
        leadingSilenceSeconds: unavailableMetric('seconds', unavailableReason),
        trailingSilenceSeconds: unavailableMetric('seconds', unavailableReason),
        likelySilent: false,
        explanation: unavailableReason,
      },
      clippingDetection: {
        clippedSampleRatio: unavailableMetric('ratio', unavailableReason),
        clippedSampleCount: unavailableMetric('samples', unavailableReason),
        risk: 'unknown',
        explanation: unavailableReason,
      },
      corruptedOrUnreadable: { warning: unreadableWarning },
      minimumViableDuration: {
        minimumSeconds: MIN_VIABLE_DURATION_SECONDS,
        passed: null,
        explanation: 'Minimum viable duration cannot be checked without a reliable duration measurement.',
      },
    },
    measured: unavailableMeasured(codecContainer, unavailableReason),
    musical: unavailableMusical(unavailableReason),
    classification,
    remasterStrategy: unavailableRemasterStrategy(warnings, unavailableReason),
    visualizerMetadata,
    warnings,
  };
};

const sourcePolicy = () => ({
  primarySource: 'audio_file' as const,
  metadataUse: 'Optional metadata may add low-weight context to names and candidate labels only.',
  lyricsUse: 'Optional lyrics may increase vocal or mood confidence only when audio evidence does not contradict it.',
  overridePolicy: 'Metadata and lyrics never override measurable audio evidence without an explanation.',
});

const unavailableMeasured = (
  codecContainer: TrackAnalysisResult['validation']['codecContainer'],
  reason: string
): TrackAnalysisResult['measured'] => ({
  technical: {
    durationSeconds: unavailableMetric('seconds', reason),
    sampleRate: unavailableMetric('Hz', reason),
    channels: unavailableMetric('channels', reason),
    bitDepth: unavailableMetric('bits', reason),
    codecContainer,
  },
  loudness: {
    integratedLoudnessLufs: unavailableMetric('LUFS', reason),
    shortTermLoudnessRangeLu: unavailableMetric('LU', reason),
    truePeakDbfs: unavailableMetric('dBFS', reason),
    rmsLevelDbfs: unavailableMetric('dBFS', reason),
  },
  dynamics: {
    dynamicRangeEstimateDb: unavailableMetric('dB', reason),
    crestFactorDb: unavailableMetric('dB', reason),
  },
  spectral: {
    spectralBalance: {
      sub: null,
      bass: null,
      lowMid: null,
      mid: null,
      presence: null,
      brilliance: null,
      explanation: reason,
    },
    bassIntensity: score(0, 0, reason),
    lowMidMuddiness: score(0, 0, reason),
    brightness: score(0, 0, reason),
    harshnessRisk: score(0, 0, reason),
  },
  stereo: {
    stereoWidth: unavailableMetric('ratio', reason),
    phaseCorrelation: unavailableMetric('correlation', reason),
  },
  noise: {
    noiseFloorDbfs: unavailableMetric('dBFS', reason),
  },
  risks: {
    clippingOrOverLimitingRisk: { label: 'unknown', confidence: 0, explanation: reason },
    phaseRisk: { label: 'unknown', confidence: 0, explanation: reason },
    noiseRisk: { label: 'unknown', confidence: 0, explanation: reason },
  },
});

const unavailableMusical = (reason: string): TrackAnalysisResult['musical'] => ({
  bpmCandidates: [],
  rhythmicFeel: null,
  keyCandidates: [],
  modeCandidates: [],
  vocalPresence: { label: 'unknown', confidence: 0, explanation: reason },
  instrumentalVocalSectionEstimates: [],
  sectionTimestamps: [],
  highIntensityMoments: [],
  lowIntensityMoments: [],
  repeatedHookOrChorusLikeSections: [],
});

const createUnavailableClassification = (
  optionalMetadata: Record<string, unknown> | null,
  optionalLyrics: string | null
): TrackAnalysisResult['classification'] => {
  const metadataGenre = typeof optionalMetadata?.genre === 'string' ? optionalMetadata.genre.trim() : '';
  const hasLyrics = !!optionalLyrics?.trim();
  const candidates: LabelCandidate[] = metadataGenre
    ? [{
      label: metadataGenre,
      confidence: 0.3,
      explanation: 'Metadata supplied this genre, but audio measurements were unavailable, so confidence is capped.',
    }]
    : [{
      label: 'undetermined',
      confidence: 0.2,
      explanation: 'No reliable audio classification is available without decoded audio evidence.',
    }];

  return {
    primaryGenreCandidates: candidates,
    possibleSubgenres: [],
    moodTags: hasLyrics
      ? [{ label: 'lyrics-context-present', confidence: 0.25, explanation: 'Lyrics were supplied, but mood cannot be trusted without audio measurements.' }]
      : [],
    energyScore: scoreTen(1, 0, 'Energy cannot be scored without loudness, rhythm, or spectral measurements.'),
    danceabilityEstimate: score(0, 0, 'Danceability requires BPM and onset evidence.'),
    emotionalIntensityEstimate: score(0, 0, 'Emotional intensity requires measured dynamics and tonal context.'),
    uncertaintyExplanations: ['Audio classification is intentionally low confidence because decoded audio measurements are unavailable.'],
  };
};

const unavailableRemasterStrategy = (warnings: AnalysisWarning[], reason: string): TrackAnalysisResult['remasterStrategy'] => ({
  clarityImprovementRecommendation: 'Decode the audio server-side before applying clarity recommendations.',
  bassTighteningRecommendation: 'Bass cannot be assessed from container headers alone.',
  vocalOrLeadPresenceRecommendation: 'Lead and vocal presence cannot be assessed without spectral and midrange evidence.',
  eqDirection: ['No corrective EQ should be automated until PCM analysis is available.'],
  compressionDynamicsGuidance: 'Do not apply compression guidance from this result; dynamics are unavailable.',
  stereoImageGuidance: 'Do not widen or narrow automatically because stereo phase was not measured.',
  loudnessTargetGuidance: {
    streamingTargetLufs: -14,
    clubOrShortFormTargetLufs: -9,
    truePeakCeilingDbtp: -1,
    explanation: 'General delivery defaults only; source-specific loudness was not measured.',
  },
  limiterRiskGuidance: reason,
  platformOrientedLoudnessSuggestion: 'Use conservative platform defaults until the file can be decoded and measured.',
  riskWarnings: warnings,
});

const monoStereoDetection = (features: SignalFeatures): TrackAnalysisResult['validation']['monoStereoDetection'] => {
  if (features.channels === 1) {
    return { label: 'mono', confidence: 0.99, explanation: 'Single channel PCM stream.' };
  }
  if (features.channels > 2) {
    return { label: 'multichannel', confidence: 0.95, explanation: `${features.channels} channels detected.` };
  }
  if (features.stereoWidth < 0.015 && features.phaseCorrelation > 0.995) {
    return { label: 'dual_mono', confidence: 0.9, explanation: 'Two channels are nearly identical.' };
  }
  return { label: 'stereo', confidence: 0.9, explanation: 'Two channels have measurable side energy.' };
};

const clippingRisk = (features: SignalFeatures): TrackAnalysisResult['validation']['clippingDetection']['risk'] => {
  if (features.clippedSampleRatio > 0.01) return 'high';
  if (features.clippedSampleRatio > 0.001) return 'medium';
  if (features.clippedSampleRatio > 0 || features.crestFactorDb < 5) return 'low';
  return 'none';
};

const overLimitingRisk = (features: SignalFeatures): LabelCandidate => {
  if (features.clippedSampleRatio > 0.001) {
    return { label: 'clipping-risk', confidence: 0.86, explanation: 'Digital full-scale samples were detected.' };
  }
  if (features.crestFactorDb < 5 && features.integratedLoudnessLufs > -10) {
    return { label: 'over-limited-risk', confidence: 0.78, explanation: 'Low crest factor and high estimated loudness suggest heavy limiting.' };
  }
  return { label: 'low-risk', confidence: 0.7, explanation: 'No strong clipping or over-limiting indicators were detected.' };
};

const phaseRisk = (features: SignalFeatures): LabelCandidate => {
  if (features.channels < 2) return { label: 'none', confidence: 0.95, explanation: 'Mono material has no stereo phase spread.' };
  if (features.phaseCorrelation < -0.15) return { label: 'mono-compatibility-risk', confidence: 0.82, explanation: 'Negative phase correlation can cancel in mono.' };
  if (features.phaseCorrelation < 0.15) return { label: 'wide-but-watch', confidence: 0.62, explanation: 'Low phase correlation suggests very wide material.' };
  return { label: 'low-risk', confidence: 0.74, explanation: 'Phase correlation is within a typical stereo range.' };
};

const noiseRisk = (features: SignalFeatures): LabelCandidate => {
  if (features.noiseFloorDbfs > -45) return { label: 'audible-noise-risk', confidence: 0.65, explanation: 'Quietest frames are high enough to suggest audible noise or ambience.' };
  if (features.noiseFloorDbfs > -60) return { label: 'moderate-noise-risk', confidence: 0.48, explanation: 'Noise floor estimate is moderate; confirm by listening.' };
  return { label: 'low-risk', confidence: 0.56, explanation: 'Noise floor estimate is low relative to full scale.' };
};

const estimateBpm = (features: SignalFeatures) => {
  if (features.durationSeconds < MIN_VIABLE_DURATION_SECONDS || features.frameStats.length < 20) return [];

  const hopSeconds = 0.1;
  const envelope = features.frameStats.map((frame) => frame.rms);
  const max = Math.max(...envelope);
  if (max <= 0) return [];
  const normalized = envelope.map((value) => value / max);
  const onset = normalized.map((value, index) => Math.max(0, value - (normalized[index - 1] || value)));
  const onsetMean = onset.reduce((sum, value) => sum + value, 0) / onset.length;
  const onsetVariance = onset.reduce((sum, value) => sum + Math.pow(value - onsetMean, 2), 0) / onset.length;
  if (onsetVariance < 0.00001) return [];

  const candidates: Array<{ value: number; confidence: number; explanation: string; raw: number }> = [];
  for (let bpm = 60; bpm <= 180; bpm++) {
    const lag = Math.round((60 / bpm) / hopSeconds);
    if (lag < 2 || lag >= onset.length / 2) continue;
    let scoreSum = 0;
    let energy = 0;
    for (let i = lag; i < onset.length; i++) {
      scoreSum += onset[i] * onset[i - lag];
      energy += onset[i] * onset[i] + onset[i - lag] * onset[i - lag];
    }
    const normalizedScore = energy > 0 ? (2 * scoreSum) / energy : 0;
    candidates.push({
      value: bpm,
      confidence: 0,
      raw: normalizedScore,
      explanation: `Autocorrelation peak at ${bpm} BPM from the amplitude-onset envelope.`,
    });
  }

  const sorted = candidates.sort((a, b) => b.raw - a.raw);
  const selected: typeof candidates = [];
  for (const candidate of sorted) {
    if (selected.every((existing) => Math.abs(existing.value - candidate.value) > 4)) {
      selected.push(candidate);
    }
    if (selected.length === 3) break;
  }
  const best = selected[0]?.raw || 0;
  return selected.map((candidate) => ({
    value: candidate.value,
    confidence: round(clamp((candidate.raw / Math.max(best, 0.001)) * clamp(best * 2.2)), 3),
    explanation: candidate.explanation,
  })).filter((candidate) => candidate.confidence >= 0.18);
};

const estimateKeys = (features: SignalFeatures) => {
  const chroma = features.spectral.chroma;
  if (!chroma.some((value) => value > 0.02)) return [];

  const majorProfile = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  const minorProfile = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

  const candidates: Array<{ key: string; score: number; confidence: number; explanation: string }> = [];
  for (let root = 0; root < 12; root++) {
    candidates.push({
      key: `${names[root]} major`,
      score: cosine(chroma, rotate(majorProfile, root)),
      confidence: 0,
      explanation: 'Estimated from chroma energy compared with a major-key profile.',
    });
    candidates.push({
      key: `${names[root]} minor`,
      score: cosine(chroma, rotate(minorProfile, root)),
      confidence: 0,
      explanation: 'Estimated from chroma energy compared with a minor-key profile.',
    });
  }

  const sorted = candidates.sort((a, b) => b.score - a.score).slice(0, 3);
  const top = sorted[0]?.score || 0;
  const second = sorted[1]?.score || 0;
  const separation = Math.max(0, top - second);
  return sorted.map((candidate, index) => ({
    key: candidate.key,
    confidence: round(clamp(0.22 + separation * 2.5 - index * 0.06), 3),
    explanation: `${candidate.explanation} Confidence is limited because this is not source-separated harmonic analysis.`,
  }));
};

const cosine = (a: number[], b: number[]) => {
  let dot = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    aa += a[i] * a[i];
    bb += b[i] * b[i];
  }
  return dot / Math.sqrt(Math.max(Number.EPSILON, aa * bb));
};

const rotate = (values: number[], amount: number) => values.map((_, index) => values[(index - amount + values.length) % values.length]);

const inferVocalPresence = (features: SignalFeatures, optionalLyrics: string | null): LabelCandidate => {
  const lyricBoost = optionalLyrics?.trim() ? 0.12 : 0;
  const midPresence = features.spectral.mid + features.spectral.presence;
  if (midPresence > 0.35 && features.brightness > 0.18) {
    return {
      label: 'likely-vocal-or-lead',
      confidence: round(clamp(0.48 + lyricBoost + midPresence * 0.35), 3),
      explanation: 'Midrange and presence energy suggest a prominent vocal or lead; lyrics raise confidence but do not override audio evidence.',
    };
  }
  if (optionalLyrics?.trim()) {
    return {
      label: 'possible-vocal',
      confidence: 0.44,
      explanation: 'Lyrics were supplied, but audio evidence for vocal presence is modest, so confidence remains limited.',
    };
  }
  return {
    label: 'uncertain',
    confidence: 0.32,
    explanation: 'No source separation is available and midrange evidence is not strong enough to assert vocals.',
  };
};

const classifyTrack = (
  features: SignalFeatures,
  bpmCandidates: Array<{ value: number; confidence: number; explanation: string }>,
  keyCandidates: Array<{ key: string; confidence: number; explanation: string }>,
  vocalPresence: LabelCandidate,
  optionalMetadata: Record<string, unknown> | null,
  optionalLyrics: string | null
): TrackAnalysisResult['classification'] => {
  const bpm = bpmCandidates[0]?.value || null;
  const bpmConfidence = bpmCandidates[0]?.confidence || 0;
  const energy = clamp(
    ((features.integratedLoudnessLufs + 35) / 27) * 0.34 +
    features.bassIntensity * 0.22 +
    features.brightness * 0.14 +
    clamp(features.dynamicRangeEstimateDb / 18) * 0.12 +
    (bpm ? clamp((bpm - 60) / 120) : 0.35) * 0.18
  );
  const danceability = clamp(
    bpmConfidence * 0.48 +
    (bpm && bpm >= 90 && bpm <= 135 ? 0.28 : bpm && bpm >= 65 && bpm <= 180 ? 0.14 : 0) +
    features.bassIntensity * 0.16 +
    clamp(features.crestFactorDb / 14) * 0.08
  );
  const minorKey = keyCandidates[0]?.key.endsWith('minor') ? 0.12 : 0;
  const lyricIntensity = optionalLyrics && /\b(cry|fire|burn|lost|love|night|fight|rise|die|heart)\b/i.test(optionalLyrics) ? 0.08 : 0;
  const emotionalIntensity = clamp(energy * 0.45 + features.brightness * 0.16 + clamp(features.dynamicRangeEstimateDb / 16) * 0.19 + minorKey + lyricIntensity);
  const candidates: LabelCandidate[] = scoreGenreReferenceProfiles(features, bpm, bpmConfidence, energy, danceability, vocalPresence);
  const hasSimilarCandidate = (label: string) => candidates.some((candidate) => {
    const left = candidate.label.toLowerCase();
    const right = label.toLowerCase();
    return left.includes(right.split('/')[0].trim()) || right.includes(left.split('/')[0].trim());
  });

  if (bpm && danceability > 0.48 && features.bassIntensity > 0.32 && !hasSimilarCandidate('electronic / dance')) {
    candidates.push({
      label: 'electronic / dance',
      confidence: round(clamp((0.32 + danceability * 0.35 + bpmConfidence * 0.2) * 0.82), 3),
      explanation: 'Secondary heuristic: regular tempo evidence, bass intensity, and danceability support an electronic or dance candidate.',
    });
  }
  if (features.bassIntensity > 0.46 && (!bpm || bpm < 105 || bpm > 135) && !hasSimilarCandidate('hip-hop / bass-forward')) {
    candidates.push({
      label: 'hip-hop / bass-forward',
      confidence: round(clamp((0.28 + features.bassIntensity * 0.42) * 0.82), 3),
      explanation: 'Secondary heuristic: strong low-frequency energy supports a bass-forward candidate; BPM confidence determines whether trap/hip-hop is plausible.',
    });
  }
  if (vocalPresence.confidence > 0.42 && energy > 0.35 && !hasSimilarCandidate('pop / vocal-led')) {
    candidates.push({
      label: 'pop / vocal-led',
      confidence: round(clamp((0.28 + vocalPresence.confidence * 0.28 + features.brightness * 0.14) * 0.82), 3),
      explanation: 'Secondary heuristic: possible vocal or lead presence with moderate energy supports a pop-oriented candidate.',
    });
  }
  if (features.brightness > 0.5 && features.dynamicRangeEstimateDb > 8 && !hasSimilarCandidate('rock / alternative')) {
    candidates.push({
      label: 'rock / alternative',
      confidence: round(clamp((0.24 + features.brightness * 0.3 + clamp(features.dynamicRangeEstimateDb / 18) * 0.18) * 0.82), 3),
      explanation: 'Secondary heuristic: bright spectrum and dynamic movement can fit rock or alternative material.',
    });
  }
  if (energy < 0.28 && features.dynamicRangeEstimateDb < 6 && !hasSimilarCandidate('ambient / downtempo')) {
    candidates.push({
      label: 'ambient / downtempo',
      confidence: round(clamp((0.3 + (0.28 - energy) * 0.8) * 0.82), 3),
      explanation: 'Secondary heuristic: low energy and restrained dynamics support an ambient or downtempo candidate.',
    });
  }

  const metadataGenre = typeof optionalMetadata?.genre === 'string' ? optionalMetadata.genre.trim() : '';
  if (metadataGenre && !candidates.some((candidate) => candidate.label.toLowerCase().includes(metadataGenre.toLowerCase()))) {
    candidates.push({
      label: metadataGenre,
      confidence: 0.3,
      explanation: 'Supplied metadata suggests this genre, but confidence is capped because audio features do not independently confirm it.',
    });
  }
  if (candidates.length === 0) {
    candidates.push({
      label: 'undetermined',
      confidence: 0.28,
      explanation: 'Measured features do not strongly support a genre; returning an explicit low-confidence candidate.',
    });
  }

  const possibleSubgenres = inferSubgenres(candidates, features, bpm);
  const moodTags = inferMoodTags(features, energy, emotionalIntensity, keyCandidates, optionalLyrics);

  return {
    primaryGenreCandidates: candidates.sort((a, b) => b.confidence - a.confidence).slice(0, 4),
    possibleSubgenres,
    moodTags,
    energyScore: scoreTen(1 + energy * 9, 0.72, 'Energy combines estimated loudness, bass, brightness, dynamics, and tempo evidence.'),
    danceabilityEstimate: score(danceability, bpmConfidence > 0 ? 0.68 : 0.42, 'Danceability is based on BPM confidence, bass emphasis, and transient movement.'),
    emotionalIntensityEstimate: score(emotionalIntensity, 0.56, 'Emotional intensity is inferred from energy, tonal brightness, dynamics, mode, and optional lyric cues.'),
    uncertaintyExplanations: classificationUncertainty(bpmConfidence, keyCandidates, vocalPresence, metadataGenre),
  };
};

type GenreReferenceProfile = {
  label: string;
  tempoBpm: number | null;
  tempoTolerance: number;
  vector: {
    energy: number;
    danceability: number;
    bass: number;
    brightness: number;
    dynamics: number;
    vocal: number;
    mfcc?: number[];
  };
  weights: {
    tempo: number;
    energy: number;
    danceability: number;
    bass: number;
    brightness: number;
    dynamics: number;
    vocal: number;
    mfcc?: number;
  };
};

const GENRE_REFERENCE_PROFILES: GenreReferenceProfile[] = [
  {
    label: 'electronic / dance',
    tempoBpm: 124,
    tempoTolerance: 28,
    vector: { energy: 0.72, danceability: 0.78, bass: 0.58, brightness: 0.46, dynamics: 0.42, vocal: 0.36 , mfcc: [180, 20, -10, 5, 2, -2, 0, 0, 0, 0, 0, 0, 0] },
    weights: { tempo: 0.2, energy: 0.14, danceability: 0.22, bass: 0.18, brightness: 0.08, dynamics: 0.08, vocal: 0.1 , mfcc: 0.15 },
  },
  {
    label: 'hip-hop / bass-forward',
    tempoBpm: 92,
    tempoTolerance: 34,
    vector: { energy: 0.58, danceability: 0.58, bass: 0.72, brightness: 0.34, dynamics: 0.5, vocal: 0.5 , mfcc: [170, 30, -5, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    weights: { tempo: 0.13, energy: 0.1, danceability: 0.14, bass: 0.28, brightness: 0.07, dynamics: 0.1, vocal: 0.18 , mfcc: 0.15 },
  },
  {
    label: 'pop / vocal-led',
    tempoBpm: 112,
    tempoTolerance: 42,
    vector: { energy: 0.6, danceability: 0.56, bass: 0.42, brightness: 0.48, dynamics: 0.46, vocal: 0.68 , mfcc: [160, 10, 15, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    weights: { tempo: 0.11, energy: 0.13, danceability: 0.12, bass: 0.08, brightness: 0.12, dynamics: 0.08, vocal: 0.36 , mfcc: 0.15 },
  },
  {
    label: 'rock / alternative',
    tempoBpm: 128,
    tempoTolerance: 48,
    vector: { energy: 0.66, danceability: 0.38, bass: 0.38, brightness: 0.62, dynamics: 0.68, vocal: 0.48 , mfcc: [190, 5, -15, 15, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    weights: { tempo: 0.08, energy: 0.13, danceability: 0.06, bass: 0.1, brightness: 0.25, dynamics: 0.24, vocal: 0.14 , mfcc: 0.15 },
  },
  {
    label: 'ambient / downtempo',
    tempoBpm: 76,
    tempoTolerance: 36,
    vector: { energy: 0.22, danceability: 0.18, bass: 0.28, brightness: 0.32, dynamics: 0.28, vocal: 0.22 , mfcc: [120, 25, -5, -5, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    weights: { tempo: 0.12, energy: 0.28, danceability: 0.2, bass: 0.1, brightness: 0.1, dynamics: 0.16, vocal: 0.04 , mfcc: 0.15 },
  },
  {
    label: 'r&b / soul',
    tempoBpm: 95,
    tempoTolerance: 30,
    vector: { energy: 0.52, danceability: 0.54, bass: 0.55, brightness: 0.42, dynamics: 0.44, vocal: 0.72 , mfcc: [150, 15, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    weights: { tempo: 0.12, energy: 0.1, danceability: 0.12, bass: 0.15, brightness: 0.08, dynamics: 0.08, vocal: 0.35 , mfcc: 0.15 },
  },
  {
    label: 'classical / orchestral',
    tempoBpm: null as unknown as number,
    tempoTolerance: 60,
    vector: { energy: 0.38, danceability: 0.12, bass: 0.22, brightness: 0.48, dynamics: 0.82, vocal: 0.18 , mfcc: [100, 40, -20, -5, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    weights: { tempo: 0.04, energy: 0.12, danceability: 0.14, bass: 0.08, brightness: 0.14, dynamics: 0.34, vocal: 0.14 , mfcc: 0.15 },
  },
  {
    label: 'jazz',
    tempoBpm: 130,
    tempoTolerance: 55,
    vector: { energy: 0.42, danceability: 0.36, bass: 0.34, brightness: 0.52, dynamics: 0.72, vocal: 0.38 , mfcc: [130, 20, -5, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    weights: { tempo: 0.08, energy: 0.12, danceability: 0.08, bass: 0.1, brightness: 0.16, dynamics: 0.32, vocal: 0.14 , mfcc: 0.15 },
  },
  {
    label: 'metal / hard-rock',
    tempoBpm: 140,
    tempoTolerance: 40,
    vector: { energy: 0.88, danceability: 0.32, bass: 0.48, brightness: 0.72, dynamics: 0.58, vocal: 0.42 , mfcc: [200, 0, -25, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    weights: { tempo: 0.1, energy: 0.24, danceability: 0.04, bass: 0.14, brightness: 0.22, dynamics: 0.16, vocal: 0.1 , mfcc: 0.15 },
  },
  {
    label: 'country',
    tempoBpm: 118,
    tempoTolerance: 38,
    vector: { energy: 0.52, danceability: 0.44, bass: 0.32, brightness: 0.55, dynamics: 0.56, vocal: 0.65 , mfcc: [140, 15, 10, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    weights: { tempo: 0.12, energy: 0.1, danceability: 0.1, bass: 0.08, brightness: 0.14, dynamics: 0.12, vocal: 0.34 , mfcc: 0.15 },
  },
  {
    label: 'singer-songwriter / acoustic',
    tempoBpm: 105,
    tempoTolerance: 45,
    vector: { energy: 0.32, danceability: 0.22, bass: 0.24, brightness: 0.44, dynamics: 0.62, vocal: 0.75 , mfcc: [125, 20, 5, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    weights: { tempo: 0.06, energy: 0.14, danceability: 0.08, bass: 0.06, brightness: 0.12, dynamics: 0.18, vocal: 0.36 , mfcc: 0.15 },
  },
  {
    label: 'lo-fi / chillhop',
    tempoBpm: 85,
    tempoTolerance: 20,
    vector: { energy: 0.34, danceability: 0.48, bass: 0.52, brightness: 0.28, dynamics: 0.32, vocal: 0.28 , mfcc: [135, 35, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    weights: { tempo: 0.18, energy: 0.14, danceability: 0.18, bass: 0.2, brightness: 0.1, dynamics: 0.12, vocal: 0.08 , mfcc: 0.15 },
  },
];

const featureSimilarity = (value: number, target: number, tolerance = 0.42) => (
  clamp(1 - Math.abs(value - target) / tolerance)
);


const cosineSimilarity = (a: number[], b: number[]) => {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
};

const mfccSimilarity = (measured: number[], reference: number[]) => {
  // Compare shape ignoring MFCC0 (overall energy)
  const a = measured.slice(1);
  const b = reference.slice(1);
  const sim = cosineSimilarity(a, b);
  // Map [-1, 1] to [0, 1] 
  return clamp((sim + 1) / 2);
};

const scoreGenreReferenceProfiles = (
  features: SignalFeatures,
  bpm: number | null,
  bpmConfidence: number,
  energy: number,
  danceability: number,
  vocalPresence: LabelCandidate
): LabelCandidate[] => {
  const measured = {
    energy,
    danceability,
    bass: features.bassIntensity,
    brightness: features.brightness,
    dynamics: clamp(features.dynamicRangeEstimateDb / 18),
    vocal: vocalPresence.confidence,
  };

  return GENRE_REFERENCE_PROFILES
    .map((profile) => {
      const tempoMatch = bpm && profile.tempoBpm
        ? clamp(1 - Math.abs(bpm - profile.tempoBpm) / profile.tempoTolerance)
        : 0.36;
      let totalWeight = profile.weights.tempo + profile.weights.energy + profile.weights.danceability + profile.weights.bass + profile.weights.brightness + profile.weights.dynamics + profile.weights.vocal;
      let weightedScore =
        tempoMatch * profile.weights.tempo +
        featureSimilarity(measured.energy, profile.vector.energy) * profile.weights.energy +
        featureSimilarity(measured.danceability, profile.vector.danceability) * profile.weights.danceability +
        featureSimilarity(measured.bass, profile.vector.bass) * profile.weights.bass +
        featureSimilarity(measured.brightness, profile.vector.brightness) * profile.weights.brightness +
        featureSimilarity(measured.dynamics, profile.vector.dynamics) * profile.weights.dynamics +
        featureSimilarity(measured.vocal, profile.vector.vocal, 0.5) * profile.weights.vocal;

      if (profile.vector.mfcc && profile.weights.mfcc) {
        const mfccSim = mfccSimilarity(features.mfcc, profile.vector.mfcc);
        weightedScore += mfccSim * profile.weights.mfcc;
        totalWeight += profile.weights.mfcc;
      }
      weightedScore /= totalWeight;
      const coveragePenalty = bpm ? 0 : 0.08;
      const confidence = round(clamp(0.18 + weightedScore * 0.58 + bpmConfidence * 0.12 - coveragePenalty), 3);
      const evidence = [
        bpm ? `${bpm} BPM` : 'no reliable BPM',
        `energy ${round(energy, 2)}`,
        `danceability ${round(danceability, 2)}`,
        `bass ${round(features.bassIntensity, 2)}`,
        `brightness ${round(features.brightness, 2)}`,
      ].join(', ');

      return {
        label: profile.label,
        confidence,
        explanation: `Measured audio matched the ${profile.label} reference-profile using ${evidence}; confidence is capped because this is deterministic feature matching, not an embedding classifier.`,
      };
    })
    .filter((candidate) => candidate.confidence >= 0.34)
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 4);
};

const inferSubgenres = (genres: LabelCandidate[], features: SignalFeatures, bpm: number | null): LabelCandidate[] => {
  const labels: LabelCandidate[] = [];
  if (genres.some((genre) => genre.label.includes('electronic'))) {
    labels.push({
      label: bpm && bpm >= 118 && bpm <= 128 ? 'house-compatible' : 'electronic-hybrid',
      confidence: bpm ? 0.48 : 0.32,
      explanation: 'Subgenre is inferred from tempo range and low-frequency movement, not from metadata alone.',
    });
  }
  if (features.bassIntensity > 0.55) {
    labels.push({
      label: 'bass-heavy',
      confidence: 0.58,
      explanation: 'Bass intensity is high relative to the full spectrum.',
    });
  }
  if (features.brightness > 0.55) {
    labels.push({
      label: 'bright / high-presence',
      confidence: 0.48,
      explanation: 'Presence and brilliance bands are elevated.',
    });
  }
  if (genres.some((genre) => genre.label.includes('r&b') || genre.label.includes('soul'))) {
    labels.push({
      label: 'groove-oriented',
      confidence: 0.44,
      explanation: 'R&B/soul genre suggests groove-driven production style.',
    });
  }
  if (genres.some((genre) => genre.label.includes('classical') || genre.label.includes('jazz'))) {
    labels.push({
      label: 'acoustic-natural',
      confidence: 0.42,
      explanation: 'Classical or jazz genre suggests acoustic/natural instrumentation.',
    });
  }
  if (genres.some((genre) => genre.label.includes('metal'))) {
    labels.push({
      label: 'high-gain-distorted',
      confidence: 0.48,
      explanation: 'Metal genre suggests distorted, high-gain guitar production.',
    });
  }
  if (genres.some((genre) => genre.label.includes('lo-fi'))) {
    labels.push({
      label: 'lofi-textured',
      confidence: 0.46,
      explanation: 'Lo-fi genre suggests intentionally degraded or warm texture.',
    });
  }
  return labels.slice(0, 4);
};

const inferMoodTags = (
  features: SignalFeatures,
  energy: number,
  emotionalIntensity: number,
  keyCandidates: Array<{ key: string; confidence: number; explanation: string }>,
  optionalLyrics: string | null
): LabelCandidate[] => {
  const tags: LabelCandidate[] = [];
  const minor = keyCandidates[0]?.key.endsWith('minor');
  if (energy > 0.66) tags.push({ label: 'energetic', confidence: 0.68, explanation: 'High loudness, tempo, bass, or brightness energy.' });
  if (features.brightness > 0.45) tags.push({ label: 'bright', confidence: 0.58, explanation: 'Upper spectral bands are prominent.' });
  if (features.bassIntensity > 0.5) tags.push({ label: 'heavy', confidence: 0.6, explanation: 'Low-frequency energy is elevated.' });
  if (minor) tags.push({ label: 'tense / moody', confidence: Math.max(0.32, keyCandidates[0].confidence), explanation: 'Minor-mode candidate adds mood context at limited confidence.' });
  if (emotionalIntensity > 0.55) tags.push({ label: 'intense', confidence: 0.54, explanation: 'Energy, dynamics, and tonal cues suggest emotional intensity.' });
  if (optionalLyrics && /\b(love|heart|lost|alone|night|dream)\b/i.test(optionalLyrics)) {
    tags.push({ label: 'lyrical-emotional-context', confidence: 0.36, explanation: 'Optional lyrics contain emotional words; this enhances but does not override audio evidence.' });
  }
  return tags.length > 0 ? tags.slice(0, 6) : [{ label: 'neutral', confidence: 0.32, explanation: 'No strong mood evidence was detected.' }];
};

const classificationUncertainty = (
  bpmConfidence: number,
  keyCandidates: Array<{ key: string; confidence: number; explanation: string }>,
  vocalPresence: LabelCandidate,
  metadataGenre: string
) => {
  const notes: string[] = [];
  if (bpmConfidence < 0.45) notes.push('BPM confidence is limited; tempo-dependent genre and danceability labels should be treated as candidates.');
  if (!keyCandidates.length || keyCandidates[0].confidence < 0.45) notes.push('Key and mode are inferred from mixed-spectrum chroma, so confidence is intentionally conservative.');
  if (vocalPresence.confidence < 0.5) notes.push('Vocal presence is not source-separated; vocal labels are approximate.');
  if (metadataGenre) notes.push('Metadata genre was used only as a low-weight candidate and did not override audio features.');
  return notes;
};

const inferRhythmicFeel = (
  bpmCandidates: Array<{ value: number; confidence: number; explanation: string }>,
  danceability: number
): LabelCandidate | null => {
  const bpm = bpmCandidates[0]?.value;
  if (!bpm) return null;
  if (danceability > 0.58) return { label: 'steady / beat-driven', confidence: bpmCandidates[0].confidence, explanation: 'BPM and onset regularity suggest a stable pulse.' };
  if (bpm < 85) return { label: 'slow pulse', confidence: bpmCandidates[0].confidence * 0.8, explanation: 'Tempo estimate falls in a slower range.' };
  return { label: 'moderate pulse', confidence: bpmCandidates[0].confidence * 0.75, explanation: 'A tempo candidate exists, but beat regularity is moderate.' };
};

const estimateSections = (features: SignalFeatures): SectionTimestamp[] => {
  if (features.durationSeconds < 12 || features.intensityCurve.length < 6) {
    return [{
      label: 'unclear',
      startSeconds: 0,
      endSeconds: round(features.durationSeconds, 2),
      confidence: 0.24,
      explanation: 'Track is too short or too uniform for reliable section segmentation.',
    }];
  }

  const duration = features.durationSeconds;
  const boundaries = [0, duration * 0.12, duration * 0.34, duration * 0.56, duration * 0.78, duration * 0.9, duration];
  const sections: SectionTimestamp[] = [];
  for (let i = 0; i < boundaries.length - 1; i++) {
    const start = boundaries[i];
    const end = boundaries[i + 1];
    const average = averageIntensity(features.intensityCurve, start, end);
    let label: SectionTimestamp['label'] = 'verse';
    if (i === 0) label = 'intro';
    else if (i === boundaries.length - 2) label = 'outro';
    else if (average > 0.67) label = i >= 2 ? 'drop' : 'chorus';
    else if (average < 0.28) label = 'breakdown';
    else if (i === 4) label = 'bridge';

    sections.push({
      label,
      startSeconds: round(start, 2),
      endSeconds: round(end, 2),
      confidence: round(clamp(0.34 + Math.abs(average - 0.5) * 0.45), 3),
      explanation: 'Section label inferred from relative intensity over time; no lyrical boundary detection was used.',
    });
  }
  return sections;
};

const averageIntensity = (curve: IntensityPoint[], start: number, end: number) => {
  const points = curve.filter((point) => point.timeSeconds >= start && point.timeSeconds <= end);
  if (points.length === 0) return 0.5;
  return points.reduce((sum, point) => sum + point.value, 0) / points.length;
};

const selectIntensityMoments = (features: SignalFeatures, mode: 'high' | 'low'): SectionTimestamp[] => {
  if (features.intensityCurve.length === 0) return [];
  const sorted = [...features.intensityCurve].sort((a, b) => mode === 'high' ? b.value - a.value : a.value - b.value);
  const selected: SectionTimestamp[] = [];
  const windowSeconds = Math.max(2, features.durationSeconds / 24);

  for (const point of sorted) {
    if (selected.every((existing) => Math.abs(existing.startSeconds - point.timeSeconds) > windowSeconds * 1.5)) {
      selected.push({
        label: mode === 'high' ? 'chorus' : 'breakdown',
        startSeconds: round(point.timeSeconds, 2),
        endSeconds: round(Math.min(features.durationSeconds, point.timeSeconds + windowSeconds), 2),
        confidence: round(clamp(mode === 'high' ? point.value : 1 - point.value), 3),
        explanation: `${mode === 'high' ? 'High' : 'Low'} intensity moment selected from the normalized loudness curve.`,
      });
    }
    if (selected.length === 3) break;
  }
  return selected;
};

const estimateVocalSections = (sections: SectionTimestamp[], vocalPresence: LabelCandidate): SectionTimestamp[] => {
  if (vocalPresence.confidence < 0.42) return [];
  return sections
    .filter((section) => section.label === 'verse' || section.label === 'chorus' || section.label === 'bridge')
    .map((section) => ({
      ...section,
      label: section.label,
      confidence: round(Math.min(section.confidence, vocalPresence.confidence), 3),
      explanation: `Vocal/lead estimate follows ${section.label} section because ${vocalPresence.explanation}`,
    }));
};

const estimateHookSections = (sections: SectionTimestamp[], highIntensityMoments: SectionTimestamp[]) => {
  const chorusSections = sections.filter((section) => section.label === 'chorus' || section.label === 'drop');
  if (chorusSections.length >= 2) {
    return chorusSections.slice(0, 3).map((section) => ({
      ...section,
      confidence: round(section.confidence * 0.75, 3),
      explanation: 'Repeated high-intensity section labels may indicate a hook or chorus-like return.',
    }));
  }
  return highIntensityMoments.slice(0, 2).map((section) => ({
    ...section,
    confidence: round(section.confidence * 0.45, 3),
    explanation: 'High-intensity moment could be hook-like, but repetition evidence is weak.',
  }));
};

const createRemasterStrategy = (
  features: SignalFeatures,
  warnings: AnalysisWarning[],
  vocalPresence: LabelCandidate
): TrackAnalysisResult['remasterStrategy'] => {
  const eqDirection: string[] = [];
  if (features.lowMidMuddiness > 0.55) eqDirection.push('Use a gentle dynamic cut around 250-450 Hz to reduce low-mid masking.');
  if (features.brightness < 0.28) eqDirection.push('Add subtle broad presence above 3 kHz for clarity, checking harshness after limiting.');
  if (features.harshnessRisk > 0.6) eqDirection.push('Use dynamic control around 2.5-5 kHz before any high-shelf boost.');
  if (features.bassIntensity > 0.58) eqDirection.push('High-pass non-bass elements and use low-band dynamic EQ to keep sub energy controlled.');
  if (eqDirection.length === 0) eqDirection.push('Keep EQ broad and conservative; measured balance does not show an obvious correction target.');

  return {
    clarityImprovementRecommendation: features.lowMidMuddiness > 0.5
      ? 'Improve clarity with low-mid cleanup before adding top-end brightness.'
      : 'Use light presence enhancement only if the mix feels veiled; avoid unnecessary high-shelf hype.',
    bassTighteningRecommendation: features.bassIntensity > 0.5
      ? 'Tighten bass with sidechain-aware low-band compression or dynamic EQ; preserve sub fundamentals.'
      : 'Bass does not need aggressive tightening; focus on translation and low-end mono compatibility.',
    vocalOrLeadPresenceRecommendation: vocalPresence.confidence > 0.45
      ? 'Use gentle presence automation or parallel saturation for lead focus; avoid static boosts if harshness risk is high.'
      : 'No reliable vocal lead was detected; treat lead-presence moves as optional and confirm by listening.',
    eqDirection,
    compressionDynamicsGuidance: features.crestFactorDb < 6
      ? 'Avoid heavy bus compression; use slow, low-ratio glue only if needed because crest factor is already low.'
      : 'Moderate glue compression can be used, but keep transient movement intact.',
    stereoImageGuidance: features.phaseCorrelation < 0.15
      ? 'Avoid widening; check mono compatibility and consider narrowing low frequencies below 120 Hz.'
      : features.stereoWidth < 0.12
        ? 'Subtle widening above the low-mid range may help, but keep bass mono.'
        : 'Stereo width is usable; avoid widening the full mix.',
    loudnessTargetGuidance: {
      streamingTargetLufs: -14,
      clubOrShortFormTargetLufs: -9,
      truePeakCeilingDbtp: -1,
      explanation: 'Targets are platform-oriented; source condition determines how hard to push the limiter.',
    },
    limiterRiskGuidance: features.clippedSampleRatio > 0.001 || features.crestFactorDb < 5
      ? 'Limiter risk is elevated. Use lower input gain, watch true peak, and avoid chasing loudness.'
      : 'Limiter risk is moderate to low; use transparent limiting with a -1 dBTP ceiling.',
    platformOrientedLoudnessSuggestion: 'For streaming, aim near -14 LUFS integrated and -1 dBTP. For short-form previews, do not exceed roughly -9 LUFS unless the source remains clean.',
    riskWarnings: warnings.filter((warning) => warning.code !== 'SHORT_DURATION'),
  };
};

const createVisualizerMetadata = (
  features: SignalFeatures,
  bpmCandidates: Array<{ value: number; confidence: number; explanation: string }>,
  sections: SectionTimestamp[],
  classification: TrackAnalysisResult['classification']
): TrackAnalysisResult['visualizerMetadata'] => {
  const energy = classification.energyScore.value;
  const moodLabels = classification.moodTags.map((tag) => tag.label);
  const bassHeavy = features.bassIntensity > 0.5;
  const bright = features.brightness > 0.45;
  const palette = bright
    ? ['#00f5ff', '#f8f7ff', '#ff2e88']
    : bassHeavy
      ? ['#7c3aed', '#22d3ee', '#f97316']
      : ['#14b8a6', '#facc15', '#f8fafc'];
  const secondary = moodLabels.some((label) => label.includes('moody'))
    ? ['#0f172a', '#334155', '#a78bfa']
    : ['#111827', '#2563eb', '#fb7185'];
  const fallback = sectionBehavior(0.46, 'secondary', 'steady orbit with restrained pulse');

  return {
    recommendedVisualizerType: {
      label: bassHeavy ? 'bass-reactive particle tunnel' : energy > 6 ? 'orbital spectrum burst' : 'waveform atmosphere',
      confidence: 0.68,
      explanation: 'Visualizer type follows measured bass intensity, brightness, and energy score.',
    },
    primaryColorPalette: palette,
    secondaryColorPalette: secondary,
    backgroundStyle: bright ? 'clean dark field with luminous edge bloom' : 'deep layered gradient with soft vignette',
    motionStyle: energy > 6 ? 'fast beat-locked expansion with eased recoveries' : 'smooth breathing motion with occasional beat accents',
    particleBehavior: bassHeavy ? 'dense low-frequency bursts with gravity-like falloff' : 'mid-density particles that shimmer with brightness and loudness',
    cameraMovementStyle: energy > 7 ? 'subtle push-pull zoom on beat peaks' : 'slow parallax drift with chorus lift',
    intensityCurve: features.intensityCurve,
    sectionBehaviors: {
      intro: behaviorForSection(sections, 'intro', fallback),
      verse: behaviorForSection(sections, 'verse', fallback),
      chorus: behaviorForSection(sections, 'chorus', fallback),
      drop: behaviorForSection(sections, 'drop', fallback),
      breakdown: behaviorForSection(sections, 'breakdown', fallback),
      bridge: behaviorForSection(sections, 'bridge', fallback),
      outro: behaviorForSection(sections, 'outro', fallback),
      fallback,
    },
    fallbackBehavior: {
      enabled: sections.length === 0 || sections[0].label === 'unclear',
      reason: sections.length === 0 || sections[0].label === 'unclear'
        ? 'Track structure is unclear; use measured intensity curve instead of section labels.'
        : 'Use only if section timing confidence is too low for the playback engine.',
      behavior: fallback,
    },
    recommendedTransitionStyleForQueuePlayback: {
      label: bpmCandidates[0]?.confidence > 0.45 ? 'beat-matched luminance crossfade' : 'energy-matched soft crossfade',
      confidence: bpmCandidates[0]?.confidence || 0.4,
      explanation: bpmCandidates[0]?.confidence > 0.45
        ? 'Tempo confidence is sufficient for beat-aware queue transitions.'
        : 'Tempo confidence is limited, so transition should follow loudness and mood instead of exact beat grids.',
    },
    beatReactiveParameters: {
      enabled: !!bpmCandidates[0],
      bpm: bpmCandidates[0]?.value || 'unknown',
      confidence: bpmCandidates[0]?.confidence || 0,
      pulseScale: round(1 + features.bassIntensity * 0.65, 3),
      beatHoldMs: energy > 6 ? 90 : 130,
      smoothing: energy > 6 ? 0.52 : 0.72,
    },
    loudnessReactiveParameters: {
      input: 'estimated_loudness_and_intensity_curve',
      glowGain: round(0.65 + classification.energyScore.value / 18, 3),
      particleEmissionGain: round(0.8 + features.bassIntensity * 0.9, 3),
      cameraZoomGain: round(0.04 + features.crestFactorDb / 260, 3),
      limiterForVisuals: true,
    },
    moodReactiveParameters: {
      moodTags: moodLabels,
      saturation: bright ? 0.9 : 0.72,
      contrast: energy > 6 ? 0.86 : 0.66,
      blur: moodLabels.some((label) => label.includes('moody')) ? 0.18 : 0.08,
    },
  };
};

const behaviorForSection = (
  sections: SectionTimestamp[],
  label: SectionTimestamp['label'],
  fallback: VisualizerSectionBehavior
): VisualizerSectionBehavior | null => {
  const section = sections.find((candidate) => candidate.label === label);
  if (!section) return null;
  const intensity = clamp(section.confidence);
  const role = label === 'chorus' || label === 'drop' ? 'accent' : label === 'breakdown' || label === 'outro' ? 'secondary' : 'primary';
  return sectionBehavior(intensity, role, `${label} behavior follows inferred section from ${section.startSeconds}s to ${section.endSeconds}s.`);
};

const sectionBehavior = (
  intensity: number,
  paletteRole: VisualizerSectionBehavior['paletteRole'],
  notes: string
): VisualizerSectionBehavior => ({
  paletteRole,
  motionIntensity: round(clamp(0.22 + intensity * 0.72), 3),
  particleDensity: round(clamp(0.25 + intensity * 0.7), 3),
  cameraMotion: intensity > 0.58 ? 'push-pull zoom with shallow roll' : 'slow drift',
  beatResponse: round(clamp(0.3 + intensity * 0.65), 3),
  loudnessResponse: round(clamp(0.4 + intensity * 0.55), 3),
  notes,
});

const createFallbackVisualizerMetadata = (reason: string): TrackAnalysisResult['visualizerMetadata'] => {
  const fallback = sectionBehavior(0.36, 'primary', 'Fallback behavior uses conservative motion because measured structure is unavailable.');
  return {
    recommendedVisualizerType: {
      label: 'safe waveform atmosphere',
      confidence: 0.28,
      explanation: reason,
    },
    primaryColorPalette: ['#111827', '#38bdf8', '#f8fafc'],
    secondaryColorPalette: ['#020617', '#64748b', '#a78bfa'],
    backgroundStyle: 'dark neutral gradient with low-motion vignette',
    motionStyle: 'slow non-beat-synced drift',
    particleBehavior: 'low-density ambient particles',
    cameraMovementStyle: 'static to slow drift',
    intensityCurve: [],
    sectionBehaviors: {
      intro: null,
      verse: null,
      chorus: null,
      drop: null,
      breakdown: null,
      bridge: null,
      outro: null,
      fallback,
    },
    fallbackBehavior: {
      enabled: true,
      reason,
      behavior: fallback,
    },
    recommendedTransitionStyleForQueuePlayback: {
      label: 'soft crossfade',
      confidence: 0.3,
      explanation: 'No measured tempo or intensity curve is available.',
    },
    beatReactiveParameters: {
      enabled: false,
      bpm: 'unknown',
      confidence: 0,
      pulseScale: 1,
      beatHoldMs: 140,
      smoothing: 0.8,
    },
    loudnessReactiveParameters: {
      input: 'fallback',
      glowGain: 0.7,
      particleEmissionGain: 0.7,
      cameraZoomGain: 0.03,
      limiterForVisuals: true,
    },
    moodReactiveParameters: {
      moodTags: ['undetermined'],
      saturation: 0.65,
      contrast: 0.65,
      blur: 0.12,
    },
  };
};
