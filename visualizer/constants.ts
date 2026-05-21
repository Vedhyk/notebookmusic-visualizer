import { AppState } from './types';

export const FONT_OPTIONS = [
  { value: "'Bebas Neue', sans-serif", label: "Bebas Neue (Bold)" },
  { value: "'Montserrat', sans-serif", label: "Montserrat (Modern)" },
  { value: "'Roboto', sans-serif", label: "Roboto (Standard)" },
  { value: "'Open Sans', sans-serif", label: "Open Sans (Clean)" },
  { value: "'Playfair Display', serif", label: "Playfair (Elegant)" },
  { value: "'Courier Prime', monospace", label: "Courier (Retro)" },
  { value: "'Dancing Script', cursive", label: "Dancing Script (Hand)" },
];

export const RESOLUTION_OPTIONS = [
  { value: 0.5, label: '0.5x (Draft)' },
  { value: 1.0, label: '1.0x (Standard)' },
  { value: 1.5, label: '1.5x (High Quality)' },
  { value: 2.0, label: '2.0x (Ultra Quality)' }
];

export const FPS_OPTIONS = [
  { value: 24, label: '24 FPS' },
  { value: 30, label: '30 FPS' },
  { value: 60, label: '60 FPS' }
];

export const BITRATE_OPTIONS = [
  { value: 4, label: '4 Mbps' },
  { value: 8, label: '8 Mbps' },
  { value: 12, label: '12 Mbps' },
  { value: 16, label: '16 Mbps' },
  { value: 24, label: '24 Mbps' }
];

export const PRESET_OPTIONS = [
  { value: 'ultrafast', label: 'Ultrafast (Fastest, Largest)' },
  { value: 'superfast', label: 'Superfast' },
  { value: 'veryfast', label: 'Very Fast' },
  { value: 'faster', label: 'Faster' },
  { value: 'fast', label: 'Fast (Recommended)' },
  { value: 'medium', label: 'Medium (Balanced)' },
  { value: 'slow', label: 'Slow (Better Quality)' },
  { value: 'slower', label: 'Slower' },
  { value: 'veryslow', label: 'Very Slow (Best Quality, Smallest)' }
];

export const CODEC_OPTIONS = [
  { value: 'h264', label: 'H.264 (Best Compatibility)' },
  { value: 'h265', label: 'H.265/HEVC (Smaller Files)' },
  { value: 'vp9', label: 'VP9 (Open Source)' }
];

export const PROFILE_OPTIONS = [
  { value: 'baseline', label: 'Baseline (Maximum Compatibility)' },
  { value: 'main', label: 'Main (Standard)' },
  { value: 'high', label: 'High (Best Quality)' }
];

export const EXPORT_PRESETS: Record<string, { label: string, desc: string, settings: Partial<AppState['videoSettings']> }> = {
  'm1safe': { label: 'Long Video M1 Safe', desc: '720p 30fps for 30-60 min exports', settings: { fps: 30, bitrate: 5, resolutionScale: 0.667, preset: 'ultrafast', crf: 30, renderMode: 'offline' } },
  '1080p60': { label: 'High FPS Short Clip', desc: '1080p 60fps for short songs', settings: { fps: 60, bitrate: 12, resolutionScale: 1.0, preset: 'fast', crf: 23 } },
  '1080p30': { label: 'YouTube 1080p', desc: '1080p 30fps balanced upload', settings: { fps: 30, bitrate: 8, resolutionScale: 1.0, preset: 'medium', crf: 26 } },
  '720p60': { label: 'Smooth 720p Clip', desc: '720p 60fps lighter high motion', settings: { fps: 60, bitrate: 8, resolutionScale: 0.667, preset: 'veryfast', crf: 28 } },
  '720p30': { label: 'Fast Preview', desc: '720p 30fps quick export check', settings: { fps: 30, bitrate: 4, resolutionScale: 0.667, preset: 'ultrafast', crf: 30 } },
  '4k60': { label: 'Extreme 4K Test', desc: 'Very heavy, short clips only', settings: { fps: 60, bitrate: 40, resolutionScale: 2.0, preset: 'slow', crf: 18 } }
};

