import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { useProjectState } from './hooks/useProjectState';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { useExportService } from './hooks/useExportService';
import { EXPORT_PRESETS, FORMATS } from './constants';
import { estimateExportLoad } from './lib/export/exportLoadEstimate';
import { createExportReadinessReport } from './lib/export/exportReadiness';
import { parseLrc } from './lib/utils/lrcParser';
import { createExportHealthReport } from './lib/export/exportHealthReport';
import { generateLrcFromAudio, analyzeTrackMoodAndMetadata } from './lib/services/gemini';
import { createRemasterActivatedState } from './lib/remaster/remasterActivation';
import { renderHighEndRemaster } from './lib/remaster/audioRemaster';
import { remasterTrackOnServer, ServerRemasterError } from './lib/services/remasterTrack';
import { analyzeTrackOnServer } from './lib/services/trackAnalysis';
import { Track, AutoThemeSocial } from './types';

// Sub-components
import { AppHeader } from './components/AppHeader';
import { NavigationSidebar } from './components/NavigationSidebar';
import { SettingsSidebar } from './components/SettingsSidebar';
import { PlayerControls } from './components/PlayerControls';
import { VisualizerCanvas } from './components/VisualizerCanvas';
import { PlaylistView } from './components/PlaylistView';
import { RenderModal } from './components/RenderModal';
import { RenderProgressModal } from './components/RenderProgressModal';
import { LyricsSyncTab } from './components/LyricsSyncTab';
import { useNotification } from './components/NotificationProvider';
import { SocialKitModal } from './components/ui/SocialKitModal';

