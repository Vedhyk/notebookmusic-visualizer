import { describe, expect, it } from 'vitest';
import { analyzeUploadedTrack } from '../functions/_shared/audioAnalysisEngine';

const writeAscii = (view: DataView, offset: number, value: string) => {
  for (let i = 0; i < value.length; i++) {
    view.setUint8(offset + i, value.charCodeAt(i));
  }
};

const createStereoPulseWav = ({
  durationSeconds = 8,
  sampleRate = 44100,
  bpm = 120,
}: {
  durationSeconds?: number;
  sampleRate?: number;
  bpm?: number;
} = {}) => {
  const channels = 2;
  const bitDepth = 16;
  const bytesPerSample = bitDepth / 8;
  const sampleCount = Math.floor(durationSeconds * sampleRate);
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

  const beatInterval = 60 / bpm;
  let offset = 44;
  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleRate;
    const beatPhase = t % beatInterval;
    const pulse = beatPhase < 0.055 ? Math.exp(-beatPhase * 45) : 0;
    const bass = Math.sin(2 * Math.PI * 55 * t) * (0.26 + pulse * 0.42);
    const mid = Math.sin(2 * Math.PI * 440 * t) * 0.16;
    const bright = Math.sin(2 * Math.PI * 3200 * t) * 0.045;
    const left = Math.max(-0.96, Math.min(0.96, bass + mid + bright));
    const right = Math.max(-0.96, Math.min(0.96, bass * 0.92 + mid * 0.82 - bright * 0.7));

    view.setInt16(offset, Math.round(left * 32767), true);
    view.setInt16(offset + 2, Math.round(right * 32767), true);
    offset += 4;
  }

  return buffer;
};

describe('analyzeUploadedTrack', () => {
  it('returns measured, inferred, mastering, and visualizer metadata for a valid wav upload', async () => {
    const file = new File([createStereoPulseWav()], 'queue-track.wav', { type: 'audio/wav' });

    const result = await analyzeUploadedTrack({
      audioFile: file,
      optionalMetadata: { title: 'Queue Track', artist: 'Notebook Music' },
      optionalLyrics: 'We rise into the light\nMove with the rhythm tonight',
      now: () => new Date('2026-05-21T12:34:56.000Z'),
    });

    expect(result.analysisVersion).toBe('1.1.0');
    expect(result.processingTimestamp).toBe('2026-05-21T12:34:56.000Z');
    expect(result.sourcePolicy.primarySource).toBe('audio_file');
    expect(result.validation.fileValidity.valid).toBe(true);
    expect(result.validation.minimumViableDuration.passed).toBe(true);
    expect(result.measured.technical.durationSeconds.value).toBeCloseTo(8, 1);
    expect(result.measured.technical.sampleRate.value).toBe(44100);
    expect(result.measured.technical.bitDepth.value).toBe(16);
    expect(result.measured.technical.channels.value).toBe(2);
    expect(result.measured.technical.codecContainer.codec).toBe('pcm_s16le');
    expect(result.measured.loudness.integratedLoudnessLufs.value).toBeTypeOf('number');
    expect(result.measured.loudness.integratedLoudnessLufs.reason).toContain('K-weighted');
    expect(result.measured.loudness.truePeakDbfs.reason).toContain('4x');
    expect(result.measured.dynamics.crestFactorDb.value).toBeGreaterThan(0);
    expect(result.measured.spectral.bassIntensity.score).toBeGreaterThan(0.35);
    expect(result.measured.stereo.stereoWidth.value).toBeGreaterThan(0);
    expect(result.musical.bpmCandidates[0]?.value).toBeGreaterThanOrEqual(110);
    expect(result.musical.bpmCandidates[0]?.value).toBeLessThanOrEqual(130);
    expect(result.classification.primaryGenreCandidates.length).toBeGreaterThan(0);
    expect(result.classification.primaryGenreCandidates[0]?.explanation).toContain('reference-profile');
    expect(result.classification.energyScore.value).toBeGreaterThanOrEqual(1);
    expect(result.classification.energyScore.value).toBeLessThanOrEqual(10);
    expect(result.remasterStrategy.loudnessTargetGuidance.streamingTargetLufs).toBe(-14);
    expect(result.visualizerMetadata.intensityCurve.length).toBeGreaterThan(3);
    expect(result.visualizerMetadata.sectionBehaviors.fallback).toBeDefined();
    expect(result.warnings.every((warning) => warning.severity !== 'critical')).toBe(true);
  });

  it('does not invent signal measurements for compressed formats it cannot decode server-side', async () => {
    const fakeMp3 = new Uint8Array([
      0x49, 0x44, 0x33, 0x04, 0x00, 0x00, 0x00, 0x00, 0x00, 0x15,
      0xff, 0xfb, 0x90, 0x64, 0x00, 0x0f, 0xf0, 0x00,
    ]);
    const file = new File([fakeMp3], 'compressed.mp3', { type: 'audio/mpeg' });

    const result = await analyzeUploadedTrack({ audioFile: file });

    expect(result.validation.fileValidity.valid).toBe(true);
    expect(result.measured.technical.codecContainer.container).toBe('mp3');
    expect(result.measured.loudness.integratedLoudnessLufs.value).toBeNull();
    expect(result.measured.loudness.integratedLoudnessLufs.reason).toContain('PCM decode');
    expect(result.musical.bpmCandidates).toEqual([]);
    expect(result.classification.primaryGenreCandidates[0]?.confidence).toBeLessThanOrEqual(0.35);
    expect(result.warnings.some((warning) => warning.code === 'PCM_DECODE_UNAVAILABLE')).toBe(true);
  });

  it('returns a validation result instead of throwing for unreadable audio bytes', async () => {
    const file = new File([new Uint8Array([1, 2, 3, 4])], 'broken.bin', { type: 'application/octet-stream' });

    const result = await analyzeUploadedTrack({ audioFile: file });

    expect(result.validation.fileValidity.valid).toBe(false);
    expect(result.validation.corruptedOrUnreadable.warning).toContain('recognized');
    expect(result.measured.technical.durationSeconds.value).toBeNull();
    expect(result.warnings.some((warning) => warning.severity === 'critical')).toBe(true);
    expect(result.visualizerMetadata.fallbackBehavior.reason).toContain('measured structure');
  });
});
