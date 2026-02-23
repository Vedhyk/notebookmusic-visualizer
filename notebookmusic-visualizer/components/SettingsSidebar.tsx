import React from 'react';
import { AppState, TabName, Preset } from '../types';
import { ControlGroup, SliderRow, ColorInput, Toggle, Select, Button, FileButton, Label } from './ui/UIComponents';
import { GlobeIcon, FolderIcon, MicIcon, ActivityIcon, CropIcon, StackIcon, TypeIcon, SlidersIcon } from './ui/Icons.tsx'; // Explicit extension to fix resolution issue
import { DEFAULT_STATE, GENRE_PRESETS, FONT_OPTIONS, RESOLUTION_OPTIONS, FPS_OPTIONS, BITRATE_OPTIONS, PRESET_OPTIONS, CODEC_OPTIONS, PROFILE_OPTIONS } from '../constants';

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
    showAdvancedExport,
    setShowAdvancedExport
}: SettingsSidebarProps) {
    return (
        <div className={`w-[300px] border-r flex flex-col shrink-0 transition-colors ${settings.transparentMode ? 'bg-black/20 border-transparent backdrop-blur-sm' : 'bg-[#1e1b2e] border-[#2a2638]'}`}>
            <div className="flex-1 overflow-y-auto custom-scrollbar p-3">

                <ControlGroup title="Presets" icon={<GlobeIcon />}>
                    <Select
                        label="Genre Style"
                        value=""
                        options={[
                            { value: '', label: 'Select Genre...' },
                            { value: 'EDM', label: 'EDM / Dance' },
                            { value: 'Lo-Fi', label: 'Lo-Fi / Chill' },
                            { value: 'Rock', label: 'Rock / Metal' }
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
                                onChange={e => setNewPresetName(e.target.value)}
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
                            <FileButton id="f-lrc" icon="📝" label="Lyrics" accept=".lrc,.txt" onChange={handleLrcLoad} isLoaded={lyricsLoaded} />
                            <FileButton id="f-bg" icon="🖼️" label="Background" accept="image/*,video/*" onChange={e => handleAssetLoad(e, 'bg')} isLoaded={bgLoaded} />
                            <FileButton id="f-logo" icon="🆔" label="Logo" accept="image/*" onChange={e => handleAssetLoad(e, 'logo')} isLoaded={logoLoaded} />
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
                        <div className={`mt-4 pt-4 border-t ${settings.transparentMode ? 'border-white/10' : 'border-[#2a2638]'}`}>
                            <Label>Current Playlist ({settings.playlist.length})</Label>
                            <div className="max-h-40 overflow-y-auto custom-scrollbar space-y-1">
                                {settings.playlist.map((t, i) => (
                                    <div
                                        key={t.id}
                                        onClick={() => playTrack(i)}
                                        className={`text-xs p-2 rounded cursor-pointer truncate transition-all ${i === settings.currentTrackIndex
                                            ? 'bg-fuchsia-900/60 text-white font-bold border border-fuchsia-500/30'
                                            : settings.transparentMode
                                                ? 'text-neutral-300 hover:text-white hover:bg-white/5'
                                                : 'text-neutral-400 hover:bg-[#2a2638]'
                                            }`}
                                    >
                                        <span className="opacity-50 mr-2 text-[10px]">{String(i + 1).padStart(2, '0')}</span>
                                        {t.name}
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
                                options={[{ value: 'image', label: 'Image/Video' }, { value: 'gradient', label: 'Gradient' }, { value: 'solid', label: 'Solid' }]}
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
                                options={[{ value: 'static', label: 'Static' }, { value: 'spin', label: 'Spin' }, { value: 'bounce', label: 'Bounce' }]}
                                onChange={v => updateSetting('logoParams.animationMode', v)}
                            />
                            <SliderRow label="Size" value={settings.logoParams.scale} min={0.1} max={3} step={0.1} onChange={v => updateSetting('logoParams.scale', v)} />
                            <SliderRow label="Zoom" value={settings.logoParams.zoom} min={0.1} max={5} step={0.1} onChange={v => updateSetting('logoParams.zoom', v)} />
                            <SliderRow label="Pulse" value={settings.logoParams.pulse} min={0} max={0.5} step={0.01} onChange={v => updateSetting('logoParams.pulse', v)} />
                            {settings.logoParams.animationMode === 'spin' && (
                                <SliderRow label="Spin Speed" value={settings.logoParams.spin!} min={-0.1} max={0.1} step={0.001} onChange={v => updateSetting('logoParams.spin', v)} />
                            )}
                            <div className="mt-3 border-t border-[#2a2638] pt-3">
                                <Label>Background</Label>
                                <div className="mb-2"><ColorInput label="Color" value={settings.logoParams.bgColor!} onChange={v => updateSetting('logoParams.bgColor', v)} /></div>
                                <SliderRow label="Opacity" value={settings.logoParams.bgOpacity!} min={0} max={1} step={0.05} onChange={v => updateSetting('logoParams.bgOpacity', v)} />
                            </div>
                            <div className="mt-3 border-t border-[#2a2638] pt-3">
                                <Label>Border</Label>
                                <div className="mb-2">
                                    <Select
                                        label="Border Mode"
                                        value={settings.logoParams.borderMode!}
                                        options={[{ value: 'static', label: 'Static' }, { value: 'beat', label: 'Beat Sync' }]}
                                        onChange={v => updateSetting('logoParams.borderMode', v)}
                                    />
                                </div>
                                <SliderRow label="Width" value={settings.logoParams.borderWidth!} min={0} max={20} step={1} onChange={v => updateSetting('logoParams.borderWidth', v)} />
                                <div className="mt-2"><ColorInput label="Color" value={settings.logoParams.borderColor!} onChange={v => updateSetting('logoParams.borderColor', v)} /></div>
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
                                        options={[{ value: 'line', label: 'Standard Line' }, { value: 'karaoke', label: 'Karaoke Word-by-Word' }]}
                                        onChange={v => updateSetting('lyricParams.displayMode', v)}
                                    />
                                    <Select
                                        label="Text Case"
                                        value={settings.lyricParams.textCase || 'original'}
                                        options={[
                                            { value: 'original', label: 'As Written' },
                                            { value: 'uppercase', label: 'UPPERCASE' },
                                            { value: 'lowercase', label: 'lowercase' },
                                            { value: 'capitalize', label: 'Capitalize Each Word' }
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
                                <Toggle label="Split Long Lines" checked={settings.lyricParams.splitLongLines!} onChange={v => updateSetting('lyricParams.splitLongLines', v)} />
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
                                options={[{ value: 'ring', label: 'Ring' }, { value: 'spiral', label: 'Hypnotic Spiral' }]}
                                onChange={v => updateSetting('layers.orbit.style', v)}
                            />
                            <SliderRow label="Primary Count" value={settings.layers.orbit.count} min={10} max={150} step={5} onChange={v => updateSetting('layers.orbit.count', v)} />
                            <SliderRow label="Secondary Count" value={settings.layers.orbit.count2 ?? 90} min={10} max={150} step={5} onChange={v => updateSetting('layers.orbit.count2', v)} />
                            <SliderRow label="Speed" value={settings.layers.orbit.speed} min={-0.05} max={0.05} step={0.001} onChange={v => updateSetting('layers.orbit.speed', v)} />
                            <SliderRow label="Sensitivity" value={settings.layers.orbit.sensitivity ?? 1.0} min={0} max={3} step={0.1} onChange={v => updateSetting('layers.orbit.sensitivity', v)} />
                            <SliderRow label="Beat Sync" value={settings.layers.orbit.beatSync ?? 0.2} min={0} max={2} step={0.05} onChange={v => updateSetting('layers.orbit.beatSync', v)} />
                            <SliderRow label="Spacing" value={settings.layers.orbit.spacing || 1.2} min={0.5} max={3.0} step={0.1} onChange={v => updateSetting('layers.orbit.spacing', v)} />

                            <div className="my-2 border-t border-[#2a2638]" />
                            <Label>Primary Ring</Label>
                            <SliderRow label="Length" value={settings.layers.orbit.length!} min={-2} max={2} step={0.1} onChange={v => updateSetting('layers.orbit.length', v)} />
                            <SliderRow label="Width" value={settings.layers.orbit.dotSize!} min={1} max={10} step={0.5} onChange={v => updateSetting('layers.orbit.dotSize', v)} />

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
                                options={[{ value: 'mirror', label: 'Mirror' }, { value: 'linear', label: 'Linear' }, { value: 'circle', label: 'Circle' }]}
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
                                    { value: 'single', label: 'Single Color' },
                                    { value: 'rainbow', label: 'Rainbow' },
                                    { value: 'spectrum', label: 'Spectrum (Audio)' }
                                ]}
                                onChange={v => updateSetting('layers.snow.colorMode', v)}
                            />
                            {(!settings.layers.snow.colorMode || settings.layers.snow.colorMode === 'single') && (
                                <ColorInput label="Color" value={settings.layers.snow.color!} onChange={v => updateSetting('layers.snow.color', v)} />
                            )}
                            <SliderRow label="Count" value={settings.layers.snow.count!} min={10} max={1000} step={10} onChange={v => updateSetting('layers.snow.count', v)} />
                            <SliderRow label="Size" value={settings.layers.snow.size!} min={0.5} max={10} step={0.5} onChange={v => updateSetting('layers.snow.size', v)} />
                            <SliderRow label="Speed" value={settings.layers.snow.speed!} min={0} max={5} step={0.1} onChange={v => updateSetting('layers.snow.speed', v)} />
                            <SliderRow label="Beat Sync" value={settings.layers.snow.beatSync!} min={0} max={5} step={0.1} onChange={v => updateSetting('layers.snow.beatSync', v)} />
                        </div>
                    )}
                </ControlGroup>

                <ControlGroup title="Text & Progress" icon={<TypeIcon />}>
                    <div className="mb-3">
                        <Label>Custom Text</Label>
                        <input
                            type="text"
                            value={settings.textOverlay.text}
                            onChange={e => updateSetting('textOverlay.text', e.target.value)}
                            className="w-full bg-[#13111c] border border-[#2a2638] rounded p-2 text-xs text-white placeholder-neutral-600 focus:border-fuchsia-500 outline-none"
                            placeholder="Artist - Title"
                        />
                    </div>
                    <Select
                        label="Animation"
                        value={settings.textOverlay.animation!}
                        options={[{ value: 'none', label: 'None' }, { value: 'fade', label: 'Fade Pulse' }, { value: 'slide', label: 'Slide' }, { value: 'typewriter', label: 'Typewriter' }]}
                        onChange={v => updateSetting('textOverlay.animation', v)}
                    />
                    {settings.textOverlay.animation !== 'none' && (
                        <SliderRow label="Anim Speed" value={settings.textOverlay.animationSpeed!} min={0.1} max={5} step={0.1} onChange={v => updateSetting('textOverlay.animationSpeed', v)} />
                    )}
                    <Select
                        label="Font Family"
                        value={settings.textOverlay.font!}
                        options={FONT_OPTIONS}
                        onChange={v => updateSetting('textOverlay.font', v)}
                    />
                    <SliderRow label="Size" value={settings.textOverlay.size!} min={20} max={200} step={5} onChange={v => updateSetting('textOverlay.size', v)} />
                    <SliderRow label="X Pos" value={settings.textOverlay.x!} min={-1000} max={1000} step={10} onChange={v => updateSetting('textOverlay.x', v)} />
                    <SliderRow label="Y Pos" value={settings.textOverlay.y!} min={-1000} max={1000} step={10} onChange={v => updateSetting('textOverlay.y', v)} />

                    <div className="border-t border-[#2a2638] mt-4 pt-4">
                        <Select
                            label="Progress Bar"
                            value={settings.progressParams.type}
                            options={[{ value: 'none', label: 'None' }, { value: 'bar', label: 'Linear Bar' }, { value: 'ring', label: 'Ring' }]}
                            onChange={v => updateSetting('progressParams.type', v)}
                        />
                        {settings.progressParams.type !== 'none' && (
                            <>
                                {settings.progressParams.type === 'bar' && (
                                    <Select
                                        label="Location"
                                        value={settings.progressParams.location!}
                                        options={[{ value: 'bottom', label: 'Bottom' }, { value: 'top', label: 'Top' }]}
                                        onChange={v => updateSetting('progressParams.location', v)}
                                    />
                                )}
                                <div className="mb-2"><ColorInput label="Color" value={settings.progressParams.color!} onChange={v => updateSetting('progressParams.color', v)} /></div>
                                <SliderRow label="Thickness" value={settings.progressParams.thickness!} min={1} max={20} step={1} onChange={v => updateSetting('progressParams.thickness', v)} />
                            </>
                        )}
                        <div className="mt-3 pt-3 border-t border-[#2a2638]">
                            <Label>Playlist Appearance</Label>
                            <Toggle label="Show Playlist" checked={settings.showTracklist || false} onChange={v => updateSetting('showTracklist', v)} />
                            <Select
                                label="Font Style"
                                value={settings.playlistFontFamily ?? "'Montserrat', sans-serif"}
                                options={FONT_OPTIONS}
                                onChange={v => updateSetting('playlistFontFamily', v)}
                            />
                            <SliderRow label="Opacity" value={settings.playlistOpacity === undefined ? 0.6 : settings.playlistOpacity} min={0} max={1} step={0.05} onChange={v => updateSetting('playlistOpacity', v)} />
                            <SliderRow label="Blur" value={settings.playlistBlur === undefined ? 4 : settings.playlistBlur} min={0} max={20} step={1} onChange={v => updateSetting('playlistBlur', v)} />
                            <SliderRow label="Font Size" value={settings.playlistFontSize === undefined ? 14 : settings.playlistFontSize} min={8} max={32} step={1} onChange={v => updateSetting('playlistFontSize', v)} />
                        </div>
                    </div>
                </ControlGroup>

                <ControlGroup title="Export Settings" icon={<SlidersIcon />}>
                    <div className="mb-4">
                        <Label>Quality Preset</Label>
                        <div className="grid grid-cols-1 gap-2 mt-2">
                            {Object.entries(EXPORT_PRESETS).map(([id, preset]) => (
                                <button
                                    key={id}
                                    onClick={() => applyExportPreset(id)}
                                    className={`text-left px-3 py-2 rounded-lg border transition-all ${exportPreset === id
                                        ? 'bg-fuchsia-600/20 border-fuchsia-500 text-white'
                                        : 'bg-[#1a1721] border-[#2a2638] text-neutral-400 hover:border-neutral-500'
                                        }`}
                                >
                                    <div className="text-xs font-bold text-white">{preset.label}</div>
                                    <div className="text-[9px] opacity-70">{preset.desc}</div>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="pt-3 mt-3 border-t border-[#2a2638]">
                        <Label>Render Speed</Label>
                        <div className="flex gap-2 mt-2">
                            <button
                                onClick={() => updateSetting('videoSettings.renderMode', 'realtime')}
                                className={`flex-1 py-2 px-3 rounded text-xs font-bold transition-all ${settings.videoSettings.renderMode === 'realtime'
                                    ? 'bg-fuchsia-600 text-white shadow-lg'
                                    : 'bg-[#13111c] text-neutral-400 hover:bg-[#2a2638]'
                                    }`}
                            >
                                Realtime
                            </button>
                            <button
                                onClick={() => updateSetting('videoSettings.renderMode', 'offline')}
                                className={`flex-1 py-2 px-3 rounded text-xs font-bold transition-all ${settings.videoSettings.renderMode === 'offline'
                                    ? 'bg-fuchsia-600 text-white shadow-lg'
                                    : 'bg-[#13111c] text-neutral-400 hover:bg-[#2a2638]'
                                    }`}
                            >
                                Offline (Fast)
                            </button>
                        </div>
                        <p className="text-[10px] text-neutral-600 mt-2">
                            {settings.videoSettings.renderMode === 'offline'
                                ? '⚡ Up to 10x faster than realtime (Recommended)'
                                : '⏱️ Renders at playback speed. Captures audio live.'
                            }
                        </p>
                    </div>

                    <button
                        onClick={() => setShowAdvancedExport(!showAdvancedExport)}
                        className="w-full mt-4 py-2 text-[10px] uppercase font-bold text-neutral-500 hover:text-white flex items-center justify-center gap-2 transition-colors border border-dashed border-[#2a2638] rounded hover:border-neutral-500"
                    >
                        {showAdvancedExport ? 'Hide Advanced Settings' : 'Show Advanced Settings'}
                    </button>

                    {showAdvancedExport && (
                        <div className="mt-4 pt-4 border-t border-[#2a2638] animate-in slide-in-from-top-2 fade-in duration-300">
                            <Select
                                label="Resolution"
                                value={settings.videoSettings?.resolutionScale?.toString() || "1"}
                                options={RESOLUTION_OPTIONS.map(o => ({ value: o.value.toString(), label: o.label }))}
                                onChange={v => updateSetting('videoSettings.resolutionScale', parseFloat(v))}
                            />
                            <Select
                                label="Frame Rate"
                                value={settings.videoSettings?.fps?.toString() || "60"}
                                options={FPS_OPTIONS.map(o => ({ value: o.value.toString(), label: o.label }))}
                                onChange={v => updateSetting('videoSettings.fps', parseFloat(v))}
                            />
                            <Select
                                label="Bitrate"
                                value={settings.videoSettings?.bitrate?.toString() || "12"}
                                options={BITRATE_OPTIONS.map(o => ({ value: o.value.toString(), label: o.label }))}
                                onChange={v => updateSetting('videoSettings.bitrate', parseFloat(v))}
                            />

                            {settings.videoSettings.renderMode === 'offline' && (
                                <>
                                    <div className="my-2 border-t border-[#2a2638]" />
                                    <Select
                                        label="Codec"
                                        value={settings.videoSettings?.codec || 'h264'}
                                        options={CODEC_OPTIONS}
                                        onChange={v => updateSetting('videoSettings.codec', v)}
                                    />
                                    <Select
                                        label="Encoding Preset"
                                        value={settings.videoSettings?.preset || 'fast'}
                                        options={PRESET_OPTIONS}
                                        onChange={v => updateSetting('videoSettings.preset', v)}
                                    />
                                    <div>
                                        <Label>Quality (CRF: {settings.videoSettings?.crf || 23})</Label>
                                        <input
                                            type="range"
                                            min={0}
                                            max={51}
                                            value={settings.videoSettings?.crf || 23}
                                            onChange={e => updateSetting('videoSettings.crf', parseInt(e.target.value))}
                                            className="w-full h-1.5 bg-[#2a2638] rounded-full appearance-none cursor-pointer accent-fuchsia-600 mt-2"
                                        />
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                </ControlGroup>
            </div>
        </div>
    );
}
