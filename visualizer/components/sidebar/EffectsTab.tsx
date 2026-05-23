import React from 'react';
import { AppState } from '../../types';
import { ControlGroup, SliderRow, Select, Toggle, ColorInput } from '../ui/UIComponents';
import { Layers, Waves } from 'lucide-react';

interface EffectsTabProps {
    updateSetting: (path: string, value: any) => void;
    onReset?: () => void;
}

export function EffectsTab({
    settings,
    updateSetting,
    onReset
}: EffectsTabProps) {
    return (
        <>
            {/* --- EFFECTS --- */}
            <ControlGroup title="Layers & Effects" icon={<Layers className="w-4 h-4" />} onReset={onReset}>
                <div className="space-y-4">
                    <div className="bg-white/5 p-3 rounded-xl border border-white/5 space-y-3">
                        <Toggle label="Neon Orbit" checked={settings.layers.orbit.active} onChange={v => updateSetting('layers.orbit.active', v)} />
                        {settings.layers.orbit.active && (
                            <div className="space-y-3 pl-3 border-l border-fuchsia-500/30 ml-1 animate-in fade-in slide-in-from-top-2 duration-300">
                                <Select
                                    label="Style"
                                    value={settings.layers.orbit.style || 'ring'}
                                    options={[{ value: 'ring', label: 'Circular Ring' }, { value: 'spiral', label: 'Infinity Spiral' }]}
                                    onChange={v => updateSetting('layers.orbit.style', v)}
                                />
                                <SliderRow label="Ring 1 Density" value={settings.layers.orbit.count} min={10} max={150} step={5} onChange={v => updateSetting('layers.orbit.count', v)} />
                                <SliderRow label="Ring 2 Density" value={settings.layers.orbit.count2 ?? Math.floor(settings.layers.orbit.count * 1.5)} min={10} max={250} step={5} onChange={v => updateSetting('layers.orbit.count2', v)} />
                                <SliderRow label="Ring 1 Distance" value={settings.layers.orbit.radiusScale ?? 1.0} min={0.1} max={3.0} step={0.1} onChange={v => updateSetting('layers.orbit.radiusScale', v)} />
                                <SliderRow label="Ring 2 Distance" value={settings.layers.orbit.radiusScale2 ?? (settings.layers.orbit.spacing || 1.2)} min={0.1} max={3.0} step={0.1} onChange={v => updateSetting('layers.orbit.radiusScale2', v)} />
                                <SliderRow label="Rotate Speed" value={settings.layers.orbit.speed} min={-0.05} max={0.05} step={0.001} onChange={v => updateSetting('layers.orbit.speed', v)} />
                                <SliderRow label="Density Beat React" value={settings.layers.orbit.densitySync ?? 0.0} min={0} max={3} step={0.1} onChange={v => updateSetting('layers.orbit.densitySync', v)} />
                                <SliderRow label="Width Beat React" value={settings.layers.orbit.beatSync ?? 0.2} min={0} max={2} step={0.05} onChange={v => updateSetting('layers.orbit.beatSync', v)} />
                                <SliderRow label="Bass Sensitivity" value={settings.layers.orbit.sensitivity ?? 1.0} min={0.1} max={3.0} step={0.1} onChange={v => updateSetting('layers.orbit.sensitivity', v)} />
                                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/5">
                                    <SliderRow label="Ring 1 Length" value={settings.layers.orbit.length ?? 1.0} min={0.1} max={3.0} step={0.1} onChange={v => updateSetting('layers.orbit.length', v)} />
                                    <SliderRow label="Ring 1 Width" value={settings.layers.orbit.dotSize ?? 4} min={1} max={10} step={1} onChange={v => updateSetting('layers.orbit.dotSize', v)} />
                                    <SliderRow label="Ring 2 Length" value={settings.layers.orbit.color2Length || 1.0} min={0.1} max={3.0} step={0.1} onChange={v => updateSetting('layers.orbit.color2Length', v)} />
                                    <SliderRow label="Ring 2 Width" value={settings.layers.orbit.color2Width || 2} min={1} max={10} step={1} onChange={v => updateSetting('layers.orbit.color2Width', v)} />
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="bg-white/5 p-3 rounded-xl border border-white/5 space-y-3">
                        <Toggle label="Spectrum Bars" checked={settings.layers.bars.active} onChange={v => updateSetting('layers.bars.active', v)} />
                        {settings.layers.bars.active && (
                            <div className="space-y-3 pl-3 border-l border-cyan-500/30 ml-1 animate-in fade-in slide-in-from-top-2 duration-300">
                                <Select
                                    label="Layout"
                                    value={settings.layers.bars.type}
                                    options={[{ value: 'mirror', label: 'Mirror' }, { value: 'linear', label: 'Linear' }, { value: 'circle', label: 'Circle' }]}
                                    onChange={v => updateSetting('layers.bars.type', v)}
                                />
                                <SliderRow label="Peak Sync" value={settings.layers.bars.beatSync || 1} min={0} max={5} step={0.1} onChange={v => updateSetting('layers.bars.beatSync', v)} />
                                <SliderRow label="Scale" value={settings.layers.bars.scale || 1.0} min={0.1} max={3.0} step={0.1} onChange={v => updateSetting('layers.bars.scale', v)} />
                                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/5">
                                    <SliderRow label="Pan X" value={settings.layers.bars.panX || 0} min={-500} max={500} step={10} onChange={v => updateSetting('layers.bars.panX', v)} />
                                    <SliderRow label="Pan Y" value={settings.layers.bars.panY || 0} min={-500} max={500} step={10} onChange={v => updateSetting('layers.bars.panY', v)} />
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="bg-white/5 p-3 rounded-xl border border-white/5 space-y-3">
                        <Toggle label="Particles" checked={settings.layers.snow.active} onChange={v => updateSetting('layers.snow.active', v)} />
                        {settings.layers.snow.active && (
                            <div className="space-y-3 pl-3 border-l border-amber-500/30 ml-1 animate-in fade-in slide-in-from-top-2 duration-300">
                                <SliderRow label="Count" value={settings.layers.snow.count!} min={10} max={1000} step={10} onChange={v => updateSetting('layers.snow.count', v)} />
                                <SliderRow label="Size" value={settings.layers.snow.size!} min={0.5} max={10} step={0.5} onChange={v => updateSetting('layers.snow.size', v)} />
                                <SliderRow label="Drift Speed" value={settings.layers.snow.speed!} min={0} max={5} step={0.1} onChange={v => updateSetting('layers.snow.speed', v)} />
                                <SliderRow label="Beat Sync" value={settings.layers.snow.beatSync || 3.0} min={0} max={10} step={0.5} onChange={v => updateSetting('layers.snow.beatSync', v)} />
                                <div className="pt-2 border-t border-white/5 space-y-3">
                                    <Select
                                        label="Color Mode"
                                        value={settings.layers.snow.colorMode || 'single'}
                                        options={[{ value: 'single', label: 'Single Color' }, { value: 'rainbow', label: 'Rainbow Pulse' }]}
                                        onChange={v => updateSetting('layers.snow.colorMode', v)}
                                    />
                                    {(settings.layers.snow.colorMode === 'single' || !settings.layers.snow.colorMode) && (
                                        <ColorInput
                                            label="Particle Color"
                                            value={settings.layers.snow.color || '#ffffff'}
                                            onChange={v => updateSetting('layers.snow.color', v)}
                                        />
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="bg-white/5 p-3 rounded-xl border border-white/5 space-y-3">
                        <Toggle label="Waveform" checked={settings.layers.wave.active} onChange={v => updateSetting('layers.wave.active', v)} />
                        {settings.layers.wave.active && (
                            <div className="space-y-3 pl-3 border-l border-blue-500/30 ml-1 animate-in fade-in slide-in-from-top-2 duration-300">
                                <ColorInput
                                    label="Wave Color"
                                    value={settings.layers.wave.color || '#00e5ff'}
                                    onChange={v => updateSetting('layers.wave.color', v)}
                                />
                            </div>
                        )}
                    </div>
                </div>
            </ControlGroup>

            {/* --- AUDIO --- */}
            <ControlGroup title="Audio Reactivity" icon={<Waves className="w-4 h-4" />} onReset={onReset}>
                <div className="space-y-4">
                    <SliderRow label="Bass Impact" value={settings.vizSettings.bassBoost} min={0} max={20} step={1} onChange={v => updateSetting('vizSettings.bassBoost', v)} />
                    <SliderRow label="Sync Intensity" value={settings.vizSettings.intensity} min={0.5} max={3} step={0.1} onChange={v => updateSetting('vizSettings.intensity', v)} />
                    <SliderRow label="Smoothing" value={settings.vizSettings.smoothing} min={0.1} max={0.99} step={0.01} onChange={v => updateSetting('vizSettings.smoothing', v)} />
                </div>
            </ControlGroup>
        </>
    );
}