export const DEFAULT_STATE: AppState = {
  bgParams: { type: 'image', color1: '#1a002e', color2: '#000000', opacity: 1.0, blur: 0, scale: 1.0, x: 0, y: 0, pulse: 0.05, flash: 0.0, shake: false },
  logoParams: { scale: 1.0, zoom: 1.0, pulse: 0.0, x: 0, y: 0, spin: 0, animationMode: 'spin', borderWidth: 0, borderColor: '#ffffff', borderMode: 'static', progressRing: false, bgColor: '#000000', bgOpacity: 0.0 },
  lyricParams: {
    size: 1.0,
    y: 0,
    color: '#ffffff',
    font: "'Montserrat', sans-serif",
    splitLongLines: false,
    maxChars: 30,
    displayMode: 'karaoke',
    boldness: 700,
    outlineWidth: 4,
    outlineColor: '#000000',
    textCase: 'original'
  },
  textOverlay: { text: '', size: 60, x: 0, y: 350, color: '#ffffff', font: "'Bebas Neue', sans-serif", animation: 'none', animationSpeed: 1.0 },
  progressParams: { type: 'none', location: 'bottom', color: '#00e5ff', thickness: 4, scale: 1.0 },
  layers: {
    orbit: { active: true, style: 'ring', count: 60, count2: 90, dotSize: 4, length: 1.0, speed: 0.002, spacing: 1.2, radiusScale: 1.0, radiusScale2: 1.2, color2Length: 1.0, color2Width: 2, sensitivity: 1.0, beatSync: 0.2, densitySync: 0.0 },
    bars: { active: false, type: 'mirror', panX: 0, panY: 0, scale: 1.0, colors: ['#ff00cc', '#9900ff', '#00ccff'], beatSync: 1.0 },
    wave: { active: false, color: '#00e5ff' },
    snow: { active: true, color: '#ffffff', size: 2.0, speed: 1.0, count: 100, beatSync: 3.0, colorMode: 'single' }
  },
  vizSettings: { globalScale: 1.0, intensity: 1.2, smoothing: 0.8, glow: 1.5, vignette: 0.4, glitch: false, glitchStrength: 0.5, glitchRate: 0.1, bassBoost: 0 },
  currentFormat: 'youtube',
  videoSettings: {
    fps: 30,
    bitrate: 5,
    resolutionScale: 0.667,
    renderEngine: 'native',
    renderMode: 'offline',
    codec: 'h264',
    preset: 'ultrafast',
    crf: 30,
    profile: 'high',
    useWebGL: false,
    threads: typeof navigator !== 'undefined' ? Math.min(navigator.hardwareConcurrency || 4, 8) : 4
  },
  playlist: [],
  currentTrackIndex: -1,
  showTracklist: true,
  transparentMode: false,
  playlistParams: {
    showOnCanvas: true,
    style: 'sad-style',
    columns: 2,
    maxTracks: 22,
    x: 80,
    y: 180,
    title: 'Beautiful Vibes Relaxing Music',
    subtitle: 'Sad Songs 2026',
    fontSize: 28,
    color: '#ffffff',
    activeColor: '#ffd700',
    opacity: 0.9,
    titleFont: "'Playfair Display', serif",
    subtitleFont: "'Montserrat', sans-serif",
    rowHeight: 32,
    gridScale: 1.0,
    headerLabel: 'PLAYLIST',
    playingPrefix: 'PLAYING',
    textAlign: 'left',
    itemSpacing: 0,
    indexStyle: 'numbers',
    showDuration: false,
    showBackground: false,
    backgroundColor: '#000000',
    backgroundOpacity: 0.5,
    backgroundRadius: 10,
    backgroundPadding: 20,
    activeIndicator: 'eq',
    activeIndicatorScale: 1.0
  }
};

export const FORMATS = {
  youtube: { w: 1920, h: 1080, scale: 0.5, name: 'YouTube (1920x1080)' },
  tiktok: { w: 1080, h: 1920, scale: 0.35, name: 'TikTok (1080x1920)' }
};

export const GENRE_PRESETS: Record<string, Partial<AppState>> = {
  'EDM': {
    vizSettings: { ...DEFAULT_STATE.vizSettings, intensity: 1.8, glow: 2.5, glitch: true, glitchRate: 0.2, bassBoost: 15, smoothing: 0.6 },
    layers: {
      ...DEFAULT_STATE.layers,
      orbit: { ...DEFAULT_STATE.layers.orbit, active: true, style: 'ring', count: 80, speed: 0.01, beatSync: 0.5 },
      bars: { ...DEFAULT_STATE.layers.bars, active: true, type: 'mirror', beatSync: 1.2 },
      snow: { ...DEFAULT_STATE.layers.snow, active: true, count: 150, beatSync: 4.0, colorMode: 'rainbow' },
      wave: { ...DEFAULT_STATE.layers.wave, active: false }
    },
    bgParams: { ...DEFAULT_STATE.bgParams, pulse: 0.15, flash: 0.3, shake: true }
  },
  'Lo-Fi': {
    vizSettings: { ...DEFAULT_STATE.vizSettings, intensity: 0.8, glow: 1.2, glitch: false, smoothing: 0.9, vignette: 0.6 },
    layers: {
      ...DEFAULT_STATE.layers,
      orbit: { ...DEFAULT_STATE.layers.orbit, active: true, style: 'spiral', speed: 0.001, count: 40, beatSync: 0.1 },
      bars: { ...DEFAULT_STATE.layers.bars, active: false },
      snow: { ...DEFAULT_STATE.layers.snow, active: true, speed: 0.5, count: 50, beatSync: 0.5, colorMode: 'single' },
      wave: { ...DEFAULT_STATE.layers.wave, active: true, color: '#ffafcc' }
    },
    bgParams: { ...DEFAULT_STATE.bgParams, pulse: 0.02, blur: 2 }
  },
  'Rock': {
    vizSettings: { ...DEFAULT_STATE.vizSettings, intensity: 1.5, glow: 1.0, glitch: true, glitchRate: 0.05, bassBoost: 8 },
    layers: {
      ...DEFAULT_STATE.layers,
      orbit: { ...DEFAULT_STATE.layers.orbit, active: false },
      bars: { ...DEFAULT_STATE.layers.bars, active: true, type: 'linear', colors: ['#ff0000', '#aa0000', '#550000'] },
      snow: { ...DEFAULT_STATE.layers.snow, active: false },
      wave: { ...DEFAULT_STATE.layers.wave, active: true, color: '#ff0000' }
    },
    bgParams: { ...DEFAULT_STATE.bgParams, pulse: 0.1, shake: true }
  }
};
