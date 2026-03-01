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
    onCanvasReady: (canvas: HTMLCanvasElement) => void;
    getAudioTime?: () => number;
}

import { VisualizerRenderer } from '../lib/VisualizerRenderer';

export const VisualizerCanvas: React.FC<VisualizerProps> = ({
    settings, analyser, lyrics, isPlaying, bgImage, logoImage, currentTime, duration, onCanvasReady, getAudioTime
}) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const reqRef = useRef<number>(0);
    const rendererRef = useRef<VisualizerRenderer>(new VisualizerRenderer());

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
            onCanvasReady(canvasRef.current);
        }
    }, [settings.currentFormat, settings.videoSettings?.resolutionScale, onCanvasReady]);

    useEffect(() => {
        if (canvasRef.current) {
            const fmt = FORMATS[settings.currentFormat];
            const scale = settings.videoSettings?.resolutionScale || 1.0;
            const w = fmt.w * scale;
            const h = fmt.h * scale;
            rendererRef.current.initSnow(w, h, settings.layers.snow.count);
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

            if (analyser) {
                if (!dataArrayRef.current || dataArrayRef.current.length !== analyser.frequencyBinCount) {
                    dataArrayRef.current = new Uint8Array(analyser.frequencyBinCount);
                }
                analyser.getByteFrequencyData(dataArrayRef.current);
                analyser.smoothingTimeConstant = settingsVal.vizSettings.smoothing;
            }

            rendererRef.current.render(
                ctx,
                W,
                H,
                settingsVal,
                lyr,
                currentT,
                dur,
                dataArrayRef.current,
                bgImage,
                logoImage
            );

            reqRef.current = requestAnimationFrame(render);
        };

        reqRef.current = requestAnimationFrame(render);
        return () => cancelAnimationFrame(reqRef.current);
    }, [analyser, bgImage, logoImage]);

    return <canvas ref={canvasRef} className="block w-full h-full object-contain bg-black shadow-2xl shadow-black" />;
}