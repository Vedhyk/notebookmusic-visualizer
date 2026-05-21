import { AppState } from '../../types';
import { RenderContext, VisualizerLayer } from './BaseLayer';

export class OrbitLayer implements VisualizerLayer {
    render(rctx: RenderContext, settings: AppState): void {
        const { ctx, frequencyData, intensity, bassPunch, rotation, dynamicRadius, isGlitch, glitchOffsetX } = rctx;
        
        if (!settings.layers.orbit.active || !frequencyData || frequencyData.length === 0) return;

        const orbitSensitivity = settings.layers.orbit.sensitivity ?? 1.0;
        const shouldUseShadow = settings.vizSettings.glow > 0.1;
        const isSpiral = settings.layers.orbit.style === 'spiral';
        const orbitBeatSync = settings.layers.orbit.beatSync ?? 0.2;

        const drawOrbit = (offsetX: number, colorOverride?: string) => {
            if (shouldUseShadow) {
                const blur = 20 * intensity * settings.vizSettings.glow;
                ctx.shadowBlur = Math.min(blur, 20);
                ctx.shadowColor = colorOverride || '#d600ff';
            } else {
                ctx.shadowBlur = 0;
            }

            ctx.globalCompositeOperation = 'lighter';
            ctx.lineCap = 'round';

            const count1 = settings.layers.orbit.count;
            const dynamicWidth = settings.layers.orbit.dotSize * (1 + bassPunch * (0.5 + orbitBeatSync));

            ctx.save();
            ctx.translate(offsetX, 0);
            ctx.rotate(rotation);

            ctx.strokeStyle = colorOverride || '#d600ff';
            ctx.lineWidth = dynamicWidth;
            ctx.beginPath();

            const totalAngle = isSpiral ? Math.PI * 8 : Math.PI * 2;

            for (let i = 0; i < count1; i++) {
                const angle = (i / count1) * totalAngle;
                const spiralOffset = isSpiral ? (i * 2 * settings.vizSettings.globalScale) : 0;
                const boost = (frequencyData[i * 2] / 255) * 100 * intensity * settings.layers.orbit.length * orbitSensitivity;
                const rStart = (dynamicRadius * (settings.layers.orbit.radiusScale ?? 1.0)) + spiralOffset;
                const rEnd = rStart + boost + (settings.layers.orbit.dotSize * 2);

                ctx.moveTo(Math.cos(angle) * rStart, Math.sin(angle) * rStart);
                ctx.lineTo(Math.cos(angle) * rEnd, Math.sin(angle) * rEnd);
            }
            ctx.stroke();
            ctx.restore();
        };

        // Draw primary orbit
        drawOrbit(0);
        if (isGlitch) {
            drawOrbit(-glitchOffsetX, '#00ffff');
            drawOrbit(glitchOffsetX, '#ff00ff');
        }

        // Draw secondary orbit/frequency rings
        const count2 = settings.layers.orbit.count2 ?? Math.floor(settings.layers.orbit.count * 1.5);
        ctx.strokeStyle = '#00e5ff';
        ctx.save();
        ctx.rotate(-rotation * 1.5);

        const width2 = (settings.layers.orbit.color2Width || 2);
        ctx.lineWidth = width2 * (1 + bassPunch * (0.5 + orbitBeatSync));

        ctx.beginPath();
        const totalAngle2 = isSpiral ? Math.PI * 8 : Math.PI * 2;

        for (let i = 0; i < count2; i++) {
            const angle = (i / count2) * totalAngle2;
            const boost = (frequencyData[i + 100] / 255) * 100 * intensity * (settings.layers.orbit.color2Length || 1.0) * orbitSensitivity;
            const radius2 = settings.layers.orbit.radiusScale2 ?? (settings.layers.orbit.spacing || 1.2);
            const spiralOffset = isSpiral ? (i * 2.5 * settings.vizSettings.globalScale) : 0;

            const rStart = (dynamicRadius * radius2) + spiralOffset;
            const rEnd = rStart + boost + (width2 * 2);

            ctx.moveTo(Math.cos(angle) * rStart, Math.sin(angle) * rStart);
            ctx.lineTo(Math.cos(angle) * rEnd, Math.sin(angle) * rEnd);
        }
        ctx.stroke();
        ctx.restore();
        ctx.globalCompositeOperation = 'source-over';
        ctx.shadowBlur = 0;
    }
}
