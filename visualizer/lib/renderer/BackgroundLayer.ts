import { AppState } from '../../types';
import { RenderContext, VisualizerLayer } from './BaseLayer';

export class BackgroundLayer implements VisualizerLayer {
    private staticBackgroundCache: {
        key: string;
        canvas: HTMLCanvasElement | OffscreenCanvas;
    } | null = null;

    render(rctx: RenderContext, settings: AppState): void {
        const { ctx, W, H, CX, CY, bgImage, bgPulseScale, isGlitch, glitchOffsetX, glitchOffsetY, bassAverage } = rctx;
        
        // Background
        const staticBackgroundKey = this.getStaticBackgroundCacheKey(W, H, settings);
        let backgroundIncludesVignette = false;

        if (staticBackgroundKey) {
            if (!this.staticBackgroundCache || this.staticBackgroundCache.key !== staticBackgroundKey) {
                const cacheCanvas = this.createStaticCanvas(W, H);
                const cacheCtx = cacheCanvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
                if (cacheCtx) {
                    this.drawStaticBackground(cacheCtx, W, H, settings);
                    this.staticBackgroundCache = { key: staticBackgroundKey, canvas: cacheCanvas };
                }
            }

            if (this.staticBackgroundCache?.key === staticBackgroundKey) {
                ctx.drawImage(this.staticBackgroundCache.canvas, 0, 0, W, H);
                backgroundIncludesVignette = true;
            }
        } else if (settings.bgParams.type === 'image' && bgImage) {
            let bgW = 0, bgH = 0;
            if ('videoWidth' in bgImage) {
                bgW = (bgImage as HTMLVideoElement).videoWidth;
                bgH = (bgImage as HTMLVideoElement).videoHeight;
            } else {
                bgW = (bgImage as HTMLImageElement).width;
                bgH = (bgImage as HTMLImageElement).height;
            }

            if (bgW > 0 && bgH > 0) {
                const scale = Math.max(W / bgW, H / bgH) * settings.bgParams.scale;
                const dw = bgW * scale;
                const dh = bgH * scale;
                const dx = (W - dw) / 2 + settings.bgParams.x;
                const dy = (H - dh) / 2 + settings.bgParams.y;

                ctx.save();
                ctx.globalAlpha = settings.bgParams.opacity;
                ctx.translate(W / 2, H / 2);
                ctx.scale(bgPulseScale, bgPulseScale);
                ctx.translate(-W / 2, -H / 2);

                ctx.drawImage(bgImage, dx, dy, dw, dh);

                if (isGlitch) {
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.globalAlpha = 0.3;
                    ctx.drawImage(bgImage, dx + glitchOffsetX * 2, dy, dw, dh);
                    ctx.translate(-glitchOffsetX, glitchOffsetY);
                    ctx.globalCompositeOperation = 'source-over';
                }
                ctx.restore();
            }
        } else {
            if (settings.bgParams.type === 'solid') {
                ctx.fillStyle = settings.bgParams.color1;
                ctx.fillRect(0, 0, W, H);
            } else if (settings.bgParams.type === 'gradient') {
                const grad = ctx.createLinearGradient(0, 0, 0, H);
                grad.addColorStop(0, settings.bgParams.color1);
                grad.addColorStop(1, settings.bgParams.color2);
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, W, H);
            } else {
                const grad = ctx.createRadialGradient(CX, CY, 0, CX, CY, Math.max(W, H));
                grad.addColorStop(0, '#1a002e');
                grad.addColorStop(1, '#000000');
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, W, H);
            }
        }

        if (settings.vizSettings.vignette > 0 && !backgroundIncludesVignette) {
            const vGrad = ctx.createRadialGradient(CX, CY, H * 0.3, CX, CY, Math.max(W, H) * 0.8);
            vGrad.addColorStop(0, 'rgba(0,0,0,0)');
            vGrad.addColorStop(1, `rgba(0,0,0,${settings.vizSettings.vignette})`);
            ctx.fillStyle = vGrad;
            ctx.fillRect(0, 0, W, H);
        }

        if (settings.bgParams.flash > 0) {
            const flashThreshold = 180;
            if (bassAverage > flashThreshold) {
                const relBass = (bassAverage - flashThreshold) / (255 - flashThreshold);
                const flashOpacity = Math.min(0.8, Math.pow(relBass, 3) * settings.bgParams.flash * 2.5);
                if (flashOpacity > 0.01) {
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.fillStyle = `rgba(255, 255, 255, ${flashOpacity})`;
                    ctx.fillRect(0, 0, W, H);
                    ctx.globalCompositeOperation = 'source-over';
                }
            }
        }

        if (isGlitch) {
            ctx.save();
            ctx.globalCompositeOperation = 'overlay';
            for (let i = 0; i < 3; i++) {
                ctx.fillStyle = i % 2 === 0 ? 'rgba(255,0,0,0.15)' : 'rgba(0,255,255,0.15)';
                const stripH = Math.random() * H * 0.05;
                const stripY = Math.random() * H;
                ctx.fillRect(0, stripY, W, stripH);
            }
            ctx.restore();
        }
    }

    private createStaticCanvas(W: number, H: number): HTMLCanvasElement | OffscreenCanvas {
        if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(W, H);

        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        return canvas;
    }

    private getStaticBackgroundCacheKey(W: number, H: number, settings: AppState): string | null {
        if (settings.bgParams.type === 'image') return null;
        if (settings.bgParams.flash > 0 || settings.bgParams.shake || settings.vizSettings.glitch) return null;

        return [
            W,
            H,
            settings.bgParams.type,
            settings.bgParams.color1,
            settings.bgParams.color2,
            settings.vizSettings.vignette
        ].join('|');
    }

    private drawStaticBackground(
        ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        W: number,
        H: number,
        settings: AppState
    ) {
        const CX = W / 2;
        const CY = H / 2;

        ctx.clearRect(0, 0, W, H);
        if (settings.bgParams.type === 'solid') {
            ctx.fillStyle = settings.bgParams.color1;
            ctx.fillRect(0, 0, W, H);
        } else if (settings.bgParams.type === 'gradient') {
            const grad = ctx.createLinearGradient(0, 0, 0, H);
            grad.addColorStop(0, settings.bgParams.color1);
            grad.addColorStop(1, settings.bgParams.color2);
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, W, H);
        } else {
            const grad = ctx.createRadialGradient(CX, CY, 0, CX, CY, Math.max(W, H));
            grad.addColorStop(0, '#1a002e');
            grad.addColorStop(1, '#000000');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, W, H);
        }

        if (settings.vizSettings.vignette > 0) {
            const vGrad = ctx.createRadialGradient(CX, CY, H * 0.3, CX, CY, Math.max(W, H) * 0.8);
            vGrad.addColorStop(0, 'rgba(0,0,0,0)');
            vGrad.addColorStop(1, `rgba(0,0,0,${settings.vizSettings.vignette})`);
            ctx.fillStyle = vGrad;
            ctx.fillRect(0, 0, W, H);
        }
    }
}
