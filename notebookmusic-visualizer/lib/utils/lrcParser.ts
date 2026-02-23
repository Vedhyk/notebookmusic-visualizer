import { LyricLine, LyricWord } from '../../types';

export const parseLrc = (text: string): LyricLine[] => {
    text = text.replace(/^\uFEFF/, '');
    const lines = text.split(/\r?\n/);
    const parsed: LyricLine[] = [];

    lines.forEach(line => {
        const trimmed = line.trim();
        if (!trimmed) return;
        const lineTimeRegex = /\[\s*(\d+)\s*:\s*(\d+)(?:\s*[\.:,]\s*(\d+))?\s*\]/;
        const lineMatch = lineTimeRegex.exec(trimmed);

        if (lineMatch) {
            const min = parseInt(lineMatch[1]);
            const sec = parseInt(lineMatch[2]);
            const ms = parseFloat('0.' + (lineMatch[3] || '0'));
            const startTime = min * 60 + sec + ms;

            let cleanLine = trimmed.slice(lineMatch.index + lineMatch[0].length);
            const words: LyricWord[] = [];
            let lastIndex = 0;
            let currentTime = startTime;

            const tagRegex = /([<\[\(])\s*(\d+)\s*:\s*(\d+)(?:\s*[\.:,]\s*(\d+))?\s*([>\]\)])/g;
            let match;

            while ((match = tagRegex.exec(cleanLine)) !== null) {
                const textSegment = cleanLine.slice(lastIndex, match.index);
                const t = textSegment.trim();
                if (t) words.push({ text: t, time: currentTime });

                const wMin = parseInt(match[2]);
                const wSec = parseInt(match[3]);
                const wMs = parseFloat('0.' + (match[4] || '0'));
                currentTime = wMin * 60 + wSec + wMs;
                lastIndex = match.index + match[0].length;
            }

            const tail = cleanLine.slice(lastIndex);
            if (tail && tail.trim()) {
                words.push({ text: tail.trim(), time: currentTime });
            }
            const content = words.map(w => w.text).join(' ');

            if (content) {
                parsed.push({
                    time: startTime,
                    text: content,
                    words: words.length > 0 ? words : undefined
                });
            }
        }
    });
    return parsed;
};
