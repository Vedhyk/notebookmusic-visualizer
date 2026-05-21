import { AppState } from '../../types';
import { RenderContext, VisualizerLayer } from './BaseLayer';

export class ProgressLayer implements VisualizerLayer {
    render(rctx: RenderContext, settings: AppState): void {
        const { ctx, W, H, currentTime, duration, logoPulseScale, logoOutlineR } = rctx;

        if (duration <= 0) return;

        const progress = currentTime / duration;

        if (settings.progressParams.type === 'ring') {
            const endAngle = (Math.PI * 2 * progress) - (Math.PI / 2);
            ctx.save();
            // Assuming the context is already translated to CX, CY when rendering the ring style
            ctx.scale(logoPulseScale, logoPulseScale);
            ctx.beginPath();
            ctx.arc(0, 0, logoOutlineR * settings.progressParams.scale + 10, -Math.PI / 2, endAngle);
            ctx.strokeStyle = settings.progressParams.color;
            ctx.lineWidth = settings.progressParams.thickness;
            if (settings.vizSettings.glow > 0.1) {
                ctx.shadowBlur = Math.min(10 * settings.vizSettings.glow, 15);
                ctx.shadowColor = settings.progressParams.color;
            }
            ctx.stroke();
            ctx.restore();
            ctx.shadowBlur = 0;
        } else if (settings.progressParams.type === 'bar') {
            const hBar = settings.progressParams.thickness;
            const isTop = settings.progressParams.location === 'top';
            const yPos = isTop ? 0 : H - hBar;

            ctx.fillStyle = settings.progressParams.color;
            ctx.shadowBlur = 10;
            ctx.shadowColor = settings.progressParams.color;
            ctx.fillRect(0, yPos, W * progress, hBar);
            ctx.shadowBlur = 0;
        }
    }
}
