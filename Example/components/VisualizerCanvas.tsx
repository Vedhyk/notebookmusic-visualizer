import React, { useRef, useEffect } from 'react';
import { AppState, LyricLine } from '../types';
import { FORMATS } from '../constants';

interface VisualizerProps {
    settings: AppState;
    analyser: AnalyserNode | null;
    audioCtx: AudioContext | null;
    lyrics: LyricLine[];
    isPlaying: boolean;
    bgImage: HTMLImageElement | HTMLVideoElement | null;
    logoImage: HTMLImageElement | null;
    currentTime: number;
    duration: number;
    onCanvasRef: (canvas: HTMLCanvasElement) => void;
    getAudioTime?: () => number;
}

class Particle {
    x: number; y: number; angle: number; speed: number; size: number; color: string; life: number; decay: number;
    history: {x: number, y: number}[];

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
        this.history.push({x: this.x, y: this.y});
        if(this.history.length > 5) this.history.shift();
        
        this.x += Math.cos(this.angle) * this.speed;
        this.y += Math.sin(this.angle) * this.speed;
        this.life -= this.decay;
        this.speed *= 0.96; 
    }
    draw(ctx: CanvasRenderingContext2D) {
        ctx.globalAlpha = this.life;
        if (this.history.length > 1) {
            ctx.beginPath();
            ctx.moveTo(this.history[0].x, this.history[0].y);
            for(let i=1; i<this.history.length; i++) {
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

class SnowParticle {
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
    draw(ctx: CanvasRenderingContext2D, size: number, color: string, pulse: number, beatBoost: number) {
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

export const VisualizerCanvas: React.FC<VisualizerProps> = ({
    settings, analyser, lyrics, isPlaying, bgImage, logoImage, currentTime, duration, onCanvasRef, getAudioTime
}) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const reqRef = useRef<number>(0);
    const particlesRef = useRef<Particle[]>([]);
    const snowRef = useRef<SnowParticle[]>([]);
    const rotationRef = useRef(0);
    const logoSpinRef = useRef(0);
    const logoBounceRef = useRef(0);
    const beatDetectedRef = useRef(false);
    const borderPulseRef = useRef(0);
    
    const barsGradientCacheRef = useRef<{
        grad: CanvasGradient, 
        params: { r: number, h: number, colors: string[] }
    } | null>(null);
    
    const dataArrayRef = useRef<Uint8Array | null>(null);

    const settingsRef = useRef(settings);
    const lyricsRef = useRef(lyrics);
    const currentTimeRef = useRef(currentTime);
    const durationRef = useRef(duration);
    const getAudioTimeRef = useRef(getAudioTime);
    const isPlayingRef = useRef(isPlaying);

    useEffect(() => {
        settingsRef.current = settings;
        lyricsRef.current = lyrics;
        currentTimeRef.current = currentTime;
        durationRef.current = duration;
        getAudioTimeRef.current = getAudioTime;
        isPlayingRef.current = isPlaying;
    }, [settings, lyrics, currentTime, duration, getAudioTime, isPlaying]);

    useEffect(() => {
        if (canvasRef.current) {
            const fmt = FORMATS[settings.currentFormat];
            const scale = settings.videoSettings?.resolutionScale || 1.0;
            canvasRef.current.width = fmt.w * scale;
            canvasRef.current.height = fmt.h * scale;
            onCanvasRef(canvasRef.current);
        }
    }, [settings.currentFormat, settings.videoSettings?.resolutionScale, onCanvasRef]);

    useEffect(() => {
        if (canvasRef.current) {
             const fmt = FORMATS[settings.currentFormat];
             const scale = settings.videoSettings?.resolutionScale || 1.0;
             const w = fmt.w * scale;
             const h = fmt.h * scale;
             snowRef.current = Array.from({ length: settings.layers.snow.count }, () => new SnowParticle(w, h));
        }
    }, [settings.layers.snow.count, settings.currentFormat, settings.videoSettings?.resolutionScale]);

    useEffect(() => {
        const render = () => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            const settingsVal = settingsRef.current;
            const dur = durationRef.current;
            const lyr = lyricsRef.current;
            
            let currentT = currentTimeRef.current;
            if (getAudioTimeRef.current) {
                 const t = getAudioTimeRef.current();
                 if (Math.abs(t - currentT) < 1.0 || isPlayingRef.current) {
                     currentT = t;
                 }
            }

            const W = canvas.width;
            const H = canvas.height;
            const CX = W / 2;
            const CY = H / 2;
            const isPortrait = H > W;
            
            let bassAverage = 0;
            let average = 0;
            
            if (analyser) {
                 if (!dataArrayRef.current || dataArrayRef.current.length !== analyser.frequencyBinCount) {
                    dataArrayRef.current = new Uint8Array(analyser.frequencyBinCount);
                 }
                 analyser.getByteFrequencyData(dataArrayRef.current);
                 
                 let bassSum = 0;
                 let bassCount = Math.floor(dataArrayRef.current.length * 0.05);
                 for(let i=0; i<bassCount; i++) bassSum += dataArrayRef.current[i];
                 bassAverage = bassSum / bassCount;
                 
                 if (settingsVal.vizSettings.bassBoost > 0) {
                     bassAverage = Math.min(255, bassAverage * (1 + settingsVal.vizSettings.bassBoost / 10));
                 }
                 
                 let sum = 0;
                 for(let i=0; i<dataArrayRef.current.length/4; i++) sum += dataArrayRef.current[i];
                 average = sum / (dataArrayRef.current.length/4);
            }

            if (analyser) analyser.smoothingTimeConstant = settingsVal.vizSettings.smoothing;

            const intensity = settingsVal.vizSettings.intensity;
            const bassPunch = Math.pow(bassAverage / 255, 3) * intensity;
            
            borderPulseRef.current *= 0.9;
            if (borderPulseRef.current < 0.01) borderPulseRef.current = 0;

            if (bassAverage > 160 && !beatDetectedRef.current) {
                beatDetectedRef.current = true;
                borderPulseRef.current = 1.0;
                const beatSync = settingsVal.layers.snow.beatSync || 1; 
                const particleCount = 10 + Math.floor((bassAverage - 140) * 0.3 * beatSync); 
                const speed = (bassAverage / 12) * (0.8 + beatSync * 0.4);

                for (let k = 0; k < particleCount; k++) {
                    const hue = (bassAverage * 1.5 + Math.random() * 60) % 360; 
                    const pColor = `hsl(${hue}, 100%, 60%)`;
                    particlesRef.current.push(new Particle(CX, CY, speed, pColor));
                }
            } else if (bassAverage < 140) {
                beatDetectedRef.current = false;
            }

            rotationRef.current += settingsVal.layers.orbit.speed + (average / 50000);
            
            if (settingsVal.logoParams.animationMode === 'spin') {
                 logoSpinRef.current += settingsVal.logoParams.spin;
            } else if (settingsVal.logoParams.animationMode === 'bounce') {
                 logoBounceRef.current = Math.sin(Date.now() / 200) * 20 * (1 + bassPunch);
                 logoSpinRef.current = 0;
            } else {
                logoSpinRef.current = 0;
                logoBounceRef.current = 0;
            }
            
            const bgPulseScale = 1 + (bassPunch * settingsVal.bgParams.pulse * 2.0);
            const logoPulseScale = 1 + (bassPunch * settingsVal.logoParams.pulse * 1.5);
            const orbitBeatSync = settingsVal.layers.orbit.beatSync ?? 0.2;
            const ringBasePulse = 1 + (bassPunch * orbitBeatSync * intensity);
            
            let shakeX = 0, shakeY = 0;
            if (settingsVal.bgParams.shake && bassAverage > 180) {
                shakeX = (Math.random() - 0.5) * 20 * intensity * bassPunch;
                shakeY = (Math.random() - 0.5) * 20 * intensity * bassPunch;
            }
            
            const isGlitch = settingsVal.vizSettings.glitch && (Math.random() < settingsVal.vizSettings.glitchRate);
            let glitchOffsetX = 0;
            let glitchOffsetY = 0;
            
            if (isGlitch) {
                const str = settingsVal.vizSettings.glitchStrength * 50;
                shakeX += (Math.random() * str - (str/2));
                shakeY += (Math.random() * str - (str/2));
                glitchOffsetX = (Math.random() * str - (str/2));
                glitchOffsetY = (Math.random() * str - (str/2));
            }

            ctx.clearRect(0, 0, W, H);
            ctx.save();
            ctx.translate(shakeX, shakeY);
            
            ctx.shadowBlur = 0;

            if (settingsVal.bgParams.type === 'image' && bgImage) {
                let bgW = 0, bgH = 0;
                if ((bgImage as any).tagName === 'VIDEO') {
                    bgW = (bgImage as HTMLVideoElement).videoWidth;
                    bgH = (bgImage as HTMLVideoElement).videoHeight;
                } else {
                    bgW = (bgImage as HTMLImageElement).width;
                    bgH = (bgImage as HTMLImageElement).height;
                }

                if (bgW > 0 && bgH > 0) {
                    const scale = Math.max(W / bgW, H / bgH) * settingsVal.bgParams.scale;
                    const dw = bgW * scale;
                    const dh = bgH * scale;
                    const dx = (W - dw) / 2 + settingsVal.bgParams.x;
                    const dy = (H - dh) / 2 + settingsVal.bgParams.y;

                    ctx.save();
                    ctx.globalAlpha = settingsVal.bgParams.opacity;
                    ctx.translate(W/2, H/2);
                    ctx.scale(bgPulseScale, bgPulseScale);
                    ctx.translate(-W/2, -H/2);
                    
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
                if (settingsVal.bgParams.type === 'solid') {
                    ctx.fillStyle = settingsVal.bgParams.color1;
                    ctx.fillRect(0, 0, W, H);
                } else if (settingsVal.bgParams.type === 'gradient') {
                    const grad = ctx.createLinearGradient(0, 0, 0, H);
                    grad.addColorStop(0, settingsVal.bgParams.color1);
                    grad.addColorStop(1, settingsVal.bgParams.color2);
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

            if (settingsVal.vizSettings.vignette > 0) {
                const vGrad = ctx.createRadialGradient(CX, CY, H * 0.3, CX, CY, Math.max(W, H) * 0.8);
                vGrad.addColorStop(0, 'rgba(0,0,0,0)');
                vGrad.addColorStop(1, `rgba(0,0,0,${settingsVal.vizSettings.vignette})`);
                ctx.fillStyle = vGrad;
                ctx.fillRect(0, 0, W, H);
            }
            
             if (settingsVal.bgParams.flash > 0) {
                const flashThreshold = 180;
                if (bassAverage > flashThreshold) {
                    const relBass = (bassAverage - flashThreshold) / (255 - flashThreshold);
                    const flashOpacity = Math.min(0.8, Math.pow(relBass, 3) * settingsVal.bgParams.flash * 2.5);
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
                for(let i=0; i<3; i++) {
                     ctx.fillStyle = i%2===0 ? 'rgba(255,0,0,0.15)' : 'rgba(0,255,255,0.15)';
                     const stripH = Math.random() * H * 0.05;
                     const stripY = Math.random() * H;
                     ctx.fillRect(0, stripY, W, stripH);
                }
                ctx.restore();
            }

            if (settingsVal.layers.snow.active) {
                const beatSync = settingsVal.layers.snow.beatSync;
                const beatBoost = bassPunch * beatSync;
                const sizePulse = 1 + (bassPunch * beatSync * 0.6);
                const colorMode = settingsVal.layers.snow.colorMode || 'single';
                const baseColor = settingsVal.layers.snow.color;

                for (const p of snowRef.current) {
                    p.update(W, H, beatBoost, settingsVal.layers.snow.speed, beatSync);

                    let particleColor = baseColor;
                    if (colorMode === 'rainbow') {
                        particleColor = `hsl(${p.hue}, 80%, 60%)`;
                    } else if (colorMode === 'spectrum' && dataArrayRef.current) {
                        const effectiveBins = Math.floor(dataArrayRef.current.length * 0.7);
                        const binIndex = Math.floor((p.x / W) * effectiveBins);
                        const amplitude = dataArrayRef.current[binIndex] || 0;
                        const hue = 260 - (amplitude / 255) * 260; 
                        particleColor = `hsl(${hue}, 90%, 60%)`;
                    }
                    p.draw(ctx, settingsVal.layers.snow.size, particleColor, sizePulse, beatBoost);
                }
            }

            ctx.globalCompositeOperation = 'lighter';
            for (let i = particlesRef.current.length - 1; i >= 0; i--) {
                const p = particlesRef.current[i];
                p.update();
                p.draw(ctx);
                if (p.life <= 0) particlesRef.current.splice(i, 1);
            }
            ctx.globalCompositeOperation = 'source-over';

            const staticRadius = (isPortrait ? W * 0.25 : H * 0.22);
            const dynamicRadius = staticRadius * intensity * settingsVal.vizSettings.globalScale * ringBasePulse;

            ctx.save();
            ctx.translate(CX, CY);

            if (dataArrayRef.current) {
                if (settingsVal.layers.orbit.active) {
                    const orbitSensitivity = settingsVal.layers.orbit.sensitivity ?? 1.0;
                    const shouldUseShadow = settingsVal.vizSettings.glow > 0.1;
                    const isSpiral = settingsVal.layers.orbit.style === 'spiral';

                    const drawOrbit = (offsetX: number, colorOverride?: string) => {
                         if (shouldUseShadow) {
                             const blur = 20 * intensity * settingsVal.vizSettings.glow;
                             ctx.shadowBlur = Math.min(blur, 20);
                             ctx.shadowColor = colorOverride || '#d600ff';
                         } else {
                             ctx.shadowBlur = 0;
                         }

                         ctx.globalCompositeOperation = 'lighter';
                         ctx.lineCap = 'round';
                         
                         const count1 = settingsVal.layers.orbit.count;
                         const dynamicWidth = settingsVal.layers.orbit.dotSize * (1 + bassPunch * (0.5 + orbitBeatSync));
                         
                         ctx.save();
                         ctx.translate(offsetX, 0);
                         
                         // Apply basic rotation. For spiral, we might want extra rotation?
                         ctx.rotate(rotationRef.current);
                         
                         ctx.strokeStyle = colorOverride || '#d600ff';
                         ctx.lineWidth = dynamicWidth;
                         ctx.beginPath();
                         
                         // Spiral/Ring Logic
                         // Spiral wraps multiple times or increases radius
                         const totalAngle = isSpiral ? Math.PI * 8 : Math.PI * 2;
                         
                         for(let i=0; i<count1; i++) {
                             const angle = (i/count1) * totalAngle;
                             
                             // Radius modifier
                             const spiralOffset = isSpiral ? (i * 2 * settingsVal.vizSettings.globalScale) : 0;
                             
                             const boost = (dataArrayRef.current![i*2] / 255) * 100 * intensity * settingsVal.layers.orbit.length * orbitSensitivity;
                             
                             // Start Point (Circle radius)
                             const rStart = dynamicRadius + spiralOffset;
                             
                             // End Point (Circle radius + audio boost + dot size)
                             const rEnd = rStart + boost + (settingsVal.layers.orbit.dotSize * 2);
                             
                             ctx.moveTo(Math.cos(angle)*rStart, Math.sin(angle)*rStart);
                             ctx.lineTo(Math.cos(angle)*rEnd, Math.sin(angle)*rEnd);
                         }
                         ctx.stroke();
                         ctx.restore();
                    }

                    drawOrbit(0);
                    if (isGlitch) {
                         drawOrbit(-glitchOffsetX, '#00ffff');
                         drawOrbit(glitchOffsetX, '#ff00ff');
                    }
                    
                    const count2 = Math.floor(settingsVal.layers.orbit.count * 1.5);
                    ctx.strokeStyle = '#00e5ff';
                    ctx.save();
                    ctx.rotate(-rotationRef.current * 1.5);
                    
                    const width2 = (settingsVal.layers.orbit.color2Width || 2);
                    ctx.lineWidth = width2 * (1 + bassPunch * (0.5 + orbitBeatSync));

                    ctx.beginPath();
                    const totalAngle2 = isSpiral ? Math.PI * 8 : Math.PI * 2;

                    for(let i=0; i<count2; i++) {
                         const angle = (i/count2) * totalAngle2;
                         const boost = (dataArrayRef.current[i+100] / 255) * 100 * intensity * (settingsVal.layers.orbit.color2Length || 1.0) * orbitSensitivity;
                         
                         const spacing = settingsVal.layers.orbit.spacing || 1.2;
                         const spiralOffset = isSpiral ? (i * 2.5 * settingsVal.vizSettings.globalScale) : 0;
                         
                         const rStart = (dynamicRadius * spacing) + spiralOffset;
                         const rEnd = rStart + boost + (width2 * 2);
                         
                         ctx.moveTo(Math.cos(angle)*rStart, Math.sin(angle)*rStart);
                         ctx.lineTo(Math.cos(angle)*rEnd, Math.sin(angle)*rEnd);
                    }
                    ctx.stroke();
                    ctx.restore();
                    ctx.globalCompositeOperation = 'source-over';
                    ctx.shadowBlur = 0; 
                }

                if (settingsVal.layers.bars.active) {
                    const barScale = settingsVal.layers.bars.scale;
                    const barType = settingsVal.layers.bars.type;
                    const beatSync = settingsVal.layers.bars.beatSync || 1.0;
                    
                    const gradR = Math.round(staticRadius); 
                    const gradH = Math.round(H * 0.4);
                    const gradColors = settingsVal.layers.bars.colors;
                    
                    let barGrad = barsGradientCacheRef.current?.grad;
                    const prevParams = barsGradientCacheRef.current?.params;

                    if (!barGrad || !prevParams || 
                        prevParams.r !== gradR || 
                        prevParams.h !== gradH || 
                        prevParams.colors !== gradColors) {
                            
                        barGrad = ctx.createLinearGradient(0, gradR, 0, -gradH);
                        barGrad.addColorStop(0, gradColors[0]);
                        barGrad.addColorStop(0.5, gradColors[1]);
                        barGrad.addColorStop(1, gradColors[2]);
                        
                        barsGradientCacheRef.current = {
                            grad: barGrad,
                            params: { r: gradR, h: gradH, colors: gradColors }
                        };
                    }
                    
                    ctx.fillStyle = barGrad;
                    if (settingsVal.vizSettings.glow > 0.1) {
                         ctx.shadowBlur = Math.min(15 * intensity * settingsVal.vizSettings.glow, 20);
                         ctx.shadowColor = '#d600ff';
                    } else {
                         ctx.shadowBlur = 0;
                    }

                    ctx.globalCompositeOperation = 'lighter';
                    
                    ctx.save();
                    ctx.translate(settingsVal.layers.bars.panX, settingsVal.layers.bars.panY);
                    
                    if (barType === 'circle') {
                        const barCount = 64;
                         for(let i=0; i<barCount; i++) {
                            let val = dataArrayRef.current![i] / 255;
                            val = val * (1 + (bassPunch * beatSync));
                            
                            const h = val * (H*0.2) * intensity * barScale;
                            const angle = (i / barCount) * Math.PI * 2;
                            ctx.save();
                            ctx.rotate(angle + rotationRef.current);
                            ctx.translate(0, dynamicRadius + 20);
                            ctx.fillRect(-2, 0, 4, h);
                            ctx.restore();
                        }
                    } else if (barType === 'linear') {
                         const barW = (W / 64);
                         const startX = -(W/2);
                         for(let i=0; i<64; i++) {
                             let val = dataArrayRef.current![i] / 255;
                             val = val * (1 + (bassPunch * beatSync));
                             const h = val * (H*0.4) * intensity * barScale;
                             ctx.fillRect(startX + (i*barW), H/2 - settingsVal.logoParams.y, barW-2, -h);
                         }
                    } else {
                        const barW = (W / 64) * 0.8 * settingsVal.vizSettings.globalScale * barScale;
                        for(let i=0; i<32; i++) {
                            let val = dataArrayRef.current![i*2] / 255;
                            val = val * (1 + (bassPunch * beatSync));
                            const h = val * (H*0.5) * intensity * barScale;
                            ctx.fillRect(i*(barW+4)+10, dynamicRadius*0.5, barW, -h);
                            ctx.fillRect(-(i*(barW+4))-10-barW, dynamicRadius*0.5, barW, -h);
                        }
                    }
                    
                    ctx.restore();
                    ctx.globalCompositeOperation = 'source-over';
                    ctx.shadowBlur = 0;
                }
                
                if (settingsVal.layers.wave.active) {
                    ctx.lineWidth = 4 * intensity;
                    if (settingsVal.vizSettings.glow > 0.1) {
                         ctx.shadowBlur = Math.min(20 * settingsVal.vizSettings.glow, 20);
                         ctx.shadowColor = settingsVal.layers.wave.color;
                    }
                    ctx.strokeStyle = settingsVal.layers.wave.color;
                    ctx.beginPath();
                    const sliceWidth = (W * 0.9) / dataArrayRef.current.length;
                    let x = -(W * 0.45);
                    for(let i=0; i<dataArrayRef.current.length; i++) {
                        const v = dataArrayRef.current![i] / 128.0;
                        const y = (v * 0.5) * (H * 0.3) * (i%2===0?1:-1);
                        if (i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
                        x += sliceWidth;
                    }
                    ctx.stroke();
                    ctx.shadowBlur = 0;
                }
            }

            const logoOutlineR = staticRadius * 0.9 * settingsVal.logoParams.scale;
            
            if (settingsVal.progressParams.type === 'ring' && dur > 0) {
                const progress = currentT / dur;
                const endAngle = (Math.PI * 2 * progress) - (Math.PI / 2);
                
                ctx.save();
                ctx.scale(logoPulseScale, logoPulseScale);
                ctx.beginPath();
                ctx.arc(0, 0, logoOutlineR * settingsVal.progressParams.scale + 10, -Math.PI/2, endAngle);
                ctx.strokeStyle = settingsVal.progressParams.color;
                ctx.lineWidth = settingsVal.progressParams.thickness;
                
                if (settingsVal.vizSettings.glow > 0.1) {
                    ctx.shadowBlur = Math.min(10 * settingsVal.vizSettings.glow, 15);
                    ctx.shadowColor = settingsVal.progressParams.color;
                }
                
                ctx.stroke();
                ctx.restore();
                ctx.shadowBlur = 0;
            }

            const drawLogo = (offsetX: number, offsetY: number) => {
                ctx.save();
                ctx.translate(offsetX, offsetY + logoBounceRef.current);
                ctx.scale(logoPulseScale, logoPulseScale);
                
                if (settingsVal.logoParams.bgOpacity > 0) {
                     ctx.save();
                     if (settingsVal.vizSettings.glow > 0) {
                         ctx.shadowBlur = Math.min(40 * settingsVal.vizSettings.glow, 30);
                         ctx.shadowColor = settingsVal.logoParams.borderColor || '#ffffff';
                     }
                     
                     ctx.globalAlpha = settingsVal.logoParams.bgOpacity;
                     ctx.fillStyle = settingsVal.logoParams.bgColor;
                     ctx.beginPath(); 
                     ctx.arc(0, 0, logoOutlineR, 0, Math.PI * 2); 
                     ctx.fill();
                     ctx.restore();
                }

                ctx.save();
                ctx.beginPath(); ctx.arc(0, 0, logoOutlineR, 0, Math.PI * 2); ctx.clip();
                
                if (logoImage) {
                    const lScale = logoOutlineR * 2.2;
                    const finalImgSize = lScale * settingsVal.logoParams.zoom;
                    ctx.save();
                    ctx.translate(settingsVal.logoParams.x, settingsVal.logoParams.y);
                    ctx.rotate(logoSpinRef.current);
                    
                    if (settingsVal.logoParams.bgOpacity === 0 && settingsVal.vizSettings.glow > 0) {
                         ctx.shadowBlur = Math.min(30 * settingsVal.vizSettings.glow, 20);
                         ctx.shadowColor = settingsVal.logoParams.borderColor || '#ffffff';
                    }

                    ctx.drawImage(logoImage, -finalImgSize/2, -finalImgSize/2, finalImgSize, finalImgSize);
                    ctx.restore();
                } else {
                     ctx.fillStyle = '#fff';
                     ctx.font = `bold ${logoOutlineR * 0.5}px Arial`;
                     ctx.textAlign = 'center';
                     ctx.textBaseline = 'middle';
                     if (settingsVal.logoParams.bgOpacity === 0) {
                        ctx.shadowBlur = Math.min(10 * settingsVal.vizSettings.glow, 15);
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

            if (settingsVal.logoParams.borderWidth > 0) {
                 ctx.save();
                 ctx.translate(0, logoBounceRef.current);
                 ctx.scale(logoPulseScale, logoPulseScale);
                 
                 let bw = settingsVal.logoParams.borderWidth;
                 let bc = settingsVal.logoParams.borderColor;
                 let r = logoOutlineR;
                 
                 if (settingsVal.vizSettings.glow > 0.1) {
                    ctx.shadowBlur = Math.min(10 * settingsVal.vizSettings.glow, 15);
                    ctx.shadowColor = bc;
                 }

                 if (settingsVal.logoParams.borderMode === 'beat') {
                     bw = bw * (1 + borderPulseRef.current * 2.0);
                     r = r + (borderPulseRef.current * 50 * settingsVal.vizSettings.globalScale);
                     if (borderPulseRef.current > 0.3) {
                         bc = '#ffffff';
                         ctx.shadowBlur = Math.min(20 * borderPulseRef.current, 20);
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

            const currentLineIndex = lyr.findIndex((l, i) => currentT >= l.time && (!lyr[i+1] || currentT < lyr[i+1].time));
            const currentLine = lyr[currentLineIndex];

            if (currentLine) {
                ctx.save();
                ctx.textAlign = 'left'; 
                ctx.textBaseline = 'middle';
                const fontSize = (isPortrait ? W : H) * 0.06 * settingsVal.lyricParams.size;
                const lyY = (isPortrait ? H * 0.8 : H * 0.85) + settingsVal.lyricParams.y;
                
                const fontFamily = settingsVal.lyricParams.font.split(',')[0].replace(/['"]/g, '');
                const weight = settingsVal.lyricParams.boldness || 700;
                ctx.font = `${weight} ${fontSize}px "${fontFamily}"`;
                
                ctx.shadowBlur = 20; ctx.shadowColor = 'black';
                
                const renderText = (text: string, x: number, y: number, color: string) => {
                    if (settingsVal.lyricParams.outlineWidth > 0) {
                        ctx.lineWidth = settingsVal.lyricParams.outlineWidth;
                        ctx.strokeStyle = settingsVal.lyricParams.outlineColor;
                        ctx.strokeText(text, x, y);
                    }
                    ctx.fillStyle = color;
                    ctx.fillText(text, x, y);
                };
                
                const isKaraokeMode = (settingsVal.lyricParams.displayMode === 'karaoke' || !settingsVal.lyricParams.displayMode) && currentLine.words && currentLine.words.length > 0;

                if (isKaraokeMode) {
                    let totalWidth = 0;
                    const wordWidths: number[] = [];
                    const spaceWidth = ctx.measureText(" ").width;
                    
                    currentLine.words!.forEach(w => {
                        const wWidth = ctx.measureText(w.text).width;
                        wordWidths.push(wWidth);
                        totalWidth += wWidth + spaceWidth;
                    });
                    totalWidth -= spaceWidth;
                    
                    let currentX = CX - (totalWidth / 2);
                    
                    currentLine.words!.forEach((w, i) => {
                        let nextEventTime = 0;
                        const nextW = currentLine.words![i+1];
                        if (nextW) {
                            nextEventTime = nextW.time;
                        } else {
                            const nextLine = lyr[currentLineIndex + 1];
                            if (nextLine && nextLine.time > w.time) {
                                nextEventTime = nextLine.time;
                            } else {
                                nextEventTime = w.time + 3.0;
                            }
                        }

                        const textLen = w.text.trim().replace(/[^a-zA-Z0-9]/g, '').length || 1;
                        const projectedDuration = 0.2 + (textLen * 0.12);
                        const gap = Math.max(0, nextEventTime - w.time);
                        let duration = gap;
                        if (gap > projectedDuration + 1.0) {
                            duration = projectedDuration;
                        }
                        if (duration < 0.15) duration = 0.15;
                        const endTime = w.time + duration;
                        
                        if (currentT < w.time) {
                             ctx.save();
                             ctx.shadowBlur = 0;
                             if (settingsVal.lyricParams.outlineWidth > 0) {
                                ctx.lineWidth = settingsVal.lyricParams.outlineWidth;
                                ctx.strokeStyle = settingsVal.lyricParams.outlineColor;
                                ctx.strokeText(w.text, currentX, lyY);
                             }
                             ctx.globalAlpha = 0.3;
                             ctx.fillStyle = settingsVal.lyricParams.color;
                             ctx.fillText(w.text, currentX, lyY);
                             ctx.restore();
                        } else if (currentT >= endTime) {
                             ctx.shadowColor = 'black';
                             ctx.shadowBlur = 20;
                             renderText(w.text, currentX, lyY, settingsVal.lyricParams.color);
                        } else {
                             const progress = Math.max(0, Math.min(1, (currentT - w.time) / duration));
                             
                             ctx.save();
                             ctx.shadowBlur = 0;
                             if (settingsVal.lyricParams.outlineWidth > 0) {
                                ctx.lineWidth = settingsVal.lyricParams.outlineWidth;
                                ctx.strokeStyle = settingsVal.lyricParams.outlineColor;
                                ctx.strokeText(w.text, currentX, lyY);
                             }
                             ctx.globalAlpha = 0.3;
                             ctx.fillStyle = settingsVal.lyricParams.color;
                             ctx.fillText(w.text, currentX, lyY);
                             ctx.restore();
                             
                             ctx.save();
                             ctx.beginPath();
                             const wWidth = wordWidths[i];
                             ctx.rect(currentX, lyY - fontSize, wWidth * progress, fontSize * 2);
                             ctx.clip();
                             
                             ctx.shadowColor = settingsVal.lyricParams.color;
                             ctx.shadowBlur = 30;
                             
                             if (settingsVal.lyricParams.outlineWidth > 0) {
                                ctx.lineWidth = settingsVal.lyricParams.outlineWidth;
                                ctx.strokeStyle = settingsVal.lyricParams.outlineColor;
                                ctx.strokeText(w.text, currentX, lyY);
                             }
                             ctx.fillStyle = settingsVal.lyricParams.color;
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
                    renderText(currentLine.text, CX, lyY, settingsVal.lyricParams.color);
                }
                ctx.restore();
            }

            if (settingsVal.textOverlay.text) {
                ctx.save();
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                const fontFamily = settingsVal.textOverlay.font.split(',')[0].replace(/['"]/g, '');
                ctx.font = `bold ${settingsVal.textOverlay.size}px "${fontFamily}"`;
                ctx.fillStyle = settingsVal.textOverlay.color;
                ctx.shadowBlur = 15; ctx.shadowColor = 'black';
                
                let offsetX = 0;
                let opacity = 1.0;
                let textToDraw = settingsVal.textOverlay.text;
                const speed = settingsVal.textOverlay.animationSpeed || 1;
                
                if (settingsVal.textOverlay.animation === 'fade') {
                     opacity = 0.6 + 0.4 * Math.sin(currentT * speed * 2); 
                } else if (settingsVal.textOverlay.animation === 'slide') {
                     offsetX = Math.sin(currentT * speed) * 100;
                } else if (settingsVal.textOverlay.animation === 'typewriter') {
                     const chars = settingsVal.textOverlay.text.length;
                     const cps = speed * 10;
                     const totalTime = chars / cps + 2; 
                     const loopTime = currentT % totalTime;
                     const visible = Math.min(chars, Math.floor(loopTime * cps));
                     textToDraw = settingsVal.textOverlay.text.substring(0, visible);
                }

                ctx.globalAlpha = opacity;
                ctx.translate(CX + settingsVal.textOverlay.x + offsetX, settingsVal.textOverlay.y);
                ctx.fillText(textToDraw, 0, 0);
                ctx.restore();
            }

            if (settingsVal.progressParams.type === 'bar' && dur > 0) {
                const progress = currentT / dur;
                const hBar = settingsVal.progressParams.thickness;
                const isTop = settingsVal.progressParams.location === 'top';
                const yPos = isTop ? 0 : H - hBar;
                
                ctx.fillStyle = settingsVal.progressParams.color;
                ctx.shadowBlur = 10; ctx.shadowColor = settingsVal.progressParams.color;
                ctx.fillRect(0, yPos, W * progress, hBar);
                ctx.shadowBlur = 0;
            }

            reqRef.current = requestAnimationFrame(render);
        };

        reqRef.current = requestAnimationFrame(render);
        return () => cancelAnimationFrame(reqRef.current);
    }, [analyser, bgImage, logoImage]);

    return <canvas ref={canvasRef} className="block w-full h-full object-contain bg-black shadow-2xl shadow-black" />;
}