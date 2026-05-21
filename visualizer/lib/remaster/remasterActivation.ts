import type { AppState } from '../../types';
import type { TrackAnalysisResult } from '../services/trackAnalysis';

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const round = (value: number, decimals = 2) => Number(value.toFixed(decimals));

const readScore = (candidate: any, fallback = 0) => {
  const value = candidate?.value ?? candidate?.score;
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
};

const paletteColor = (palette: string[] | undefined, index: number, fallback: string) => (
  palette?.[index] || fallback
);

export const createRemasterActivatedState = (
  state: AppState,
  analysis: TrackAnalysisResult
): AppState => {
  const primaryPalette = analysis.visualizerMetadata?.primaryColorPalette || [];
  const secondaryPalette = analysis.visualizerMetadata?.secondaryColorPalette || [];
  const accent = paletteColor(primaryPalette, 0, state.playlistParams.activeColor || '#00e5ff');
  const lead = paletteColor(primaryPalette, 1, accent);
  const highlight = paletteColor(primaryPalette, 2, '#ffffff');
  const backgroundA = paletteColor(secondaryPalette, 0, state.bgParams.color1);
  const backgroundB = paletteColor(secondaryPalette, 1, state.bgParams.color2);
  const energy = clamp(readScore(analysis.classification?.energyScore, 5) / 10, 0, 1);
  const danceability = clamp(readScore(analysis.classification?.danceabilityEstimate, 0.4), 0, 1);
  const bass = clamp(readScore(analysis.measured?.spectral?.bassIntensity, 0.25), 0, 1);
  const brightness = clamp(readScore(analysis.measured?.spectral?.brightness, 0.35), 0, 1);
  const harshness = clamp(readScore(analysis.measured?.spectral?.harshnessRisk, 0.25), 0, 1);
  const pulseScale = readScore({ value: analysis.visualizerMetadata?.beatReactiveParameters?.pulseScale }, 1);
  const particleGain = readScore({ value: analysis.visualizerMetadata?.loudnessReactiveParameters?.particleEmissionGain }, 1);
  const glowGain = readScore({ value: analysis.visualizerMetadata?.loudnessReactiveParameters?.glowGain }, 1);
  const barScale = round(clamp(0.8 + energy * 0.6 + bass * 0.35, 0.8, 1.8), 2);
  const orbitCount = Math.round(clamp(42 + particleGain * 24 + energy * 24, 36, 112));
  const snowCount = Math.round(clamp(55 + particleGain * 38 + energy * 65, 45, 180));

  return {
    ...state,
    bgParams: {
      ...state.bgParams,
      color1: backgroundA,
      color2: backgroundB,
      pulse: round(clamp(0.03 + energy * 0.16 + (pulseScale - 1) * 0.08, 0.02, 0.28), 3),
      flash: round(clamp(energy * 0.32 - harshness * 0.08, 0, 0.42), 3),
      shake: energy > 0.82 && harshness < 0.62,
    },
    logoParams: {
      ...state.logoParams,
      borderColor: accent,
      borderMode: 'beat',
      borderWidth: Math.max(state.logoParams.borderWidth, energy > 0.55 ? 2 : 1),
      pulse: round(clamp(0.04 + bass * 0.18, 0.04, 0.22), 3),
    },
    progressParams: {
      ...state.progressParams,
      color: accent,
    },
    layers: {
      ...state.layers,
      orbit: {
        ...state.layers.orbit,
        active: true,
        count: orbitCount,
        speed: round(clamp(0.002 + danceability * 0.01 + energy * 0.006, 0.002, 0.018), 4),
        beatSync: round(clamp(0.18 + bass * 0.62, 0.18, 0.9), 2),
        densitySync: round(clamp(energy * 0.55, 0.05, 0.72), 2),
      },
      bars: {
        ...state.layers.bars,
        active: energy > 0.45 || danceability > 0.42,
        scale: barScale,
        colors: [accent, lead, highlight],
        beatSync: round(clamp(0.7 + danceability * 0.7 + bass * 0.35, 0.7, 1.65), 2),
      },
      wave: {
        ...state.layers.wave,
        active: true,
        color: lead,
      },
      snow: {
        ...state.layers.snow,
        active: true,
        color: accent,
        count: snowCount,
        beatSync: round(clamp(1 + bass * 3.2 + energy * 1.4, 1, 5.4), 2),
        colorMode: brightness > 0.55 ? 'spectrum' : state.layers.snow.colorMode,
      },
    },
    vizSettings: {
      ...state.vizSettings,
      intensity: round(clamp(0.85 + energy * 1.35, 0.75, 2.6), 2),
      glow: round(clamp(1 + brightness * 1.25 + energy * 0.45 + (glowGain - 1) * 0.35 - harshness * 0.2, 0.8, 3), 2),
      smoothing: round(clamp(0.86 - danceability * 0.28, 0.52, 0.88), 2),
      bassBoost: Math.round(clamp(bass * 20, 0, 20)),
      glitch: energy > 0.78 && harshness < 0.55,
      glitchRate: round(clamp(0.04 + energy * 0.16, 0.04, 0.24), 2),
    },
    playlistParams: {
      ...state.playlistParams,
      activeColor: accent,
    },
  };
};
