import { AppState } from '../../types';
import { RenderContext, VisualizerLayer } from './BaseLayer';

export class PlaylistLayer implements VisualizerLayer {
    render(rctx: RenderContext, settings: AppState): void {
        const { ctx, W, H, frequencyData } = rctx;
        const { playlist, playlistParams } = settings;
        
        if (!playlistParams || !playlistParams.showOnCanvas || playlist.length === 0) return;

        if (playlistParams.style === 'bottom-bar') {
            this.renderBottomBarPlaylist(ctx, W, H, settings, frequencyData);
            return;
        }

        ctx.save();
        ctx.globalAlpha = playlistParams.opacity;

        const isPortrait = H > W;

        // "Sad Style" Specific Headers
        if (playlistParams.style === 'sad-style') {
            // Main Title
            ctx.fillStyle = '#ffd700'; // Gold
            const titleFont = playlistParams.titleFont.split(',')[0].replace(/['"]/g, '');
            ctx.font = `italic bold ${Math.floor(W * 0.035)}px "${titleFont}", serif`;
            ctx.textAlign = 'left';
            ctx.shadowBlur = 15;
            ctx.shadowColor = 'rgba(0,0,0,0.8)';
            ctx.fillText(playlistParams.title, playlistParams.x, playlistParams.y - 60);

            // Subtitle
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

            const isActive = i === settings.currentTrackIndex;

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
            if (isActive && frequencyData) {
                const nameMetrics = ctx.measureText(track.name);
                const eqX = x + idxWidth + nameMetrics.width + 15;
                const barW = 3 * (W / 1920);
                const barSpacing = 4 * (W / 1920);

                for (let b = 0; b < 4; b++) {
                    const fIdx = Math.floor(b * 10);
                    const val = frequencyData[fIdx] / 255;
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
        const barHeight = H * 0.35;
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

        // 2. Draw Header
        const headerH = 48 * (W / 1920) * scale;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.fillRect(0, startY, W, headerH);
        ctx.beginPath();
        ctx.moveTo(0, startY + headerH);
        ctx.lineTo(W, startY + headerH);
        ctx.stroke();

        const padding = 24 * (W / 1920);
        ctx.textBaseline = 'middle';

        // Custom Header Label
        const labelText = playlistParams.headerLabel || playlistParams.title || "PLAYLIST";
        ctx.fillStyle = 'white';
        const titleFont = playlistParams.titleFont.split(',')[0].replace(/['"]/g, '');
        const titleFontSize = 14 * (W / 1920) * scale;
        ctx.font = `bold ${Math.floor(titleFontSize)}px "${titleFont}", sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText(labelText, padding, startY + headerH / 2);

        // Count Badge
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

        // Custom Playing Prefix
        if (currentTrackIndex > -1) {
            let playingPrefix = playlistParams.playingPrefix || playlistParams.subtitle || "PLAYING";
            if (playingPrefix.length > 20) playingPrefix = playingPrefix.substring(0, 17) + "...";

            ctx.fillStyle = playlistParams.activeColor || '#d600ff';
            ctx.font = `bold ${Math.floor(11 * (W / 1920) * scale)}px "${titleFont}", sans-serif`;
            ctx.textAlign = 'right';
            ctx.fillText(`${playingPrefix} #${currentTrackIndex + 1}`, W - padding, startY + headerH / 2);
        }

        // 3. Draw Grid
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

        playlist.slice(0, 20).forEach((track, i) => {
            const col = i % numCols;
            const row = Math.floor(i / numCols);
            const x = gridPadding + col * (colW + gridPadding);
            const y = gridY + row * (itemH + gapY);

            if (y + itemH > H) return;

            const isActive = i === currentTrackIndex;

            if (isActive) {
                ctx.fillStyle = 'rgba(192, 38, 211, 0.3)';
                this.roundRect(ctx, x, y, colW, itemH, 4);
                ctx.fill();
                ctx.strokeStyle = 'rgba(192, 38, 211, 0.4)';
                ctx.stroke();
            }

            // EQ / Number
            const innerPadding = 8 * scale;
            if (isActive && freqData) {
                const eqX = x + innerPadding;
                for (let b = 0; b < 4; b++) {
                    const fVal = freqData[b * 10] / 255;
                    const bH = (3 + fVal * 10) * scale;
                    ctx.fillStyle = playlistParams.activeColor || '#c084fc';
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
}
