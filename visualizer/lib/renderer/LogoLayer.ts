import { AppState } from '../../types';
import { RenderContext, VisualizerLayer } from './BaseLayer';

export class LogoLayer implements VisualizerLayer {
    render(rctx: RenderContext, settings: AppState): void {
        const {
            ctx,
            logoImage,
            logoOutlineR,
            logoPulseScale,
            logoSpin,
            logoBounce,
            borderPulse,
            isGlitch,
            glitchOffsetX,
            glitchOffsetY
        } = rctx;

        const drawLogo = (offsetX: number, offsetY: number) => {
            ctx.save();
            ctx.translate(offsetX, offsetY + logoBounce);
            ctx.scale(logoPulseScale, logoPulseScale);

            if (settings.logoParams.bgOpacity > 0) {
                ctx.save();
                if (settings.vizSettings.glow > 0) {
                    ctx.shadowBlur = Math.min(40 * settings.vizSettings.glow, 30);
                    ctx.shadowColor = settings.logoParams.borderColor || '#ffffff';
                }
                ctx.globalAlpha = settings.logoParams.bgOpacity;
                ctx.fillStyle = settings.logoParams.bgColor;
                ctx.beginPath();
                ctx.arc(0, 0, logoOutlineR, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }

            ctx.save();
            ctx.beginPath();
            ctx.arc(0, 0, logoOutlineR, 0, Math.PI * 2);
            ctx.clip();

            if (logoImage) {
                const lScale = logoOutlineR * 2.2;
                const finalImgSize = lScale * settings.logoParams.zoom;
                ctx.save();
                ctx.translate(settings.logoParams.x, settings.logoParams.y);
                ctx.rotate(logoSpin);

                if (settings.logoParams.bgOpacity === 0 && settings.vizSettings.glow > 0) {
                    ctx.shadowBlur = Math.min(30 * settings.vizSettings.glow, 20);
                    ctx.shadowColor = settings.logoParams.borderColor || '#ffffff';
                }
                ctx.drawImage(logoImage, -finalImgSize / 2, -finalImgSize / 2, finalImgSize, finalImgSize);
                ctx.restore();
            } else {
                ctx.fillStyle = '#fff';
                ctx.font = `bold ${logoOutlineR * 0.5}px Arial`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                if (settings.logoParams.bgOpacity === 0) {
                    ctx.shadowBlur = Math.min(10 * settings.vizSettings.glow, 15);
                    ctx.shadowColor = '#fff';
                }
                ctx.fillText("♪", 0, 0);
            }
            ctx.restore();
            ctx.restore();
        };

        if (isGlitch) {
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            ctx.shadowColor = '#00ffff';
            ctx.shadowBlur = 10;
            drawLogo(-glitchOffsetX, -glitchOffsetY);
            ctx.shadowColor = '#ff00ff';
            drawLogo(glitchOffsetX, glitchOffsetY);
            ctx.restore();
            drawLogo(0, 0);
        } else {
            drawLogo(0, 0);
        }

        ctx.shadowBlur = 0;

        if (settings.logoParams.borderWidth > 0) {
            ctx.save();
            ctx.translate(0, logoBounce);
            ctx.scale(logoPulseScale, logoPulseScale);

            let bw = settings.logoParams.borderWidth;
            let bc = settings.logoParams.borderColor;
            let r = logoOutlineR;

            if (settings.vizSettings.glow > 0.1) {
                ctx.shadowBlur = Math.min(10 * settings.vizSettings.glow, 15);
                ctx.shadowColor = bc;
            }

            if (settings.logoParams.borderMode === 'beat') {
                bw = bw * (1 + borderPulse * 2.0);
                r = r + (borderPulse * 50 * settings.vizSettings.globalScale);
                if (borderPulse > 0.3) {
                    bc = '#ffffff';
                    ctx.shadowBlur = Math.min(20 * borderPulse, 20);
                    ctx.shadowColor = '#ffffff';
                }
            }

            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.lineWidth = bw;
            ctx.strokeStyle = bc;
            ctx.stroke();
            ctx.restore();
        }
    }
}
