import type { TrackAnalysisResult } from './audioAnalysisEngine';

export interface ServerRemasterProfile {
  output: {
    sampleRate: number;
    bitDepth: 24;
    peakCeilingDbfs: number;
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
    makeupGainDb: number;
  };
  stereo: {
    widthScale: number;
  };
  releaseNotes: string[];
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

  for (let i = 0; i < channel.length; i++) {
    let value = highPass.process(channel[i]);
    value = lowShelf.process(value);
    value = lowMid.process(value);
    value = presence.process(value);
    value = air.process(value);

    const db = gainToDb(Math.abs(value));
    if (db > profile.dynamics.thresholdDb) {
      const compressedDb = profile.dynamics.thresholdDb + (db - profile.dynamics.thresholdDb) / profile.dynamics.ratio;
      value *= dbToGain(compressedDb - db);
    }

    output[i] = value * makeup;
  }

  return output;
};

const finalizeChannels = (channels: Float32Array[], profile: ServerRemasterProfile) => {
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

  let peak = 0;
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) peak = Math.max(peak, Math.abs(channel[i]));
  }

  const ceiling = dbToGain(profile.output.peakCeilingDbfs);
  const scale = peak > 0 ? Math.min(ceiling / peak, 1.35) : 1;
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) channel[i] = clamp(channel[i] * scale, -1, 1);
  }

  return channels;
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
  const processed = finalizeChannels(
    wav.samples.map(channel => processChannel(channel, profile)),
    profile
  );

  return {
    wavBuffer: encode24BitWav(processed, profile.output.sampleRate),
    fileName: nameRemasteredWav(audioFile.name),
    mimeType: 'audio/wav',
    profile,
  };
};
