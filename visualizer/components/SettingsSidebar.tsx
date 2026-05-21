import React from 'react';
import { AppState, TabName, Preset } from '../types';
import { ExportLoadEstimate } from '../lib/export/exportLoadEstimate';
import { ExportHealthReport } from '../lib/export/exportHealthReport';
import type { OfflineExportReport } from '../hooks/useExportService';
import { ControlGroup, FileButton, Label } from './ui/UIComponents';
import {
    Folders,
    Activity,
    Music,
    FileAudio,
    FileText,
    FileImage,
    BadgeInfo
} from 'lucide-react';
import { CompositionTab } from './sidebar/CompositionTab';
import { EffectsTab } from './sidebar/EffectsTab';
import { ExportTab } from './sidebar/ExportTab';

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
    return (
        <div className={`w-[var(--sidebar-left-width)] h-full overflow-hidden border-r flex flex-col shrink-0 transition-all ${settings.transparentMode ? 'bg-black/20 border-transparent backdrop-blur-md' : 'bg-[var(--bg-surface)] border-white/5 shadow-2xl'}`}>
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 space-y-2">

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
                <CompositionTab
                    settings={settings}
                    updateSetting={updateSetting}
                    activeTab={activeTab}
                    setActiveTab={setActiveTab}
                />

                {/* --- EFFECTS --- */}
                <EffectsTab
                    settings={settings}
                    updateSetting={updateSetting}
                />

                {/* --- EXPORT --- */}
                <ExportTab
                    settings={settings}
                    updateSetting={updateSetting}
                    customPresets={customPresets}
                    savePreset={savePreset}
                    newPresetName={newPresetName}
                    setNewPresetName={setNewPresetName}
                    loadCustomPreset={loadCustomPreset}
                    deletePreset={deletePreset}
                    applyPreset={applyPreset}
                    EXPORT_PRESETS={EXPORT_PRESETS}
                    applyExportPreset={applyExportPreset}
                    exportPreset={exportPreset}
                    exportLoadEstimate={exportLoadEstimate}
                    exportHealthReport={exportHealthReport}
                    lastOfflineExportReport={lastOfflineExportReport}
                    showAdvancedExport={showAdvancedExport}
                    setShowAdvancedExport={setShowAdvancedExport}
                />
            </div>
        </div>
    );
}
