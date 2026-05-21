import { AppState } from '../../types';
import { RenderContext, VisualizerLayer } from './BaseLayer';

export class BarsLayer implements VisualizerLayer {
    public barsGradientCache: { grad: CanvasGradient | null, params: any } | null = null;

    render(rctx: RenderContext, settings: AppState): void {
        const { ctx, W, H, isPortrait, frequencyData, intensity, bassPunch, rotation, dynamicRadius } = rctx;

        if (!settings.layers.bars.active || !frequencyData || frequencyData.length === 0) return;

        const barScale = settings.layers.bars.scale;
        const barType = settings.layers.bars.type;
        const beatSync = settings.layers.bars.beatSync || 1.0;
        const staticRadius = (isPortrait ? W * 0.25 : H * 0.22);

        const gradR = Math.round(staticRadius);
        const gradH = Math.round(H * 0.4);
        const gradColors = settings.layers.bars.colors;

        let barGrad = this.barsGradientCache?.grad;
        const prevParams = this.barsGradientCache?.params;

        if (!barGrad || !prevParams || prevParams.r !== gradR || prevParams.h !== gradH || prevParams.colors !== gradColors) {
            barGrad = ctx.createLinearGradient(0, gradR, 0, -gradH);
            barGrad.addColorStop(0, gradColors[0]);
            barGrad.addColorStop(0.5, gradColors[1]);
            barGrad.addColorStop(1, gradColors[2]);
            this.barsGradientCache = { grad: barGrad, params: { r: gradR, h: gradH, colors: gradColors } };
        }

        ctx.fillStyle = barGrad!;
        if (settings.vizSettings.glow > 0.1) {
            ctx.shadowBlur = Math.min(15 * intensity * settings.vizSettings.glow, 20);
            ctx.shadowColor = '#d600ff';
        } else {
            ctx.shadowBlur = 0;
        }

        ctx.globalCompositeOperation = 'lighter';
        ctx.save();
        ctx.translate(settings.layers.bars.panX, settings.layers.bars.panY);

        if (barType === 'circle') {
            const barCount = 64;
            for (let i = 0; i < barCount; i++) {
                let val = frequencyData[i] / 255;
                val = val * (1 + (bassPunch * beatSync));
                const h = val * (H * 0.2) * intensity * barScale;
                const angle = (i / barCount) * Math.PI * 2;
                ctx.save();
                ctx.rotate(angle + rotation);
                ctx.translate(0, dynamicRadius + 20);
                ctx.fillRect(-2, 0, 4, h);
                ctx.restore();
            }
        } else if (barType === 'linear') {
            const barW = (W / 64);
            const startX = -(W / 2);
            for (let i = 0; i < 64; i++) {
                let val = frequencyData[i] / 255;
                val = val * (1 + (bassPunch * beatSync));
                const h = val * (H * 0.4) * intensity * barScale;
                ctx.fillRect(startX + (i * barW), H / 2 - settings.logoParams.y, barW - 2, -h);
            }
        } else {
            const barW = (W / 64) * 0.8 * settings.vizSettings.globalScale * barScale;
            for (let i = 0; i < 32; i++) {
                let val = frequencyData[i * 2] / 255;
                val = val * (1 + (bassPunch * beatSync));
                const h = val * (H * 0.5) * intensity * barScale;
                ctx.fillRect(i * (barW + 4) + 10, dynamicRadius * 0.5, barW, -h);
                ctx.fillRect(-(i * (barW + 4)) - 10 - barW, dynamicRadius * 0.5, barW, -h);
            }
        }

        ctx.restore();
        ctx.globalCompositeOperation = 'source-over';
        ctx.shadowBlur = 0;
    }
}
