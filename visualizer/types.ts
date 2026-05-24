
import type { TrackAnalysisResult } from './lib/services/trackAnalysis';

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
  count2: number; // Secondary ring count
  dotSize: number;
  length: number;
  speed: number;
  spacing: number;
  radiusScale: number;
  radiusScale2: number;
  color2Length: number;
  color2Width: number;
  sensitivity: number;
  beatSync: number;
  densitySync: number;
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
  // Advanced offline rendering settings
  renderMode: 'realtime' | 'offline';
  codec: 'h264' | 'h265' | 'vp9';
  preset: 'ultrafast' | 'superfast' | 'veryfast' | 'faster' | 'fast' | 'medium' | 'slow' | 'slower' | 'veryslow';
  crf: number; // Constant Rate Factor (0-51, lower = better quality)
  profile: 'baseline' | 'main' | 'high';
  useWebGL: boolean; // Enable GPU acceleration
  threads: number; // FFmpeg encoding threads
}

export interface Track {
  id: string;
  file: File;
  name: string;
  duration: number; // Will be set when loaded, or 0 initially
  lyricFile?: File; // New: Associated lyric file
  analysisStatus?: 'pending' | 'completed' | 'error';
  analysis?: TrackAnalysisResult;
  analysisError?: string;
  songStructure?: { time: number, type: string }[];
}

export type BatchItemStatus = 'pending' | 'processing' | 'completed' | 'error';

export interface BatchItem {
  id: string;
  file: File;
  status: BatchItemStatus;
  result?: LrcGenerationResult;
  error?: string;
}

export interface PlaylistParams {
  showOnCanvas: boolean;
  style: 'classic' | 'modern' | 'sad-style' | 'bottom-bar';
  columns: number;
  maxTracks: number;
  x: number;
  y: number;
  title: string;
  subtitle: string;
  fontSize: number;
  color: string;
  activeColor: string;
  opacity: number;
  titleFont: string;
  subtitleFont: string;
  rowHeight: number;
  gridScale: number;
  headerLabel: string;
  playingPrefix: string;
  
  // New features
  textAlign?: 'left' | 'center' | 'right';
  itemSpacing?: number;
  indexStyle?: 'numbers' | 'bullets' | 'hidden';
  showDuration?: boolean;
  showBackground?: boolean;
  backgroundColor?: string;
  backgroundOpacity?: number;
  backgroundRadius?: number;
  backgroundPadding?: number;
  activeIndicator?: 'eq' | 'arrow' | 'note' | 'color';
  activeIndicatorScale?: number;
}

export interface AppState {
  bgParams: BgParams;
  logoParams: LogoParams;
  lyricParams: LyricParams;
  textOverlay: TextOverlay;
  layers: Layers;
  vizSettings: VizSettings;
  currentFormat: 'youtube' | 'tiktok';
  progressParams: ProgressParams;
  videoSettings: VideoSettings;
  playlist: Track[]; // List of songs
  currentTrackIndex: number; // Current song index
  showTracklist: boolean; // Visual toggle for the tracklist UI
  transparentMode: boolean; // UI Transparency Toggle
  playlistParams: PlaylistParams; // New grouped playlist parameters
  referenceTrackAnalysis?: TrackAnalysisResult; // Next-Gen reference matching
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

export type TabName = 'bg' | 'logo' | 'lyrics' | 'playlist'; // Removed 'ai-sync' as it is now a top-level view

// --- LyricsSync & AI Theme Types ---
export interface LrcGenerationResult {
  lrcContent: string;
  songTitle?: string;
  artist?: string;
}

export interface AutoThemeColors {
  bgGradientStart: string;
  bgGradientEnd: string;
  particleColor: string;
}

export interface AutoThemeSocial {
  youtubeTitle: string;
  description: string;
  tiktokHashtags: string;
}

export interface AutoThemeResult {
  mood: string;
  intensity: number;
  colors: AutoThemeColors;
  social: AutoThemeSocial;
}

export enum AppStatus {
  IDLE = 'IDLE',
  UPLOADING = 'UPLOADING',
  PROCESSING = 'PROCESSING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR',
}

export interface AudioFile {
  file: File;
  previewUrl: string;
  base64: string;
}
