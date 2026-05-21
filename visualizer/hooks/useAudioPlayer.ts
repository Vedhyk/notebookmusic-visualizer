import { useState, useRef, useEffect, useCallback } from 'react';

export const useAudioPlayer = (showNotification?: (msg: string, type?: any) => void) => {
    const audioCtxRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const gainNodeRef = useRef<GainNode | null>(null);
    const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
    const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const destNodeRef = useRef<MediaStreamAudioDestinationNode | null>(null);

    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
    const audioBufferRef = useRef<AudioBuffer | null>(null);
    const [hasEnded, setHasEnded] = useState(false);

    // Track stream state explicitly for consumers
    const [destStream, setDestStream] = useState<MediaStream | null>(null);
    const [usingMic, setUsingMic] = useState(false);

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

    const startMic = useCallback(async () => {
        initAudio();
        if (!audioCtxRef.current || !analyserRef.current || !gainNodeRef.current || !destNodeRef.current) return;

        try {
            // Stop file playback if active
            if (sourceNodeRef.current) {
                try { sourceNodeRef.current.stop(); } catch (e) { }
                setIsPlaying(false);
            }

            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                throw new Error("MediaDevices API not supported in this browser or context (requires HTTPS).");
            }

            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

            // Reconfigure Graph for Mic to avoid feedback
            // 1. Disconnect everything
            gainNodeRef.current.disconnect();
            analyserRef.current.disconnect();
            if (micSourceRef.current) {
                micSourceRef.current.disconnect();
                // Ensure previous stream is stopped
                if (micSourceRef.current.mediaStream) {
                    micSourceRef.current.mediaStream.getTracks().forEach(t => t.stop());
                }
            }

            // 2. Create Mic Source
            micSourceRef.current = audioCtxRef.current.createMediaStreamSource(stream);

            // 3. Connect: Mic -> Analyser -> Gain -> Dest (Recording only)
            // CRITICAL: Do NOT connect to audioCtx.destination (Speakers)
            micSourceRef.current.connect(analyserRef.current);
            analyserRef.current.connect(gainNodeRef.current);
            gainNodeRef.current.connect(destNodeRef.current);

            setUsingMic(true);
            setIsPlaying(true); // Enable visualizer

        } catch (err: any) {
            console.error("Failed to access microphone", err);
            let msg = "Microphone access failed.";
            if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
                msg = "No microphone found. Please check your connection settings.";
            } else if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
                msg = "Microphone permission denied. Please allow access in browser settings.";
            } else if (err.message) {
                msg = `Error: ${err.message}`;
            }
            if (showNotification) showNotification(msg, 'error'); else alert(msg);
            setUsingMic(false);
            setIsPlaying(false);
        }
    }, [initAudio]);

    const stopMic = useCallback(() => {
        if (micSourceRef.current) {
            if (micSourceRef.current.mediaStream) {
                micSourceRef.current.mediaStream.getTracks().forEach(track => track.stop());
            }
            micSourceRef.current.disconnect();
            micSourceRef.current = null;
        }
        setUsingMic(false);
        setIsPlaying(false);

        // Restore Graph for File Playback
        if (audioCtxRef.current && analyserRef.current && gainNodeRef.current && destNodeRef.current) {
            gainNodeRef.current.disconnect();
            analyserRef.current.disconnect();

            analyserRef.current.connect(gainNodeRef.current);
            gainNodeRef.current.connect(audioCtxRef.current.destination); // Speakers
            gainNodeRef.current.connect(destNodeRef.current); // Recording
        }
    }, []);

    const loadAudioFile = useCallback(async (file: File): Promise<AudioBuffer> => {
        setHasEnded(false); // Reset immediately to prevent auto-advance loops in App.tsx
        if (usingMic) stopMic();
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
    }, [initAudio, usingMic, stopMic]);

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
        if (!targetBuffer || !audioCtxRef.current || usingMic) return;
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

    }, [usingMic]);

    const pause = useCallback(() => {
        if (usingMic) return;
        if (!sourceNodeRef.current || !audioCtxRef.current) return;
        try { sourceNodeRef.current.stop(); } catch (e) { }
        pausedAtRef.current = audioCtxRef.current.currentTime - startTimeRef.current;
        setIsPlaying(false);
    }, [usingMic]);

    const togglePlay = useCallback(() => {
        if (usingMic) return;
        if (isPlaying) pause();
        else play();
    }, [isPlaying, play, pause, usingMic]);

    const seek = useCallback((time: number) => {
        const buffer = audioBufferRef.current;
        if (!buffer || usingMic) return;
        const newTime = Math.max(0, Math.min(time, buffer.duration));
        pausedAtRef.current = newTime;
        setCurrentTime(newTime);
        setHasEnded(false);
        if (isPlaying) {
            play(buffer);
        }
    }, [isPlaying, play, usingMic]);

    const getPreciseTime = useCallback(() => {
        if (usingMic) return 0;
        if (audioCtxRef.current && isPlaying) {
            return audioCtxRef.current.currentTime - startTimeRef.current;
        }
        return pausedAtRef.current;
    }, [isPlaying, usingMic]);

    useEffect(() => {
        let lastUpdateTime = 0;
        const THROTTLE_MS = 66; // ~15 FPS update for progress bar to reduce lag

        const update = (nowTime: number) => {
            if (usingMic) {
                animationFrameRef.current = requestAnimationFrame(update);
                return;
            }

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
    }, [isPlaying, duration, usingMic]);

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
        startMic,
        stopMic,
        usingMic,
        suspend,
        resume,
        play,
        pause,
        hasEnded
    };
};