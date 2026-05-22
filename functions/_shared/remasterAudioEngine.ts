import type { TrackAnalysisResult } from './audioAnalysisEngine';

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
  releaseNotes: string[];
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

export const createServerRemasterProfile = (
  analysis: TrackAnalysisResult,
  wav: ParsedWav
): ServerRemasterProfile => {
  const spectral = analysis.measured?.spectral;
  const loudness = analysis.measured?.loudness;
  const stereo = analysis.measured?.stereo;
  const risks = analysis.measured?.risks;
  const bass = readScore(spectral?.bassIntensity, 0.45);
  const muddiness = readScore(spectral?.lowMidMuddiness, 0.35);
  const brightness = readScore(spectral?.brightness, 0.4);
  const harshness = readScore(spectral?.harshnessRisk, 0.3);
  const integratedLufs = readMetric(loudness?.integratedLoudnessLufs, -16);
  const truePeakDbfs = readMetric(loudness?.truePeakDbfs, -3);
  const stereoWidth = readMetric(stereo?.stereoWidth, 0.5);
  const phaseCorrelation = readMetric(stereo?.phaseCorrelation, 0.55);
  const clippingOrLimited = readsAsRisk(risks?.clippingOrOverLimitingRisk) || truePeakDbfs > -0.5;
  const phaseRisk = readsAsRisk(risks?.phaseRisk) || phaseCorrelation < 0.12;
  const noisy = readsAsRisk(risks?.noiseRisk);
  const quietSource = integratedLufs < -18;
  const hotSource = integratedLufs > -11 || clippingOrLimited;
  const ceiling = analysis.remasterStrategy?.loudnessTargetGuidance?.truePeakCeilingDbtp;
  const peakCeilingDbfs = typeof ceiling === 'number' && Number.isFinite(ceiling)
    ? clamp(ceiling, -2, -0.8)
    : -1;
  const targetIntegratedLufs = hotSource
    ? -15
    : bass > 0.58 || (analysis.classification?.danceabilityEstimate?.value ?? 0) > 0.58
      ? -12.5
      : -14;
  const maxPostGainDb = hotSource
    ? 0.75
    : quietSource
      ? 4.25
      : 2.75;
  const airGainDb = round(clamp((0.52 - brightness) * 3.4 - harshness * 0.7, -0.8, 2.4), 2);
  const widthScale = wav.channels < 2 || phaseRisk
    ? 1
    : stereoWidth < 0.38
      ? round(clamp(1.08 + (0.38 - stereoWidth) * 0.28, 1, 1.18), 2)
      : round(clamp(1.02 - Math.max(0, stereoWidth - 0.78) * 0.2, 0.98, 1.06), 2);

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
      lowShelfGainDb: round(clamp((0.42 - bass) * 3.2 - (muddiness > 0.65 ? 0.4 : 0), -1.4, 2.2), 2),
      lowMidGainDb: round(clamp(-muddiness * 3.2 + (bass < 0.28 ? 0.35 : 0), -3.4, 0.25), 2),
      presenceGainDb: round(clamp((0.42 - harshness) * 2.6 + (brightness < 0.32 ? 0.4 : 0), -1.5, 1.6), 2),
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
        0,
        hotSource ? 0.45 : 2.6
      ), 2),
    },
    stereo: {
      widthScale,
    },
    releaseNotes: [
      'Backend PCM remaster render: EQ, gentle dynamics, mono-safe stereo trim, peak-safe 24-bit WAV export.',
      'Output quality report includes estimated integrated loudness, true peak, dynamics, stereo safety, and release readiness.',
      wav.bitDepth < 24 ? 'Source bit depth is below release target; export cannot recreate lost resolution.' : 'Source bit depth supports a high-resolution release render.',
      clippingOrLimited ? 'Source appears clipped or already limited, so limiter lift stays conservative.' : 'Source has enough peak headroom for a controlled release render.',
    ],
  };
};

class Biquad {
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private z1 = 0;
  private z2 = 0;

