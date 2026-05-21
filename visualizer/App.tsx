import React, { useState, useCallback, useMemo, useRef } from 'react';
import { useProjectState } from './hooks/useProjectState';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { useExportService } from './hooks/useExportService';
import { EXPORT_PRESETS, FORMATS } from './constants';
import { estimateExportLoad } from './lib/export/exportLoadEstimate';
import { createExportHealthReport } from './lib/export/exportHealthReport';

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

export default function App() {
    const [dragActive, setDragActive] = useState(false);
    const [currentView, setCurrentView] = useState<'home' | 'ai-sync'>('home');
    const [activeTab, setActiveTab] = useState<'bg' | 'logo' | 'lyrics' | 'playlist'>('bg');
    const [showAdvancedExport, setShowAdvancedExport] = useState(false);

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
        startMic,
        stopMic,
        usingMic,
        audioBuffer,
        suspend,
        resume,
        play,
        hasEnded
    } = useAudioPlayer();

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
        applyPreset, savePreset, loadCustomPreset, deletePreset,
        handlePlaylistLoad, attachLrcToTrack, removeTrack, reorderPlaylist
    } = useProjectState();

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
        handleLrcLoad: (file) => attachLrcToTrack(settings.currentTrackIndex, file, (f) => { // Temp hook logic for lrc mapping
            const reader = new FileReader();
            reader.onload = (e) => {
                let text = e.target?.result as string;
                text = text.replace(/^\uFEFF/, '');
                const lines = text.split(/\r?\n/);
                const parsed: any[] = [];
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
                        parsed.push({ time: startTime, text: cleanLine.trim() });
                    }
                });
                setLyrics(parsed);
            };
            reader.readAsText(f);
        }),
        setLyrics,
        currentTimeRef,
        durationRef,
        bgImage,
        logoImage,
        lyrics
    });

    // Auto Advance logic
    React.useEffect(() => {
        if (hasEnded && settings.playlist.length > 0 && settings.inputType === 'file') {
            const nextIdx = (settings.currentTrackIndex + 1) % settings.playlist.length;
            playTrack(nextIdx);
        }
    }, [hasEnded, settings.playlist, settings.inputType, settings.currentTrackIndex]);

    const playTrack = async (index: number) => {
        if (index < 0 || index >= settings.playlist.length) return;
        const track = settings.playlist[index];
        updateSetting('currentTrackIndex', index);
        try {
            const buffer = await loadAudioFile(track.file);
            if (track.lyricFile) {
                // Read lyrics implementation 
                // Using the inline loader built in the Export hook for now to avoid duplications
            } else {
                setLyrics([]);
            }
            play(buffer);
        } catch (error) {
            console.error(error);
            alert("Failed to load track.");
        }
    };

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
                if (imageFile.type.startsWith('video/')) {
                    const url = URL.createObjectURL(imageFile as Blob);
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
                    reader.readAsDataURL(imageFile);
                }
            }
        }
    }, [handlePlaylistLoad, applyMagicVibe]);

    // Handle Asset Loads individually outside of drag-drop
    const handleAssetLoad = (file: File, type: 'bg' | 'logo') => {
        if (type === 'bg' && file.type.startsWith('video/')) {
            const url = URL.createObjectURL(file as Blob);
            if (bgVideoRef.current) {
                bgVideoRef.current.src = url;
                bgVideoRef.current.load();
                setBgMediaType('video');
                setBgImage(bgVideoRef.current);
            }
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                if (type === 'bg') {
                    setBgImage(img);
                    setBgMediaType('image');
                } else {
                    setLogoImage(img);
                }
                applyMagicVibe(img);
            }
            img.src = e.target?.result as string;
        };
        reader.readAsDataURL(file);
    };

    const currentTrack = settings.playlist[settings.currentTrackIndex];
    const exportLoadEstimate = useMemo(() => estimateExportLoad({
        durationSeconds: duration,
        format: FORMATS[settings.currentFormat],
        videoSettings: settings.videoSettings
    }), [duration, settings.currentFormat, settings.videoSettings]);
    const exportHealthReport = useMemo(() => createExportHealthReport(settings, exportLoadEstimate), [settings, exportLoadEstimate]);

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
                            stopMic={stopMic}
                            startMic={startMic}
                            handlePlaylistLoad={handlePlaylistLoad}
                            handleLrcLoad={(file) => attachLrcToTrack(settings.currentTrackIndex, file, () => {
                                const reader = new FileReader();
                                reader.onload = (e) => {
                                    let text = e.target?.result as string;
                                    text = text.replace(/^\uFEFF/, '');
                                    const lines = text.split(/\r?\n/);
                                    const parsed: any[] = [];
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
                                            parsed.push({ time: startTime, text: cleanLine.trim() });
                                        }
                                    });
                                    setLyrics(parsed);
                                };
                                reader.readAsText(file);
                            })}
                            handleAssetLoad={handleAssetLoad}
                            lyricsLoaded={lyrics.length > 0}
                            bgLoaded={!!bgImage}
                            logoLoaded={!!logoImage}
                            playTrack={playTrack}
                            EXPORT_PRESETS={EXPORT_PRESETS}
                            applyExportPreset={applyExportPresetById}
                            exportPreset={exportPreset}
                            exportLoadEstimate={exportLoadEstimate}
                            exportHealthReport={exportHealthReport}
                            lastOfflineExportReport={lastOfflineExportReport}
                            showAdvancedExport={showAdvancedExport}
                            setShowAdvancedExport={setShowAdvancedExport}
                        />

                        <div className="flex-1 flex flex-col relative overflow-hidden bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-fuchsia-900/10 via-[#0f0e17] to-black border-x border-white/5">
                            <div className="flex-1 relative flex items-center justify-center mt-6 mb-2 mx-8 z-10 perspective-2000">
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

                            <PlayerControls
                                currentTime={currentTime}
                                duration={duration}
                                isPlaying={isPlaying}
                                usingMic={usingMic}
                                seek={seek}
                                togglePlay={togglePlay}
                                prevTrack={() => playTrack(settings.currentTrackIndex - 1)}
                                nextTrack={() => playTrack(settings.currentTrackIndex + 1)}
                                transparentMode={settings.transparentMode}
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
                                    onAttachLyrics={(index, file) => attachLrcToTrack(index, file, (f) => {
                                        const reader = new FileReader();
                                        reader.onload = (e) => {
                                            let text = e.target?.result as string;
                                            text = text.replace(/^\uFEFF/, '');
                                            const lines = text.split(/\r?\n/);
                                            const parsed: any[] = [];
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
                                                    parsed.push({ time: startTime, text: cleanLine.trim() });
                                                }
                                            });
                                            setLyrics(parsed);
                                        };
                                        reader.readAsText(f);
                                    })}
                                    opacity={settings.playlistParams.opacity}
                                    blur={settings.playlistParams.style === 'sad-style' ? 0 : 4}
                                    fontSize={settings.playlistParams.fontSize}
                                    fontFamily={settings.playlistParams.style === 'sad-style' ? "'Montserrat', sans-serif" : "'Roboto', sans-serif"}
                                />
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Modal UIs */}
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
