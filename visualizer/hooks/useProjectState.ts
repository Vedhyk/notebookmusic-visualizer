import { useState, useCallback, useEffect } from 'react';
import { AppState, Preset, LyricLine, Track } from '../types';
import { DEFAULT_STATE, GENRE_PRESETS } from '../constants';
import { storeFile, getFile, deleteFile } from '../lib/utils/db';
import { analyzeTrackOnServer } from '../lib/services/trackAnalysis';

const PRESETS_KEY = 'notebook_music_presets_v2';
const SETTINGS_KEY = 'notebook_music_settings_v3';

const LEGACY_ORBIT_DEFAULTS = {
    count: 60,
    count2: 90,
    radiusScale: 1,
    speed: 0.002,
    beatSync: 0.2,
    sensitivity: 1,
};

const upgradeLegacyDefault = (value: number | undefined, legacyValue: number, currentValue: number) => {
    return value === undefined || value === legacyValue ? currentValue : value;
};

export function normalizeRestoredSettings(savedSettings: AppState): AppState {
    const savedLayers = savedSettings.layers ?? DEFAULT_STATE.layers;
    const savedOrbit = savedLayers.orbit ?? DEFAULT_STATE.layers.orbit;

    const orbit = {
        ...DEFAULT_STATE.layers.orbit,
        ...savedOrbit,
        count: upgradeLegacyDefault(savedOrbit.count, LEGACY_ORBIT_DEFAULTS.count, DEFAULT_STATE.layers.orbit.count),
        count2: upgradeLegacyDefault(savedOrbit.count2, LEGACY_ORBIT_DEFAULTS.count2, DEFAULT_STATE.layers.orbit.count2),
        radiusScale: upgradeLegacyDefault(savedOrbit.radiusScale, LEGACY_ORBIT_DEFAULTS.radiusScale, DEFAULT_STATE.layers.orbit.radiusScale),
        speed: upgradeLegacyDefault(savedOrbit.speed, LEGACY_ORBIT_DEFAULTS.speed, DEFAULT_STATE.layers.orbit.speed),
        beatSync: upgradeLegacyDefault(savedOrbit.beatSync, LEGACY_ORBIT_DEFAULTS.beatSync, DEFAULT_STATE.layers.orbit.beatSync),
        sensitivity: upgradeLegacyDefault(savedOrbit.sensitivity, LEGACY_ORBIT_DEFAULTS.sensitivity, DEFAULT_STATE.layers.orbit.sensitivity),
    };

    return {
        ...DEFAULT_STATE,
        ...savedSettings,
        bgParams: { ...DEFAULT_STATE.bgParams, ...savedSettings.bgParams },
        logoParams: { ...DEFAULT_STATE.logoParams, ...savedSettings.logoParams },
        lyricParams: { ...DEFAULT_STATE.lyricParams, ...savedSettings.lyricParams },
        textOverlay: { ...DEFAULT_STATE.textOverlay, ...savedSettings.textOverlay },
        progressParams: { ...DEFAULT_STATE.progressParams, ...savedSettings.progressParams },
        layers: {
            ...DEFAULT_STATE.layers,
            ...savedLayers,
            orbit,
            bars: { ...DEFAULT_STATE.layers.bars, ...savedLayers.bars },
            wave: { ...DEFAULT_STATE.layers.wave, ...savedLayers.wave },
            snow: { ...DEFAULT_STATE.layers.snow, ...savedLayers.snow },
        },
        vizSettings: { ...DEFAULT_STATE.vizSettings, ...savedSettings.vizSettings },
        videoSettings: { ...DEFAULT_STATE.videoSettings, ...savedSettings.videoSettings },
        playlistParams: { ...DEFAULT_STATE.playlistParams, ...savedSettings.playlistParams },
    };
}

