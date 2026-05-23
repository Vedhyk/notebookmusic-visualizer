import { AppState } from '../../types';
import { RenderContext, VisualizerLayer } from './BaseLayer';

export class Particle {
    x: number; y: number; angle: number; speed: number; size: number; color: string; life: number; decay: number;
    history: { x: number, y: number }[];

    constructor(x: number, y: number, speed: number, color: string) {
        this.x = x; this.y = y;
        this.angle = Math.random() * Math.PI * 2;
        this.speed = speed * (Math.random() + 0.5);
        this.size = Math.random() * 3 + 1;
        this.color = color;
        this.life = 1.0;
        this.decay = Math.random() * 0.02 + 0.015;
        this.history = [];
    }
    update() {
        this.history.push({ x: this.x, y: this.y });
        if (this.history.length > 5) this.history.shift();

        this.x += Math.cos(this.angle) * this.speed;
        this.y += Math.sin(this.angle) * this.speed;
        this.life -= this.decay;
        this.speed *= 0.96;
    }
    draw(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D) {
        ctx.globalAlpha = this.life;
        if (this.history.length > 1) {
            ctx.beginPath();
            ctx.moveTo(this.history[0].x, this.history[0].y);
            for (let i = 1; i < this.history.length; i++) {
                ctx.lineTo(this.history[i].x, this.history[i].y);
            }
            ctx.lineTo(this.x, this.y);
            ctx.lineCap = 'round';
            ctx.lineWidth = this.size * 0.5;
            ctx.strokeStyle = this.color;
            ctx.stroke();
        }
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
    }
}

export class SnowParticle {
    x: number; y: number; speedY: number; drift: number; opacity: number; relScale: number; hue: number;

    constructor(w: number, h: number) {
        this.x = Math.random() * w;
        this.y = Math.random() * h;
        this.speedY = Math.random() * 1.5 + 0.5;
        this.drift = (Math.random() - 0.5) * 0.5;
        this.opacity = Math.random() * 0.5 + 0.2;
        this.relScale = Math.random() * 0.5 + 0.5;
        this.hue = Math.random() * 360;
    }
    reset(w: number, h: number) {
        this.x = Math.random() * w;
        this.y = -10;
        this.hue = Math.random() * 360;
    }
    update(w: number, h: number, beatBoost: number, baseSpeed: number, beatSync: number) {
        let moveY = this.speedY * baseSpeed;
        if (beatBoost > 0.05) {
            moveY += (this.speedY * beatBoost * 8.0);
        }
        this.y += moveY;

        if (beatBoost > 0.1) {
            const chaos = (Math.random() - 0.5) * beatBoost * 20.0;
            this.x += this.drift + chaos;
        } else {
            this.x += this.drift;
        }

        if (this.y > h) this.reset(w, h);
        if (this.x > w) this.x = 0;
        if (this.x < 0) this.x = w;
    }
    draw(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, size: number, color: string, pulse: number, beatBoost: number) {
        ctx.fillStyle = color;
        ctx.globalAlpha = this.opacity;
        ctx.beginPath();
        if (beatBoost > 0.1) {
            const stretch = Math.min(beatBoost, 0.5);
            const w = this.relScale * size * pulse;
            const h = w * (1 + stretch * 2.0);
            ctx.ellipse(this.x, this.y, w, h, 0, 0, Math.PI * 2);
        } else {
            ctx.arc(this.x, this.y, this.relScale * size * pulse, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.globalAlpha = 1.0;
    }
}

export class ParticleLayer implements VisualizerLayer {
    public particles: Particle[] = [];
    public snow: SnowParticle[] = [];
    public static readonly MAX_PARTICLES = 500;

    initSnow(w: number, h: number, count: number) {
        if (this.snow.length !== count) {
            this.snow = Array.from({ length: count }, () => new SnowParticle(w, h));
        }
    }

    render(rctx: RenderContext, settings: AppState): void {
        const { ctx, W, H, highPunch, frequencyData } = rctx;

        // Render Snow
        if (settings.layers.snow.active) {
            const beatSync = settings.layers.snow.beatSync;
            // Map High frequencies (hi-hats, cymbals) to snow particles
            const beatBoost = highPunch * beatSync * 1.5; // Multiply by 1.5 because highs have less power
            const sizePulse = 1 + (highPunch * beatSync * 0.8);
            const colorMode = settings.layers.snow.colorMode || 'single';
            const baseColor = settings.layers.snow.color;

            this.initSnow(W, H, settings.layers.snow.count);

            for (const p of this.snow) {
                p.update(W, H, beatBoost, settings.layers.snow.speed, beatSync);

                let particleColor = baseColor;
                if (colorMode === 'rainbow') {
                    particleColor = `hsl(${p.hue}, 80%, 60%)`;
                } else if (colorMode === 'spectrum' && frequencyData) {
                    const effectiveBins = Math.floor(frequencyData.length * 0.7);
                    const binIndex = Math.floor((p.x / W) * effectiveBins);
                    const amplitude = frequencyData[binIndex] || 0;
                    const hue = 260 - (amplitude / 255) * 260;
                    particleColor = `hsl(${hue}, 90%, 60%)`;
                }
                p.draw(ctx, settings.layers.snow.size, particleColor, sizePulse, beatBoost);
            }
        }

        // Render beat particles
        ctx.globalCompositeOperation = 'lighter';
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.update();
            p.draw(ctx);
            if (p.life <= 0) {
                this.particles.splice(i, 1);
            }
        }
        ctx.globalCompositeOperation = 'source-over';
    }
}
