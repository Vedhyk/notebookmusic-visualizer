import React from 'react';
import { AppState, TabName, Preset } from '../types';
import { ExportLoadEstimate } from '../lib/export/exportLoadEstimate';
import { ExportHealthReport } from '../lib/export/exportHealthReport';
import { ExportReadinessReport } from '../lib/export/exportReadiness';
import type { OfflineExportReport } from '../hooks/useExportHealth';
import { ControlGroup, FileButton, Label } from './ui/UIComponents';
import {
    Folders,
    Activity,
    Music,
    FileAudio,
    FileText,
    FileImage,
    BadgeInfo,
    RotateCcw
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
    handlePlaylistLoad: (files: File[]) => void;
    handleLrcLoad: (file: File) => void;
    handleAssetLoad: (file: File, type: 'bg' | 'logo') => void;
    handleReferenceLoad: (file: File) => void;
    lyricsLoaded: boolean;
    bgLoaded: boolean;
    logoLoaded: boolean;
    playTrack: (index: number) => void;
    EXPORT_PRESETS: Record<string, { label: string; desc: string; settings: any }>;
    applyExportPreset: (id: string) => void;
    exportPreset: string;
    exportLoadEstimate: ExportLoadEstimate;
    exportHealthReport: ExportHealthReport;
    exportReadinessReport: ExportReadinessReport;
    lastOfflineExportReport: OfflineExportReport | null;
    resetSection?: (section: 'composition' | 'effects' | 'export') => void;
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
    handlePlaylistLoad,
    handleLrcLoad,
    handleAssetLoad,
    handleReferenceLoad,
    lyricsLoaded,
    bgLoaded,
    logoLoaded,
    playTrack,
    EXPORT_PRESETS,
    applyExportPreset,
    exportPreset,
    exportLoadEstimate,
    exportHealthReport,
    exportReadinessReport,
    lastOfflineExportReport,
    resetSection
}: SettingsSidebarProps) {
    return (
        <div className={`w-[var(--sidebar-left-width)] h-full overflow-hidden border-r flex flex-col shrink-0 transition-all ${settings.transparentMode ? 'bg-black/20 border-transparent backdrop-blur-md' : 'bg-[var(--bg-surface)] border-white/5 shadow-2xl'}`}>
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 space-y-2">

                {/* --- MEDIA & ASSETS --- */}
                <ControlGroup title="Media Assets" icon={<Folders className="w-4 h-4" />} defaultOpen>
                    <div className="grid grid-cols-2 gap-3">
                        <FileButton id="f-playlist" icon={<FileAudio className="w-5 h-5" />} label="Music" accept="audio/*" onChange={e => handlePlaylistLoad([e])} isLoaded={settings.playlist.length > 0} />
                        <FileButton id="f-lrc" icon={<FileText className="w-5 h-5" />} label="Lyrics" accept=".lrc,.txt" onChange={handleLrcLoad} isLoaded={lyricsLoaded} />
                        <FileButton id="f-bg" icon={<FileImage className="w-5 h-5" />} label="Background" accept="image/*,video/*" onChange={e => handleAssetLoad(e, 'bg')} isLoaded={bgLoaded} />
                        <FileButton id="f-logo" icon={<BadgeInfo className="w-5 h-5" />} label="Logo" accept="image/*" onChange={e => handleAssetLoad(e, 'logo')} isLoaded={logoLoaded} />
                    </div>
                    <div className="mt-3">
                        <FileButton id="f-ref" icon={<Activity className="w-5 h-5" />} label="Reference Track Match (Next-Gen)" accept="audio/*" onChange={handleReferenceLoad} isLoaded={!!settings.referenceTrackAnalysis} />
                        {settings.referenceTrackAnalysis && (
                            <div className="mt-2 text-[10px] text-fuchsia-400 font-mono tracking-wider px-2 border-l-2 border-fuchsia-500/50">
                                Target LUFS: {settings.referenceTrackAnalysis.measured?.loudness?.integratedLoudnessLufs?.value?.toFixed(1) || -14} dB<br/>
                                Match Status: Active
                            </div>
                        )}
                    </div>
                </ControlGroup>

                {/* --- COMPOSITION --- */}
                <CompositionTab
                    settings={settings}
                    updateSetting={updateSetting}
                    activeTab={activeTab}
                    setActiveTab={setActiveTab}
                    onReset={() => resetSection && resetSection('composition')}
                />

                {/* --- EFFECTS --- */}
                <EffectsTab
                    settings={settings}
                    updateSetting={updateSetting}
                    onReset={() => resetSection && resetSection('effects')}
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
                    exportReadinessReport={exportReadinessReport}
                    lastOfflineExportReport={lastOfflineExportReport}
                    onReset={() => resetSection && resetSection('export')}
                />
            </div>
        </div>
    );
}
