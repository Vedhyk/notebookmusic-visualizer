import React from 'react';
import { AppState, Preset } from '../../types';
import { ExportLoadEstimate } from '../../lib/export/exportLoadEstimate';
import { ExportHealthReport } from '../../lib/export/exportHealthReport';
import { ExportReadinessReport, ExportReadinessStatus } from '../../lib/export/exportReadiness';
import type { OfflineExportReport } from '../../hooks/useExportHealth';
import { ControlGroup, SliderRow, Select, Button, Label } from '../ui/UIComponents';
import {
    LayoutGrid,
    Download,
    Save,
    Trash2,
    BadgeInfo,
    ChevronDown,
    Youtube,
    UploadCloud,
    ShieldCheck,
    AlertTriangle,
    CircleX
} from 'lucide-react';
import {
    RESOLUTION_OPTIONS,
    FPS_OPTIONS,
    BITRATE_OPTIONS,
    CODEC_OPTIONS,
    PRESET_OPTIONS
} from '../../constants';

interface ExportTabProps {
    settings: AppState;
    updateSetting: (path: string, value: any) => void;
    customPresets: Preset[];
    savePreset: () => void;
    newPresetName: string;
    setNewPresetName: (name: string) => void;
    loadCustomPreset: (preset: Preset) => void;
    deletePreset: (index: number) => void;
    applyPreset: (genre: string) => void;
    EXPORT_PRESETS: Record<string, { label: string; desc: string; settings: any }>;
    applyExportPreset: (id: string) => void;
    exportPreset: string;
    exportLoadEstimate: ExportLoadEstimate;
    exportHealthReport: ExportHealthReport;
    exportReadinessReport: ExportReadinessReport;
    lastOfflineExportReport: OfflineExportReport | null;
    onReset?: () => void;
}

export function ExportTab({
    settings,
    updateSetting,
    customPresets,
    savePreset,
    newPresetName,
    setNewPresetName,
    loadCustomPreset,
    deletePreset,
    applyPreset,
    EXPORT_PRESETS,
    applyExportPreset,
    exportPreset,
    exportLoadEstimate,
    exportHealthReport,
    exportReadinessReport,
    lastOfflineExportReport,
    onReset
}: ExportTabProps) {
    const [templateKey, setTemplateKey] = React.useState(0);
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

    const readinessTone: Record<ExportReadinessStatus, string> = {
        ready: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200',
        review: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
        blocked: 'border-red-500/30 bg-red-500/10 text-red-200',
    };

    const readinessIcon = {
        ready: ShieldCheck,
        review: AlertTriangle,
        blocked: CircleX,
    }[exportReadinessReport.status];
    const ReadinessIcon = readinessIcon;

    return (
        <>
            {/* --- PRESETS --- */}
            <ControlGroup title="Themes & Presets" icon={<LayoutGrid className="w-4 h-4" />}>
                <Select
                    key={templateKey}
                    label="Genre Style"
                    value=""
                    options={[
                        { value: '', label: 'Apply Template...' },
                        { value: 'EDM', label: 'EDM Pulse' },
                        { value: 'Lo-Fi', label: 'Chill Lo-Fi' },
                        { value: 'Rock', label: 'Hyper Metallic' }
                    ]}
                    onChange={(v) => {
                        if (v) {
                            applyPreset(v);
                            setTemplateKey(k => k + 1);
                        }
                    }}
                />

                <div className="mt-4 pt-4 border-t border-white/5 animate-in fade-in duration-300">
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
                            {(Array.isArray(customPresets) ? customPresets : []).map((p, i) => (
                                <div key={i} className="flex items-center gap-1 group rounded-xl hover:bg-white/5 p-1 transition-colors border border-transparent hover:border-white/5">
                                    <button onClick={() => loadCustomPreset(p)} className="flex-1 text-left text-[11px] text-neutral-400 group-hover:text-white font-medium truncate px-2.5 py-1.5 transition-colors">{p.name}</button>
                                    <button onClick={() => deletePreset(i)} className="text-neutral-600 hover:text-red-400 p-1.5 opacity-50 group-hover:opacity-100 transition-all">
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </ControlGroup>

            {/* --- EXPORT --- */}
            <ControlGroup title="Render Video" icon={<Download className="w-4 h-4" />} onReset={onReset}>
                <div className="space-y-3 animate-in fade-in duration-300">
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
                    <div className={`rounded-xl border px-3.5 py-3 ${readinessTone[exportReadinessReport.status]}`}>
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <ReadinessIcon className="w-4 h-4 shrink-0" />
                                    <div className="text-[10px] font-black uppercase tracking-widest opacity-80">Preflight</div>
                                </div>
                                <div className="mt-1 text-xs font-bold text-white">{exportReadinessReport.summary}</div>
                            </div>
                            <span className="shrink-0 rounded-md bg-black/20 px-2 py-1 text-[9px] font-black uppercase tracking-widest">
                                {exportReadinessReport.status}
                            </span>
                        </div>
                        <div className="mt-3 space-y-1.5">
                            {exportReadinessReport.items.map(item => {
                                const ItemIcon = {
                                    ready: ShieldCheck,
                                    review: AlertTriangle,
                                    blocked: CircleX,
                                }[item.status];

                                return (
                                    <div key={item.id} className="flex items-start gap-2 rounded-lg bg-black/20 px-2.5 py-2">
                                        <ItemIcon className={`mt-0.5 w-3.5 h-3.5 shrink-0 ${
                                            item.status === 'ready'
                                                ? 'text-emerald-300'
                                                : item.status === 'review'
                                                    ? 'text-amber-300'
                                                    : 'text-red-300'
                                        }`} />
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-[9px] font-black uppercase tracking-widest text-neutral-400">{item.label}</span>
                                                <span className="max-w-[120px] truncate text-[10px] font-bold text-white">{item.value}</span>
                                            </div>
                                            <p className="mt-0.5 text-[10px] leading-relaxed text-neutral-300">{item.detail}</p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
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
                    <div className="rounded-xl border border-white/10 bg-black/20 px-3.5 py-3 animate-in fade-in duration-300">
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
                        <div className="rounded-xl border border-white/10 bg-black/20 px-3.5 py-3 animate-in fade-in duration-300">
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
                            {lastOfflineExportReport.status === 'success' && (
                                <div className="mt-3 grid grid-cols-2 gap-2">
                                    <a
                                        href="https://studio.youtube.com/channel/UCCSX3LI1rIw3c6BO80AaOjA/videos/upload?d=ud&filter=%5B%5D&sort=%7B%22columnType%22%3A%22date%22%2C%22sortOrder%22%3A%22DESCENDING%22%7D"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center justify-center gap-1.5 rounded-lg bg-[#FF0000]/20 border border-[#FF0000]/30 px-2 py-2 text-[10px] font-bold text-[#FF0000] hover:bg-[#FF0000]/30 transition-all text-center"
                                    >
                                        <Youtube className="w-3.5 h-3.5" />
                                        Upload to YouTube
                                    </a>
                                    <a
                                        href="https://distrokid.com/new/"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/30 px-2 py-2 text-[10px] font-bold text-emerald-400 hover:bg-emerald-500/30 transition-all text-center"
                                    >
                                        <UploadCloud className="w-3.5 h-3.5" />
                                        Upload to DistroKid
                                    </a>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="mt-6 pt-4 border-t border-white/5 space-y-4">
                        <Label>Advanced Settings</Label>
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
                </div>
            </ControlGroup>
        </>
    );
}