  constructor(type: 'highpass' | 'lowshelf' | 'peaking' | 'highshelf', sampleRate: number, frequency: number, q = 0.707, gainDb = 0) {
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
    } else if (type === 'peaking') {
      const alpha = sin / (2 * q);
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
      if (type === 'lowshelf') {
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

const processChannel = (channel: Float32Array, profile: ServerRemasterProfile) => {
  const highPass = new Biquad('highpass', profile.output.sampleRate, profile.eq.highPassHz, 0.7);
  const lowShelf = new Biquad('lowshelf', profile.output.sampleRate, 95, 0.7, profile.eq.lowShelfGainDb);
  const lowMid = new Biquad('peaking', profile.output.sampleRate, 260, 0.9, profile.eq.lowMidGainDb);
  const presence = new Biquad('peaking', profile.output.sampleRate, 3900, 1.15, profile.eq.presenceGainDb);
  const air = new Biquad('highshelf', profile.output.sampleRate, 10400, 0.7, profile.eq.airGainDb);
  const output = new Float32Array(channel.length);
  const makeup = dbToGain(profile.dynamics.makeupGainDb);
  const attackCoeff = Math.exp(-1 / Math.max(1, profile.output.sampleRate * profile.dynamics.attackSeconds));
  const releaseCoeff = Math.exp(-1 / Math.max(1, profile.output.sampleRate * profile.dynamics.releaseSeconds));
  let detector = 0;
  let smoothedReductionDb = 0;

  for (let i = 0; i < channel.length; i++) {
    let value = highPass.process(channel[i]);
    value = lowShelf.process(value);
    value = lowMid.process(value);
    value = presence.process(value);
    value = air.process(value);

    const level = Math.abs(value);
    detector = level > detector
      ? attackCoeff * detector + (1 - attackCoeff) * level
      : releaseCoeff * detector + (1 - releaseCoeff) * level;

    const targetReductionDb = computeCompressorReductionDb(gainToDb(detector), profile);
    const smoothing = targetReductionDb < smoothedReductionDb ? attackCoeff : releaseCoeff;
    smoothedReductionDb = smoothing * smoothedReductionDb + (1 - smoothing) * targetReductionDb;

    output[i] = value * dbToGain(smoothedReductionDb) * makeup;
  }

  return output;
};

const computeCompressorReductionDb = (levelDb: number, profile: ServerRemasterProfile) => {
  const threshold = profile.dynamics.thresholdDb;
  const ratio = Math.max(1, profile.dynamics.ratio);
  const knee = Math.max(0.1, profile.dynamics.kneeDb);
  const over = levelDb - threshold;
  if (over <= -knee / 2) return 0;
  if (over >= knee / 2) {
    const compressedDb = threshold + over / ratio;
    return compressedDb - levelDb;
  }
  const kneePosition = over + knee / 2;
  return (1 / ratio - 1) * kneePosition * kneePosition / (2 * knee);
};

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

const estimatePeakLinear = (channels: Float32Array[], oversample = false) => {
  let peak = 0;
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) {
      peak = Math.max(peak, Math.abs(channel[i]));
      if (oversample && i >= 1 && i + 2 < channel.length) {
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
  const stereo = estimateStereo(channels);

  return {
    integratedLoudnessLufs: round(estimateGatedIntegratedLufs(mix, sampleRate), 2),
    rmsDbfs: round(rmsDbfs, 2),
    estimatedTruePeakDbfs: round(estimatedTruePeakDbfs, 2),
    samplePeakDbfs: round(samplePeakDbfs, 2),
    crestFactorDb: round(estimatedTruePeakDbfs - rmsDbfs, 2),
    dynamicRangeEstimateDb: round(estimateDynamicRangeDb(mix, sampleRate), 2),
    stereoWidth: round(stereo.stereoWidth, 3),
    phaseCorrelation: round(stereo.phaseCorrelation, 3),
    clippedSampleRatio: round(clipped / Math.max(1, mix.length), 6),
  };
};

const applyGain = (channels: Float32Array[], gain: number) => {
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) channel[i] *= gain;
  }
};

const applySoftLimiter = (channels: Float32Array[], ceiling: number) => {
  const kneeStart = ceiling * 0.72;
  const kneeDepth = Math.max(0.0001, ceiling - kneeStart);
  const shape = Math.tanh(1.8);
  let maxReductionDb = 0;

  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) {
      const sample = channel[i];
      const abs = Math.abs(sample);
      if (abs <= kneeStart) continue;

      const normalized = (abs - kneeStart) / kneeDepth;
      const limitedAbs = Math.min(
        ceiling,
        kneeStart + kneeDepth * (Math.tanh(normalized * 1.8) / shape)
      );
      if (limitedAbs > 0 && abs > limitedAbs) {
        maxReductionDb = Math.max(maxReductionDb, gainToDb(abs / limitedAbs));
      }
      channel[i] = Math.sign(sample) * limitedAbs;
    }
  }

