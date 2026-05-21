import React from 'react';
import { AppState, TabName, Preset } from '../types';
import { ExportLoadEstimate } from '../lib/export/exportLoadEstimate';
import { ExportHealthReport } from '../lib/export/exportHealthReport';
import type { OfflineExportReport } from '../hooks/useExportService';
import { ControlGroup, SliderRow, ColorInput, Toggle, Select, Button, FileButton, Label } from './ui/UIComponents';
import {
    LayoutGrid,
    Folders,
    Activity,
    Layers,
    Type,
    Settings2,
    Music,
    Layout,
    Image as ImageIcon,
    Type as TypeIcon,
    Download,
    FileAudio,
    FileText,
    FileImage,
    BadgeInfo,
    ChevronDown,
    Save,
    Trash2,
    Sparkles,
    Waves,
    Component
} from 'lucide-react';
import {
    FONT_OPTIONS,
    RESOLUTION_OPTIONS,
    FPS_OPTIONS,
    BITRATE_OPTIONS,
    CODEC_OPTIONS,
    PRESET_OPTIONS
} from '../constants';

interface SettingsSidebarProps {
    settings: AppState;
    updateSetting: (path: string, value: any) => void;
    activeTab: TabName;
    setActiveTab: (tab: TabName) => void;
    customPresets: Preset[];
    savePreset: () => void;
    newPresetName: string;
    setNewPresetName: (name: string) => void;
    loadCustomPreset: (preset: Preset) => void;
    deletePreset: (index: number) => void;
    applyPreset: (genre: string) => void;
    stopMic: () => void;
    startMic: () => void;
    handlePlaylistLoad: (files: File[]) => void;
    handleLrcLoad: (file: File) => void;
    handleAssetLoad: (file: File, type: 'bg' | 'logo') => void;
    lyricsLoaded: boolean;
    bgLoaded: boolean;
    logoLoaded: boolean;
    playTrack: (index: number) => void;
    EXPORT_PRESETS: Record<string, { label: string; desc: string; settings: any }>;
    applyExportPreset: (id: string) => void;
    exportPreset: string;
    exportLoadEstimate: ExportLoadEstimate;
    exportHealthReport: ExportHealthReport;
    lastOfflineExportReport: OfflineExportReport | null;
    showAdvancedExport: boolean;
    setShowAdvancedExport: (val: boolean) => void;
}

