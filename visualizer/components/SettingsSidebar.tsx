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
    onAutoTheme?: () => void;
    isAutoTheming?: boolean;
    onGenerateBg?: (prompt: string) => void;
    isGeneratingBg?: boolean;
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
    resetSection,
    onAutoTheme,
    isAutoTheming,
    onGenerateBg,
    isGeneratingBg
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

                {/* --- AI AUTO THEME --- */}
                <div className="px-1 py-2">
                    <button
                        onClick={onAutoTheme}
                        disabled={isAutoTheming || settings.playlist.length === 0}
                        className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-bold text-sm transition-all shadow-lg ${
                            isAutoTheming 
                                ? 'bg-fuchsia-900/50 text-fuchsia-400 cursor-not-allowed border border-fuchsia-500/20 animate-pulse'
                                : 'bg-gradient-to-r from-fuchsia-600 to-purple-600 hover:from-fuchsia-500 hover:to-purple-500 text-white border border-fuchsia-400/30 shadow-fuchsia-900/20 hover:shadow-fuchsia-500/30'
                        }`}
                    >
                        {isAutoTheming ? (
                            <>
                                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-fuchsia-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Analyzing Vibe...
                            </>
                        ) : (
                            <>
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                                </svg>
                                AI Auto-Theme & Social Kit
                            </>
                        )}
                    </button>
                </div>

                {/* --- COMPOSITION --- */}
                <CompositionTab
                    settings={settings}
                    updateSetting={updateSetting}
                    activeTab={activeTab}
                    setActiveTab={setActiveTab}
                    onReset={() => resetSection && resetSection('composition')}
                    onGenerateBg={onGenerateBg}
                    isGeneratingBg={isGeneratingBg}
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
