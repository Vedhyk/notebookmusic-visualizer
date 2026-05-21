import { describe, expect, it } from 'vitest';
import { DEFAULT_STATE } from '../../constants';
import { createRemasterActivatedState } from './remasterActivation';
import type { TrackAnalysisResult } from '../services/trackAnalysis';

const analysis = {
  measured: {
    spectral: {
      bassIntensity: { value: 0.72 },
      brightness: { value: 0.62 },
      harshnessRisk: { value: 0.18 },
    },
  },
  classification: {
    energyScore: { value: 8 },
    danceabilityEstimate: { value: 0.68 },
  },
  visualizerMetadata: {
    primaryColorPalette: ['#00f5ff', '#ff2e88', '#f8f7ff'],
    secondaryColorPalette: ['#020617', '#1e293b', '#7c3aed'],
    beatReactiveParameters: {
      pulseScale: 1.4,
    },
    loudnessReactiveParameters: {
      particleEmissionGain: 1.5,
      glowGain: 1.35,
    },
  },
} as unknown as TrackAnalysisResult;

describe('createRemasterActivatedState', () => {
  it('maps backend analysis into visualizer settings for one-click remaster activation', () => {
    const state = createRemasterActivatedState(DEFAULT_STATE, analysis);

    expect(state.vizSettings.intensity).toBeGreaterThan(DEFAULT_STATE.vizSettings.intensity);
    expect(state.vizSettings.bassBoost).toBe(14);
    expect(state.vizSettings.glow).toBeGreaterThan(DEFAULT_STATE.vizSettings.glow);
    expect(state.layers.bars.active).toBe(true);
    expect(state.layers.bars.colors).toEqual(['#00f5ff', '#ff2e88', '#f8f7ff']);
    expect(state.layers.wave.active).toBe(true);
    expect(state.layers.wave.color).toBe('#ff2e88');
    expect(state.layers.snow.color).toBe('#00f5ff');
    expect(state.bgParams.color1).toBe('#020617');
    expect(state.bgParams.color2).toBe('#1e293b');
    expect(state.logoParams.borderColor).toBe('#00f5ff');
    expect(state.progressParams.color).toBe('#00f5ff');
    expect(state.playlistParams.activeColor).toBe('#00f5ff');
  });
});
