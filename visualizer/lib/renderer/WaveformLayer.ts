import { AppState } from '../../types';
import { RenderContext, VisualizerLayer } from './BaseLayer';

export class WaveformLayer implements VisualizerLayer {
    render(rctx: RenderContext, settings: AppState): void {
        const { ctx, W, H, frequencyData, intensity } = rctx;

        if (!settings.layers.wave.active || !frequencyData || frequencyData.length === 0) return;

        ctx.lineWidth = 4 * intensity;
        if (settings.vizSettings.glow > 0.1) {
            ctx.shadowBlur = Math.min(20 * settings.vizSettings.glow, 20);
            ctx.shadowColor = settings.layers.wave.color;
        }
        ctx.strokeStyle = settings.layers.wave.color;
        ctx.beginPath();
        const sliceWidth = (W * 0.9) / frequencyData.length;
        let x = -(W * 0.45);
        for (let i = 0; i < frequencyData.length; i++) {
            const v = frequencyData[i] / 128.0;
            const y = (v * 0.5) * (H * 0.3) * (i % 2 === 0 ? 1 : -1);
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            x += sliceWidth;
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
    }
}
