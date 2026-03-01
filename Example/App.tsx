import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { DEFAULT_STATE, GENRE_PRESETS, FONT_OPTIONS, RESOLUTION_OPTIONS, FPS_OPTIONS, BITRATE_OPTIONS } from './constants';
import { AppState, LyricLine, LyricWord, TabName, Preset, Track } from './types';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { ControlGroup, SliderRow, ColorInput, Toggle, Select, Button, FileButton, Label } from './components/ui/UIComponents';
import { VisualizerCanvas } from './components/VisualizerCanvas';
import { PlaylistView } from './components/PlaylistView';

const PRESETS_KEY = 'nbm_presets_v1';

// --- ICONS ---
const HomeIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>;
const SettingsIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0 2.83l.06.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>;
const GlobeIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>;
const FolderIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>;
const CropIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6.13 1L6 16a2 2 0 0 0 2 2h15"></path><path d="M1 6.13L16 6a2 2 0 0 1 2 2v15"></path></svg>;
const StackIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline></svg>;
const TypeIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 7 4 4 20 4 20 7"></polyline><line x1="9" y1="20" x2="15" y2="20"></line><line x1="12" y1="4" x2="12" y2="20"></line></svg>;
const SlidersIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="4" y1="21" x2="4" y2="14"></line><line x1="4" y1="10" x2="4" y2="3"></line><line x1="12" y1="21" x2="12" y2="12"></line><line x1="12" y1="8" x2="12" y2="3"></line><line x1="20" y1="21" x2="20" y2="16"></line><line x1="20" y1="12" x2="20" y2="3"></line><line x1="1" y1="14" x2="7" y2="14"></line><line x1="9" y1="8" x2="15" y2="8"></line><line x1="17" y1="16" x2="23" y2="16"></line></svg>;
const PlayIcon = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>;
const PauseIcon = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>;
const SkipForwardIcon = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="5 4 15 12 5 20 5 4"></polygon><line x1="19" y1="5" x2="19" y2="19"></line></svg>;
const SkipBackIcon = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="19 20 9 12 19 4 19 20"></polygon><line x1="5" y1="19" x2="5" y2="5"></line></svg>;
const ActivityIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>;
const MicIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>;
const ListIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>;
const EyeIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>;

