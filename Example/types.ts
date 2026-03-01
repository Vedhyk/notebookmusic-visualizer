
export interface BgParams {
  type: 'image' | 'gradient' | 'solid';
  color1: string;
  color2: string;
  opacity: number;
  blur: number;
  scale: number;
  x: number;
  y: number;
  pulse: number;
  flash: number;
  shake: boolean;
}

export interface LogoParams {
  scale: number;
  zoom: number;
  pulse: number;
  x: number;
  y: number;
  spin: number;
  animationMode: 'spin' | 'bounce' | 'static';
  borderWidth: number;
  borderColor: string;
  borderMode: 'static' | 'beat';
  progressRing: boolean;
  bgColor: string;
  bgOpacity: number;
}

export interface LyricParams {
  size: number;
  y: number;
  color: string;
  font: string;
  splitLongLines: boolean;
  maxChars: number;
  displayMode: 'line' | 'karaoke';
  boldness: number;
  outlineWidth: number;
  outlineColor: string;
  textCase: 'original' | 'uppercase' | 'lowercase' | 'capitalize';
}

export interface TextOverlay {
  text: string;
  size: number;
  x: number;
  y: number;
  color: string;
  font: string;
  animation: 'none' | 'fade' | 'slide' | 'typewriter';
  animationSpeed: number;
}

export interface ProgressParams {
  type: 'none' | 'ring' | 'bar';
  location: 'top' | 'bottom';
  color: string;
  thickness: number;
  scale: number;
}

export interface LayerOrbit {
  active: boolean;
  style: 'ring' | 'spiral';
  count: number;
  dotSize: number;
  length: number;
  speed: number;
  spacing: number;
  color2Length: number;
  color2Width: number;
  sensitivity: number;
  beatSync: number;
}

export interface LayerBars {
  active: boolean;
  type: 'linear' | 'mirror' | 'circle';
  panX: number;
  panY: number;
  scale: number;
  colors: [string, string, string];
  beatSync: number;
}

export interface LayerWave {
  active: boolean;
  color: string;
}

export interface LayerSnow {
  active: boolean;
  color: string;
  size: number;
  speed: number;
  count: number;
  beatSync: number;
  colorMode: 'single' | 'rainbow' | 'spectrum';
}

export interface Layers {
  orbit: LayerOrbit;
  bars: LayerBars;
  wave: LayerWave;
  snow: LayerSnow;
}

export interface VizSettings {
  globalScale: number;
  intensity: number;
  smoothing: number;
  glow: number;
  vignette: number;
  glitch: boolean;
  glitchStrength: number;
  glitchRate: number;
  bassBoost: number;
}

export interface VideoSettings {
  fps: number;
  bitrate: number; // Mbps
  resolutionScale: number;
  renderEngine: 'native' | 'ffmpeg';
}

export interface Track {
  id: string;
  file: File;
  name: string;
  duration: number; // Will be set when loaded, or 0 initially
}

export interface AppState {
  inputType: 'file' | 'mic';
  bgParams: BgParams;
  logoParams: LogoParams;
  lyricParams: LyricParams;
  textOverlay: TextOverlay;
  layers: Layers;
  vizSettings: VizSettings;
  currentFormat: 'youtube' | 'tiktok';
  progressParams: ProgressParams;
  videoSettings: VideoSettings;
  playlist: Track[]; // New: List of songs
  currentTrackIndex: number; // New: Current song index
  showTracklist: boolean; // New: Visual toggle for the tracklist overlay
}

export interface LyricWord {
  text: string;
  time: number;
}

export interface LyricLine {
  time: number;
  text: string;
  words?: LyricWord[];
}

export interface Preset {
  name: string;
  data: AppState;
}

export type TabName = 'bg' | 'logo' | 'lyrics' | 'playlist'; // Added 'playlist'