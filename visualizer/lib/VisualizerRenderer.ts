import { AppState, LyricLine } from '../types';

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

export class VisualizerRenderer {
    public particles: Particle[] = [];
    public snow: SnowParticle[] = [];
    public rotation = 0;
    public logoSpin = 0;
    public logoBounce = 0;
    public beatDetected = false;
    public borderPulse = 0;
    public barsGradientCache: { grad: CanvasGradient | null, params: any } | null = null;
    public currentLineMetrics: any = null;

    // We intentionally keep an internal reference to last data
    private lastVolume = 0;
    private staticBackgroundCache: {
        key: string;
        canvas: HTMLCanvasElement | OffscreenCanvas;
    } | null = null;

    constructor() { }

    initSnow(w: number, h: number, count: number) {
        if (this.snow.length !== count) {
            this.snow = Array.from({ length: count }, () => new SnowParticle(w, h));
        }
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
                this.particles.push(new Particle(CX, CY, speed, pColor));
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

        ctx.clearRect(0, 0, W, H);
        ctx.save();
        ctx.translate(shakeX, shakeY);
        ctx.shadowBlur = 0;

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

        if (settings.layers.snow.active) {
            const beatSync = settings.layers.snow.beatSync;
            const beatBoost = bassPunch * beatSync;
            const sizePulse = 1 + (bassPunch * beatSync * 0.6);
            const colorMode = settings.layers.snow.colorMode || 'single';
            const baseColor = settings.layers.snow.color;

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

        ctx.globalCompositeOperation = 'lighter';
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.update();
            p.draw(ctx);
            if (p.life <= 0) this.particles.splice(i, 1);
        }
        ctx.globalCompositeOperation = 'source-over';

        const staticRadius = (isPortrait ? W * 0.25 : H * 0.22);
        const dynamicRadius = staticRadius * intensity * settings.vizSettings.globalScale * ringBasePulse;

        ctx.save();
        ctx.translate(CX, CY);

        if (frequencyData && frequencyData.length > 0) {
            if (settings.layers.orbit.active) {
                const orbitSensitivity = settings.layers.orbit.sensitivity ?? 1.0;
                const shouldUseShadow = settings.vizSettings.glow > 0.1;
                const isSpiral = settings.layers.orbit.style === 'spiral';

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
                    ctx.rotate(this.rotation);

                    ctx.strokeStyle = colorOverride || '#d600ff';
                    ctx.lineWidth = dynamicWidth;
                    ctx.beginPath();

                    const totalAngle = isSpiral ? Math.PI * 8 : Math.PI * 2;

                    for (let i = 0; i < count1; i++) {
                        const angle = (i / count1) * totalAngle;
                        const spiralOffset = isSpiral ? (i * 2 * settings.vizSettings.globalScale) : 0;
                        const boost = (frequencyData[i * 2] / 255) * 100 * intensity * settings.layers.orbit.length * orbitSensitivity;
                        const rStart = dynamicRadius + spiralOffset;
                        const rEnd = rStart + boost + (settings.layers.orbit.dotSize * 2);

                        ctx.moveTo(Math.cos(angle) * rStart, Math.sin(angle) * rStart);
                        ctx.lineTo(Math.cos(angle) * rEnd, Math.sin(angle) * rEnd);
                    }
                    ctx.stroke();
                    ctx.restore();
                }

                drawOrbit(0);
                if (isGlitch) {
                    drawOrbit(-glitchOffsetX, '#00ffff');
                    drawOrbit(glitchOffsetX, '#ff00ff');
                }

                const count2 = settings.layers.orbit.count2 ?? Math.floor(settings.layers.orbit.count * 1.5);
                ctx.strokeStyle = '#00e5ff';
                ctx.save();
                ctx.rotate(-this.rotation * 1.5);

                const width2 = (settings.layers.orbit.color2Width || 2);
                ctx.lineWidth = width2 * (1 + bassPunch * (0.5 + orbitBeatSync));

                ctx.beginPath();
                const totalAngle2 = isSpiral ? Math.PI * 8 : Math.PI * 2;

                for (let i = 0; i < count2; i++) {
                    const angle = (i / count2) * totalAngle2;
                    const boost = (frequencyData[i + 100] / 255) * 100 * intensity * (settings.layers.orbit.color2Length || 1.0) * orbitSensitivity;
                    const spacing = settings.layers.orbit.spacing || 1.2;
                    const spiralOffset = isSpiral ? (i * 2.5 * settings.vizSettings.globalScale) : 0;

                    const rStart = (dynamicRadius * spacing) + spiralOffset;
                    const rEnd = rStart + boost + (width2 * 2);

                    ctx.moveTo(Math.cos(angle) * rStart, Math.sin(angle) * rStart);
                    ctx.lineTo(Math.cos(angle) * rEnd, Math.sin(angle) * rEnd);
                }
                ctx.stroke();
                ctx.restore();
                ctx.globalCompositeOperation = 'source-over';
                ctx.shadowBlur = 0;
            }

            if (settings.layers.bars.active) {
                const barScale = settings.layers.bars.scale;
                const barType = settings.layers.bars.type;
                const beatSync = settings.layers.bars.beatSync || 1.0;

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
                        ctx.rotate(angle + this.rotation);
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

            if (settings.layers.wave.active) {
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

        const logoOutlineR = staticRadius * 0.9 * settings.logoParams.scale;

        if (settings.progressParams.type === 'ring' && duration > 0) {
            const progress = currentTime / duration;
            const endAngle = (Math.PI * 2 * progress) - (Math.PI / 2);
            ctx.save();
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
        }

        const drawLogo = (offsetX: number, offsetY: number) => {
            ctx.save();
            ctx.translate(offsetX, offsetY + this.logoBounce);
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
            ctx.beginPath(); ctx.arc(0, 0, logoOutlineR, 0, Math.PI * 2); ctx.clip();

            if (logoImage) {
                const lScale = logoOutlineR * 2.2;
                const finalImgSize = lScale * settings.logoParams.zoom;
                ctx.save();
                ctx.translate(settings.logoParams.x, settings.logoParams.y);
                ctx.rotate(this.logoSpin);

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
            ctx.translate(0, this.logoBounce);
            ctx.scale(logoPulseScale, logoPulseScale);

            let bw = settings.logoParams.borderWidth;
            let bc = settings.logoParams.borderColor;
            let r = logoOutlineR;

            if (settings.vizSettings.glow > 0.1) {
                ctx.shadowBlur = Math.min(10 * settings.vizSettings.glow, 15);
                ctx.shadowColor = bc;
            }

            if (settings.logoParams.borderMode === 'beat') {
                bw = bw * (1 + this.borderPulse * 2.0);
                r = r + (this.borderPulse * 50 * settings.vizSettings.globalScale);
                if (this.borderPulse > 0.3) {
                    bc = '#ffffff';
                    ctx.shadowBlur = Math.min(20 * this.borderPulse, 20);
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

        ctx.restore();
        ctx.restore();

        ctx.shadowBlur = 0;

        const currentLineIndex = lyrics.findIndex((l, i) => currentTime >= l.time && (!lyrics[i + 1] || currentTime < lyrics[i + 1].time));
        const currentLine = lyrics[currentLineIndex];

        if (currentLine) {
            ctx.save();
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            const fontSize = (isPortrait ? W : H) * 0.06 * settings.lyricParams.size;
            const lyY = (isPortrait ? H * 0.8 : H * 0.85) + settings.lyricParams.y;

            const fontFamily = settings.lyricParams.font.split(',')[0].replace(/['"]/g, '');
            const weight = settings.lyricParams.boldness || 700;
            const fontKey = `${weight} ${fontSize}px "${fontFamily}"`;
            ctx.font = fontKey;

            ctx.shadowBlur = 20; ctx.shadowColor = 'black';

            const renderText = (text: string, x: number, y: number, color: string) => {
                if (settings.lyricParams.outlineWidth > 0) {
                    ctx.lineWidth = settings.lyricParams.outlineWidth;
                    ctx.strokeStyle = settings.lyricParams.outlineColor;
                    ctx.strokeText(text, x, y);
                }
                ctx.fillStyle = color;
                ctx.fillText(text, x, y);
            };

            const isKaraokeMode = (settings.lyricParams.displayMode === 'karaoke' || !settings.lyricParams.displayMode) && currentLine.words && currentLine.words.length > 0;

            if (isKaraokeMode) {
                let totalWidth = 0;
                let wordWidths: number[] = [];
                let spaceWidth = 0;

                if (this.currentLineMetrics && this.currentLineMetrics.lineTime === currentLine.time && this.currentLineMetrics.fontKey === fontKey) {
                    totalWidth = this.currentLineMetrics.totalWidth;
                    wordWidths = this.currentLineMetrics.wordWidths;
                    spaceWidth = this.currentLineMetrics.spaceWidth;
                } else {
                    spaceWidth = ctx.measureText(" ").width;
                    currentLine.words!.forEach(w => {
                        const wWidth = ctx.measureText(w.text).width;
                        wordWidths.push(wWidth);
                        totalWidth += wWidth + spaceWidth;
                    });
                    totalWidth -= spaceWidth;
                    this.currentLineMetrics = { lineTime: currentLine.time, fontKey, totalWidth, wordWidths, spaceWidth };
                }

                let currentX = CX - (totalWidth / 2);

                currentLine.words!.forEach((w, i) => {
                    let nextEventTime = 0;
                    const nextW = currentLine.words![i + 1];
                    if (nextW) {
                        nextEventTime = nextW.time;
                    } else {
                        const nextLine = lyrics[currentLineIndex + 1];
                        if (nextLine && nextLine.time > w.time) {
                            nextEventTime = nextLine.time;
                        } else {
                            nextEventTime = w.time + 3.0;
                        }
                    }

                    const textLen = w.text.trim().replace(/[^a-zA-Z0-9]/g, '').length || 1;
                    const projectedDuration = 0.2 + (textLen * 0.12);
                    const gap = Math.max(0, nextEventTime - w.time);
                    let durationForWord = gap;
                    if (gap > projectedDuration + 1.0) durationForWord = projectedDuration;
                    if (durationForWord < 0.15) durationForWord = 0.15;
                    const endTime = w.time + durationForWord;

                    if (currentTime < w.time) {
                        ctx.save();
                        ctx.shadowBlur = 0;
                        if (settings.lyricParams.outlineWidth > 0) {
                            ctx.lineWidth = settings.lyricParams.outlineWidth;
                            ctx.strokeStyle = settings.lyricParams.outlineColor;
                            ctx.strokeText(w.text, currentX, lyY);
                        }
                        ctx.globalAlpha = 0.3;
                        ctx.fillStyle = settings.lyricParams.color;
                        ctx.fillText(w.text, currentX, lyY);
                        ctx.restore();
                    } else if (currentTime >= endTime) {
                        ctx.shadowColor = 'black';
                        ctx.shadowBlur = 20;
                        renderText(w.text, currentX, lyY, settings.lyricParams.color);
                    } else {
                        const progressWord = Math.max(0, Math.min(1, (currentTime - w.time) / durationForWord));
                        ctx.save();
                        ctx.shadowBlur = 0;
                        if (settings.lyricParams.outlineWidth > 0) {
                            ctx.lineWidth = settings.lyricParams.outlineWidth;
                            ctx.strokeStyle = settings.lyricParams.outlineColor;
                            ctx.strokeText(w.text, currentX, lyY);
                        }
                        ctx.globalAlpha = 0.3;
                        ctx.fillStyle = settings.lyricParams.color;
                        ctx.fillText(w.text, currentX, lyY);
                        ctx.restore();

                        ctx.save();
                        ctx.beginPath();
                        const wWidth = wordWidths[i];
                        ctx.rect(currentX, lyY - fontSize, wWidth * progressWord, fontSize * 2);
                        ctx.clip();

                        ctx.shadowColor = settings.lyricParams.color;
                        ctx.shadowBlur = 30;
                        if (settings.lyricParams.outlineWidth > 0) {
                            ctx.lineWidth = settings.lyricParams.outlineWidth;
                            ctx.strokeStyle = settings.lyricParams.outlineColor;
                            ctx.strokeText(w.text, currentX, lyY);
                        }
                        ctx.fillStyle = settings.lyricParams.color;
                        ctx.fillText(w.text, currentX, lyY);
                        ctx.restore();
                    }
                    currentX += wordWidths[i] + spaceWidth;
                });
            } else {
                ctx.textAlign = 'center';
                if (isGlitch) {
                    ctx.fillStyle = '#ff00ff';
                    ctx.fillText(currentLine.text, CX - 5, lyY);
                    ctx.fillStyle = '#00ffff';
                    ctx.fillText(currentLine.text, CX + 5, lyY);
                }
                renderText(currentLine.text, CX, lyY, settings.lyricParams.color);
            }
            ctx.restore();
        }

        if (settings.textOverlay.text) {
            ctx.save();
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const fontFamily = settings.textOverlay.font.split(',')[0].replace(/['"]/g, '');
            ctx.font = `bold ${settings.textOverlay.size}px "${fontFamily}"`;
            ctx.fillStyle = settings.textOverlay.color;
            ctx.shadowBlur = 15; ctx.shadowColor = 'black';

            let offsetX = 0;
            let opacity = 1.0;
            let textToDraw = settings.textOverlay.text;
            const speed = settings.textOverlay.animationSpeed || 1;

            if (settings.textOverlay.animation === 'fade') {
                opacity = 0.6 + 0.4 * Math.sin(currentTime * speed * 2);
            } else if (settings.textOverlay.animation === 'slide') {
                offsetX = Math.sin(currentTime * speed) * 100;
            } else if (settings.textOverlay.animation === 'typewriter') {
                const chars = settings.textOverlay.text.length;
                const cps = speed * 10;
                const totalTime = chars / cps + 2;
                const loopTime = currentTime % totalTime;
                const visible = Math.min(chars, Math.floor(loopTime * cps));
                textToDraw = settings.textOverlay.text.substring(0, visible);
            }

            ctx.globalAlpha = opacity;
            ctx.translate(CX + settings.textOverlay.x + offsetX, settings.textOverlay.y);
            ctx.fillText(textToDraw, 0, 0);
            ctx.restore();
        }

        if (settings.progressParams.type === 'bar' && duration > 0) {
            const progress = currentTime / duration;
            const hBar = settings.progressParams.thickness;
            const isTop = settings.progressParams.location === 'top';
            const yPos = isTop ? 0 : H - hBar;

            ctx.fillStyle = settings.progressParams.color;
            ctx.shadowBlur = 10; ctx.shadowColor = settings.progressParams.color;
            ctx.fillRect(0, yPos, W * progress, hBar);
            ctx.shadowBlur = 0;
        }

        // Playlist Overlay
        this.renderPlaylist(ctx, W, H, settings, currentTime, frequencyData);
    }

    renderPlaylist(
        ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        W: number,
        H: number,
        settings: AppState,
        currentTime: number,
        freqData: Uint8Array | null
    ) {
        const { playlist, currentTrackIndex, playlistParams } = settings;
        if (!playlistParams || !playlistParams.showOnCanvas || playlist.length === 0) return;

        if (playlistParams.style === 'bottom-bar') {
            this.renderBottomBarPlaylist(ctx, W, H, settings, freqData);
            return;
        }

        ctx.save();
        ctx.globalAlpha = playlistParams.opacity;

        const isPortrait = H > W;

        // "Sad Style" Specific Headers
        if (playlistParams.style === 'sad-style') {
            // Main Title (Beautiful Vibes...)
            ctx.fillStyle = '#ffd700'; // Gold
            const titleFont = playlistParams.titleFont.split(',')[0].replace(/['"]/g, '');
            ctx.font = `italic bold ${Math.floor(W * 0.035)}px "${titleFont}", serif`;
            ctx.textAlign = 'left';
            ctx.shadowBlur = 15; ctx.shadowColor = 'rgba(0,0,0,0.8)';
            ctx.fillText(playlistParams.title, playlistParams.x, playlistParams.y - 60);

            // Subtitle (Sad Songs 2026)
            ctx.fillStyle = '#ffffff';
            const subtitleFont = playlistParams.subtitleFont.split(',')[0].replace(/['"]/g, '');
            ctx.font = `bold ${Math.floor(W * 0.05)}px "${subtitleFont}", sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(playlistParams.subtitle, W / 2, H - 100);
        }

        const fontSize = playlistParams.fontSize * (W / 1920);
        const fontFamily = settings.playlistParams.style === 'sad-style' ? playlistParams.subtitleFont : '"Roboto", sans-serif';
        ctx.font = `bold ${fontSize}px ${fontFamily}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';

        const startX = playlistParams.x;
        const startY = playlistParams.y;

        const numCols = isPortrait ? 1 : playlistParams.columns;
        const colWidth = (W - startX * 2) / numCols;
        const rowHeight = fontSize * 1.8;
        const tracksPerCol = Math.ceil(playlist.length / numCols);

        playlist.slice(0, playlistParams.maxTracks).forEach((track, i) => {
            const col = Math.floor(i / tracksPerCol);
            const row = i % tracksPerCol;

            const x = startX + col * colWidth;
            const y = startY + row * rowHeight;

            const isActive = i === currentTrackIndex;

            // Drop shadow for readability
            ctx.shadowBlur = 8;
            ctx.shadowColor = 'black';

            ctx.fillStyle = isActive ? playlistParams.activeColor : playlistParams.color;

            // Draw Index (01., 02.)
            const idxStr = (i + 1).toString().padStart(2, '0') + '. ';
            ctx.fillText(idxStr, x, y);

            // Draw Name
            const idxWidth = ctx.measureText(idxStr).width;
            ctx.fillText(track.name, x + idxWidth, y);

            // Draw small EQ bars if active
            if (isActive && freqData) {
                const nameMetrics = ctx.measureText(track.name);
                const eqX = x + idxWidth + nameMetrics.width + 15;
                const barW = 3 * (W / 1920);
                const barSpacing = 4 * (W / 1920);

                for (let b = 0; b < 4; b++) {
                    const fIdx = Math.floor(b * 10);
                    const val = freqData[fIdx] / 255;
                    const bH = val * fontSize * 0.8;
                    ctx.fillRect(eqX + b * (barW + barSpacing), y + (fontSize / 2) - (bH / 2), barW, bH);
                }
            }
        });

        ctx.restore();
    }

    private renderBottomBarPlaylist(
        ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        W: number,
        H: number,
        settings: AppState,
        freqData: Uint8Array | null
    ) {
        const { playlist, currentTrackIndex, playlistParams } = settings;
        const barHeight = H * 0.35; // Matches the 35vh from Example
        const startY = H - barHeight;
        const scale = playlistParams.gridScale || 1.0;

        ctx.save();

        // 1. Draw Bar Background
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(0, startY, W, barHeight);

        // Border top
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, startY);
        ctx.lineTo(W, startY);
        ctx.stroke();

        // 2. Draw Header (Scaled)
        const headerH = 48 * (W / 1920) * scale;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.fillRect(0, startY, W, headerH);
        ctx.beginPath();
        ctx.moveTo(0, startY + headerH);
        ctx.lineTo(W, startY + headerH);
        ctx.stroke();

        const padding = 24 * (W / 1920);
        ctx.textBaseline = 'middle';

        // Custom Header Label (Was "PLAYLIST") - Scaled
        const labelText = playlistParams.headerLabel || playlistParams.title || "PLAYLIST";
        ctx.fillStyle = 'white';
        const titleFont = playlistParams.titleFont.split(',')[0].replace(/['"]/g, '');
        const titleFontSize = 14 * (W / 1920) * scale;
        ctx.font = `bold ${Math.floor(titleFontSize)}px "${titleFont}", sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText(labelText, padding, startY + headerH / 2);

        // Count Badge - Scaled
        const labelW = ctx.measureText(labelText).width;
        const badgeX = padding + labelW + (12 * (W / 1920));
        const badgeW = 24 * (W / 1920) * scale;
        const badgeH = 20 * (W / 1920) * scale;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        this.roundRect(ctx, badgeX, startY + (headerH - badgeH) / 2, badgeW, badgeH, 4);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.font = `bold ${Math.floor(11 * (W / 1920) * scale)}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(playlist.length.toString(), badgeX + badgeW / 2, startY + headerH / 2);

        // Custom Playing Prefix (Was "PLAYING") - Scaled with length safety
        if (currentTrackIndex > -1) {
            let playingPrefix = playlistParams.playingPrefix || playlistParams.subtitle || "PLAYING";
            if (playingPrefix.length > 20) playingPrefix = playingPrefix.substring(0, 17) + "...";

            ctx.fillStyle = playlistParams.activeColor || '#d600ff'; // Use active color or fallback
            ctx.font = `bold ${Math.floor(11 * (W / 1920) * scale)}px "${titleFont}", sans-serif`;
            ctx.textAlign = 'right';
            ctx.fillText(`${playingPrefix} #${currentTrackIndex + 1}`, W - padding, startY + headerH / 2);
        }

        // 3. Draw Grid (Scaled)
        const gridScale = playlistParams.gridScale || 1.0;
        const resScale = (W / 1920);
        const gridY = startY + headerH + (16 * resScale * gridScale);
        const gridPadding = 16 * resScale * gridScale;
        const numCols = playlistParams.columns || 2;
        const colW = (W - gridPadding * (numCols + 1)) / numCols;
        const itemH = (playlistParams.rowHeight || 36) * resScale * gridScale;
        const gapY = 6 * resScale * gridScale;

        const itemFont = playlistParams.subtitleFont.split(',')[0].replace(/['"]/g, '');
        const fontSize = (playlistParams.fontSize || 14) * resScale * gridScale;

        playlist.slice(0, 20).forEach((track, i) => { // Limit for readability in grid
            const col = i % numCols;
            const row = Math.floor(i / numCols);
            const x = gridPadding + col * (colW + gridPadding);
            const y = gridY + row * (itemH + gapY);

            if (y + itemH > H) return; // Out of bounds

            const isActive = i === currentTrackIndex;

            if (isActive) {
                ctx.fillStyle = 'rgba(192, 38, 211, 0.3)'; // fuchsia-500/30
                this.roundRect(ctx, x, y, colW, itemH, 4);
                ctx.fill();
                ctx.strokeStyle = 'rgba(192, 38, 211, 0.4)';
                ctx.stroke();
            } else {
                ctx.strokeStyle = 'transparent';
            }

            // EQ / Number
            const innerPadding = 8 * scale;
            if (isActive && freqData) {
                const eqX = x + innerPadding;
                for (let b = 0; b < 4; b++) {
                    const fVal = freqData[b * 10] / 255;
                    const bH = (3 + fVal * 10) * scale;
                    ctx.fillStyle = playlistParams.activeColor || '#c084fc'; // Link to activeColor
                    ctx.fillRect(eqX + b * 3 * scale, y + itemH / 2 + (5 * scale) - bH, 2 * scale, bH);
                }
            } else {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
                ctx.font = `${Math.floor(10 * scale)}px monospace`;
                ctx.textAlign = 'left';
                ctx.fillText((i + 1).toString().padStart(2, '0'), x + innerPadding, y + itemH / 2);
            }

            // Track Name
            ctx.fillStyle = 'white';
            ctx.font = `500 ${Math.floor(fontSize)}px "${itemFont}", sans-serif`;
            ctx.textAlign = 'left';
            const textX = x + (30 * scale);
            ctx.fillText(track.name.replace(/\.[^/.]+$/, ""), textX, y + itemH / 2);

            // Duration
            if (track.duration > 0) {
                const durStr = `${Math.floor(track.duration / 60)}:${(Math.floor(track.duration % 60)).toString().padStart(2, '0')}`;
                ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
                ctx.font = `${Math.floor(10 * scale)}px monospace`;
                ctx.textAlign = 'right';
                ctx.fillText(durStr, x + colW - innerPadding, y + itemH / 2);
            }
        });

        ctx.restore();
    }

    private roundRect(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
        if (w < 2 * r) r = w / 2;
        if (h < 2 * r) r = h / 2;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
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
