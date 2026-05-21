import { AppState } from '../../types';
import { RenderContext, VisualizerLayer } from './BaseLayer';

export class LyricLayer implements VisualizerLayer {
    public currentLineMetrics: any = null;

    render(rctx: RenderContext, settings: AppState): void {
        const { ctx, W, H, CX, currentTime, lyrics, isPortrait, isGlitch } = rctx;

        // 1. Render Lyrics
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

            ctx.shadowBlur = 20;
            ctx.shadowColor = 'black';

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

        // 2. Render Custom Text Overlay
        if (settings.textOverlay.text) {
            ctx.save();
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const fontFamily = settings.textOverlay.font.split(',')[0].replace(/['"]/g, '');
            ctx.font = `bold ${settings.textOverlay.size}px "${fontFamily}"`;
            ctx.fillStyle = settings.textOverlay.color;
            ctx.shadowBlur = 15;
            ctx.shadowColor = 'black';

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
    }
}
