import { AppState } from '../../types';
import { RenderContext, VisualizerLayer } from './BaseLayer';

export class OrbitLayer implements VisualizerLayer {
    render(rctx: RenderContext, settings: AppState): void {
        const { ctx, frequencyData, intensity, bassPunch, rotation, dynamicRadius, isGlitch, glitchOffsetX } = rctx;
        
        if (!settings.layers.orbit.active || !frequencyData || frequencyData.length === 0) return;

        const orbitSensitivity = settings.layers.orbit.sensitivity ?? 0.5;
        const shouldUseShadow = settings.vizSettings.glow > 0.1;
        const isSpiral = settings.layers.orbit.style === 'spiral';
        const orbitBeatSync = settings.layers.orbit.beatSync ?? 0;
        const densitySync = settings.layers.orbit.densitySync ?? 0.0;
        const readFrequency = (index: number) => frequencyData[index % frequencyData.length] ?? 0;
        const bassLengthBoost = bassPunch * 60 * orbitSensitivity;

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
            const activeCount1 = densitySync > 0 ? Math.max(1, Math.floor(count1 * (1 + bassPunch * densitySync))) : count1;
            const dynamicWidth = settings.layers.orbit.dotSize * (1 + bassPunch * (0.5 + orbitBeatSync));

            ctx.save();
            ctx.translate(offsetX, 0);
            ctx.rotate(rotation);

            ctx.strokeStyle = colorOverride || '#d600ff';
            ctx.lineWidth = dynamicWidth;
            ctx.beginPath();

            const totalAngle = isSpiral ? Math.PI * 8 : Math.PI * 2;

            for (let i = 0; i < activeCount1; i++) {
                const angle = (i / activeCount1) * totalAngle;
                const spiralOffset = isSpiral ? (i * 2 * settings.vizSettings.globalScale * (count1 / activeCount1)) : 0;
                const ringLength = settings.layers.orbit.length;
                const boost = ((readFrequency(i * 2) / 255) * 100 * intensity * orbitSensitivity + bassLengthBoost) * ringLength;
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
        const activeCount2 = densitySync > 0 ? Math.max(1, Math.floor(count2 * (1 + bassPunch * densitySync))) : count2;
        ctx.strokeStyle = '#00e5ff';
        ctx.save();
        ctx.rotate(-rotation * 1.5);

        const width2 = (settings.layers.orbit.color2Width || 2);
        ctx.lineWidth = width2 * (1 + bassPunch * (0.5 + orbitBeatSync));

        ctx.beginPath();
        const totalAngle2 = isSpiral ? Math.PI * 8 : Math.PI * 2;

        for (let i = 0; i < activeCount2; i++) {
            const angle = (i / activeCount2) * totalAngle2;
            const ringLength = settings.layers.orbit.color2Length || 1.0;
            const boost = ((readFrequency(i + 100) / 255) * 100 * intensity * orbitSensitivity + bassLengthBoost) * ringLength;
            const radius2 = settings.layers.orbit.radiusScale2 ?? (settings.layers.orbit.spacing || 1.2);
            const spiralOffset = isSpiral ? (i * 2.5 * settings.vizSettings.globalScale * (count2 / activeCount2)) : 0;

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
