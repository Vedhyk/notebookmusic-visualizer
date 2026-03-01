import { useState, useCallback, useEffect } from 'react';
import { AppState, Preset, LyricLine, Track } from '../types';
import { DEFAULT_STATE, GENRE_PRESETS } from '../constants';

const PRESETS_KEY = 'notebook_music_presets_v2';

export function useProjectState() {
    const [settings, setSettings] = useState<AppState>(DEFAULT_STATE);
    const [customPresets, setCustomPresets] = useState<Preset[]>([]);
    const [newPresetName, setNewPresetName] = useState('');
    const [exportPreset, setExportPreset] = useState('1080p60');

    // Core Media State
    const [bgImage, setBgImage] = useState<HTMLImageElement | HTMLVideoElement | null>(null);
    const [bgMediaType, setBgMediaType] = useState<'image' | 'video'>('image');
    const [logoImage, setLogoImage] = useState<HTMLImageElement | null>(null);
    const [lyrics, setLyrics] = useState<LyricLine[]>([]);

    useEffect(() => {
        try {
            const saved = (window as any).localStorage.getItem(PRESETS_KEY);
            if (saved) setCustomPresets(JSON.parse(saved));
        } catch (e) {
            console.error("Failed to load presets", e);
        }
    }, []);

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
                ...GENRE_PRESETS[genre],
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

    const handlePlaylistLoad = useCallback((files: File[]) => {
        const audioFiles = files.filter(f => f.type.startsWith('audio/'));
        if (audioFiles.length === 0) {
            alert("No valid audio files found.");
            return;
        }

        const newTracks: Track[] = audioFiles.map(f => ({
            id: Math.random().toString(36).substr(2, 9),
            file: f,
            name: f.name.replace(/\.[^/.]+$/, ""),
            duration: 0
        }));

        setSettings(prev => ({
            ...prev,
            playlist: [...prev.playlist, ...newTracks],
            currentTrackIndex: prev.playlist.length === 0 ? 0 : prev.currentTrackIndex,
            inputType: 'file'
        }));
    }, [setSettings]);

    const attachLrcToTrack = useCallback((index: number, file: File, handleLrcLoadFn: (file: File) => void) => {
        setSettings(prev => {
            if (index < 0 || index >= prev.playlist.length) return prev;

            const newPlaylist = [...prev.playlist];
            const ext = file.name.split('.').pop()?.toLowerCase();
            if (ext !== 'lrc' && ext !== 'txt') {
                alert("Please select a .lrc or .txt file");
                return prev;
            }

            newPlaylist[index] = {
                ...newPlaylist[index],
                lyricFile: file
            };

            if (index === prev.currentTrackIndex) {
                handleLrcLoadFn(file);
            }

            return { ...prev, playlist: newPlaylist };
        });
    }, []);

    const removeTrack = useCallback((index: number) => {
        setSettings(prev => {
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

    return {
        settings, setSettings, updateSetting,
        customPresets, setCustomPresets,
        newPresetName, setNewPresetName,
        exportPreset, setExportPreset,
        bgImage, setBgImage,
        bgMediaType, setBgMediaType,
        logoImage, setLogoImage,
        lyrics, setLyrics,
        applyPreset, savePreset, loadCustomPreset, deletePreset,
        handlePlaylistLoad, attachLrcToTrack, removeTrack, reorderPlaylist
    };
}
