import { AppState, LyricLine } from '../../types';

export interface RenderContext {
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
    W: number;
    H: number;
    CX: number;
    CY: number;
    isPortrait: boolean;
    currentTime: number;
    duration: number;
    frequencyData: Uint8Array | null;
    lyrics: LyricLine[];
    bgImage: HTMLImageElement | HTMLVideoElement | ImageBitmap | null;
    logoImage: HTMLImageElement | ImageBitmap | null;
    
    // Calculated dynamic values for the current frame
    bassAverage: number;
    midAverage: number;
    highAverage: number;
    average: number;
    intensity: number;
    bassPunch: number;
    midPunch: number;
    highPunch: number;
    rotation: number;
    logoSpin: number;
    logoBounce: number;
    borderPulse: number;
    bgPulseScale: number;
    logoPulseScale: number;
    ringBasePulse: number;
    shakeX: number;
    shakeY: number;
    isGlitch: boolean;
    glitchOffsetX: number;
    glitchOffsetY: number;
    logoOutlineR: number;
    dynamicRadius: number;
}

export interface VisualizerLayer {
    render(ctx: RenderContext, settings: AppState): void;
}
