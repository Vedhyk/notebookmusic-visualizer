import { AppState, LyricLine } from '../../types';
import { RenderContext } from './BaseLayer';
import { BackgroundLayer } from './BackgroundLayer';
import { ParticleLayer, Particle } from './ParticleLayer';
import { OrbitLayer } from './OrbitLayer';
import { BarsLayer } from './BarsLayer';
import { WaveformLayer } from './WaveformLayer';
import { LogoLayer } from './LogoLayer';
import { ProgressLayer } from './ProgressLayer';
import { LyricLayer } from './LyricLayer';
import { PlaylistLayer } from './PlaylistLayer';

export class LayerCompositor {
    public backgroundLayer = new BackgroundLayer();
    public particleLayer = new ParticleLayer();
    public orbitLayer = new OrbitLayer();
    public barsLayer = new BarsLayer();
    public waveformLayer = new WaveformLayer();
    public logoLayer = new LogoLayer();
    public progressLayer = new ProgressLayer();
    public lyricLayer = new LyricLayer();
    public playlistLayer = new PlaylistLayer();

    // Animation states maintained across frames
    public rotation = 0;
    public logoSpin = 0;
    public logoBounce = 0;
    public beatDetected = false;
    public borderPulse = 0;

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
        const CX = W / 2;
        const CY = H / 2;
        const isPortrait = H > W;

        let bassAverage = 0;
        let average = 0;

        if (frequencyData && frequencyData.length > 0) {
            let bassSum = 0;
            let bassCount = Math.floor(frequencyData.length * 0.05);
            for (let i = 0; i < bassCount; i++) bassSum += frequencyData[i];
            bassAverage = bassSum / Math.max(1, bassCount);

            if (settings.vizSettings.bassBoost > 0) {
                bassAverage = Math.min(255, bassAverage * (1 + settings.vizSettings.bassBoost / 10));
            }

            let sum = 0;
            for (let i = 0; i < frequencyData.length / 4; i++) sum += frequencyData[i];
            average = sum / Math.max(1, (frequencyData.length / 4));
        }

        const intensity = settings.vizSettings.intensity;
        const bassPunch = Math.pow(bassAverage / 255, 3) * intensity;

        this.borderPulse *= 0.9;
        if (this.borderPulse < 0.01) this.borderPulse = 0;

        if (bassAverage > 160 && !this.beatDetected) {
            this.beatDetected = true;
            this.borderPulse = 1.0;
            const beatSync = settings.layers.snow.beatSync || 1;
            const particleCount = 10 + Math.floor((bassAverage - 140) * 0.3 * beatSync);
            const speed = (bassAverage / 12) * (0.8 + beatSync * 0.4);

            for (let k = 0; k < particleCount; k++) {
                const hue = (bassAverage * 1.5 + Math.random() * 60) % 360;
                const pColor = `hsl(${hue}, 100%, 60%)`;
                this.particleLayer.particles.push(new Particle(CX, CY, speed, pColor));
            }
            if (this.particleLayer.particles.length > ParticleLayer.MAX_PARTICLES) {
                this.particleLayer.particles.splice(0, this.particleLayer.particles.length - ParticleLayer.MAX_PARTICLES);
            }
        } else if (bassAverage < 140) {
            this.beatDetected = false;
        }

        this.rotation += settings.layers.orbit.speed + (average / 50000);

        if (settings.logoParams.animationMode === 'spin') {
            this.logoSpin += settings.logoParams.spin;
        } else if (settings.logoParams.animationMode === 'bounce') {
            this.logoBounce = Math.sin(Date.now() / 200) * 20 * (1 + bassPunch);
            this.logoSpin = 0;
        } else {
            this.logoSpin = 0;
            this.logoBounce = 0;
        }

        const bgPulseScale = 1 + (bassPunch * settings.bgParams.pulse * 2.0);
        const logoPulseScale = 1 + (bassPunch * settings.logoParams.pulse * 1.5);
        const orbitBeatSync = settings.layers.orbit.beatSync ?? 0.2;
        const ringBasePulse = 1 + (bassPunch * orbitBeatSync * intensity);

        let shakeX = 0, shakeY = 0;
        if (settings.bgParams.shake && bassAverage > 180) {
            shakeX = (Math.random() - 0.5) * 20 * intensity * bassPunch;
            shakeY = (Math.random() - 0.5) * 20 * intensity * bassPunch;
        }

        const isGlitch = settings.vizSettings.glitch && (Math.random() < settings.vizSettings.glitchRate);
        let glitchOffsetX = 0;
        let glitchOffsetY = 0;

        if (isGlitch) {
            const str = settings.vizSettings.glitchStrength * 50;
            shakeX += (Math.random() * str - (str / 2));
            shakeY += (Math.random() * str - (str / 2));
            glitchOffsetX = (Math.random() * str - (str / 2));
            glitchOffsetY = (Math.random() * str - (str / 2));
        }

        const staticRadius = (isPortrait ? W * 0.25 : H * 0.22);
        const dynamicRadius = staticRadius * intensity * settings.vizSettings.globalScale * ringBasePulse;
        const logoOutlineR = staticRadius * 0.9 * settings.logoParams.scale;

        // Build RenderContext
        const rctx: RenderContext = {
            ctx,
            W,
            H,
            CX,
            CY,
            isPortrait,
            currentTime,
            duration,
            frequencyData,
            lyrics,
            bgImage,
            logoImage,
            bassAverage,
            average,
            intensity,
            bassPunch,
            rotation: this.rotation,
            logoSpin: this.logoSpin,
            logoBounce: this.logoBounce,
            borderPulse: this.borderPulse,
            bgPulseScale,
            logoPulseScale,
            ringBasePulse,
            shakeX,
            shakeY,
            isGlitch,
            glitchOffsetX,
            glitchOffsetY,
            logoOutlineR,
            dynamicRadius
        };

        // Render
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        ctx.translate(shakeX, shakeY);
        ctx.shadowBlur = 0;

        // 1. Background
        this.backgroundLayer.render(rctx, settings);

        // 2. Snow / Beat particles
        this.particleLayer.render(rctx, settings);

        // 3. Center translation block
        ctx.save();
        ctx.translate(CX, CY);

        this.orbitLayer.render(rctx, settings);
        this.barsLayer.render(rctx, settings);
        this.waveformLayer.render(rctx, settings);

        if (settings.progressParams.type === 'ring') {
            this.progressLayer.render(rctx, settings);
        }

        this.logoLayer.render(rctx, settings);

        ctx.restore();
        ctx.restore();

        ctx.shadowBlur = 0;

        // 4. Linear progress bar
        if (settings.progressParams.type === 'bar') {
            this.progressLayer.render(rctx, settings);
        }

        // 5. Lyrics / Text Overlays
        this.lyricLayer.render(rctx, settings);

        // 6. Playlist Overlay
        this.playlistLayer.render(rctx, settings);
    }
}