export function useProjectState(showNotification?: (message: string, type?: 'info' | 'success' | 'error') => void) {
    const [settings, setSettings] = useState<AppState>(DEFAULT_STATE);
    const [customPresets, setCustomPresets] = useState<Preset[]>([]);
    const [newPresetName, setNewPresetName] = useState('');
    const [exportPreset, setExportPreset] = useState('m1safe');

    // Core Media State
    const [bgImage, setBgImage] = useState<HTMLImageElement | HTMLVideoElement | null>(null);
    const [bgMediaType, setBgMediaType] = useState<'image' | 'video'>('image');
    const [logoImage, setLogoImage] = useState<HTMLImageElement | null>(null);
    const [lyrics, setLyrics] = useState<LyricLine[]>([]);

    // File Persistence and Initialization states
    const [bgFile, setBgFile] = useState<File | null>(null);
    const [logoFile, setLogoFile] = useState<File | null>(null);
    const [isInitialized, setIsInitialized] = useState(false);

    // Initialization routine: loads presets, settings, and restores files from IndexedDB
    useEffect(() => {
        async function init() {
            try {
                const savedPresets = window.localStorage.getItem(PRESETS_KEY);
                if (savedPresets) {
                    const parsed = JSON.parse(savedPresets);
                    setCustomPresets(Array.isArray(parsed) ? parsed : []);
                }

                const savedSettingsStr = window.localStorage.getItem(SETTINGS_KEY);
                if (savedSettingsStr) {
                    const savedSettings = JSON.parse(savedSettingsStr) as AppState;
                    
                    const restoredPlaylist: Track[] = [];
                    const savedPlaylist = Array.isArray(savedSettings.playlist) ? savedSettings.playlist : [];
                    for (const trackMeta of savedPlaylist) {
                        const audioBlob = await getFile(`track_audio_${trackMeta.id}`);
                        if (audioBlob) {
                            const audioFile = new File([audioBlob], trackMeta.name + '.mp3', { type: audioBlob.type || 'audio/mpeg' });
                            const track: Track = {
                                id: trackMeta.id,
                                file: audioFile,
                                name: trackMeta.name,
                                duration: trackMeta.duration,
                                analysisStatus: (trackMeta as any).analysisStatus,
                                analysis: (trackMeta as any).analysis,
                                analysisError: (trackMeta as any).analysisError
                            };
                            
                            if ((trackMeta as any).hasLyricFile) {
                                const lyricBlob = await getFile(`track_lyric_${trackMeta.id}`);
                                if (lyricBlob) {
                                    track.lyricFile = new File([lyricBlob], trackMeta.name + '.lrc', { type: lyricBlob.type || 'text/plain' });
                                }
                            }
                            restoredPlaylist.push(track);
                        }
                    }

                    const bgBlob = await getFile('custom_bg');
                    if (bgBlob) {
                        const file = new File([bgBlob], 'custom_bg', { type: bgBlob.type });
                        setBgFile(file);
                    }
                    const logoBlob = await getFile('custom_logo');
                    if (logoBlob) {
                        const file = new File([logoBlob], 'custom_logo', { type: logoBlob.type });
                        setLogoFile(file);
                    }

                    setSettings({
                        ...normalizeRestoredSettings(savedSettings),
                        playlist: restoredPlaylist
                    });
                }
            } catch (e) {
                console.error("Failed to restore app state", e);
            } finally {
                setIsInitialized(true);
            }
        }
        init();
    }, []);

    // Auto-save settings metadata changes to localStorage (omitting non-serializable File objects)
    useEffect(() => {
        if (!isInitialized) return;
        try {
            const serialized = {
                ...settings,
                playlist: settings.playlist.map(t => ({
                    id: t.id,
                    name: t.name,
                    duration: t.duration,
                    hasLyricFile: !!t.lyricFile,
                    analysisStatus: t.analysisStatus,
                    analysis: t.analysis,
                    analysisError: t.analysisError
                }))
            };
            window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(serialized));
        } catch (e) {
            console.error("Failed to save settings to localStorage", e);
        }
    }, [settings, isInitialized]);

    const saveBgFile = useCallback(async (file: File | null) => {
        setBgFile(file);
        if (file) {
            await storeFile('custom_bg', file);
        } else {
            await deleteFile('custom_bg');
            setBgImage(null);
        }
    }, [setBgImage]);

    const saveLogoFile = useCallback(async (file: File | null) => {
        setLogoFile(file);
        if (file) {
            await storeFile('custom_logo', file);
        } else {
            await deleteFile('custom_logo');
            setLogoImage(null);
        }
    }, [setLogoImage]);


    const updateSetting = useCallback((path: string, value: any) => {
        setSettings(prev => {
            const keys = path.split('.');
            if (keys.length === 1) return { ...prev, [keys[0]]: value };
            if (keys.length === 2) {
                const layer = prev[keys[0] as keyof AppState] as any;
                return { ...prev, [keys[0]]: { ...layer, [keys[1]]: value } };
            }
            if (keys.length === 3 && keys[0] === 'layers') {
                const l = { ...prev.layers } as any;
                l[keys[1]] = { ...l[keys[1]], [keys[2]]: value };
                return { ...prev, [keys[0]]: l };
            }
            return prev;
        });
    }, []);

    const applyPreset = useCallback((genre: string) => {
        if (GENRE_PRESETS[genre]) {
            setSettings(prev => ({
                ...prev,
                ...JSON.parse(JSON.stringify(GENRE_PRESETS[genre])),
                videoSettings: prev.videoSettings,
                transparentMode: prev.transparentMode
            }));
        }
    }, [setSettings]);

    const savePreset = useCallback(() => {
        if (!newPresetName.trim()) return;
        const newPreset: Preset = {
            name: newPresetName.trim(),
            data: JSON.parse(JSON.stringify(settings))
        };
        const updated = [...customPresets, newPreset];
        setCustomPresets(updated);
        try {
            (window as any).localStorage.setItem(PRESETS_KEY, JSON.stringify(updated));
        } catch (e) { console.error(e); }
        setNewPresetName('');
    }, [newPresetName, settings, customPresets, setCustomPresets, setNewPresetName]);

    const loadCustomPreset = useCallback((preset: Preset) => {
        setSettings(prev => ({ ...DEFAULT_STATE, ...preset.data, transparentMode: prev.transparentMode }));
    }, [setSettings]);

    const deletePreset = useCallback((index: number) => {
        if ((window as any).confirm("Delete this preset?")) {
            const updated = customPresets.filter((_, i) => i !== index);
            setCustomPresets(updated);
            (window as any).localStorage.setItem(PRESETS_KEY, JSON.stringify(updated));
        }
    }, [customPresets, setCustomPresets]);

    const updateTrackAnalysis = useCallback(async (
        trackId: string,
        file: File,
        metadata: Record<string, unknown>,
        optionalLyrics?: string | null
    ) => {
        try {
            const analysis = await analyzeTrackOnServer(file, metadata, optionalLyrics);
            setSettings(prev => ({
                ...prev,
                playlist: prev.playlist.map(track => track.id === trackId
                    ? {
                        ...track,
                        analysisStatus: 'completed',
                        analysis,
                        analysisError: undefined
                    }
                    : track
                )
            }));
        } catch (error: any) {
            console.warn("Server-side track analysis failed", error);
            setSettings(prev => ({
                ...prev,
                playlist: prev.playlist.map(track => track.id === trackId
                    ? {
                        ...track,
                        analysisStatus: 'error',
                        analysisError: error?.message || 'Server-side track analysis failed.'
                    }
                    : track
                )
            }));
        }
    }, [setSettings]);

    const createTrackAnalysisMetadata = useCallback((file: File, trackName: string) => ({
        title: trackName,
        file_name: file.name,
        mime_type: file.type || 'application/octet-stream',
        file_size_bytes: file.size,
        source: 'playlist_queue_upload'
    }), []);

    const handlePlaylistLoad = useCallback(async (files: File[]) => {
        const audioFiles = files.filter(f => f.type.startsWith('audio/'));
        if (audioFiles.length === 0) {
            if (showNotification) showNotification("No valid audio files found.", 'error');
            else alert("No valid audio files found.");
            return;
        }

        const newTracks: Track[] = [];
        for (const f of audioFiles) {
            const trackId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substr(2, 9);
            try {
                await storeFile(`track_audio_${trackId}`, f);
                const trackName = f.name.replace(/\.[^/.]+$/, "");
                newTracks.push({
                    id: trackId,
                    file: f,
                    name: trackName,
                    duration: 0,
                    analysisStatus: 'pending'
                });
            } catch (e) {
                console.error("Failed to store track in database", e);
            }
        }

        setSettings(prev => ({
            ...prev,
            playlist: [...prev.playlist, ...newTracks],
            currentTrackIndex: prev.playlist.length === 0 ? 0 : prev.currentTrackIndex
        }));

        for (const track of newTracks) {
            void updateTrackAnalysis(
                track.id,
                track.file,
                createTrackAnalysisMetadata(track.file, track.name)
            );
        }
    }, [setSettings, showNotification, updateTrackAnalysis, createTrackAnalysisMetadata]);

    const attachLrcToTrack = useCallback(async (index: number, file: File, handleLrcLoadFn: (file: File) => void) => {
        const ext = file.name.split('.').pop()?.toLowerCase();
        if (ext !== 'lrc' && ext !== 'txt') {
            if (showNotification) showNotification("Please select a .lrc or .txt file", 'error');
            else alert("Please select a .lrc or .txt file");
            return;
        }

        const track = settings.playlist[index];
        if (!track) return;

        try {
            await storeFile(`track_lyric_${track.id}`, file);
        } catch (e) {
            console.error("Failed to store lyric file in database", e);
        }

        setSettings(prev => {
            if (index < 0 || index >= prev.playlist.length) return prev;
            const newPlaylist = [...prev.playlist];
            newPlaylist[index] = {
                ...newPlaylist[index],
                lyricFile: file
            };
            if (index === prev.currentTrackIndex) {
                handleLrcLoadFn(file);
            }
            return { ...prev, playlist: newPlaylist };
        });

        const lyricText = await file.text().catch(() => null);
        void updateTrackAnalysis(
            track.id,
            track.file,
            {
                ...createTrackAnalysisMetadata(track.file, track.name),
                lyric_file_name: file.name,
                source: 'playlist_queue_lyrics_attach'
            },
            lyricText
        );
    }, [settings.playlist, showNotification, updateTrackAnalysis, createTrackAnalysisMetadata]);

    const removeTrack = useCallback(async (index: number) => {
        let trackIdToRemove: string | null = null;
        setSettings(prev => {
            const track = prev.playlist[index];
            if (track) trackIdToRemove = track.id;

            const newPlaylist = prev.playlist.filter((_, i) => i !== index);
            let nextIndex = prev.currentTrackIndex;
            if (index === prev.currentTrackIndex) {
                nextIndex = -1; // Reset if playing track removed
            } else if (index < prev.currentTrackIndex) {
                nextIndex -= 1;
            }
            return {
                ...prev,
                playlist: newPlaylist,
                currentTrackIndex: nextIndex
            };
        });

        if (trackIdToRemove) {
            try {
                await deleteFile(`track_audio_${trackIdToRemove}`);
                await deleteFile(`track_lyric_${trackIdToRemove}`);
            } catch (e) {
                console.error("Failed to delete track files from database", e);
            }
        }
    }, []);

    const reorderPlaylist = useCallback((fromIndex: number, toIndex: number) => {
        setSettings(prev => {
            const newPlaylist = [...prev.playlist];
            const [moved] = newPlaylist.splice(fromIndex, 1);
            newPlaylist.splice(toIndex, 0, moved);

            let nextIndex = prev.currentTrackIndex;
            if (fromIndex === prev.currentTrackIndex) {
                nextIndex = toIndex;
            } else if (fromIndex < prev.currentTrackIndex && toIndex >= prev.currentTrackIndex) {
                nextIndex -= 1;
            } else if (fromIndex > prev.currentTrackIndex && toIndex <= prev.currentTrackIndex) {
                nextIndex += 1;
            }

            return {
                ...prev,
                playlist: newPlaylist,
                currentTrackIndex: nextIndex
            };
        });
    }, []);

    const resetSection = useCallback((section: 'composition' | 'effects' | 'export') => {
        if (!window.confirm(`Are you sure you want to reset ${section} settings to default?`)) return;
        setSettings(prev => {
            if (section === 'composition') {
                return {
                    ...prev,
                    bgParams: DEFAULT_STATE.bgParams,
                    logoParams: DEFAULT_STATE.logoParams,
                    lyricParams: DEFAULT_STATE.lyricParams,
                    playlistParams: DEFAULT_STATE.playlistParams
                };
            }
            if (section === 'effects') {
                return {
                    ...prev,
                    layers: DEFAULT_STATE.layers,
                    vizSettings: DEFAULT_STATE.vizSettings
                };
            }
            if (section === 'export') {
                return {
                    ...prev,
                    videoSettings: DEFAULT_STATE.videoSettings
                };
            }
            return prev;
        });
    }, [setSettings]);

    return {
        settings, setSettings, updateSetting,
        customPresets, setCustomPresets,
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
    };
}
