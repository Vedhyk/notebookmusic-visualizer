import { useState, useRef, useEffect, useCallback } from 'react';

export const useAudioPlayer = (showNotification?: (msg: string, type?: any) => void) => {
    const audioCtxRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const gainNodeRef = useRef<GainNode | null>(null);
    const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
    const destNodeRef = useRef<MediaStreamAudioDestinationNode | null>(null);
    const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const micStreamRef = useRef<MediaStream | null>(null);

    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
    const audioBufferRef = useRef<AudioBuffer | null>(null);
    const [hasEnded, setHasEnded] = useState(false);
    const [usingMic, setUsingMic] = useState(false);

    // Track stream state explicitly for consumers
    const [destStream, setDestStream] = useState<MediaStream | null>(null);

    // Track playback time
    const startTimeRef = useRef<number>(0);
    const pausedAtRef = useRef<number>(0);
    const animationFrameRef = useRef<number>(0);

    const initAudio = useCallback(() => {
        if (!audioCtxRef.current) {
            const Ctx = window.AudioContext || (window as any).webkitAudioContext;
            audioCtxRef.current = new Ctx();

            analyserRef.current = audioCtxRef.current.createAnalyser();
            analyserRef.current.fftSize = 2048;
            analyserRef.current.smoothingTimeConstant = 0.8;

            gainNodeRef.current = audioCtxRef.current.createGain();
            destNodeRef.current = audioCtxRef.current.createMediaStreamDestination();

            // Default Connection: Analyser -> Gain -> Speakers & Recorder
            analyserRef.current.connect(gainNodeRef.current);
            gainNodeRef.current.connect(audioCtxRef.current.destination);
            gainNodeRef.current.connect(destNodeRef.current);

            // Update state
            if (destNodeRef.current) {
                setDestStream(destNodeRef.current.stream);
            }
        }
        if (audioCtxRef.current.state === 'suspended') {
            audioCtxRef.current.resume();
        }
    }, []);

    const loadAudioFile = useCallback(async (file: File): Promise<AudioBuffer> => {
        setHasEnded(false); // Reset immediately to prevent auto-advance loops in App.tsx
        if (micStreamRef.current) {
            micSourceRef.current?.disconnect();
            micStreamRef.current.getTracks().forEach(track => track.stop());
            micSourceRef.current = null;
            micStreamRef.current = null;
            setUsingMic(false);
        }
        initAudio();
        const arrayBuffer = await file.arrayBuffer();
        const decodedBuffer = await audioCtxRef.current!.decodeAudioData(arrayBuffer);
        audioBufferRef.current = decodedBuffer;
        setAudioBuffer(decodedBuffer);
        setDuration(decodedBuffer.duration);
        pausedAtRef.current = 0;
        startTimeRef.current = 0;
        setCurrentTime(0);
        setIsPlaying(false);
        return decodedBuffer;
    }, [initAudio]);

    // ... play, pause, togglePlay, seek ...

    // ADDED: Silent Rendering Control
    const suspend = useCallback(async () => {
        if (audioCtxRef.current && audioCtxRef.current.state === 'running') {
            await audioCtxRef.current.suspend();
        }
    }, []);

    const resume = useCallback(async () => {
        if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
            await audioCtxRef.current.resume();
        }
    }, []);

    const play = useCallback((buffer?: AudioBuffer) => {
        const targetBuffer = buffer || audioBufferRef.current;
        if (!targetBuffer || !audioCtxRef.current) return;
        // Check if resumed? No, allow manual resume if needed, but play usually implies running state.
        if (audioCtxRef.current.state === 'suspended') audioCtxRef.current.resume();

        if (sourceNodeRef.current) {
            try { sourceNodeRef.current.stop(); } catch (e) { }
        }

        const source = audioCtxRef.current.createBufferSource();
        source.buffer = targetBuffer;
        source.connect(analyserRef.current!);

        const offset = pausedAtRef.current % targetBuffer.duration;
        source.start(0, offset);

        startTimeRef.current = audioCtxRef.current.currentTime - offset;
        sourceNodeRef.current = source;
        setIsPlaying(true);
        setHasEnded(false);

        source.onended = () => {
            // Only auto-stop if we actually reached the end (not manual stop)
            // Logic: if current time > duration
            if (audioCtxRef.current && (audioCtxRef.current.currentTime - startTimeRef.current) >= targetBuffer.duration - 0.1) {
                setIsPlaying(false);
                setHasEnded(true);
                pausedAtRef.current = 0;
            }
        };

    }, []);

    const pause = useCallback(() => {
        if (!sourceNodeRef.current || !audioCtxRef.current) return;
        try { sourceNodeRef.current.stop(); } catch (e) { }
        pausedAtRef.current = audioCtxRef.current.currentTime - startTimeRef.current;
        setIsPlaying(false);
    }, []);

    const startMic = useCallback(async () => {
        initAudio();
        if (!navigator.mediaDevices?.getUserMedia || !audioCtxRef.current || !analyserRef.current) {
            throw new Error("Microphone input is not available in this browser.");
        }

        if (sourceNodeRef.current) {
            try { sourceNodeRef.current.stop(); } catch (e) { }
            sourceNodeRef.current = null;
        }
        if (micStreamRef.current) {
            micSourceRef.current?.disconnect();
            micStreamRef.current.getTracks().forEach(track => track.stop());
        }

        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const source = audioCtxRef.current.createMediaStreamSource(stream);
        source.connect(analyserRef.current);
        micStreamRef.current = stream;
        micSourceRef.current = source;
        pausedAtRef.current = 0;
        setCurrentTime(0);
        setDuration(0);
        setHasEnded(false);
        setUsingMic(true);
        setIsPlaying(true);
    }, [initAudio]);

    const stopMic = useCallback(() => {
        micSourceRef.current?.disconnect();
        micStreamRef.current?.getTracks().forEach(track => track.stop());
        micSourceRef.current = null;
        micStreamRef.current = null;
        setUsingMic(false);
        setIsPlaying(false);
    }, []);

    const togglePlay = useCallback(() => {
        if (isPlaying) pause();
        else play();
    }, [isPlaying, play, pause]);

    const seek = useCallback((time: number) => {
        const buffer = audioBufferRef.current;
        if (!buffer) return;
        const newTime = Math.max(0, Math.min(time, buffer.duration));
        pausedAtRef.current = newTime;
        setCurrentTime(newTime);
        setHasEnded(false);
        if (isPlaying) {
            play(buffer);
        }
    }, [isPlaying, play]);

    const setOverrideBuffer = useCallback((overrideBuffer: AudioBuffer | null) => {
        const wasPlaying = isPlaying;
        // calculate precise time to resume from
        const now = audioCtxRef.current && wasPlaying 
            ? audioCtxRef.current.currentTime - startTimeRef.current 
            : pausedAtRef.current;
            
        pausedAtRef.current = now;
        
        // update the current target buffer
        audioBufferRef.current = overrideBuffer || audioBuffer;
        
        // If we were playing, restart playback with the new buffer at the exact same position
        if (wasPlaying) {
            play(audioBufferRef.current!);
        }
    }, [isPlaying, audioBuffer, play]);

    const getPreciseTime = useCallback(() => {
        if (audioCtxRef.current && isPlaying) {
            return audioCtxRef.current.currentTime - startTimeRef.current;
        }
        return pausedAtRef.current;
    }, [isPlaying]);

    useEffect(() => {
        let lastUpdateTime = 0;
        const THROTTLE_MS = 66; // ~15 FPS update for progress bar to reduce lag

        const update = (nowTime: number) => {
            if (isPlaying && audioCtxRef.current) {
                const now = audioCtxRef.current.currentTime - startTimeRef.current;

                // 1. Check for end of track
                if (now >= duration && duration > 0) {
                    setIsPlaying(false);
                    setHasEnded(true);
                    pausedAtRef.current = 0;
                    setCurrentTime(0);
                    return; // Stop loop
                }

                // 2. Throttled State Update
                if (nowTime - lastUpdateTime >= THROTTLE_MS) {
                    setCurrentTime(now);
                    lastUpdateTime = nowTime;
                }

                animationFrameRef.current = requestAnimationFrame(update);
            }
        };

        if (isPlaying) {
            animationFrameRef.current = requestAnimationFrame(update);
        }
        return () => cancelAnimationFrame(animationFrameRef.current);
    }, [isPlaying, duration]);

    return {
        audioCtx: audioCtxRef.current,
        analyser: analyserRef.current,
        destStream,
        isPlaying,
        currentTime,
        duration,
        audioBuffer,
        loadAudioFile,
        togglePlay,
        seek,
        initAudio,
        getPreciseTime,
        suspend,
        resume,
        play,
        pause,
        hasEnded,
        usingMic,
        startMic,
        stopMic,
        setOverrideBuffer
    };
};