  return maxReductionDb;
};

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
  inputMetrics: RemasterQualityMetrics
) => {
  if (channels.length >= 2 && profile.stereo.widthScale !== 1) {
    const left = channels[0];
    const right = channels[1];
    const length = Math.min(left.length, right.length);
    for (let i = 0; i < length; i++) {
      const mid = (left[i] + right[i]) * 0.5;
      const side = (left[i] - right[i]) * 0.5 * profile.stereo.widthScale;
      left[i] = mid + side;
      right[i] = mid - side;
    }
  }

  const beforeFinal = analyzeQualityMetrics(channels, profile.output.sampleRate);
  const ceiling = dbToGain(profile.output.peakCeilingDbfs);
  const loudnessLiftDb = clamp(
    profile.output.targetIntegratedLufs - beforeFinal.integratedLoudnessLufs,
    -3,
    profile.output.maxPostGainDb
  );
  applyGain(channels, dbToGain(loudnessLiftDb));

  const postGainTruePeak = estimatePeakLinear(channels, true);
  const softLimiterReductionDb = postGainTruePeak > ceiling ? applySoftLimiter(channels, ceiling) : 0;
  const postLimiterTruePeak = estimatePeakLinear(channels, true);
  const safetyScale = postLimiterTruePeak > 0 ? Math.min(1, ceiling / postLimiterTruePeak) : 1;
  const safetyReductionDb = safetyScale < 1 ? Math.abs(gainToDb(safetyScale)) : 0;
  if (safetyScale < 1) {
    for (const channel of channels) {
      for (let i = 0; i < channel.length; i++) channel[i] *= safetyScale;
    }
  }
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) channel[i] = clamp(channel[i], -1, 1);
  }
  const limiterGainReductionDb = Math.max(softLimiterReductionDb, safetyReductionDb);

  const outputMetrics = analyzeQualityMetrics(channels, profile.output.sampleRate);
  const delta = createQualityDelta(inputMetrics, outputMetrics);
  const materialChange = classifyMaterialChange(delta);
  const warnings: string[] = [];
  if (inputMetrics.clippedSampleRatio > 0.001) warnings.push('Input has digital clipping; release should be reviewed by ear.');
  if (inputMetrics.phaseCorrelation < 0.15) warnings.push('Input stereo phase is risky; mono compatibility should be checked.');
  if (limiterGainReductionDb > 3) warnings.push('Limiter reduction exceeded 3 dB; output may lose punch.');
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
      limiterGainReductionDb: round(limiterGainReductionDb, 2),
      materialChange,
      releaseReadiness,
      warnings,
    },
  };
};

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

  let offset = 44;
  for (let frame = 0; frame < frameCount; frame++) {
    for (let channel = 0; channel < channelCount; channel++) {
      const sample = clamp(channels[channel][frame], -1, 1);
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
}: RenderHighEndWavInput): Promise<RenderHighEndWavResult> => {
  const wav = parsePcmWav(await audioFile.arrayBuffer());
  const profile = createServerRemasterProfile(analysis, wav);
  const inputMetrics = analyzeQualityMetrics(wav.samples, wav.sampleRate);
  const finalized = finalizeChannels(
    wav.samples.map(channel => processChannel(channel, profile)),
    profile,
    inputMetrics
  );

  return {
    wavBuffer: encode24BitWav(finalized.channels, profile.output.sampleRate),
    fileName: nameRemasteredWav(audioFile.name),
    mimeType: 'audio/wav',
    profile,
    qualityReport: finalized.qualityReport,
  };
};
