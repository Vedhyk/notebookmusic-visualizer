import type { TrackAnalysisResult } from '../services/trackAnalysis';

export type RemasterBitDepth = 16 | 24 | 32;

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
  stereo: {
    widthScale: number;
  };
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

export const createHighEndRemasterProfile = (
  analysis: TrackAnalysisResult,
  options: RenderHighEndRemasterOptions = {}
): HighEndRemasterProfile => {
  const measured = analysis.measured;
  const technical = measured?.technical;
  const loudness = measured?.loudness;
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
  const lowShelfGainDb = round(clamp((0.42 - bass) * 3.2 - (muddiness > 0.65 ? 0.4 : 0), -1.4, 2.2), 2);
  const lowMidGainDb = round(clamp(-muddiness * 3.2 + (bass < 0.28 ? 0.35 : 0), -3.4, 0.25), 2);
  const presenceGainDb = round(clamp((0.42 - harshness) * 2.6 + (brightness < 0.32 ? 0.4 : 0), -1.5, 1.6), 2);
  const airGainDb = round(clamp((0.52 - brightness) * 3.4 - harshness * 0.7, -0.8, 2.4), 2);
  const quietSource = integratedLufs < -18;
  const hotSource = integratedLufs > -11 || clippingOrLimited;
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
  const releaseNotes = [
    `Release WAV: ${Math.round(targetSampleRate / 1000)} kHz / ${options.bitDepth ?? 24}-bit, peak ceiling ${peakCeilingDbfs} dBFS.`,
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
      maxPostGainDb: hotSource ? 0 : quietSource ? 2.2 : 1.2,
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
    stereo: {
      widthScale,
    },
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

export const finalizeRemasterChannels = (
  channels: Float32Array[],
  profile: HighEndRemasterProfile
) => {
  const finalized = channels.map(channel => new Float32Array(channel));

  if (finalized.length >= 2 && profile.stereo.widthScale !== 1) {
    const left = finalized[0];
    const right = finalized[1];
    const length = Math.min(left.length, right.length);
    for (let i = 0; i < length; i++) {
      const mid = (left[i] + right[i]) * 0.5;
      const side = (left[i] - right[i]) * 0.5 * profile.stereo.widthScale;
      left[i] = mid + side;
      right[i] = mid - side;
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

  const applySoftLimiter = (ceiling: number) => {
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
  };

  const ceiling = dbToGain(profile.output.peakCeilingDbfs);
  const lift = dbToGain(profile.output.maxPostGainDb);
  if (Number.isFinite(lift) && lift !== 1) {
    for (const channel of finalized) {
      for (let i = 0; i < channel.length; i++) channel[i] *= lift;
    }
  }

  if (measurePeak() > ceiling) applySoftLimiter(ceiling);
  const finalPeak = measurePeak();
  if (finalPeak > ceiling) {
    const safetyScale = ceiling / finalPeak;
    for (const channel of finalized) {
      for (let i = 0; i < channel.length; i++) channel[i] *= safetyScale;
    }
  }

  for (const channel of finalized) {
    for (let i = 0; i < channel.length; i++) channel[i] = clamp(channel[i], -1, 1);
  }

  return finalized;
};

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

  let offset = 44;
  for (let frame = 0; frame < frameCount; frame++) {
    for (let channel = 0; channel < channelCount; channel++) {
      const sample = clamp(channels[channel][frame], -1, 1);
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
  const compressor = offline.createDynamicsCompressor();
  const makeup = offline.createGain();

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

  setValue(compressor.threshold, profile.dynamics.thresholdDb);
  setValue(compressor.knee, profile.dynamics.kneeDb);
  setValue(compressor.ratio, profile.dynamics.ratio);
  setValue(compressor.attack, profile.dynamics.attackSeconds);
  setValue(compressor.release, profile.dynamics.releaseSeconds);
  setValue(makeup.gain, dbToGain(profile.dynamics.makeupGainDb));

  connect(source, highPass);
  connect(highPass, lowShelf);
  connect(lowShelf, lowMid);
  connect(lowMid, presence);
  connect(presence, air);
  connect(air, compressor);
  connect(compressor, makeup);
  connect(makeup, offline.destination);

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