export function SettingsSidebar({
    settings,
    updateSetting,
    activeTab,
    setActiveTab,
    customPresets,
    savePreset,
    newPresetName,
    setNewPresetName,
    loadCustomPreset,
    deletePreset,
    applyPreset,
    stopMic,
    startMic,
    handlePlaylistLoad,
    handleLrcLoad,
    handleAssetLoad,
    lyricsLoaded,
    bgLoaded,
    logoLoaded,
    playTrack,
    EXPORT_PRESETS,
    applyExportPreset,
    exportPreset,
    exportLoadEstimate,
    exportHealthReport,
    lastOfflineExportReport,
    showAdvancedExport,
    setShowAdvancedExport
}: SettingsSidebarProps) {
    const loadTone = {
        idle: 'border-white/10 bg-white/5 text-neutral-400',
        safe: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-200',
        caution: 'border-sky-500/30 bg-sky-500/10 text-sky-200',
        heavy: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
        extreme: 'border-red-500/30 bg-red-500/10 text-red-200'
    }[exportLoadEstimate.risk];

    const formatExportBytes = (bytes?: number) => {
        if (!bytes || bytes <= 0) return '0 B';
        const mb = bytes / 1_000_000;
        if (mb >= 1) return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
        return `${Math.round(bytes / 1000)} KB`;
    };

    return (
        <div className={`w-[var(--sidebar-left-width)] border-r flex flex-col shrink-0 transition-all ${settings.transparentMode ? 'bg-black/20 border-transparent backdrop-blur-md' : 'bg-[var(--bg-surface)] border-white/5 shadow-2xl'}`}>
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-2">

                {/* --- MEDIA & ASSETS --- */}
                <ControlGroup title="Media Assets" icon={<Folders className="w-4 h-4" />} defaultOpen>
                    <div className="mb-4 bg-white/5 p-2.5 rounded-xl border border-white/5">
                        <Label>Input Source</Label>
                        <div className="flex gap-2 mt-1">
                            <button
                                onClick={() => { updateSetting('inputType', 'file'); stopMic(); }}
                                className={`flex-1 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${settings.inputType === 'file' ? 'bg-fuchsia-600 text-white shadow-lg shadow-fuchsia-600/20' : 'text-neutral-500 hover:bg-white/5'}`}
                            >
                                <Music className="w-3.5 h-3.5" /> File
                            </button>
                            <button
                                onClick={() => { updateSetting('inputType', 'mic'); startMic(); }}
                                className={`flex-1 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${settings.inputType === 'mic' ? 'bg-red-500 text-white shadow-lg shadow-red-500/20' : 'text-neutral-500 hover:bg-white/5'}`}
                            >
                                <Activity className="w-3.5 h-3.5" /> Mic
                            </button>
                        </div>
                    </div>

                    {settings.inputType === 'file' && (
                        <div className="grid grid-cols-2 gap-3">
                            <FileButton id="f-playlist" icon={<FileAudio className="w-5 h-5" />} label="Music" accept="audio/*" onChange={e => handlePlaylistLoad([e])} isLoaded={settings.playlist.length > 0} />
                            <FileButton id="f-lrc" icon={<FileText className="w-5 h-5" />} label="Lyrics" accept=".lrc,.txt" onChange={handleLrcLoad} isLoaded={lyricsLoaded} />
                            <FileButton id="f-bg" icon={<FileImage className="w-5 h-5" />} label="Background" accept="image/*,video/*" onChange={e => handleAssetLoad(e, 'bg')} isLoaded={bgLoaded} />
                            <FileButton id="f-logo" icon={<BadgeInfo className="w-5 h-5" />} label="Logo" accept="image/*" onChange={e => handleAssetLoad(e, 'logo')} isLoaded={logoLoaded} />
                        </div>
                    )}

                    {settings.inputType === 'mic' && (
                        <div className="text-center p-5 border border-dashed border-white/10 rounded-2xl bg-white/5">
                            <div className="w-12 h-12 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-3 text-red-500 animate-pulse">
                                <Activity className="w-6 h-6" />
                            </div>
                            <p className="text-xs text-neutral-300 font-medium tracking-wide">Live Audio Input</p>
                            <p className="text-[10px] text-neutral-500 mt-1">Visualizer is reacting to ambient sound.</p>
                        </div>
                    )}
                </ControlGroup>

                {/* --- COMPOSITION --- */}
                <ControlGroup title="Composition" icon={<Component className="w-4 h-4" />}>
                    <div className="flex rounded-xl bg-white/5 p-1 mb-4 border border-white/10">
                        {(['bg', 'logo', 'lyrics', 'playlist'] as TabName[]).map(t => (
                            <button
                                key={t}
                                onClick={() => setActiveTab(t)}
                                className={`flex-1 py-1.5 text-[9px] font-bold uppercase tracking-widest rounded-lg transition-all ${activeTab === t ? 'bg-white/10 text-white shadow-sm shadow-black/20' : 'text-neutral-500 hover:text-neutral-300'}`}
                            >
                                {t === 'playlist' ? 'Queue' : t}
                            </button>
                        ))}
                    </div>

                    {activeTab === 'bg' && (
                        <div className="space-y-4">
                            <Select
                                label="Background Mode"
                                value={settings.bgParams.type}
                                options={[{ value: 'image', label: 'Image/Video' }, { value: 'gradient', label: 'Gradient' }, { value: 'solid', label: 'Solid' }]}
                                onChange={v => updateSetting('bgParams.type', v)}
                            />
                            {settings.bgParams.type !== 'image' && (
                                <div className="grid grid-cols-2 gap-3 pb-2">
                                    <ColorInput label="Color 1" value={settings.bgParams.color1} onChange={v => updateSetting('bgParams.color1', v)} />
                                    <ColorInput label="Color 2" value={settings.bgParams.color2} onChange={v => updateSetting('bgParams.color2', v)} />
                                </div>
                            )}
                            <SliderRow label="Opacity" value={settings.bgParams.opacity} min={0} max={1} step={0.05} onChange={v => updateSetting('bgParams.opacity', v)} />
                            <SliderRow label="Blur" value={settings.bgParams.blur} min={0} max={20} step={1} onChange={v => updateSetting('bgParams.blur', v)} />
                            <SliderRow label="Zoom" value={settings.bgParams.scale} min={1} max={3} step={0.1} onChange={v => updateSetting('bgParams.scale', v)} />
                            <SliderRow label="Pulse" value={settings.bgParams.pulse} min={0} max={0.5} step={0.01} onChange={v => updateSetting('bgParams.pulse', v)} />
                            <SliderRow label="Flash" value={settings.bgParams.flash} min={0} max={1} step={0.05} onChange={v => updateSetting('bgParams.flash', v)} />
                            <Toggle label="Bass Shake" checked={settings.bgParams.shake} onChange={v => updateSetting('bgParams.shake', v)} />
                        </div>
                    )}
                    {activeTab === 'logo' && (
                        <div className="space-y-4">
                            <Select
                                label="Animation"
                                value={settings.logoParams.animationMode}
                                options={[{ value: 'static', label: 'Static' }, { value: 'spin', label: 'Spin' }, { value: 'bounce', label: 'Bounce' }]}
                                onChange={v => updateSetting('logoParams.animationMode', v)}
                            />
                            <SliderRow label="Size" value={settings.logoParams.scale} min={0.1} max={2} step={0.1} onChange={v => updateSetting('logoParams.scale', v)} />
                            <SliderRow label="Zoom" value={settings.logoParams.zoom} min={0.1} max={3} step={0.1} onChange={v => updateSetting('logoParams.zoom', v)} />
                            <SliderRow label="Pulse" value={settings.logoParams.pulse} min={0} max={0.5} step={0.01} onChange={v => updateSetting('logoParams.pulse', v)} />

                            <div className="space-y-2 border-t border-white/5 pt-4">
                                <Label>Border & Fill</Label>
                                <Select
                                    label="Border Mode"
                                    value={settings.logoParams.borderMode!}
                                    options={[{ value: 'static', label: 'Static' }, { value: 'beat', label: 'Beat Sync' }]}
                                    onChange={v => updateSetting('logoParams.borderMode', v)}
                                />
                                <ColorInput label="Fill Color" value={settings.logoParams.bgColor!} onChange={v => updateSetting('logoParams.bgColor', v)} />
                                <SliderRow label="Fill Opacity" value={settings.logoParams.bgOpacity!} min={0} max={1} step={0.05} onChange={v => updateSetting('logoParams.bgOpacity', v)} />
                                <ColorInput label="Border Color" value={settings.logoParams.borderColor!} onChange={v => updateSetting('logoParams.borderColor', v)} />
                                <SliderRow label="Border Width" value={settings.logoParams.borderWidth!} min={0} max={20} step={1} onChange={v => updateSetting('logoParams.borderWidth', v)} />
                            </div>
                        </div>
                    )}
                    {activeTab === 'lyrics' && (
                        <div className="space-y-4">
                            <Select
                                label="Font Family"
                                value={settings.lyricParams.font}
                                options={FONT_OPTIONS}
                                onChange={v => updateSetting('lyricParams.font', v)}
                            />
                            <SliderRow label="Font Size" value={settings.lyricParams.size} min={0.5} max={3} step={0.1} onChange={v => updateSetting('lyricParams.size', v)} />
                            <SliderRow label="Vertical Position" value={settings.lyricParams.y} min={-400} max={400} step={10} onChange={v => updateSetting('lyricParams.y', v)} />
                            <ColorInput label="Text Color" value={settings.lyricParams.color} onChange={v => updateSetting('lyricParams.color', v)} />

                            <div className="pt-4 border-t border-white/5 space-y-4">
                                <Label>Typography Effects</Label>
                                <Select
                                    label="Display Mode"
                                    value={settings.lyricParams.displayMode || 'karaoke'}
                                    options={[{ value: 'line', label: 'Line-by-Line' }, { value: 'karaoke', label: 'Karaoke Highlights' }]}
                                    onChange={v => updateSetting('lyricParams.displayMode', v)}
                                />
                                <SliderRow label="Boldness" value={settings.lyricParams.boldness || 700} min={100} max={900} step={100} onChange={v => updateSetting('lyricParams.boldness', v)} />
                                <ColorInput label="Outline" value={settings.lyricParams.outlineColor || '#000000'} onChange={v => updateSetting('lyricParams.outlineColor', v)} />
                                <SliderRow label="Outline Width" value={settings.lyricParams.outlineWidth || 0} min={0} max={10} step={1} onChange={v => updateSetting('lyricParams.outlineWidth', v)} />
                                <Toggle label="Split Long Lines" checked={settings.lyricParams.splitLongLines!} onChange={v => updateSetting('lyricParams.splitLongLines', v)} />
                            </div>
                        </div>
                    )}
                    {activeTab === 'playlist' && (
                        <div className="space-y-4">
                            <Toggle
                                label="Overlay on Canvas"
                                checked={settings.playlistParams?.showOnCanvas || false}
                                onChange={v => updateSetting('playlistParams.showOnCanvas', v)}
                            />

                            {settings.playlistParams?.showOnCanvas && (
                                <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                                    <Select
                                        label="Design Style"
                                        value={settings.playlistParams.style}
                                        options={[
                                            { value: 'classic', label: 'Classic List' },
                                            { value: 'modern', label: 'Modern Minimal' },
                                            { value: 'sad-style', label: 'Sad/Relaxing Style' },
                                            { value: 'bottom-bar', label: 'Bottom Bar Grid' }
                                        ]}
                                        onChange={v => updateSetting('playlistParams.style', v)}
                                    />

                                    <SliderRow label="Font Size" value={settings.playlistParams.fontSize} min={10} max={60} step={1} onChange={v => updateSetting('playlistParams.fontSize', v)} />
                                    <SliderRow label="Opacity" value={settings.playlistParams.opacity} min={0} max={1} step={0.05} onChange={v => updateSetting('playlistParams.opacity', v)} />

                                    <div className="grid grid-cols-2 gap-3">
                                        <SliderRow label="PosX" value={settings.playlistParams.x} min={0} max={1000} step={10} onChange={v => updateSetting('playlistParams.x', v)} />
                                        <SliderRow label="PosY" value={settings.playlistParams.y} min={0} max={1000} step={10} onChange={v => updateSetting('playlistParams.y', v)} />
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        <ColorInput label="Text Color" value={settings.playlistParams.color} onChange={v => updateSetting('playlistParams.color', v)} />
                                        <ColorInput label="Active Color" value={settings.playlistParams.activeColor} onChange={v => updateSetting('playlistParams.activeColor', v)} />
                                    </div>

                                    <div className="pt-4 border-t border-white/5 space-y-4">
                                        <div className="flex items-center justify-between">
                                            <Label className="flex items-center gap-2">
                                                {settings.playlistParams.style === 'bottom-bar' ? (
                                                    <><Layout className="w-3.5 h-3.5 text-fuchsia-400" /> Bottom Bar Layout</>
                                                ) : (
                                                    <><Type className="w-3.5 h-3.5 text-fuchsia-400" /> Typography & Content</>
                                                )}
                                            </Label>
                                            <span className="text-[10px] text-fuchsia-400/50 font-mono font-bold uppercase tracking-wider">{settings.playlistParams.style}</span>
                                        </div>

                                        <div className="space-y-4">
                                            {/* Header Label Section */}
                                            <div className="bg-white/5 p-3 rounded-xl border border-white/5 space-y-3">
                                                <div className="flex items-center gap-2 px-1">
                                                    <Type className="w-3 h-3 text-neutral-500" />
                                                    <label htmlFor="header-title-input" className="text-[10px] text-neutral-400 font-bold uppercase tracking-tight cursor-pointer hover:text-white transition-colors">
                                                        {settings.playlistParams.style === 'sad-style' ? 'Main Title' : 'Header Label'}
                                                    </label>
                                                </div>
                                                <div className="space-y-2">
                                                    <input
                                                        id="header-title-input"
                                                        type="text"
                                                        placeholder={settings.playlistParams.style === 'sad-style' ? "e.g. Beautiful Vibes" : "e.g. PLAYLIST"}
                                                        value={settings.playlistParams.style === 'sad-style' ? settings.playlistParams.title : settings.playlistParams.headerLabel}
                                                        onChange={e => updateSetting(settings.playlistParams.style === 'sad-style' ? 'playlistParams.title' : 'playlistParams.headerLabel', e.target.value)}
                                                        className="w-full bg-black/20 border border-white/10 rounded-lg p-2.5 text-xs text-white placeholder:text-neutral-500 focus:border-fuchsia-500/50 outline-none transition-colors"
                                                    />
                                                    <Select
                                                        value={settings.playlistParams.titleFont}
                                                        options={FONT_OPTIONS}
                                                        onChange={v => updateSetting('playlistParams.titleFont', v)}
                                                        className="!bg-transparent !p-0 !border-none !text-[10px]"
                                                    />
                                                </div>
                                            </div>

                                            {/* Subtitle / Playing Prefix Section */}
                                            <div className="bg-white/5 p-3 rounded-xl border border-white/5 space-y-3">
                                                <div className="flex items-center gap-2 px-1">
                                                    <Music className="w-3 h-3 text-neutral-500" />
                                                    <label htmlFor="playing-prefix-input" className="text-[10px] text-neutral-400 font-bold uppercase tracking-tight cursor-pointer hover:text-white transition-colors">
                                                        {settings.playlistParams.style === 'sad-style' ? 'Bottom Subtitle' : 'Playing Prefix'}
                                                    </label>
                                                </div>
                                                <div className="space-y-2">
                                                    <input
                                                        id="playing-prefix-input"
                                                        type="text"
                                                        placeholder={settings.playlistParams.style === 'sad-style' ? "e.g. Sad Songs 2026" : "e.g. NOW PLAYING"}
                                                        value={settings.playlistParams.style === 'sad-style' ? settings.playlistParams.subtitle : settings.playlistParams.playingPrefix}
                                                        onChange={e => updateSetting(settings.playlistParams.style === 'sad-style' ? 'playlistParams.subtitle' : 'playlistParams.playingPrefix', e.target.value)}
                                                        className="w-full bg-black/20 border border-white/10 rounded-lg p-2.5 text-xs text-white placeholder:text-neutral-500 focus:border-fuchsia-500/50 outline-none transition-colors"
                                                    />
                                                    <Select
                                                        value={settings.playlistParams.subtitleFont}
                                                        options={FONT_OPTIONS}
                                                        onChange={v => updateSetting('playlistParams.subtitleFont', v)}
                                                        className="!bg-transparent !p-0 !border-none !text-[10px]"
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3 items-end pt-1">
                                            <SliderRow label="Columns" value={settings.playlistParams.columns} min={1} max={3} step={1} onChange={v => updateSetting('playlistParams.columns', v)} />
                                            <SliderRow label="Max Items" value={settings.playlistParams.maxTracks} min={5} max={50} step={1} onChange={v => updateSetting('playlistParams.maxTracks', v)} />
                                        </div>

                                        {settings.playlistParams.style === 'bottom-bar' && (
                                            <div className="grid grid-cols-2 gap-3 items-end pt-2 border-t border-white/5">
                                                <SliderRow
                                                    label="Grid Scale"
                                                    value={settings.playlistParams.gridScale}
                                                    min={0.5}
                                                    max={2.0}
                                                    step={0.1}
                                                    onChange={v => updateSetting('playlistParams.gridScale', v)}
                                                />
                                                <SliderRow
                                                    label="Row Height"
                                                    value={settings.playlistParams.rowHeight}
                                                    min={20}
                                                    max={80}
                                                    step={2}
                                                    onChange={v => updateSetting('playlistParams.rowHeight', v)}
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </ControlGroup>

                {/* --- EFFECTS --- */}
                <ControlGroup title="Layers & Effects" icon={<Layers className="w-4 h-4" />}>
                    <div className="space-y-4">
                        <div className="bg-white/5 p-3 rounded-xl border border-white/5 space-y-3">
                            <Toggle label="Neon Orbit" checked={settings.layers.orbit.active} onChange={v => updateSetting('layers.orbit.active', v)} />
                            {settings.layers.orbit.active && (
                                <div className="space-y-3 pl-3 border-l border-fuchsia-500/30 ml-1">
                                    <Select
                                        label="Style"
                                        value={settings.layers.orbit.style || 'ring'}
                                        options={[{ value: 'ring', label: 'Circular Ring' }, { value: 'spiral', label: 'Infinity Spiral' }]}
                                        onChange={v => updateSetting('layers.orbit.style', v)}
                                    />
                                    <SliderRow label="Density" value={settings.layers.orbit.count} min={10} max={150} step={5} onChange={v => updateSetting('layers.orbit.count', v)} />
                                    <SliderRow label="Rotate Speed" value={settings.layers.orbit.speed} min={-0.05} max={0.05} step={0.001} onChange={v => updateSetting('layers.orbit.speed', v)} />
                                    <SliderRow label="Beat React" value={settings.layers.orbit.beatSync ?? 0.2} min={0} max={2} step={0.05} onChange={v => updateSetting('layers.orbit.beatSync', v)} />
                                </div>
                            )}
                        </div>

                        <div className="bg-white/5 p-3 rounded-xl border border-white/5 space-y-3">
                            <Toggle label="Spectrum Bars" checked={settings.layers.bars.active} onChange={v => updateSetting('layers.bars.active', v)} />
                            {settings.layers.bars.active && (
                                <div className="space-y-3 pl-3 border-l border-cyan-500/30 ml-1">
                                    <Select
                                        label="Layout"
                                        value={settings.layers.bars.type}
                                        options={[{ value: 'mirror', label: 'Mirror' }, { value: 'linear', label: 'Linear' }, { value: 'circle', label: 'Circle' }]}
                                        onChange={v => updateSetting('layers.bars.type', v)}
                                    />
                                    <SliderRow label="Peak Sync" value={settings.layers.bars.beatSync || 1} min={0} max={5} step={0.1} onChange={v => updateSetting('layers.bars.beatSync', v)} />
                                </div>
                            )}
                        </div>

                        <div className="bg-white/5 p-3 rounded-xl border border-white/5 space-y-3">
                            <Toggle label="Particles" checked={settings.layers.snow.active} onChange={v => updateSetting('layers.snow.active', v)} />
                            {settings.layers.snow.active && (
                                <div className="space-y-3 pl-3 border-l border-amber-500/30 ml-1">
                                    <SliderRow label="Count" value={settings.layers.snow.count!} min={10} max={1000} step={10} onChange={v => updateSetting('layers.snow.count', v)} />
                                    <SliderRow label="Size" value={settings.layers.snow.size!} min={0.5} max={10} step={0.5} onChange={v => updateSetting('layers.snow.size', v)} />
                                    <SliderRow label="Drift Speed" value={settings.layers.snow.speed!} min={0} max={5} step={0.1} onChange={v => updateSetting('layers.snow.speed', v)} />
                                </div>
                            )}
                        </div>
                    </div>
                </ControlGroup>

                {/* --- AUDIO --- */}
                <ControlGroup title="Audio Reactivity" icon={<Waves className="w-4 h-4" />}>
                    <div className="space-y-4">
                        <SliderRow label="Bass Impact" value={settings.vizSettings.bassBoost} min={0} max={20} step={1} onChange={v => updateSetting('vizSettings.bassBoost', v)} />
                        <SliderRow label="Sync Intensity" value={settings.vizSettings.intensity} min={0.5} max={3} step={0.1} onChange={v => updateSetting('vizSettings.intensity', v)} />
                        <SliderRow label="Smoothing" value={settings.vizSettings.smoothing} min={0.1} max={0.99} step={0.01} onChange={v => updateSetting('vizSettings.smoothing', v)} />
                    </div>
                </ControlGroup>

                {/* --- PRESETS --- */}
                <ControlGroup title="Themes & Presets" icon={<LayoutGrid className="w-4 h-4" />}>
                    <Select
                        label="Genre Style"
                        value=""
                        options={[
                            { value: '', label: 'Apply Template...' },
                            { value: 'EDM', label: 'EDM Pulse' },
                            { value: 'Lo-Fi', label: 'Chill Lo-Fi' },
                            { value: 'Rock', label: 'Hyper Metallic' }
                        ]}
                        onChange={applyPreset}
                    />

                    <div className="mt-4 pt-4 border-t border-white/5">
                        <Label>Custom Presets</Label>
                        <div className="flex gap-2 mb-3">
                            <input
                                type="text"
                                placeholder="Preset Name..."
                                value={newPresetName}
                                onChange={e => setNewPresetName(e.target.value)}
                                className="flex-1 bg-white/5 border border-white/10 rounded-lg p-2.5 text-xs text-white placeholder:text-neutral-600 focus:border-fuchsia-500/50 outline-none transition-colors"
                            />
                            <Button onClick={savePreset} variant="tool" className="!w-12 px-0" disabled={!newPresetName.trim()}>
                                <Save className="w-4 h-4" />
                            </Button>
                        </div>
                        {customPresets.length > 0 && (
                            <div className="space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar pr-1">
                                {customPresets.map((p, i) => (
                                    <div key={i} className="flex items-center gap-1 group rounded-xl hover:bg-white/5 p-1 transition-colors border border-transparent hover:border-white/5">
                                        <button onClick={() => loadCustomPreset(p)} className="flex-1 text-left text-[11px] text-neutral-400 group-hover:text-white font-medium truncate px-2.5 py-1.5 transition-colors">{p.name}</button>
                                        <button onClick={() => deletePreset(i)} className="text-neutral-600 hover:text-red-400 p-1.5 opacity-0 group-hover:opacity-100 transition-all">
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </ControlGroup>

                {/* --- EXPORT --- */}
                <ControlGroup title="Render Video" icon={<Download className="w-4 h-4" />}>
                    <div className="space-y-3">
                        <Label>Export Quality</Label>
                        <div className="grid grid-cols-1 gap-2">
                            {Object.entries(EXPORT_PRESETS).map(([id, preset]) => (
                                <button
                                    key={id}
                                    onClick={() => applyExportPreset(id)}
                                    className={`text-left px-3.5 py-3 rounded-xl border transition-all ${exportPreset === id
                                        ? 'bg-fuchsia-600/10 border-fuchsia-500 text-white shadow-inner'
                                        : 'bg-white/5 border-white/10 text-neutral-400 hover:border-white/20'
                                        }`}
                                >
                                    <div className="text-xs font-bold text-white flex items-center justify-between">
                                        {preset.label}
                                        {exportPreset === id && <BadgeInfo className="w-3 h-3 text-fuchsia-400" />}
                                    </div>
                                    <div className="text-[10px] mt-0.5 opacity-60 leading-relaxed">{preset.desc}</div>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="pt-4 border-t border-white/5 space-y-3">
                        <Label>Export Engine</Label>
                        <div className="rounded-xl border border-fuchsia-500/20 bg-fuchsia-600/10 px-3.5 py-3">
                            <div className="text-xs font-bold text-white uppercase tracking-widest">Optimized MP4 Export</div>
                            <p className="text-[10px] text-neutral-400 mt-1 leading-relaxed">
                                Uses offline worker rendering with bounded frame processing for long videos on MacBook Air M1.
                            </p>
                        </div>
                        <div className={`rounded-xl border px-3.5 py-3 ${loadTone}`}>
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <div className="text-[10px] font-black uppercase tracking-widest opacity-80">Export Load</div>
                                    <div className="mt-1 text-xs font-bold text-white">{exportLoadEstimate.summary}</div>
                                </div>
                                <span className="shrink-0 rounded-md bg-black/20 px-2 py-1 text-[9px] font-black uppercase tracking-widest">
                                    {exportLoadEstimate.risk}
                                </span>
                            </div>
                            <p className="mt-2 text-[10px] leading-relaxed text-neutral-300">{exportLoadEstimate.detail}</p>
                            {exportLoadEstimate.recommendPresetId && (
                                <button
                                    onClick={() => applyExportPreset(exportLoadEstimate.recommendPresetId!)}
                                    className="mt-3 w-full rounded-lg border border-white/10 bg-white/10 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white hover:border-white/20 hover:bg-white/20 transition-all"
                                >
                                    Apply Long Video M1 Safe
                                </button>
                            )}
                        </div>
                        <div className="rounded-xl border border-white/10 bg-black/20 px-3.5 py-3">
                            <div className="flex items-center justify-between gap-3">
                                <div className="text-[10px] font-black uppercase tracking-widest text-neutral-400">Export Health</div>
                                <span className="rounded-md bg-white/10 px-2 py-1 text-[9px] font-black uppercase tracking-widest text-white">
                                    {exportHealthReport.status}
                                </span>
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-2">
                                {exportHealthReport.items.map(item => (
                                    <div key={item.label} className="rounded-lg bg-white/5 px-2.5 py-2">
                                        <div className="text-[9px] font-bold uppercase tracking-widest text-neutral-500">{item.label}</div>
                                        <div className="mt-1 text-[11px] font-bold text-white">{item.value}</div>
                                    </div>
                                ))}
                            </div>
                            {exportHealthReport.bottlenecks.length > 0 && (
                                <div className="mt-3 space-y-1">
                                    {exportHealthReport.bottlenecks.slice(0, 3).map(item => (
                                        <div key={item} className="text-[10px] leading-relaxed text-neutral-400">- {item}</div>
                                    ))}
                                </div>
                            )}
                            <p className="mt-3 text-[10px] leading-relaxed text-neutral-300">{exportHealthReport.recommendation}</p>
                        </div>
                        {lastOfflineExportReport && (
                            <div className="rounded-xl border border-white/10 bg-black/20 px-3.5 py-3">
                                <div className="flex items-center justify-between gap-3">
                                    <div className="text-[10px] font-black uppercase tracking-widest text-neutral-400">Last Export</div>
                                    <span className={`rounded-md px-2 py-1 text-[9px] font-black uppercase tracking-widest ${lastOfflineExportReport.status === 'success'
                                        ? 'bg-emerald-500/15 text-emerald-200'
                                        : lastOfflineExportReport.status === 'cancelled' || lastOfflineExportReport.status === 'cancelled-timeout'
                                            ? 'bg-amber-500/15 text-amber-200'
                                            : 'bg-red-500/15 text-red-200'
                                        }`}>
                                        {lastOfflineExportReport.status}
                                    </span>
                                </div>
                                <div className="mt-3 grid grid-cols-2 gap-2">
                                    <div className="rounded-lg bg-white/5 px-2.5 py-2">
                                        <div className="text-[9px] font-bold uppercase tracking-widest text-neutral-500">Output</div>
                                        <div className="mt-1 text-[11px] font-bold text-white">
                                            {lastOfflineExportReport.width}x{lastOfflineExportReport.height} at {lastOfflineExportReport.fps} fps
                                        </div>
                                    </div>
                                    <div className="rounded-lg bg-white/5 px-2.5 py-2">
                                        <div className="text-[9px] font-bold uppercase tracking-widest text-neutral-500">Frames</div>
                                        <div className="mt-1 text-[11px] font-bold text-white">{lastOfflineExportReport.totalFrames.toLocaleString()}</div>
                                    </div>
                                    <div className="rounded-lg bg-white/5 px-2.5 py-2">
                                        <div className="text-[9px] font-bold uppercase tracking-widest text-neutral-500">Validation</div>
                                        <div className="mt-1 text-[11px] font-bold text-white">{lastOfflineExportReport.validation || 'not-run'}</div>
                                    </div>
                                    <div className="rounded-lg bg-white/5 px-2.5 py-2">
                                        <div className="text-[9px] font-bold uppercase tracking-widest text-neutral-500">Written</div>
                                        <div className="mt-1 text-[11px] font-bold text-white">{formatExportBytes(lastOfflineExportReport.bytesWritten)}</div>
                                    </div>
                                </div>
                                <div className="mt-2 text-[10px] text-neutral-500">
                                    {new Date(lastOfflineExportReport.createdAt).toLocaleString()}
                                </div>
                                {lastOfflineExportReport.error && (
                                    <p className="mt-2 text-[10px] leading-relaxed text-red-200">{lastOfflineExportReport.error}</p>
                                )}
                            </div>
                        )}
                    </div>

                    <button
                        onClick={() => setShowAdvancedExport(!showAdvancedExport)}
                        className="w-full mt-2 py-2.5 text-[10px] uppercase font-black text-neutral-500 hover:text-fuchsia-400 flex items-center justify-center gap-2 transition-all border border-dashed border-white/5 rounded-xl hover:border-fuchsia-500/30 hover:bg-white/5 group"
                    >
                        {showAdvancedExport ? 'Basic Settings' : 'Advanced Engine'}
                        <ChevronDown className={`w-3 h-3 transition-transform duration-300 ${showAdvancedExport ? 'rotate-180' : ''}`} />
                    </button>

                    {showAdvancedExport && (
                        <div className="mt-4 pt-4 border-t border-white/5 space-y-4 animate-in slide-in-from-top-2 duration-300">
                            <Select
                                label="Resolution"
                                value={settings.videoSettings?.resolutionScale?.toString() || "1"}
                                options={RESOLUTION_OPTIONS.map(o => ({ value: o.value.toString(), label: o.label }))}
                                onChange={v => updateSetting('videoSettings.resolutionScale', parseFloat(v))}
                            />
                            <Select
                                label="Framerates"
                                value={settings.videoSettings?.fps?.toString() || "60"}
                                options={FPS_OPTIONS.map(o => ({ value: o.value.toString(), label: o.label }))}
                                onChange={v => updateSetting('videoSettings.fps', parseFloat(v))}
                            />
                            <Select
                                label="Encoding Bitrate"
                                value={settings.videoSettings?.bitrate?.toString() || "12"}
                                options={BITRATE_OPTIONS.map(o => ({ value: o.value.toString(), label: o.label }))}
                                onChange={v => updateSetting('videoSettings.bitrate', parseFloat(v))}
                            />

                            {settings.videoSettings.renderMode === 'offline' && (
                                <div className="space-y-4 pt-2">
                                    <div className="h-px bg-white/5" />
                                    <Select
                                        label="Codec Engine"
                                        value={settings.videoSettings?.codec || 'h264'}
                                        options={CODEC_OPTIONS}
                                        onChange={v => updateSetting('videoSettings.codec', v)}
                                    />
                                    <Select
                                        label="Compression Profile"
                                        value={settings.videoSettings?.preset || 'fast'}
                                        options={PRESET_OPTIONS}
                                        onChange={v => updateSetting('videoSettings.preset', v)}
                                    />
                                    <SliderRow
                                        label={`Quality (CRF: ${settings.videoSettings?.crf || 23})`}
                                        value={settings.videoSettings?.crf || 23}
                                        min={0} max={51} step={1}
                                        onChange={v => updateSetting('videoSettings.crf', v)}
                                    />
                                </div>
                            )}
                        </div>
                    )}
                </ControlGroup>
            </div>
        </div>
    );
}
