import { AppState, LyricLine } from '../types';
import { LayerCompositor } from './renderer/LayerCompositor';
import { Particle, SnowParticle } from './renderer/ParticleLayer';

// Re-export Particle & SnowParticle so that they are still importable from VisualizerRenderer.ts
export { Particle, SnowParticle };

export class VisualizerRenderer {
    private compositor = new LayerCompositor();

    constructor() {}

    // Getters and setters for all public properties to maintain complete backward compatibility
    get particles(): Particle[] {
        return this.compositor.particleLayer.particles;
    }

    set particles(val: Particle[]) {
        this.compositor.particleLayer.particles = val;
    }

    get snow(): SnowParticle[] {
        return this.compositor.particleLayer.snow;
    }

    set snow(val: SnowParticle[]) {
        this.compositor.particleLayer.snow = val;
    }

    get rotation(): number {
        return this.compositor.rotation;
    }

    set rotation(val: number) {
        this.compositor.rotation = val;
    }

    get logoSpin(): number {
        return this.compositor.logoSpin;
    }

    set logoSpin(val: number) {
        this.compositor.logoSpin = val;
    }

    get logoBounce(): number {
        return this.compositor.logoBounce;
    }

    set logoBounce(val: number) {
        this.compositor.logoBounce = val;
    }

    get beatDetected(): boolean {
        return this.compositor.beatDetected;
    }

    set beatDetected(val: boolean) {
        this.compositor.beatDetected = val;
    }

    get borderPulse(): number {
        return this.compositor.borderPulse;
    }

    set borderPulse(val: number) {
        this.compositor.borderPulse = val;
    }

    get barsGradientCache(): { grad: CanvasGradient | null, params: any } | null {
        return this.compositor.barsLayer.barsGradientCache;
    }

    set barsGradientCache(val: { grad: CanvasGradient | null, params: any } | null) {
        this.compositor.barsLayer.barsGradientCache = val;
    }

    get currentLineMetrics(): any {
        return this.compositor.lyricLayer.currentLineMetrics;
    }

    set currentLineMetrics(val: any) {
        this.compositor.lyricLayer.currentLineMetrics = val;
    }

    initSnow(w: number, h: number, count: number) {
        this.compositor.particleLayer.initSnow(w, h, count);
    }

    render(
        ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        W: number,
        H: number,
        settings: AppState,
        lyrics: LyricLine[],
        currentTime: number,
        duration: number,
        frequencyData: Uint8Array | null,
        bgImage: HTMLImageElement | HTMLVideoElement | ImageBitmap | null,
        logoImage: HTMLImageElement | ImageBitmap | null
    ) {
        this.compositor.render(
            ctx,
            W,
            H,
            settings,
            lyrics,
            currentTime,
            duration,
            frequencyData,
            bgImage,
            logoImage
        );
    }
}