export default function App() {
    const [settings, setSettings] = useState<AppState>(DEFAULT_STATE);
    const [lyrics, setLyrics] = useState<LyricLine[]>([]);
    const [activeTab, setActiveTab] = useState<TabName>('bg');
    
    // Custom Presets
    const [customPresets, setCustomPresets] = useState<Preset[]>([]);
    const [newPresetName, setNewPresetName] = useState('');

    // Assets
    const [bgImage, setBgImage] = useState<HTMLImageElement | HTMLVideoElement | null>(null);
    const [logoImage, setLogoImage] = useState<HTMLImageElement | null>(null);
    const [dragActive, setDragActive] = useState(false);
    
    // Video Background Logic
    const bgVideoRef = useRef<HTMLVideoElement>(null);
    const [bgMediaType, setBgMediaType] = useState<'image' | 'video'>('image');

    // Audio
    const { 
        analyser, audioCtx, isPlaying, currentTime, duration, 
        togglePlay, loadAudioFile, seek, destStream, getPreciseTime,
        startMic, stopMic, usingMic
    } = useAudioPlayer();

    const currentTimeRef = useRef(0);
    const durationRef = useRef(0);

    // Keep settings ref updated for callbacks if needed
    const settingsRef = useRef(settings);
    useEffect(() => { settingsRef.current = settings; }, [settings]);

    useEffect(() => {
        currentTimeRef.current = currentTime;
        durationRef.current = duration;
    }, [currentTime, duration]);

    // Keyboard Shortcuts
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
            if (e.code === 'Space') {
                e.preventDefault();
                togglePlay();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [togglePlay]);

    const playTrack = useCallback(async (index: number) => {
        const currentSettings = settingsRef.current;
        if (index < 0 || index >= currentSettings.playlist.length) return;
        
        const track = currentSettings.playlist[index];
        await loadAudioFile(track.file);
        
        // Auto-play after loading
        setTimeout(() => {
             togglePlay(); 
        }, 100);

        setSettings(prev => {
            const updated = { ...prev, currentTrackIndex: index };
            // Update Text Overlay with Track Name
            updated.textOverlay = { ...prev.textOverlay, text: track.name.replace(/\.[^/.]+$/, "") };
            return updated;
        });
    }, [loadAudioFile, togglePlay]);

    const nextTrack = useCallback(() => {
        if (settings.playlist.length === 0) return;
        let nextIndex = settings.currentTrackIndex + 1;
        if (nextIndex >= settings.playlist.length) nextIndex = 0; // Loop
        playTrack(nextIndex);
    }, [settings.playlist, settings.currentTrackIndex, playTrack]);

    const prevTrack = useCallback(() => {
         if (settings.playlist.length === 0) return;
        let prevIndex = settings.currentTrackIndex - 1;
        if (prevIndex < 0) prevIndex = settings.playlist.length - 1; // Loop
        playTrack(prevIndex);
    }, [settings.playlist, settings.currentTrackIndex, playTrack]);

    const removeTrack = useCallback((index: number) => {
        const prev = settingsRef.current;
        if (index < 0 || index >= prev.playlist.length) return;

        const isCurrent = index === prev.currentTrackIndex;
        const newPlaylist = [...prev.playlist];
        newPlaylist.splice(index, 1);
        
        let newIndex = prev.currentTrackIndex;
        if (index < prev.currentTrackIndex) {
            newIndex--;
        } else if (isCurrent) {
            if (newPlaylist.length === 0) {
                 newIndex = -1;
                 if (isPlaying) togglePlay(); // Stop
            } else {
                 if (newIndex >= newPlaylist.length) newIndex = 0;
            }
        }
        
        setSettings(s => ({ ...s, playlist: newPlaylist, currentTrackIndex: newIndex }));
        
        // If we deleted the playing track and have tracks left, play the next one
        if (isCurrent && newPlaylist.length > 0) {
            // Need to pass the actual file from the new playlist since state might not be fully flushed in playTrack's closure view
             // But playTrack uses settingsRef, so we need to wait for useEffect to update ref, or just manually load.
             // Simplest: manual load.
             const nextTrack = newPlaylist[newIndex];
             loadAudioFile(nextTrack.file).then(() => {
                 setTimeout(() => togglePlay(), 100);
                 setSettings(s => ({
                     ...s,
                     textOverlay: { ...s.textOverlay, text: nextTrack.name.replace(/\.[^/.]+$/, "") }
                 }));
             });
        }
    }, [isPlaying, togglePlay, loadAudioFile]);

    const reorderPlaylist = useCallback((fromIndex: number, toIndex: number) => {
        setSettings(prev => {
            const list = [...prev.playlist];
            const [moved] = list.splice(fromIndex, 1);
            list.splice(toIndex, 0, moved);
            
            let newCurrent = prev.currentTrackIndex;
            if (prev.currentTrackIndex === fromIndex) {
                newCurrent = toIndex;
            } else if (prev.currentTrackIndex > fromIndex && prev.currentTrackIndex <= toIndex) {
                newCurrent--;
            } else if (prev.currentTrackIndex < fromIndex && prev.currentTrackIndex >= toIndex) {
                newCurrent++;
            }
            return { ...prev, playlist: list, currentTrackIndex: newCurrent };
        });
    }, []);

    // Auto-advance
    useEffect(() => {
        if (settings.playlist.length > 0 && isPlaying && duration > 0 && currentTime >= duration - 0.2) {
            nextTrack();
        }
    }, [currentTime, duration, isPlaying, settings.playlist, nextTrack]);

    const handlePlaylistLoad = useCallback((files: File[]) => {
        const audioFiles = files.filter(f => f.type.startsWith('audio/'));
        if (audioFiles.length === 0) return;

        const newTracks: Track[] = audioFiles.map(f => ({
            id: Math.random().toString(36).substr(2, 9),
            file: f,
            name: f.name,
            duration: 0 // Will update on play
        }));

        setSettings(prev => {
            const updatedList = [...prev.playlist, ...newTracks];
            
            // If it was empty, queue the first new track to play
            if (prev.playlist.length === 0 && newTracks.length > 0) {
                 // Defer play slightly to allow state update to settle
                 setTimeout(() => playTrack(0), 100);
                 return { ...prev, playlist: updatedList, currentTrackIndex: 0 }; 
            }
            return { ...prev, playlist: updatedList };
        });
    }, [playTrack]);


    // Drag and Drop
    const handleDrag = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === 'dragenter' || e.type === 'dragover') {
            setDragActive(true);
        } else if (e.type === 'dragleave') {
            setDragActive(false);
        }
    }, []);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            const files: File[] = Array.from(e.dataTransfer.files);
            
            // Check if mostly audio for playlist
            const audioCount = files.filter(f => f.type.startsWith('audio/')).length;
            if (audioCount > 0 && settings.inputType === 'file') {
                 handlePlaylistLoad(files);
            }

            files.forEach(file => {
                 if (file.type.startsWith('image/')) {
                    handleAssetLoad(file, 'bg'); 
                } else if (file.type.startsWith('video/')) {
                    handleAssetLoad(file, 'bg');
                } else if (file.name.endsWith('.lrc') || file.name.endsWith('.txt')) {
                    handleLrcLoad(file);
                }
            });
        }
    }, [handlePlaylistLoad, settings.inputType]); 

    useEffect(() => {
        if (bgMediaType === 'video' && bgVideoRef.current) {
            if (isPlaying) {
                (bgVideoRef.current as any).play().catch((e: any) => console.warn("Video play failed", e));
            } else {
                (bgVideoRef.current as any).pause();
            }
        }
    }, [isPlaying, bgMediaType]);

    // Render Logic
    const [isRendering, setIsRendering] = useState(false);
    const [isConverting, setIsConverting] = useState(false);
    const [renderProgress, setRenderProgress] = useState(0);
    const [estimatedSecondsRemaining, setEstimatedSecondsRemaining] = useState<number | null>(null);
    
    const mediaRecorderRef = useRef<any | null>(null);
    const canvasRef = useRef<any | null>(null);
    const renderIntervalRef = useRef<number>(0);
    
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
    const [previewExt, setPreviewExt] = useState<'mp4' | 'webm'>('webm');
    
    const ffmpegRef = useRef<any>(null);
    const [ffmpegLoaded, setFfmpegLoaded] = useState(false);

    useEffect(() => {
        const FFmpegClass = (window as any).FFmpeg?.FFmpeg;
        if (FFmpegClass && !ffmpegRef.current) {
             try {
                ffmpegRef.current = new FFmpegClass();
             } catch (e) {
                 console.error("Failed to init FFmpeg", e);
             }
        }
    }, []);

    const loadFfmpeg = useCallback(async () => {
        const FFmpegClass = (window as any).FFmpeg?.FFmpeg;
        const FFmpegUtil = (window as any).FFmpegUtil;

        if (!ffmpegRef.current && FFmpegClass) {
             ffmpegRef.current = new FFmpegClass();
        }
        const ffmpeg = ffmpegRef.current;
        if (!ffmpeg) return;

        if (ffmpeg.loaded) {
            setFfmpegLoaded(true);
            return;
        }
        try {
            const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd';
            await ffmpeg.load({
                coreURL: await FFmpegUtil.toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
                wasmURL: await FFmpegUtil.toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
            });
            setFfmpegLoaded(true);
        } catch (e) {
            console.error("FFmpeg load failed", e);
        }
    }, []);

    useEffect(() => {
        try {
            const saved = (window as any).localStorage.getItem(PRESETS_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                const validated = parsed.map((p: any) => ({
                     ...p,
                     data: { ...DEFAULT_STATE, ...p.data }
                }));
                setCustomPresets(validated);
            }
        } catch (e) {}

        if (settings.videoSettings.renderEngine === 'ffmpeg') {
            loadFfmpeg();
        }
    }, [loadFfmpeg, settings.videoSettings.renderEngine]);

    const processedLyrics = useMemo(() => {
        const { splitLongLines, maxChars, textCase } = settings.lyricParams;
        const limit = maxChars || 30;

        const transformText = (txt: string) => {
            if (!txt) return txt;
            switch (textCase) {
                case 'uppercase': return txt.toUpperCase();
                case 'lowercase': return txt.toLowerCase();
                case 'capitalize': return txt.replace(/\b\w/g, c => c.toUpperCase());
                default: return txt;
            }
        };

        const newLyrics: LyricLine[] = [];

        for (let i = 0; i < lyrics.length; i++) {
            const originalLine = lyrics[i];
            if (!originalLine.text) continue;

            const transformedText = transformText(originalLine.text);
            const transformedWords = originalLine.words?.map(w => ({
                ...w,
                text: transformText(w.text)
            }));

            const line = {
                ...originalLine,
                text: transformedText,
                words: transformedWords
            };

            if (!splitLongLines || line.text.length <= limit) {
                newLyrics.push(line);
                continue;
            }

            if (line.words && line.words.length > 0) {
                let currentChunk: LyricWord[] = [];
                let currentLen = 0;
                
                for (const w of line.words) {
                    const wLen = w.text.length + 1;
                    if (currentLen + wLen > limit && currentChunk.length > 0) {
                        newLyrics.push({
                            time: currentChunk[0].time,
                            text: currentChunk.map(wo => wo.text).join(' '),
                            words: [...currentChunk] 
                        });
                        currentChunk = [];
                        currentLen = 0;
                    }
                    currentChunk.push(w);
                    currentLen += wLen;
                }
                if (currentChunk.length > 0) {
                    newLyrics.push({
                        time: currentChunk[0].time,
                        text: currentChunk.map(wo => wo.text).join(' '),
                        words: [...currentChunk]
                    });
                }
            } else {
                const words = line.text.split(' ');
                const chunks: string[] = [];
                let buf = '';
                
                for (const w of words) {
                    if (buf.length + w.length + 1 > limit && buf.length > 0) {
                        chunks.push(buf.trim());
                        buf = '';
                    }
                    buf += w + ' ';
                }
                if (buf.trim()) chunks.push(buf.trim());
                
                let endTime = 0;
                if (i < lyrics.length - 1) {
                    endTime = lyrics[i+1].time;
                } else {
                    endTime = line.time + 5;
                }
                
                const totalDur = endTime - line.time;
                const durPerChunk = totalDur / chunks.length;
                
                chunks.forEach((chunk, idx) => {
                    newLyrics.push({
                        time: line.time + (idx * durPerChunk),
                        text: chunk
                    });
                });
            }
        }
        return newLyrics;
    }, [lyrics, settings.lyricParams.splitLongLines, settings.lyricParams.maxChars, settings.lyricParams.textCase]);

    const updateSetting = useCallback((path: string, value: any) => {
        setSettings(prev => {
            const keys = path.split('.');
            if (keys.length === 1) return { ...prev, [keys[0]]: value };
            if (keys.length === 2) return { ...prev, [keys[0]]: { ...(prev as any)[keys[0]], [keys[1]]: value } };
            if (keys.length === 3) {
                 const l = { ...(prev as any)[keys[0]] };
                 l[keys[1]] = { ...l[keys[1]], [keys[2]]: value };
                 return { ...prev, [keys[0]]: l };
            }
            return prev;
        });
    }, []);

    const handleAssetLoad = (file: File, type: 'bg' | 'logo') => {
        if (type === 'bg' && file.type.startsWith('video/')) {
            const url = URL.createObjectURL(file);
            if (bgVideoRef.current) {
                (bgVideoRef.current as any).src = url;
                (bgVideoRef.current as any).load();
                setBgMediaType('video');
                setBgImage(bgVideoRef.current);
            }
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new (window as any).Image();
            img.onload = () => {
                if (type === 'bg') {
                    setBgImage(img);
                    setBgMediaType('image');
                } else {
                    setLogoImage(img);
                }
            }
            img.src = e.target?.result as string;
        };
        reader.readAsDataURL(file);
    };

    const handleLrcLoad = (file: File) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            let text = e.target?.result as string;
            text = text.replace(/^\uFEFF/, '');

            const lines = text.split(/\r?\n/);
            const parsed: LyricLine[] = [];
            
            lines.forEach(line => {
                const trimmed = line.trim();
                if(!trimmed) return;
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
            setLyrics(parsed);
        };
        reader.readAsText(file);
    };

    const applyPreset = (genre: string) => {
        if (GENRE_PRESETS[genre]) {
            setSettings(prev => ({ 
                ...prev, 
                ...GENRE_PRESETS[genre],
                videoSettings: prev.videoSettings 
            }));
        }
    };

    const savePreset = () => {
        if (!newPresetName.trim()) return;
        const newPreset: Preset = {
            name: newPresetName.trim(),
            data: JSON.parse(JSON.stringify(settings)) 
        };
        const updated = [...customPresets, newPreset];
        setCustomPresets(updated);
        (window as any).localStorage.setItem(PRESETS_KEY, JSON.stringify(updated));
        setNewPresetName('');
    };

    const loadCustomPreset = (preset: Preset) => {
        setSettings({ ...DEFAULT_STATE, ...preset.data });
    };

    const deletePreset = (index: number) => {
        if ((window as any).confirm("Delete this preset?")) {
            const updated = customPresets.filter((_, i) => i !== index);
            setCustomPresets(updated);
            (window as any).localStorage.setItem(PRESETS_KEY, JSON.stringify(updated));
        }
    };

    const handleCanvasRef = useCallback((ref: any) => {
        canvasRef.current = ref;
    }, []);

    const transcodeToMp4 = async (inputBlob: Blob): Promise<Blob | null> => {
        if (!(window as any).SharedArrayBuffer) return null;
        const FFmpegUtil = (window as any).FFmpegUtil;
        if (!FFmpegUtil) return null;

        const ffmpeg = ffmpegRef.current;
        try {
            if (!ffmpeg.loaded) await loadFfmpeg();
            if (!ffmpeg.loaded) return null; 

            const inputName = 'input.webm';
            const outputName = 'output.mp4';
            await ffmpeg.writeFile(inputName, await FFmpegUtil.fetchFile(inputBlob));
            await ffmpeg.exec(['-i', inputName, '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', outputName]);
            const data = await ffmpeg.readFile(outputName);
            return new Blob([data], { type: 'video/mp4' });
        } catch (error) {
            console.error('FFmpeg transcoding error:', error);
            return null;
        }
    };

    const startRender = async () => {
        if (!canvasRef.current || !destStream) return;
        try {
            setIsRendering(true);
            setIsConverting(false);
            setRenderProgress(0);
            setPreviewUrl(null); 
            const startTime = Date.now();
            setEstimatedSecondsRemaining(null);
            
            const fps = settings.videoSettings?.fps || 60;
            const bitrate = (settings.videoSettings?.bitrate || 12) * 1000000;
            
            const canvasStream = (canvasRef.current as any).captureStream(fps);
            const tracks = [...canvasStream.getTracks(), ...(destStream as any).getTracks()];
            const combined = new (window as any).MediaStream(tracks);
            
            const MR = (window as any).MediaRecorder;
            let mimeType = 'video/webm';
            if (MR.isTypeSupported('video/webm;codecs=vp9')) mimeType = 'video/webm;codecs=vp9';
                
            const recorder = new MR(combined, { mimeType, videoBitsPerSecond: bitrate });
            const chunks: Blob[] = [];
            recorder.ondataavailable = (e: any) => { if (e.data.size > 0) chunks.push(e.data); };
            recorder.onstop = async () => {
                const rawBlob = new Blob(chunks, { type: mimeType });
                let finalBlob = rawBlob;
                let ext: 'mp4' | 'webm' = 'webm';
                
                if (settings.videoSettings.renderEngine === 'ffmpeg') {
                    setIsConverting(true);
                    const mp4Blob = await transcodeToMp4(rawBlob);
                    if (mp4Blob) {
                        finalBlob = mp4Blob;
                        ext = 'mp4';
                    }
                }
                
                const url = URL.createObjectURL(finalBlob);
                setPreviewBlob(finalBlob);
                setPreviewExt(ext);
                setPreviewUrl(url);
                setIsConverting(false);
                setIsRendering(false);
            };
            
            mediaRecorderRef.current = recorder;
            recorder.start();
            seek(0);
            if (!isPlaying) togglePlay();
            
            renderIntervalRef.current = (window as any).setInterval(() => {
                const now = currentTimeRef.current;
                const dur = durationRef.current;
                const elapsedRealTime = (Date.now() - startTime) / 1000;

                if (dur > 0) {
                    const progress = Math.min(100, (now / dur) * 100);
                    setRenderProgress(progress);
                    if (progress > 2 && elapsedRealTime > 1) {
                        const totalEstimatedRealTime = elapsedRealTime / (progress / 100);
                        setEstimatedSecondsRemaining(totalEstimatedRealTime - elapsedRealTime);
                    }
                }
                if (now >= dur - 0.1 && dur > 0) {
                    recorder.stop();
                    clearInterval(renderIntervalRef.current);
                }
            }, 100);

        } catch (e) {
            console.error("Render failed", e);
            setIsRendering(false);
        }
    };

    const cancelRender = () => {
        if (mediaRecorderRef.current?.state !== 'inactive') mediaRecorderRef.current.stop();
        clearInterval(renderIntervalRef.current);
        setIsRendering(false);
        setIsConverting(false);
    };

    const closePreview = () => {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
    };

    const downloadPreview = () => {
        if (!previewUrl) return;
        const a = document.createElement('a');
        a.href = previewUrl;
        a.download = `viz_render_${Date.now()}.${previewExt}`;
        a.click();
    };

    return (
        <div 
            className="flex flex-col h-screen bg-[#0f0e17] text-white font-sans overflow-hidden selection:bg-fuchsia-500/30"
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
        >
            <video ref={bgVideoRef} className="hidden" loop muted playsInline crossOrigin="anonymous" />

            {/* Drag Overlay */}
            {dragActive && (
                <div className="absolute inset-0 z-50 bg-fuchsia-900/80 backdrop-blur-sm flex items-center justify-center border-4 border-dashed border-white m-4 rounded-3xl animate-pulse pointer-events-none">
                    <div className="text-center">
                        <div className="text-6xl mb-4">📂</div>
                        <h2 className="text-4xl font-black uppercase tracking-tighter">Drop Files Here</h2>
                        <p className="mt-2 text-fuchsia-200 font-medium">Audio, Images, Videos, or Lyrics (.lrc)</p>
                    </div>
                </div>
            )}

            {/* Header */}
            <header className="h-16 border-b border-[#2a2638] bg-[#13111c] flex items-center justify-between px-6 z-30 shrink-0">
                <div className="flex items-center gap-3 select-none">
                    <div className="w-9 h-9 bg-gradient-to-br from-fuchsia-600 to-purple-700 rounded-lg flex items-center justify-center font-bold text-lg shadow-lg shadow-purple-900/30">N</div>
                    <div className="flex flex-col justify-center">
                        <h1 className="text-sm font-bold tracking-tight text-white leading-none">NOTEBOOK</h1>
                        <span className="text-[10px] tracking-[0.2em] text-neutral-500 font-medium">MUSIC VISUALIZER</span>
                    </div>
                </div>
                
                <div className="flex items-center gap-4">
                    <Button onClick={startRender} variant="primary" disabled={isRendering || duration === 0} className="!w-auto px-6 py-2 !rounded-full !text-xs !font-bold uppercase tracking-wider">
                        {isRendering ? 'Processing...' : 'Export Video'}
                    </Button>
                </div>
            </header>

            <div className="flex flex-1 overflow-hidden">
                {/* Nav Rail */}
                <div className="w-16 border-r border-[#2a2638] bg-[#13111c] flex flex-col items-center py-6 gap-6 shrink-0">
                     <button className="p-3 rounded-xl bg-[#2a2638] text-white shadow-inner"><HomeIcon /></button>
                     <button className="p-3 rounded-xl text-neutral-600 hover:text-white hover:bg-[#2a2638] transition-colors"><SettingsIcon /></button>
                </div>

                {/* Tools Panel */}
                <div className="w-[340px] border-r border-[#2a2638] bg-[#1e1b2e] flex flex-col shrink-0">
                    <div className="flex-1 overflow-y-auto custom-scrollbar p-3">
                        
                        <ControlGroup title="Presets" icon={<GlobeIcon />}>
                            <Select 
                                label="Genre Style" 
                                value="" 
                                options={[
                                    {value: '', label: 'Select Genre...'},
                                    {value: 'EDM', label: 'EDM / Dance'},
                                    {value: 'Lo-Fi', label: 'Lo-Fi / Chill'},
                                    {value: 'Rock', label: 'Rock / Metal'}
                                ]}
                                onChange={applyPreset}
                            />
                            
                            <div className="mt-4 pt-4 border-t border-[#2a2638]">
                                <Label>My Presets</Label>
                                <div className="flex gap-2 mb-3">
                                    <input 
                                        type="text" 
                                        placeholder="Name..." 
                                        value={newPresetName}
                                        onChange={e => setNewPresetName((e.target as any).value)}
                                        className="flex-1 bg-[#13111c] border border-[#2a2638] rounded p-2 text-xs text-white focus:border-fuchsia-500 outline-none"
                                    />
                                    <Button onClick={savePreset} variant="tool" className="!w-auto px-4" disabled={!newPresetName.trim()}>Save</Button>
                                </div>
                                {customPresets.length > 0 && (
                                    <div className="space-y-1 max-h-32 overflow-y-auto custom-scrollbar pr-1">
                                        {customPresets.map((p, i) => (
                                            <div key={i} className="flex items-center gap-1 group rounded hover:bg-[#2a2638] p-1">
                                                <button onClick={() => loadCustomPreset(p)} className="flex-1 text-left text-xs text-neutral-400 group-hover:text-white truncate px-2">{p.name}</button>
                                                <button onClick={() => deletePreset(i)} className="text-neutral-600 hover:text-red-400 px-2 opacity-0 group-hover:opacity-100 transition-opacity">×</button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </ControlGroup>

                        <ControlGroup title="Assets" icon={<FolderIcon />} defaultOpen>
                            <div className="mb-4 bg-[#13111c] p-2 rounded-lg border border-[#2a2638]">
                                <Label>Input Source</Label>
                                <div className="flex gap-2 mt-1">
                                    <button 
                                        onClick={() => { updateSetting('inputType', 'file'); stopMic(); }}
                                        className={`flex-1 py-2 rounded text-xs font-bold transition-all ${settings.inputType === 'file' ? 'bg-fuchsia-600 text-white shadow-lg shadow-fuchsia-900/20' : 'text-neutral-500 hover:bg-[#2a2638]'}`}
                                    >
                                        File
                                    </button>
                                    <button 
                                        onClick={() => { updateSetting('inputType', 'mic'); startMic(); }}
                                        className={`flex-1 py-2 rounded text-xs font-bold transition-all flex items-center justify-center gap-2 ${settings.inputType === 'mic' ? 'bg-red-500 text-white shadow-lg shadow-red-900/20' : 'text-neutral-500 hover:bg-[#2a2638]'}`}
                                    >
                                        <MicIcon /> Mic
                                    </button>
                                </div>
                            </div>
                            
                            {settings.inputType === 'file' && (
                                <div className="grid grid-cols-2 gap-3">
                                    <FileButton id="f-playlist" icon="🎵" label="Add Songs" accept="audio/*" onChange={e => handlePlaylistLoad([e])} isLoaded={settings.playlist.length > 0} />
                                    <FileButton id="f-lrc" icon="📝" label="Lyrics" accept=".lrc,.txt" onChange={handleLrcLoad} isLoaded={lyrics.length > 0} />
                                    <FileButton id="f-bg" icon="🖼️" label="Background" accept="image/*,video/*" onChange={e => handleAssetLoad(e, 'bg')} isLoaded={!!bgImage} />
                                    <FileButton id="f-logo" icon="🆔" label="Logo" accept="image/*" onChange={e => handleAssetLoad(e, 'logo')} isLoaded={!!logoImage} />
                                </div>
                            )}
                            {settings.inputType === 'mic' && (
                                <div className="text-center p-4 border border-dashed border-[#2a2638] rounded-xl">
                                    <div className="w-12 h-12 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-2 text-red-500 animate-pulse">
                                        <ActivityIcon />
                                    </div>
                                    <p className="text-xs text-neutral-400">Listening to microphone input...</p>
                                    <p className="text-[10px] text-neutral-600 mt-1">Visualizer is reacting to ambient sound.</p>
                                </div>
                            )}
                            
                            {settings.playlist.length > 0 && settings.inputType === 'file' && (
                                <div className="mt-4 pt-4 border-t border-[#2a2638]">
                                     <Label>Current Playlist ({settings.playlist.length})</Label>
                                     <div className="max-h-40 overflow-y-auto custom-scrollbar space-y-1">
                                         {settings.playlist.map((t, i) => (
                                             <div key={t.id} onClick={() => playTrack(i)} className={`text-xs p-2 rounded cursor-pointer truncate ${i === settings.currentTrackIndex ? 'bg-fuchsia-900/50 text-white' : 'text-neutral-400 hover:bg-[#2a2638]'}`}>
                                                 {i + 1}. {t.name}
                                             </div>
                                         ))}
                                     </div>
                                </div>
                            )}
                        </ControlGroup>

                        <ControlGroup title="Audio Reactivity" icon={<ActivityIcon />}>
                            <SliderRow label="Bass Boost" value={settings.vizSettings.bassBoost} min={0} max={20} step={1} onChange={v => updateSetting('vizSettings.bassBoost', v)} />
                            <SliderRow label="Global Intensity" value={settings.vizSettings.intensity} min={0.5} max={3} step={0.1} onChange={v => updateSetting('vizSettings.intensity', v)} />
                            <SliderRow label="Smoothing" value={settings.vizSettings.smoothing} min={0.1} max={0.99} step={0.01} onChange={v => updateSetting('vizSettings.smoothing', v)} />
                        </ControlGroup>

                        <ControlGroup title="Crop & Adjust" icon={<CropIcon />}>
                            <div className="flex rounded-lg bg-[#13111c] p-1 mb-4 border border-[#2a2638]">
                                {(['bg', 'logo', 'lyrics'] as TabName[]).map(t => (
                                    <button
                                        key={t}
                                        onClick={() => setActiveTab(t)}
                                        className={`flex-1 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all ${activeTab === t ? 'bg-[#2a2638] text-white shadow-sm' : 'text-neutral-500 hover:text-neutral-300'}`}
                                    >
                                        {t}
                                    </button>
                                ))}
                            </div>
                            
                            {activeTab === 'bg' && (
                                <>
                                    <Select 
                                        label="Background Mode"
                                        value={settings.bgParams.type}
                                        options={[{value:'image', label:'Image/Video'}, {value:'gradient', label:'Gradient'}, {value:'solid', label:'Solid'}]}
                                        onChange={v => updateSetting('bgParams.type', v)}
                                    />
                                    {settings.bgParams.type !== 'image' && (
                                        <div className="grid grid-cols-2 gap-3 mb-3">
                                            <ColorInput label="Color 1" value={settings.bgParams.color1} onChange={v => updateSetting('bgParams.color1', v)} />
                                            <ColorInput label="Color 2" value={settings.bgParams.color2} onChange={v => updateSetting('bgParams.color2', v)} />
                                        </div>
                                    )}
                                    <SliderRow label="Opacity" value={settings.bgParams.opacity} min={0} max={1} step={0.05} onChange={v => updateSetting('bgParams.opacity', v)} />
                                    <SliderRow label="Blur" value={settings.bgParams.blur} min={0} max={20} step={1} onChange={v => updateSetting('bgParams.blur', v)} />
                                    <SliderRow label="Zoom" value={settings.bgParams.scale} min={1} max={5} step={0.1} onChange={v => updateSetting('bgParams.scale', v)} />
                                    <SliderRow label="Pulse" value={settings.bgParams.pulse} min={0} max={0.5} step={0.01} onChange={v => updateSetting('bgParams.pulse', v)} />
                                    <SliderRow label="Flash" value={settings.bgParams.flash} min={0} max={1} step={0.05} onChange={v => updateSetting('bgParams.flash', v)} />
                                    <Toggle label="Bass Shake" checked={settings.bgParams.shake} onChange={v => updateSetting('bgParams.shake', v)} />
                                </>
                            )}
                             {activeTab === 'logo' && (
                                <>
                                    <Select 
                                        label="Animation"
                                        value={settings.logoParams.animationMode}
                                        options={[{value:'static', label:'Static'}, {value:'spin', label:'Spin'}, {value:'bounce', label:'Bounce'}]}
                                        onChange={v => updateSetting('logoParams.animationMode', v)}
                                    />
                                    <SliderRow label="Size" value={settings.logoParams.scale} min={0.1} max={3} step={0.1} onChange={v => updateSetting('logoParams.scale', v)} />
                                    <SliderRow label="Zoom" value={settings.logoParams.zoom} min={0.1} max={5} step={0.1} onChange={v => updateSetting('logoParams.zoom', v)} />
                                    <SliderRow label="Pulse" value={settings.logoParams.pulse} min={0} max={0.5} step={0.01} onChange={v => updateSetting('logoParams.pulse', v)} />
                                    {settings.logoParams.animationMode === 'spin' && (
                                        <SliderRow label="Spin Speed" value={settings.logoParams.spin} min={-0.1} max={0.1} step={0.001} onChange={v => updateSetting('logoParams.spin', v)} />
                                    )}
                                    <div className="mt-3 border-t border-[#2a2638] pt-3">
                                        <Label>Background</Label>
                                        <div className="mb-2"><ColorInput label="Color" value={settings.logoParams.bgColor} onChange={v => updateSetting('logoParams.bgColor', v)} /></div>
                                        <SliderRow label="Opacity" value={settings.logoParams.bgOpacity} min={0} max={1} step={0.05} onChange={v => updateSetting('logoParams.bgOpacity', v)} />
                                    </div>
                                    <div className="mt-3 border-t border-[#2a2638] pt-3">
                                        <Label>Border</Label>
                                        <div className="mb-2">
                                            <Select 
                                                label="Border Mode"
                                                value={settings.logoParams.borderMode}
                                                options={[{value:'static', label:'Static'}, {value:'beat', label:'Beat Sync'}]}
                                                onChange={v => updateSetting('logoParams.borderMode', v)}
                                            />
                                        </div>
                                        <SliderRow label="Width" value={settings.logoParams.borderWidth} min={0} max={20} step={1} onChange={v => updateSetting('logoParams.borderWidth', v)} />
                                        <div className="mt-2"><ColorInput label="Color" value={settings.logoParams.borderColor} onChange={v => updateSetting('logoParams.borderColor', v)} /></div>
                                    </div>
                                </>
                            )}
                             {activeTab === 'lyrics' && (
                                <>
                                    <Select 
                                        label="Font Family"
                                        value={settings.lyricParams.font}
                                        options={FONT_OPTIONS}
                                        onChange={v => updateSetting('lyricParams.font', v)}
                                    />
                                    <SliderRow label="Size" value={settings.lyricParams.size} min={0.5} max={3} step={0.1} onChange={v => updateSetting('lyricParams.size', v)} />
                                    <SliderRow label="Y Pos" value={settings.lyricParams.y} min={-500} max={500} step={10} onChange={v => updateSetting('lyricParams.y', v)} />
                                    <ColorInput label="Color" value={settings.lyricParams.color} onChange={v => updateSetting('lyricParams.color', v)} />
                                    
                                    <div className="mt-3 pt-3 border-t border-[#2a2638]">
                                        <Label>Text Effect</Label>
                                        <div className="space-y-3">
                                            <Select 
                                                label="Display Mode"
                                                value={settings.lyricParams.displayMode || 'karaoke'}
                                                options={[{value: 'line', label: 'Standard Line'}, {value: 'karaoke', label: 'Karaoke Word-by-Word'}]}
                                                onChange={v => updateSetting('lyricParams.displayMode', v)}
                                            />
                                            <Select 
                                                label="Text Case"
                                                value={settings.lyricParams.textCase || 'original'}
                                                options={[
                                                    {value: 'original', label: 'As Written'},
                                                    {value: 'uppercase', label: 'UPPERCASE'},
                                                    {value: 'lowercase', label: 'lowercase'},
                                                    {value: 'capitalize', label: 'Capitalize Each Word'}
                                                ]}
                                                onChange={v => updateSetting('lyricParams.textCase', v)}
                                            />
                                        </div>
                                        <div className="mt-3">
                                            <SliderRow label="Boldness" value={settings.lyricParams.boldness || 700} min={100} max={900} step={100} onChange={v => updateSetting('lyricParams.boldness', v)} />
                                            <SliderRow label="Outline Width" value={settings.lyricParams.outlineWidth || 0} min={0} max={20} step={1} onChange={v => updateSetting('lyricParams.outlineWidth', v)} />
                                            <div className="mt-2"><ColorInput label="Outline Color" value={settings.lyricParams.outlineColor || '#000000'} onChange={v => updateSetting('lyricParams.outlineColor', v)} /></div>
                                        </div>
                                    </div>
                                    <div className="mt-3 pt-3 border-t border-[#2a2638]">
                                        <Toggle label="Split Long Lines" checked={settings.lyricParams.splitLongLines} onChange={v => updateSetting('lyricParams.splitLongLines', v)} />
                                        {settings.lyricParams.splitLongLines && (
                                            <div className="mt-2">
                                                <SliderRow label="Max Chars" value={settings.lyricParams.maxChars || 30} min={10} max={80} step={1} onChange={v => updateSetting('lyricParams.maxChars', v)} />
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}
                        </ControlGroup>

                        <ControlGroup title="Layers" icon={<StackIcon />}>
                            <Toggle label="Neon Orbit" checked={settings.layers.orbit.active} onChange={v => updateSetting('layers.orbit.active', v)} />
                            {settings.layers.orbit.active && (
                                <div className="pl-3 border-l-2 border-[#2a2638] ml-1 mt-2 mb-4 space-y-2">
                                    <Select 
                                        label="Orbit Style"
                                        value={settings.layers.orbit.style || 'ring'}
                                        options={[{value: 'ring', label: 'Ring'}, {value: 'spiral', label: 'Hypnotic Spiral'}]}
                                        onChange={v => updateSetting('layers.orbit.style', v)}
                                    />
                                    <SliderRow label="Count" value={settings.layers.orbit.count} min={10} max={150} step={5} onChange={v => updateSetting('layers.orbit.count', v)} />
                                    <SliderRow label="Speed" value={settings.layers.orbit.speed} min={-0.05} max={0.05} step={0.001} onChange={v => updateSetting('layers.orbit.speed', v)} />
                                    <SliderRow label="Sensitivity" value={settings.layers.orbit.sensitivity ?? 1.0} min={0} max={3} step={0.1} onChange={v => updateSetting('layers.orbit.sensitivity', v)} />
                                    <SliderRow label="Beat Sync" value={settings.layers.orbit.beatSync ?? 0.2} min={0} max={2} step={0.05} onChange={v => updateSetting('layers.orbit.beatSync', v)} />
                                    <SliderRow label="Spacing" value={settings.layers.orbit.spacing || 1.2} min={0.5} max={3.0} step={0.1} onChange={v => updateSetting('layers.orbit.spacing', v)} />
                                    
                                    <div className="my-2 border-t border-[#2a2638]" />
                                    <Label>Primary Ring</Label>
                                    <SliderRow label="Length" value={settings.layers.orbit.length} min={-2} max={2} step={0.1} onChange={v => updateSetting('layers.orbit.length', v)} />
                                    <SliderRow label="Width" value={settings.layers.orbit.dotSize} min={1} max={10} step={0.5} onChange={v => updateSetting('layers.orbit.dotSize', v)} />
                                    
                                    <div className="my-2 border-t border-[#2a2638]" />
                                    <Label>Secondary Ring</Label>
                                    <SliderRow label="Length" value={settings.layers.orbit.color2Length ?? 1.0} min={-2} max={2} step={0.1} onChange={v => updateSetting('layers.orbit.color2Length', v)} />
                                    <SliderRow label="Width" value={settings.layers.orbit.color2Width ?? 2} min={1} max={10} step={0.5} onChange={v => updateSetting('layers.orbit.color2Width', v)} />
                                </div>
                            )}

                            <Toggle label="Spectrum Bars" checked={settings.layers.bars.active} onChange={v => updateSetting('layers.bars.active', v)} />
                            {settings.layers.bars.active && (
                                    <div className="pl-3 border-l-2 border-[#2a2638] ml-1 mt-2 mb-4 space-y-2">
                                    <Select 
                                        label="Type"
                                        value={settings.layers.bars.type}
                                        options={[{value:'mirror', label:'Mirror'}, {value:'linear', label:'Linear'}, {value:'circle', label:'Circle'}]}
                                        onChange={v => updateSetting('layers.bars.type', v)}
                                    />
                                    <SliderRow label="Beat Sync" value={settings.layers.bars.beatSync || 1} min={0} max={5} step={0.1} onChange={v => updateSetting('layers.bars.beatSync', v)} />
                                    </div>
                            )}

                            <Toggle label="Waveform" checked={settings.layers.wave.active} onChange={v => updateSetting('layers.wave.active', v)} />
                            {settings.layers.wave.active && (
                                <div className="pl-3 border-l-2 border-[#2a2638] ml-1 mt-2 mb-4">
                                    <ColorInput label="Wave Color" value={settings.layers.wave.color} onChange={v => updateSetting('layers.wave.color', v)} />
                                </div>
                            )}

                            <Toggle label="Particles" checked={settings.layers.snow.active} onChange={v => updateSetting('layers.snow.active', v)} />
                            {settings.layers.snow.active && (
                                <div className="pl-3 border-l-2 border-[#2a2638] ml-1 mt-2 mb-4 space-y-2">
                                    <Select 
                                        label="Color Mode"
                                        value={settings.layers.snow.colorMode || 'single'}
                                        options={[
                                            {value: 'single', label: 'Single Color'},
                                            {value: 'rainbow', label: 'Rainbow'},
                                            {value: 'spectrum', label: 'Spectrum (Audio)'}
                                        ]}
                                        onChange={v => updateSetting('layers.snow.colorMode', v)}
                                    />
                                    {(!settings.layers.snow.colorMode || settings.layers.snow.colorMode === 'single') && (
                                        <ColorInput label="Color" value={settings.layers.snow.color} onChange={v => updateSetting('layers.snow.color', v)} />
                                    )}
                                    <SliderRow label="Count" value={settings.layers.snow.count} min={10} max={1000} step={10} onChange={v => updateSetting('layers.snow.count', v)} />
                                    <SliderRow label="Size" value={settings.layers.snow.size} min={0.5} max={10} step={0.5} onChange={v => updateSetting('layers.snow.size', v)} />
                                    <SliderRow label="Speed" value={settings.layers.snow.speed} min={0} max={5} step={0.1} onChange={v => updateSetting('layers.snow.speed', v)} />
                                    <SliderRow label="Beat Sync" value={settings.layers.snow.beatSync} min={0} max={5} step={0.1} onChange={v => updateSetting('layers.snow.beatSync', v)} />
                                </div>
                            )}
                        </ControlGroup>

                        <ControlGroup title="Text & Progress" icon={<TypeIcon />}>
                                <div className="mb-3">
                                    <Label>Custom Text</Label>
                                    <input 
                                    type="text" 
                                    value={settings.textOverlay.text} 
                                    onChange={e => updateSetting('textOverlay.text', (e.target as any).value)} 
                                    className="w-full bg-[#13111c] border border-[#2a2638] rounded p-2 text-xs text-white placeholder-neutral-600 focus:border-fuchsia-500 outline-none" 
                                    placeholder="Artist - Title" 
                                />
                                </div>
                                <Select 
                                label="Animation"
                                value={settings.textOverlay.animation}
                                options={[{value:'none', label:'None'}, {value:'fade', label:'Fade Pulse'}, {value:'slide', label:'Slide'}, {value:'typewriter', label:'Typewriter'}]}
                                onChange={v => updateSetting('textOverlay.animation', v)}
                                />
                                {settings.textOverlay.animation !== 'none' && (
                                    <SliderRow label="Anim Speed" value={settings.textOverlay.animationSpeed} min={0.1} max={5} step={0.1} onChange={v => updateSetting('textOverlay.animationSpeed', v)} />
                                )}
                                <Select 
                                label="Font Family"
                                value={settings.textOverlay.font}
                                options={FONT_OPTIONS}
                                onChange={v => updateSetting('textOverlay.font', v)}
                            />
                                <SliderRow label="Size" value={settings.textOverlay.size} min={20} max={200} step={5} onChange={v => updateSetting('textOverlay.size', v)} />
                                <SliderRow label="X Pos" value={settings.textOverlay.x} min={-1000} max={1000} step={10} onChange={v => updateSetting('textOverlay.x', v)} />
                                <SliderRow label="Y Pos" value={settings.textOverlay.y} min={-1000} max={1000} step={10} onChange={v => updateSetting('textOverlay.y', v)} />
                                
                                <div className="border-t border-[#2a2638] mt-4 pt-4">
                                    <Select 
                                    label="Progress Bar"
                                    value={settings.progressParams.type}
                                    options={[{value:'none', label:'None'}, {value:'bar', label:'Linear Bar'}, {value:'ring', label:'Ring'}]}
                                    onChange={v => updateSetting('progressParams.type', v)}
                                    />
                                    {settings.progressParams.type !== 'none' && (
                                    <>
                                        {settings.progressParams.type === 'bar' && (
                                            <Select 
                                                label="Location"
                                                value={settings.progressParams.location}
                                                options={[{value:'bottom', label:'Bottom'}, {value:'top', label:'Top'}]}
                                                onChange={v => updateSetting('progressParams.location', v)}
                                            />
                                        )}
                                        <div className="mb-2"><ColorInput label="Color" value={settings.progressParams.color} onChange={v => updateSetting('progressParams.color', v)} /></div>
                                        <SliderRow label="Thickness" value={settings.progressParams.thickness} min={1} max={20} step={1} onChange={v => updateSetting('progressParams.thickness', v)} />
                                    </>
                                    )}
                                </div>
                        </ControlGroup>

                        <ControlGroup title="Export Settings" icon={<SlidersIcon />}>
                            <Select 
                                label="Render Engine"
                                value={settings.videoSettings?.renderEngine || 'native'}
                                options={[
                                    {value: 'native', label: 'Native (Fast, .webm/.mp4)'},
                                    {value: 'ffmpeg', label: 'FFmpeg (Slow, Best Quality .mp4)'}
                                ]}
                                onChange={v => updateSetting('videoSettings.renderEngine', v)}
                            />
                            <Select 
                                label="Resolution" 
                                value={settings.videoSettings?.resolutionScale?.toString() || "1"} 
                                options={RESOLUTION_OPTIONS.map(o => ({value: o.value.toString(), label: o.label}))}
                                onChange={v => updateSetting('videoSettings.resolutionScale', parseFloat(v))}
                            />
                            <Select 
                                label="Frame Rate" 
                                value={settings.videoSettings?.fps?.toString() || "60"} 
                                options={FPS_OPTIONS.map(o => ({value: o.value.toString(), label: o.label}))}
                                onChange={v => updateSetting('videoSettings.fps', parseFloat(v))}
                            />
                            <Select 
                                label="Bitrate" 
                                value={settings.videoSettings?.bitrate?.toString() || "12"} 
                                options={BITRATE_OPTIONS.map(o => ({value: o.value.toString(), label: o.label}))}
                                onChange={v => updateSetting('videoSettings.bitrate', parseFloat(v))}
                            />
                        </ControlGroup>
                    </div>

                    <div className="p-5 border-t border-[#2a2638] bg-[#15141b] shrink-0 z-20">
                        {!usingMic ? (
                        <>
                            <div className="flex justify-between text-[10px] font-mono text-neutral-500 mb-2 font-medium">
                                <span>{(currentTime / 60).toFixed(0)}:{(currentTime % 60).toFixed(0).padStart(2,'0')}</span>
                                <span>{(duration / 60).toFixed(0)}:{(duration % 60).toFixed(0).padStart(2,'0')}</span>
                            </div>
                            <input 
                                type="range" 
                                min={0} 
                                max={duration || 100} 
                                value={currentTime} 
                                onChange={(e) => seek(parseFloat((e.target as any).value))} 
                                className="w-full h-1.5 bg-[#2a2638] rounded-full appearance-none cursor-pointer accent-fuchsia-600 hover:accent-fuchsia-500 mb-5"
                            />
                            <div className="flex items-center justify-center gap-6">
                                <button onClick={prevTrack} className="text-neutral-500 hover:text-white transition-colors"><SkipBackIcon/></button>
                                <button onClick={togglePlay} className="w-12 h-12 flex items-center justify-center rounded-full bg-white text-black hover:scale-105 transition-transform shadow-lg shadow-white/10">
                                    {isPlaying ? <PauseIcon /> : <PlayIcon />}
                                </button>
                                <button onClick={nextTrack} className="text-neutral-500 hover:text-white transition-colors"><SkipForwardIcon/></button>
                            </div>
                        </>
                        ) : (
                            <div className="flex items-center justify-center h-24">
                                <div className="flex items-center gap-2 text-red-500 animate-pulse font-bold text-xs uppercase tracking-widest">
                                    <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                                    Live Audio Active
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex-1 bg-[#0f0e17] flex items-center justify-center relative p-8">
                    
                    {isRendering && (
                        <div className="absolute inset-0 bg-[#0f0e17]/98 z-50 flex flex-col items-center justify-center backdrop-blur-xl">
                             {/* ... existing render overlay logic ... */}
                             {isConverting ? (
                                <div className="flex flex-col items-center animate-pulse">
                                    <div className="w-16 h-16 border-4 border-[#2a2638] border-t-fuchsia-500 rounded-full animate-spin mb-4"></div>
                                    <h2 className="text-xl font-bold mb-1 text-fuchsia-400">Encoding MP4...</h2>
                                    <p className="text-neutral-400 text-xs">Finalizing video file...</p>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center w-full max-w-lg px-10">
                                    <div className="relative mb-8">
                                        <div className="w-24 h-24 border-4 border-[#2a2638] border-t-emerald-500 rounded-full animate-spin"></div>
                                        <div className="absolute inset-0 flex items-center justify-center text-xs font-mono text-emerald-400 font-bold">
                                            {renderProgress.toFixed(0)}%
                                        </div>
                                    </div>
                                    
                                    <h2 className="text-3xl font-black mb-2 tracking-tighter text-white uppercase italic">Generating Video</h2>
                                    <p className="text-neutral-500 text-xs mb-8 uppercase tracking-[0.3em] font-bold">Encoding Audio & Visuals</p>
                                    
                                    <div className="w-full h-4 bg-[#13111c] rounded-full overflow-hidden shadow-2xl border border-[#2a2638] relative">
                                        <div 
                                            className="h-full bg-gradient-to-r from-emerald-600 via-teal-500 to-cyan-600 transition-all duration-300 relative shadow-[0_0_20px_rgba(16,185,129,0.5)]" 
                                            style={{ width: `${renderProgress}%` }}
                                        >
                                            <div className="absolute inset-0 bg-white/10 animate-pulse"></div>
                                        </div>
                                    </div>
                                    
                                    <div className="flex justify-between w-full mt-6 px-1">
                                        <div className="flex flex-col">
                                            <span className="text-[10px] text-neutral-600 uppercase font-black tracking-widest">Progress</span>
                                            <span className="text-sm font-mono text-emerald-400 font-bold">{Math.floor(currentTimeRef.current * 60)} Frames</span>
                                        </div>
                                        
                                        {estimatedSecondsRemaining !== null && (
                                            <div className="flex flex-col items-end">
                                                <span className="text-[10px] text-neutral-600 uppercase font-black tracking-widest">Est. Remaining</span>
                                                <span className="text-sm font-mono text-white font-bold">
                                                    {Math.floor(estimatedSecondsRemaining / 60)}m {Math.floor(estimatedSecondsRemaining % 60)}s
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                            <button onClick={cancelRender} className="mt-12 px-6 py-2 border border-neutral-600 text-neutral-400 rounded-full hover:bg-white hover:text-black hover:border-white transition-all text-xs font-bold uppercase tracking-widest">Cancel</button>
                        </div>
                    )}
                    
                    {previewUrl && (
                        <div className="absolute inset-0 bg-[#0f0e17]/95 z-50 flex flex-col items-center justify-center p-8 backdrop-blur-md">
                            <div className="bg-[#1e1b2e] border border-[#2a2638] rounded-2xl p-6 max-w-4xl w-full shadow-2xl flex flex-col items-center">
                                <h2 className="text-2xl font-black mb-4 text-white tracking-tight">RENDER COMPLETE</h2>
                                
                                <div className="w-full aspect-video bg-black rounded-lg overflow-hidden border border-[#2a2638] mb-6 shadow-lg relative group">
                                    <video src={previewUrl} controls autoPlay playsInline loop className="w-full h-full object-contain" />
                                </div>
                                
                                <div className="flex gap-4 w-full">
                                    <button onClick={closePreview} className="flex-1 py-3 rounded-lg font-bold text-sm uppercase tracking-wide bg-[#2a2638] text-neutral-400 hover:bg-[#342f45] hover:text-white transition-all">Close</button>
                                    <button onClick={downloadPreview} className="flex-[2] py-3 rounded-lg font-bold text-sm uppercase tracking-wide bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-900/50 hover:brightness-110 transition-all flex items-center justify-center gap-2">
                                        <span>Download Video ({previewExt.toUpperCase()})</span>
                                        <span className="text-lg">↓</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className={`relative shadow-2xl shadow-black/50 border border-[#2a2638] bg-black transition-all duration-500 ${settings.currentFormat === 'youtube' ? 'aspect-video w-full max-w-6xl' : 'aspect-[9/16] h-[90%]'}`}>
                         <VisualizerCanvas 
                            settings={settings}
                            analyser={analyser}
                            audioCtx={audioCtx}
                            lyrics={processedLyrics}
                            isPlaying={isPlaying}
                            bgImage={bgImage}
                            logoImage={logoImage}
                            currentTime={currentTime}
                            duration={duration}
                            onCanvasRef={handleCanvasRef}
                            getAudioTime={getPreciseTime}
                         />
                         
                         <PlaylistView 
                            tracks={settings.playlist} 
                            currentIndex={settings.currentTrackIndex}
                            onPlayTrack={playTrack}
                            onRemoveTrack={removeTrack}
                            onReorderPlaylist={reorderPlaylist}
                         />
                    </div>
                </div>
            </div>
        </div>
    );
}