export default function App() {
    const { showNotification } = useNotification();
    const [dragActive, setDragActive] = useState(false);
    const [currentView, setCurrentView] = useState<'home' | 'ai-sync'>('home');
    const [activeTab, setActiveTab] = useState<'bg' | 'logo' | 'lyrics' | 'playlist'>('bg');
    const [activeRemasterTrackId, setActiveRemasterTrackId] = useState<string | null>(null);
    const [processingRemasterTrackId, setProcessingRemasterTrackId] = useState<string | null>(null);

    // AI Auto-Theme State
    const [socialKitData, setSocialKitData] = useState<AutoThemeSocial | null>(null);
    const [isSocialKitOpen, setIsSocialKitOpen] = useState(false);
    const [isAutoTheming, setIsAutoTheming] = useState(false);
    const [isGeneratingBg, setIsGeneratingBg] = useState(false);

    // A/B Testing State
    const [abTestActive, setAbTestActive] = useState(false);
    const [abTestGenerating, setAbTestGenerating] = useState(false);
    const remasteredBuffersRef = useRef<Record<string, AudioBuffer>>({});

    const isAdvancingRef = useRef(false);

    // 1. Audio Player Hook
    const {
        analyser,
        audioCtx,
        isPlaying,
        currentTime,
        duration,
        togglePlay,
        loadAudioFile,
        seek,
        destStream,
        getPreciseTime,
        audioBuffer,
        suspend,
        resume,
        play,
        hasEnded,
        setOverrideBuffer
    } = useAudioPlayer(showNotification);

    // 2. Project State Hook
    const {
        settings, setSettings, updateSetting,
        customPresets,
        newPresetName, setNewPresetName,
        exportPreset, setExportPreset,
        bgImage, setBgImage,
        bgMediaType, setBgMediaType,
        logoImage, setLogoImage,
        lyrics, setLyrics,
        bgFile, saveBgFile,
        logoFile, saveLogoFile,
        applyPreset, savePreset, loadCustomPreset, deletePreset,
        handlePlaylistLoad, attachLrcToTrack, removeTrack, reorderPlaylist,
        resetSection
    } = useProjectState(showNotification);

    // Keep refs bridging audio to export component
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const bgVideoRef = useRef<HTMLVideoElement>(null);

    // Sync Audio Refs for Export
    const currentTimeRef = useRef(currentTime);
    const durationRef = useRef(duration);
    currentTimeRef.current = currentTime;
    durationRef.current = duration;

    // 3. Export Service Hook
    const {
        isRendering,
        isConverting,
        renderProgress,
        estimatedSecondsRemaining,
        previewUrl,
        previewExt,
        offlineRenderProgress,
        lastOfflineExportReport,
        startRender,
        cancelRender,
        closePreview,
        downloadPreview,
        startOfflineRender,
        cancelOfflineRender
    } = useExportService({
        settings,
        setSettings,
        canvasRef,
        destStream: destStream as MediaStream | null,
        audioCtx: audioCtx as AudioContext | null,
        audioBuffer,
        seek,
        isPlaying,
        togglePlay,
        suspend,
        resume,
        loadAudioFile,
        handleLrcLoad: (file) => attachLrcToTrack(settings.currentTrackIndex, file, loadLrcFile),
        setLyrics,
        currentTimeRef,
        durationRef,
        bgImage,
        logoImage,
        lyrics,
        showNotification
    });

    // Shared LRC file loader — single source of truth (uses parseLrc which handles karaoke word-level timestamps)
    const loadLrcFile = useCallback((file: File) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const text = e.target?.result as string;
            setLyrics(parseLrc(text));
        };
        reader.readAsText(file);
    }, [setLyrics]);

    const handleReferenceLoad = useCallback(async (file: File) => {
        try {
            showNotification('Analyzing reference track...', 'info');
            const analysis = await analyzeTrackOnServer(file, undefined, null);
            updateSetting('referenceTrackAnalysis', analysis);
            showNotification('Reference track matched successfully.', 'success');
        } catch (error: any) {
            console.error(error);
            showNotification(`Failed to load reference track: ${error.message}`, 'error');
        }
    }, [updateSetting, showNotification]);

    const handleAutoTheme = useCallback(async () => {
        const currentTrack = settings.playlist[settings.currentTrackIndex];
        if (!currentTrack) {
            showNotification('No track loaded to analyze.', 'error');
            return;
        }
        
        let lyricsText = lyrics.map(l => l.text).join('\\n');
        
        setIsAutoTheming(true);
        showNotification('AI is analyzing track mood and generating theme...', 'info');
        try {
            const result = await analyzeTrackMoodAndMetadata(lyricsText, currentTrack.name);
            
            updateSetting('bgParams.color1', result.colors.bgGradientStart);
            updateSetting('bgParams.color2', result.colors.bgGradientEnd);
            updateSetting('layers.snow.color', result.colors.particleColor);
            updateSetting('vizSettings.intensity', result.intensity);
            
            setSocialKitData(result.social);
            setIsSocialKitOpen(true);
            showNotification(`Theme applied! Mood: ${result.mood}`, 'success');
        } catch (error: any) {
            console.error(error);
            showNotification('Failed to auto-theme track. ' + error.message, 'error');
        } finally {
            setIsAutoTheming(false);
        }
    }, [settings.playlist, settings.currentTrackIndex, lyrics, updateSetting, showNotification]);

    const handleDetectDrops = useCallback(async (index: number) => {
        const track = settings.playlist[index];
        if (!track) return;
        try {
            showNotification(`Detecting drops for "${track.name}"...`, 'info');
            const base64Audio = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => {
                    const result = reader.result as string;
                    resolve(result.split(',')[1]);
                };
                reader.onerror = reject;
                reader.readAsDataURL(track.file);
            });
            const { analyzeSongStructure } = await import('./lib/services/gemini');
            const structure = await analyzeSongStructure(base64Audio, track.file.type || 'audio/mpeg');
            setSettings(prev => {
                const newPlaylist = [...prev.playlist];
                newPlaylist[index] = { ...newPlaylist[index], songStructure: structure };
                return { ...prev, playlist: newPlaylist };
            });
            showNotification(`Structure detected for "${track.name}"!`, 'success');
        } catch (error: any) {
            console.error('Drop detection failed', error);
            showNotification('Failed to detect drops: ' + error.message, 'error');
        }
    }, [settings.playlist, setSettings, showNotification]);

    const handleGenerateBg = useCallback(async (prompt: string) => {
        setIsGeneratingBg(true);
        showNotification('Generating AI Background...', 'info');
        let retries = 2;
        let success = false;
        
        while (retries >= 0 && !success) {
            try {
                const seed = Math.floor(Math.random() * 10000000);
                const directUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1920&height=1080&nologo=true&seed=${seed}`;
                const proxyUrl = `/api/proxy-image?prompt=${encodeURIComponent(prompt)}`;
                
                let blob: Blob;
                try {
                    // Try our Cloudflare worker proxy first (works in production to bypass CSP)
                    const response = await fetch(proxyUrl, { cache: 'no-store' });
                    if (!response.ok) throw new Error(`Proxy HTTP error: ${response.status}`);
                    blob = await response.blob();
                    
                    if (blob.type.includes('text/html') || blob.size < 1000) {
                        throw new Error('Proxy returned HTML or invalid data (likely local dev mode)');
                    }
                } catch (proxyErr: any) {
                    console.warn(`Proxy failed, falling back to direct Image loading. Error:`, proxyErr.message);
                    // Fallback to direct URL via Image tag (bypasses fetch CSP and works in local dev where proxy isn't available)
                    blob = await new Promise<Blob>((resolve, reject) => {
                        const img = new Image();
                        img.crossOrigin = 'anonymous';
                        img.onload = () => {
                            const canvas = document.createElement('canvas');
                            canvas.width = img.width; canvas.height = img.height;
                            canvas.getContext('2d')?.drawImage(img, 0, 0);
                            canvas.toBlob(b => b ? resolve(b) : reject(new Error('Canvas toBlob failed')), 'image/jpeg', 0.95);
                        };
                        img.onerror = () => reject(new Error('Image element failed to load direct URL'));
                        img.src = directUrl;
                    });
                }
                
                if (blob.type.includes('text/html') || blob.size < 1000) {
                    throw new Error('Received invalid image data from Pollinations');
                }
                
                const file = new File([blob], `ai-bg-${Date.now()}.jpg`, { type: blob.type || 'image/jpeg' });
                saveBgFile(file);
                showNotification('AI Background applied!', 'success');
                success = true;
            } catch (e: any) {
                console.error(`AI BG Error (retries left: ${retries}):`, e);
                retries--;
                if (retries < 0) {
                    showNotification(`Failed to generate: ${e.message}`, 'error');
                } else {
                    await new Promise(r => setTimeout(r, 2000)); // wait before retry
                }
            }
        }
        setIsGeneratingBg(false);
    }, [saveBgFile, showNotification]);

    const playTrack = useCallback(async (index: number) => {
        if (index < 0 || index >= settings.playlist.length) return;
        const track = settings.playlist[index];
        updateSetting('currentTrackIndex', index);
        
        // Reset A/B test state for new track
        setAbTestActive(false);
        setOverrideBuffer(null);
        
        try {
            const buffer = await loadAudioFile(track.file);
            if (Math.abs((track.duration || 0) - buffer.duration) > 0.01) {
                setSettings(prev => ({
                    ...prev,
                    playlist: prev.playlist.map(item => item.id === track.id
                        ? { ...item, duration: buffer.duration }
                        : item
                    )
                }));
            }
            if (track.lyricFile) {
                loadLrcFile(track.lyricFile);
            } else {
                setLyrics([]);
            }
            play(buffer);
        } catch (error) {
            console.error(error);
            showNotification("Failed to load track.", 'error');
        }
    }, [settings.playlist, updateSetting, loadAudioFile, loadLrcFile, setLyrics, play, showNotification, setAbTestActive, setOverrideBuffer, setSettings]);

    const toggleABTest = useCallback(async () => {
        const track = settings.playlist[settings.currentTrackIndex];
        if (!track || !track.analysis) {
            showNotification('Track must be fully analyzed to preview remaster.', 'info');
            return;
        }
        
        if (abTestActive) {
            setAbTestActive(false);
            setOverrideBuffer(null);
            showNotification('Switched to Original Audio', 'info');
            return;
        }

        const cachedBuffer = remasteredBuffersRef.current[track.id];
        if (cachedBuffer) {
            setAbTestActive(true);
            setOverrideBuffer(cachedBuffer);
            showNotification('Switched to Remastered Audio', 'info');
            return;
        }

        setAbTestGenerating(true);
        try {
            showNotification('Preparing remaster for A/B preview...', 'info');
            const result = await renderHighEndRemaster(track.file, track.analysis, {
                referenceAnalysis: settings.referenceTrackAnalysis
            });
            const arrayBuffer = await result.blob.arrayBuffer();
            if (audioCtx) {
                const buffer = await audioCtx.decodeAudioData(arrayBuffer);
                remasteredBuffersRef.current[track.id] = buffer;
                
                // Ensure we haven't skipped to another track
                if (settings.playlist[settings.currentTrackIndex]?.id === track.id) {
                    setAbTestActive(true);
                    setOverrideBuffer(buffer);
                    showNotification('Switched to Remastered Audio', 'info');
                }
            }
        } catch (e: any) {
            console.error(e);
            showNotification('Failed to prepare remaster preview: ' + e.message, 'error');
        } finally {
            setAbTestGenerating(false);
        }
    }, [abTestActive, settings.playlist, settings.currentTrackIndex, settings.referenceTrackAnalysis, audioCtx, setOverrideBuffer, showNotification]);

    const handleGenerateLyrics = useCallback(async (index: number, syncMode: 'auto' | 'karaoke' | 1 | 2 | 3 = 'auto') => {
        const track = settings.playlist[index];
        if (!track) return;
        
        try {
            const reader = new FileReader();
            const base64 = await new Promise<string>((resolve, reject) => {
                reader.readAsDataURL(track.file);
                reader.onload = () => resolve((reader.result as string).split(',')[1]);
                reader.onerror = error => reject(error);
            });

            const result = await generateLrcFromAudio(base64, track.file.type || 'audio/mp3', syncMode);
            const lrcFile = new File([result.lrcContent], `${track.name}.lrc`, { type: 'text/plain' });
            
            await attachLrcToTrack(index, lrcFile, loadLrcFile);
            showNotification(`Lyrics generated for ${track.name}`, 'success');

            // Automatically download the generated LRC file
            const url = URL.createObjectURL(lrcFile);
            const a = document.createElement('a');
            a.href = url;
            a.download = lrcFile.name;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

        } catch (error: any) {
            console.error("AI Sync failed:", error);
            showNotification(`AI Sync failed: ${error.message}`, 'error');
            throw error; // Re-throw so PlaylistView can handle the error state
        }
    }, [settings.playlist, attachLrcToTrack, loadLrcFile, showNotification]);

    const handleRenameTrack = useCallback((index: number, newName: string) => {
        const newPlaylist = [...settings.playlist];
        if (newPlaylist[index]) {
            newPlaylist[index] = { ...newPlaylist[index], name: newName };
            updateSetting('playlist', newPlaylist);
        }
    }, [settings.playlist, updateSetting]);

    const handleActivateRemaster = useCallback((index: number) => {
        const track = settings.playlist[index];
        if (!track) return;

        if (track.analysisStatus === 'pending') {
            showNotification("Remaster analysis is still processing.", 'info');
            return;
        }

        if (!track.analysis) {
            showNotification(track.analysisError || "No remaster analysis is available for this track.", 'error');
            return;
        }

        setSettings(prev => createRemasterActivatedState(prev, track.analysis!));
        setActiveRemasterTrackId(track.id);
        showNotification(`Remaster activated for ${track.name}`, 'success');
    }, [settings.playlist, setSettings, showNotification]);

    const handleReleaseRemaster = useCallback(async (index: number) => {
        const track = settings.playlist[index];
        if (!track || processingRemasterTrackId) return;

        if (track.analysisStatus === 'pending') {
            showNotification("Remaster analysis is still processing.", 'info');
            return;
        }

        if (!track.analysis) {
            showNotification(track.analysisError || "No remaster analysis is available for this track.", 'error');
            return;
        }

        setProcessingRemasterTrackId(track.id);
        try {
            showNotification(`Rendering high-end remaster for ${track.name}...`, 'info');
            let result: Awaited<ReturnType<typeof remasterTrackOnServer>> | Awaited<ReturnType<typeof renderHighEndRemaster>>;
            try {
                result = await remasterTrackOnServer(track.file, track.analysis, {
                    referenceAnalysis: settings.referenceTrackAnalysis
                });
            } catch (serverError: any) {
                if (!(serverError instanceof ServerRemasterError) || serverError.status !== 415) {
                    throw serverError;
                }
                result = await renderHighEndRemaster(track.file, track.analysis, {
                    referenceAnalysis: settings.referenceTrackAnalysis
                });
            }
            const url = URL.createObjectURL(result.blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = result.fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
            const sampleRateLabel = result.sampleRate ? `${Math.round(result.sampleRate / 100) / 10} kHz` : 'release';
            const loudnessLabel = 'outputIntegratedLufs' in result && typeof result.outputIntegratedLufs === 'number'
                ? `, ${result.outputIntegratedLufs.toFixed(1)} LUFS`
                : '';
            const peakLabel = 'outputTruePeakDbfs' in result && typeof result.outputTruePeakDbfs === 'number'
                ? `, ${result.outputTruePeakDbfs.toFixed(1)} dBTP`
                : '';
            const deltaLabel = 'deltaRmsDb' in result && typeof result.deltaRmsDb === 'number'
                ? `, ${result.deltaRmsDb >= 0 ? '+' : ''}${result.deltaRmsDb.toFixed(1)} dB RMS`
                : '';
            const changeLabel = 'materialChange' in result && result.materialChange === 'none'
                ? ' Minimal change detected.'
                : '';
            const reviewLabel = 'releaseReadiness' in result && result.releaseReadiness === 'review'
                ? ' Review recommended.'
                : '';
            const algorithmIntent = 'algorithmIntent' in result
                ? result.algorithmIntent
                : 'profile' in result
                    ? result.profile.algorithmSelection?.intent
                    : null;
            const algorithmLabel = algorithmIntent ? ` AI chain: ${algorithmIntent.replace(/_/g, ' ')}.` : '';
            showNotification(`Remaster ready: ${sampleRateLabel} / ${result.bitDepth || 24}-bit WAV${loudnessLabel}${peakLabel}${deltaLabel}.${algorithmLabel}${changeLabel}${reviewLabel}`, 'success');
        } catch (error: any) {
            console.error("Remaster render failed:", error);
            showNotification(`Remaster render failed: ${error?.message || 'Could not render this track.'}`, 'error');
        } finally {
            setProcessingRemasterTrackId(null);
        }
    }, [processingRemasterTrackId, settings.playlist, settings.referenceTrackAnalysis, showNotification]);

    // Auto Advance logic — guarded against double-fire
    React.useEffect(() => {
        if (hasEnded && settings.playlist.length > 0 && !isAdvancingRef.current) {
            isAdvancingRef.current = true;
            const nextIdx = (settings.currentTrackIndex + 1) % settings.playlist.length;
            playTrack(nextIdx).finally(() => { isAdvancingRef.current = false; });
        }
    }, [hasEnded, settings.playlist, settings.currentTrackIndex, playTrack]);

    const handleDrag = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") setDragActive(true);
        else if (e.type === "dragleave") setDragActive(false);
    }, []);

    const applyMagicVibe = useCallback((media: HTMLImageElement) => {
        try {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (!ctx) return;
            canvas.width = 64; canvas.height = 64;
            ctx.drawImage(media, 0, 0, 64, 64);
            const data = ctx.getImageData(0, 0, 64, 64).data;
            let r = 0, g = 0, b = 0, count = 0;
            for (let i = 0; i < data.length; i += 4) {
                if (data[i + 3] > 128) { r += data[i]; g += data[i + 1]; b += data[i + 2]; count++; }
            }
            if (count === 0) return;
            r = Math.floor(r / count); g = Math.floor(g / count); b = Math.floor(b / count);
            const max = Math.max(r, g, b);
            if (max > 0 && max < 255) {
                const multi = 255 / max;
                r = Math.min(255, Math.floor(r * multi));
                g = Math.min(255, Math.floor(g * multi));
                b = Math.min(255, Math.floor(b * multi));
            }
            const hex = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;

            // Apply magic neon hex to project settings
            updateSetting('layers.snow.color', hex);
            updateSetting('layers.wave.color', hex);
            updateSetting('logoParams.borderColor', hex);
        } catch (e) {
            console.error("Magic vibe failed", e);
        }
    }, [updateSetting]);

    // Process bgFile changes (either loaded from db or uploaded)
    useEffect(() => {
        if (!bgFile) {
            setBgImage(null);
            return;
        }

        if (bgFile.type.startsWith('video/')) {
            const url = URL.createObjectURL(bgFile);
            if (bgVideoRef.current) {
                bgVideoRef.current.src = url;
                bgVideoRef.current.load();
                setBgMediaType('video');
                setBgImage(bgVideoRef.current);
            }
        } else {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    setBgImage(img);
                    setBgMediaType('image');
                    applyMagicVibe(img);
                };
                img.src = e.target?.result as string;
            };
            reader.readAsDataURL(bgFile);
        }
    }, [bgFile, applyMagicVibe, setBgImage, setBgMediaType]);

    // Process logoFile changes
    useEffect(() => {
        if (!logoFile) {
            setLogoImage(null);
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                setLogoImage(img);
                applyMagicVibe(img);
            };
            img.src = e.target?.result as string;
        };
        reader.readAsDataURL(logoFile);
    }, [logoFile, applyMagicVibe, setLogoImage]);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            const files = Array.from(e.dataTransfer.files) as File[];
            const audioFiles = files.filter(f => f.type.startsWith('audio/'));
            if (audioFiles.length > 0) handlePlaylistLoad(audioFiles);
            const imageFile = files.find(f => f.type.startsWith('image/') || f.type.startsWith('video/'));
            if (imageFile) {
                saveBgFile(imageFile);
            }
        }
    }, [handlePlaylistLoad, saveBgFile]);

    // Handle Asset Loads individually outside of drag-drop
    const handleAssetLoad = useCallback((file: File, type: 'bg' | 'logo') => {
        if (type === 'bg') {
            saveBgFile(file);
        } else {
            saveLogoFile(file);
        }
    }, [saveBgFile, saveLogoFile]);

    const currentTrack = settings.playlist[settings.currentTrackIndex];
    const exportLoadEstimate = useMemo(() => estimateExportLoad({
        durationSeconds: duration,
        format: FORMATS[settings.currentFormat],
        videoSettings: settings.videoSettings
    }), [duration, settings.currentFormat, settings.videoSettings]);
    const exportHealthReport = useMemo(() => createExportHealthReport(settings, exportLoadEstimate), [settings, exportLoadEstimate]);
    const exportReadinessReport = useMemo(() => createExportReadinessReport({
        settings,
        playbackDuration: duration,
        lyricsLoaded: lyrics.length > 0,
        bgLoaded: !!bgImage,
        logoLoaded: !!logoImage,
        exportHealthReport
    }), [settings, duration, lyrics.length, bgImage, logoImage, exportHealthReport]);

    const applyExportPresetById = useCallback((id: string) => {
        setExportPreset(id);
        const preset = EXPORT_PRESETS[id];
        if (preset) updateSetting('videoSettings', { ...settings.videoSettings, ...preset.settings });
    }, [setExportPreset, settings.videoSettings, updateSetting]);

    const handleExportClick = useCallback(() => {
        if (settings.videoSettings.renderMode === 'offline' && exportLoadEstimate.recommendPresetId && exportHealthReport.shouldConfirmBeforeExport) {
            const shouldApplySafePreset = window.confirm(
                `${exportLoadEstimate.summary}\n${exportLoadEstimate.detail}\nEstimated file: ${exportHealthReport.estimatedFileSizeLabel}\nEstimated render time: ${exportHealthReport.estimatedRenderTimeLabel}\n\nOK: switch to Long Video M1 Safe preset\nCancel: export anyway`
            );

            if (shouldApplySafePreset) {
                applyExportPresetById(exportLoadEstimate.recommendPresetId);
                return;
            }
        }

        if (settings.videoSettings.renderMode === 'offline') {
            startOfflineRender();
        } else {
            startRender();
        }
    }, [applyExportPresetById, exportHealthReport, exportLoadEstimate, settings.videoSettings.renderMode, startOfflineRender, startRender]);

    return (
        <div
            className="flex flex-col h-screen bg-[#0f0e17] text-white font-sans overflow-hidden selection:bg-fuchsia-500/30 font-rajdhani"
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
        >
            <video ref={bgVideoRef} className="hidden" loop muted playsInline crossOrigin="anonymous" />

            {dragActive && (
                <div className="absolute inset-0 z-50 bg-fuchsia-900/80 backdrop-blur-sm flex items-center justify-center border-4 border-dashed border-white m-4 rounded-3xl animate-pulse pointer-events-none">
                    <div className="text-center">
                        <div className="text-6xl mb-4">📂</div>
                        <h2 className="text-5xl font-black uppercase tracking-tighter" style={{ fontFamily: "'Orbitron', sans-serif" }}>Drop Files Here</h2>
                        <p className="mt-2 text-fuchsia-200 font-medium">Audio, Images, Videos, or Lyrics (.lrc)</p>
                    </div>
                </div>
            )}

            <AppHeader
                transparentMode={settings.transparentMode}
                toggleTransparentMode={() => updateSetting('transparentMode', !settings.transparentMode)}
                renderMode={settings.videoSettings.renderMode}
                isRendering={isRendering}
                hasDuration={duration > 0}
                onExportClick={handleExportClick}
            />

            <div className="flex flex-1 overflow-hidden">
                <NavigationSidebar
                    currentView={currentView}
                    setCurrentView={setCurrentView}
                    transparentMode={settings.transparentMode}
                />

                {currentView === 'ai-sync' ? (
                    <div className="flex-1 overflow-hidden relative z-10 w-full bg-[#0f0e17]">
                        <LyricsSyncTab onApplyLyrics={(newLyrics) => {
                            setLyrics(newLyrics);
                            setCurrentView('home');
                        }} />
                    </div>
                ) : (
                    <div className="flex-1 flex overflow-hidden">
                        <SettingsSidebar
                            settings={settings}
                            updateSetting={updateSetting}
                            activeTab={activeTab}
                            setActiveTab={setActiveTab}
                            customPresets={customPresets}
                            savePreset={savePreset}
                            newPresetName={newPresetName}
                            setNewPresetName={setNewPresetName}
                            loadCustomPreset={loadCustomPreset}
                            deletePreset={deletePreset}
                            applyPreset={applyPreset}
                            handlePlaylistLoad={handlePlaylistLoad}
                            handleLrcLoad={loadLrcFile}
                            handleAssetLoad={handleAssetLoad}
                            handleReferenceLoad={handleReferenceLoad}
                            lyricsLoaded={lyrics.length > 0}
                            bgLoaded={!!bgImage}
                            logoLoaded={!!logoImage}
                            playTrack={playTrack}
                            EXPORT_PRESETS={EXPORT_PRESETS}
                            applyExportPreset={applyExportPresetById}
                            exportPreset={exportPreset}
                            exportLoadEstimate={exportLoadEstimate}
                            exportHealthReport={exportHealthReport}
                            exportReadinessReport={exportReadinessReport}
                            lastOfflineExportReport={lastOfflineExportReport}
                            resetSection={resetSection}
                            onAutoTheme={handleAutoTheme}
                            isAutoTheming={isAutoTheming}
                            onGenerateBg={handleGenerateBg}
                            isGeneratingBg={isGeneratingBg}
                        />

                        <div className="flex-1 flex flex-col relative overflow-hidden bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-fuchsia-900/10 via-[#0f0e17] to-black border-x border-white/5">
                            
                            {/* --- FORMAT TOGGLE (ASPECT RATIO) --- */}
                            <div className="absolute top-4 right-8 z-30 flex bg-black/40 backdrop-blur-md rounded-lg border border-white/10 p-1 shadow-lg">
                                <button
                                    onClick={() => updateSetting('currentFormat', 'youtube')}
                                    className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest rounded-md transition-all ${settings.currentFormat === 'youtube' ? 'bg-fuchsia-600 text-white shadow-inner' : 'text-neutral-400 hover:text-white hover:bg-white/10'}`}
                                >
                                    16:9 (YouTube)
                                </button>
                                <button
                                    onClick={() => updateSetting('currentFormat', 'tiktok')}
                                    className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest rounded-md transition-all ${settings.currentFormat === 'tiktok' ? 'bg-fuchsia-600 text-white shadow-inner' : 'text-neutral-400 hover:text-white hover:bg-white/10'}`}
                                >
                                    9:16 (TikTok)
                                </button>
                            </div>

                            <div className="flex-1 relative flex items-center justify-center mt-16 mb-6 mx-8 z-10 perspective-2000 min-h-0">
                                {/* Aspect Ratio Wrapper */}
                                <div 
                                    className="relative flex items-center justify-center transition-all duration-500 mx-auto"
                                    style={{
                                        aspectRatio: settings.currentFormat === 'tiktok' ? '9/16' : '16/9',
                                        height: settings.currentFormat === 'tiktok' ? '100%' : 'auto',
                                        width: settings.currentFormat === 'tiktok' ? 'auto' : '100%',
                                        maxHeight: '100%',
                                        maxWidth: '100%'
                                    }}
                                >
                                    <div className={`absolute -inset-1 transition-opacity duration-500 pointer-events-none rounded-2xl border-2 ${settings.transparentMode ? 'opacity-0' : 'opacity-100 border-white/5 bg-gradient-to-br from-white/5 to-transparent'}`}></div>
                                    <div className={`absolute inset-0 transition-opacity duration-500 pointer-events-none rounded-xl border ${settings.transparentMode ? 'opacity-0' : 'opacity-100 border-fuchsia-500/20 shadow-[0_0_80px_rgba(192,38,211,0.1),inset_0_0_100px_rgba(0,0,0,0.5)]'}`}></div>

                                    <div className="w-full h-full relative z-10 rounded-lg overflow-hidden shadow-2xl shadow-black transform transition-transform duration-700 hover:scale-[1.005]">
                                        <VisualizerCanvas
                                            settings={settings}
                                            analyser={analyser}
                                            audioCtx={audioCtx}
                                            bgImage={bgImage}
                                            logoImage={logoImage}
                                            lyrics={lyrics}
                                            currentTime={currentTime}
                                            duration={duration}
                                            isPlaying={isPlaying}
                                            getAudioTime={getPreciseTime}
                                            onCanvasReady={(ref) => (canvasRef as React.MutableRefObject<HTMLCanvasElement>).current = ref}
                                        />
                                    </div>
                                </div>
                            </div>

                            <PlayerControls
                                currentTime={currentTime}
                                duration={duration}
                                isPlaying={isPlaying}
                                seek={seek}
                                togglePlay={togglePlay}
                                prevTrack={() => playTrack(settings.currentTrackIndex - 1)}
                                nextTrack={() => playTrack(settings.currentTrackIndex + 1)}
                                transparentMode={settings.transparentMode}
                                abTestActive={abTestActive}
                                abTestGenerating={abTestGenerating}
                                toggleABTest={toggleABTest}
                                hasAnalysis={!!settings.playlist[settings.currentTrackIndex]?.analysis}
                            />
                        </div>

                        {settings.showTracklist && (
                            <div className={`w-[var(--sidebar-right-width)] flex flex-col shrink-0 transition-all ${settings.transparentMode ? 'bg-black/20 border-transparent backdrop-blur-md' : 'bg-[var(--bg-surface)] border-l border-white/5'}`}>
                                <PlaylistView
                                    tracks={settings.playlist}
                                    currentIndex={settings.currentTrackIndex}
                                    onPlayTrack={playTrack}
                                    onRemoveTrack={removeTrack}
                                    onReorderPlaylist={reorderPlaylist}
                                    onAttachLyrics={(index, file) => attachLrcToTrack(index, file, loadLrcFile)}
                                    onGenerateLyrics={handleGenerateLyrics}
                                    onRenameTrack={handleRenameTrack}
                                    onDetectDrops={handleDetectDrops}
                                    onActivateRemaster={handleActivateRemaster}
                                    onReleaseRemaster={handleReleaseRemaster}
                                    activeRemasterTrackId={activeRemasterTrackId}
                                    processingRemasterTrackId={processingRemasterTrackId}
                                    opacity={settings.playlistParams.opacity}
                                    blur={settings.playlistParams.style === 'sad-style' ? 0 : 4}
                                    fontSize={settings.playlistParams.fontSize}
                                    fontFamily={settings.playlistParams.style === 'sad-style' ? "'Montserrat', sans-serif" : "'Roboto', sans-serif"}
                                    activeIndicatorScale={settings.playlistParams.activeIndicatorScale || 1.0}
                                />
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Modal UIs */}
            <SocialKitModal 
                isOpen={isSocialKitOpen} 
                onClose={() => setIsSocialKitOpen(false)} 
                socialData={socialKitData} 
            />

            {offlineRenderProgress ? (
                <RenderProgressModal
                    progress={offlineRenderProgress}
                    onCancel={cancelOfflineRender}
                />
            ) : (
                <RenderModal
                    isRendering={isRendering}
                    isConverting={isConverting}
                    renderProgress={renderProgress}
                    currentTime={currentTime}
                    estimatedSecondsRemaining={estimatedSecondsRemaining}
                    cancelRender={cancelRender}
                    previewUrl={previewUrl}
                    previewExt={previewExt}
                    closePreview={closePreview}
                    downloadPreview={downloadPreview}
                />
            )}
        </div>
    );
}
