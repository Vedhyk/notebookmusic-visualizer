import React from 'react';
import { AppState, TabName } from '../../types';
import { ControlGroup, SliderRow, ColorInput, Toggle, Select, Label } from '../ui/UIComponents';
import { Component, Layout, Type, Music } from 'lucide-react';
import { FONT_OPTIONS } from '../../constants';

interface CompositionTabProps {
    settings: AppState;
    updateSetting: (path: string, value: any) => void;
    activeTab: TabName;
    setActiveTab: (tab: TabName) => void;
    onReset?: () => void;
    onGenerateBg?: (prompt: string) => void;
    isGeneratingBg?: boolean;
}

export function CompositionTab({
    settings,
    updateSetting,
    activeTab,
    setActiveTab,
    onReset,
    onGenerateBg,
    isGeneratingBg
}: CompositionTabProps) {
    const [bgPrompt, setBgPrompt] = React.useState('');

    return (
        <ControlGroup title="Composition" icon={<Component className="w-4 h-4" />} onReset={onReset}>
            <div className="flex rounded-xl bg-white/5 p-1 mb-4 border border-white/10">
                {(['bg', 'logo', 'lyrics', 'playlist'] as TabName[]).map(t => (
                    <button
                        key={t}
                        onClick={() => setActiveTab(t)}
                        className={`flex-1 py-1.5 text-[9px] font-bold uppercase tracking-widest rounded-lg transition-all ${
                            activeTab === t
                                ? 'bg-white/10 text-white shadow-sm shadow-black/20'
                                : 'text-neutral-500 hover:text-neutral-300'
                        }`}
                    >
                        {t === 'playlist' ? 'Queue' : t}
                    </button>
                ))}
            </div>

            {activeTab === 'bg' && (
                <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                    <Select
                        label="Background Mode"
                        value={settings.bgParams.type}
                        options={[
                            { value: 'image', label: 'Image/Video' },
                            { value: 'gradient', label: 'Gradient' },
                            { value: 'solid', label: 'Solid' }
                        ]}
                        onChange={v => updateSetting('bgParams.type', v)}
                    />
                    {settings.bgParams.type !== 'image' ? (
                        <div className="grid grid-cols-2 gap-3 pb-2">
                            <ColorInput
                                label="Color 1"
                                value={settings.bgParams.color1}
                                onChange={v => updateSetting('bgParams.color1', v)}
                            />
                            <ColorInput
                                label="Color 2"
                                value={settings.bgParams.color2}
                                onChange={v => updateSetting('bgParams.color2', v)}
                            />
                        </div>
                    ) : (
                        <div className="bg-white/5 p-3 rounded-xl border border-white/5 space-y-3 mb-2">
                            <Label className="flex items-center gap-2">
                                <Component className="w-3.5 h-3.5 text-fuchsia-400" /> AI Background Generator (Free)
                            </Label>
                            <div className="space-y-2">
                                <input
                                    type="text"
                                    placeholder="e.g. Cyberpunk neon city raining"
                                    value={bgPrompt}
                                    onChange={e => setBgPrompt(e.target.value)}
                                    className="w-full bg-black/20 border border-white/10 rounded-lg p-2.5 text-xs text-white placeholder:text-neutral-500 focus:border-fuchsia-500/50 outline-none transition-colors"
                                />
                                <button
                                    onClick={() => onGenerateBg?.(bgPrompt)}
                                    disabled={!bgPrompt || isGeneratingBg}
                                    className={`w-full py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${
                                        isGeneratingBg
                                            ? 'bg-fuchsia-900/50 text-fuchsia-400 cursor-not-allowed animate-pulse'
                                            : 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white'
                                    }`}
                                >
                                    {isGeneratingBg ? 'Generating...' : 'Generate Image'}
                                </button>
                            </div>
                        </div>
                    )}
                    <SliderRow
                        label="Opacity"
                        value={settings.bgParams.opacity}
                        min={0}
                        max={1}
                        step={0.05}
                        onChange={v => updateSetting('bgParams.opacity', v)}
                    />
                    <SliderRow
                        label="Blur"
                        value={settings.bgParams.blur}
                        min={0}
                        max={20}
                        step={1}
                        onChange={v => updateSetting('bgParams.blur', v)}
                    />
                    <SliderRow
                        label="Zoom"
                        value={settings.bgParams.scale}
                        min={1}
                        max={3}
                        step={0.1}
                        onChange={v => updateSetting('bgParams.scale', v)}
                    />
                    <SliderRow
                        label="Pulse"
                        value={settings.bgParams.pulse}
                        min={0}
                        max={0.5}
                        step={0.01}
                        onChange={v => updateSetting('bgParams.pulse', v)}
                    />
                    <SliderRow
                        label="Flash"
                        value={settings.bgParams.flash}
                        min={0}
                        max={1}
                        step={0.05}
                        onChange={v => updateSetting('bgParams.flash', v)}
                    />
                    <Toggle
                        label="Bass Shake"
                        checked={settings.bgParams.shake}
                        onChange={v => updateSetting('bgParams.shake', v)}
                    />
                </div>
            )}

            {activeTab === 'logo' && (
                <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                    <Select
                        label="Animation"
                        value={settings.logoParams.animationMode}
                        options={[
                            { value: 'static', label: 'Static' },
                            { value: 'spin', label: 'Spin' },
                            { value: 'bounce', label: 'Bounce' }
                        ]}
                        onChange={v => updateSetting('logoParams.animationMode', v)}
                    />
                    <SliderRow
                        label="Size"
                        value={settings.logoParams.scale}
                        min={0.1}
                        max={2}
                        step={0.1}
                        onChange={v => updateSetting('logoParams.scale', v)}
                    />
                    <SliderRow
                        label="Zoom"
                        value={settings.logoParams.zoom}
                        min={0.1}
                        max={3}
                        step={0.1}
                        onChange={v => updateSetting('logoParams.zoom', v)}
                    />
                    <SliderRow
                        label="Pulse"
                        value={settings.logoParams.pulse}
                        min={0}
                        max={0.5}
                        step={0.01}
                        onChange={v => updateSetting('logoParams.pulse', v)}
                    />

                    <div className="space-y-2 border-t border-white/5 pt-4">
                        <Label>Border & Fill</Label>
                        <Select
                            label="Border Mode"
                            value={settings.logoParams.borderMode!}
                            options={[
                                { value: 'static', label: 'Static' },
                                { value: 'beat', label: 'Beat Sync' }
                            ]}
                            onChange={v => updateSetting('logoParams.borderMode', v)}
                        />
                        <ColorInput
                            label="Fill Color"
                            value={settings.logoParams.bgColor!}
                            onChange={v => updateSetting('logoParams.bgColor', v)}
                        />
                        <SliderRow
                            label="Fill Opacity"
                            value={settings.logoParams.bgOpacity!}
                            min={0}
                            max={1}
                            step={0.05}
                            onChange={v => updateSetting('logoParams.bgOpacity', v)}
                        />
                        <ColorInput
                            label="Border Color"
                            value={settings.logoParams.borderColor!}
                            onChange={v => updateSetting('logoParams.borderColor', v)}
                        />
                        <SliderRow
                            label="Border Width"
                            value={settings.logoParams.borderWidth!}
                            min={0}
                            max={20}
                            step={1}
                            onChange={v => updateSetting('logoParams.borderWidth', v)}
                        />
                    </div>
                </div>
            )}

            {activeTab === 'lyrics' && (
                <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                    <Select
                        label="Font Family"
                        value={settings.lyricParams.font}
                        options={FONT_OPTIONS}
                        onChange={v => updateSetting('lyricParams.font', v)}
                    />
                    <SliderRow
                        label="Font Size"
                        value={settings.lyricParams.size}
                        min={0.5}
                        max={3}
                        step={0.1}
                        onChange={v => updateSetting('lyricParams.size', v)}
                    />
                    <SliderRow
                        label="Vertical Position"
                        value={settings.lyricParams.y}
                        min={-400}
                        max={400}
                        step={10}
                        onChange={v => updateSetting('lyricParams.y', v)}
                    />
                    <ColorInput
                        label="Text Color"
                        value={settings.lyricParams.color}
                        onChange={v => updateSetting('lyricParams.color', v)}
                    />

                    <div className="pt-4 border-t border-white/5 space-y-4">
                        <Label>Typography Effects</Label>
                        <Select
                            label="Display Mode"
                            value={settings.lyricParams.displayMode || 'karaoke'}
                            options={[
                                { value: 'line', label: 'Line-by-Line' },
                                { value: 'karaoke', label: 'Karaoke Highlights' }
                            ]}
                            onChange={v => updateSetting('lyricParams.displayMode', v)}
                        />
                        <SliderRow
                            label="Boldness"
                            value={settings.lyricParams.boldness || 700}
                            min={100}
                            max={900}
                            step={100}
                            onChange={v => updateSetting('lyricParams.boldness', v)}
                        />
                        <ColorInput
                            label="Outline"
                            value={settings.lyricParams.outlineColor || '#000000'}
                            onChange={v => updateSetting('lyricParams.outlineColor', v)}
                        />
                        <SliderRow
                            label="Outline Width"
                            value={settings.lyricParams.outlineWidth || 0}
                            min={0}
                            max={10}
                            step={1}
                            onChange={v => updateSetting('lyricParams.outlineWidth', v)}
                        />
                        <Toggle
                            label="Split Long Lines"
                            checked={settings.lyricParams.splitLongLines!}
                            onChange={v => updateSetting('lyricParams.splitLongLines', v)}
                        />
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

                            <SliderRow
                                label="Font Size"
                                value={settings.playlistParams.fontSize}
                                min={10}
                                max={60}
                                step={1}
                                onChange={v => updateSetting('playlistParams.fontSize', v)}
                            />
                            <SliderRow
                                label="Opacity"
                                value={settings.playlistParams.opacity}
                                min={0}
                                max={1}
                                step={0.05}
                                onChange={v => updateSetting('playlistParams.opacity', v)}
                            />

                            <div className="grid grid-cols-2 gap-3">
                                <SliderRow
                                    label="PosX"
                                    value={settings.playlistParams.x}
                                    min={0}
                                    max={1000}
                                    step={10}
                                    onChange={v => updateSetting('playlistParams.x', v)}
                                />
                                <SliderRow
                                    label="PosY"
                                    value={settings.playlistParams.y}
                                    min={0}
                                    max={1000}
                                    step={10}
                                    onChange={v => updateSetting('playlistParams.y', v)}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <ColorInput
                                    label="Text Color"
                                    value={settings.playlistParams.color}
                                    onChange={v => updateSetting('playlistParams.color', v)}
                                />
                                <ColorInput
                                    label="Active Color"
                                    value={settings.playlistParams.activeColor}
                                    onChange={v => updateSetting('playlistParams.activeColor', v)}
                                />
                            </div>

                            <div className="pt-4 border-t border-white/5 space-y-4">
                                <div className="flex items-center justify-between">
                                    <Label className="flex items-center gap-2">
                                        {settings.playlistParams.style === 'bottom-bar' ? (
                                            <>
                                                <Layout className="w-3.5 h-3.5 text-fuchsia-400" /> Bottom Bar Layout
                                            </>
                                        ) : (
                                            <>
                                                <Type className="w-3.5 h-3.5 text-fuchsia-400" /> Typography & Content
                                            </>
                                        )}
                                    </Label>
                                    <span className="text-[10px] text-fuchsia-400/50 font-mono font-bold uppercase tracking-wider">
                                        {settings.playlistParams.style}
                                    </span>
                                </div>

                                <div className="space-y-4">
                                    {/* Header Label Section */}
                                    <div className="bg-white/5 p-3 rounded-xl border border-white/5 space-y-3">
                                        <div className="flex items-center gap-2 px-1">
                                            <Type className="w-3 h-3 text-neutral-500" />
                                            <label
                                                htmlFor="header-title-input"
                                                className="text-[10px] text-neutral-400 font-bold uppercase tracking-tight cursor-pointer hover:text-white transition-colors"
                                            >
                                                {settings.playlistParams.style === 'sad-style' ? 'Main Title' : 'Header Label'}
                                            </label>
                                        </div>
                                        <div className="space-y-2">
                                            <input
                                                id="header-title-input"
                                                type="text"
                                                placeholder={
                                                    settings.playlistParams.style === 'sad-style'
                                                        ? "e.g. Beautiful Vibes"
                                                        : "e.g. PLAYLIST"
                                                }
                                                value={
                                                    settings.playlistParams.style === 'sad-style'
                                                        ? settings.playlistParams.title
                                                        : settings.playlistParams.headerLabel
                                                }
                                                onChange={e =>
                                                    updateSetting(
                                                        settings.playlistParams.style === 'sad-style'
                                                            ? 'playlistParams.title'
                                                            : 'playlistParams.headerLabel',
                                                        e.target.value
                                                    )
                                                }
                                                className="w-full bg-black/20 border border-white/10 rounded-lg p-2.5 text-xs text-white placeholder:text-neutral-500 focus:border-fuchsia-500/50 outline-none transition-colors"
                                            />
                                            <Select
                                                value={settings.playlistParams.titleFont}
                                                options={FONT_OPTIONS}
                                                onChange={v => updateSetting('playlistParams.titleFont', v)}
                                                className="mb-0"
                                                selectClassName="!bg-transparent !p-0 !border-none !text-[10px]"
                                            />
                                        </div>
                                    </div>

                                    {/* Subtitle / Playing Prefix Section */}
                                    <div className="bg-white/5 p-3 rounded-xl border border-white/5 space-y-3">
                                        <div className="flex items-center gap-2 px-1">
                                            <Music className="w-3 h-3 text-neutral-500" />
                                            <label
                                                htmlFor="playing-prefix-input"
                                                className="text-[10px] text-neutral-400 font-bold uppercase tracking-tight cursor-pointer hover:text-white transition-colors"
                                            >
                                                {settings.playlistParams.style === 'sad-style' ? 'Bottom Subtitle' : 'Playing Prefix'}
                                            </label>
                                        </div>
                                        <div className="space-y-2">
                                            <input
                                                id="playing-prefix-input"
                                                type="text"
                                                placeholder={
                                                    settings.playlistParams.style === 'sad-style'
                                                        ? "e.g. Sad Songs 2026"
                                                        : "e.g. NOW PLAYING"
                                                }
                                                value={
                                                    settings.playlistParams.style === 'sad-style'
                                                        ? settings.playlistParams.subtitle
                                                        : settings.playlistParams.playingPrefix
                                                }
                                                onChange={e =>
                                                    updateSetting(
                                                        settings.playlistParams.style === 'sad-style'
                                                            ? 'playlistParams.subtitle'
                                                            : 'playlistParams.playingPrefix',
                                                        e.target.value
                                                    )
                                                }
                                                className="w-full bg-black/20 border border-white/10 rounded-lg p-2.5 text-xs text-white placeholder:text-neutral-500 focus:border-fuchsia-500/50 outline-none transition-colors"
                                            />
                                            <Select
                                                value={settings.playlistParams.subtitleFont}
                                                options={FONT_OPTIONS}
                                                onChange={v => updateSetting('playlistParams.subtitleFont', v)}
                                                className="mb-0"
                                                selectClassName="!bg-transparent !p-0 !border-none !text-[10px]"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3 items-end pt-1">
                                    <SliderRow
                                        label="Columns"
                                        value={settings.playlistParams.columns}
                                        min={1}
                                        max={3}
                                        step={1}
                                        onChange={v => updateSetting('playlistParams.columns', v)}
                                    />
                                    <SliderRow
                                        label="Max Items"
                                        value={settings.playlistParams.maxTracks}
                                        min={5}
                                        max={50}
                                        step={1}
                                        onChange={v => updateSetting('playlistParams.maxTracks', v)}
                                    />
                                </div>

                                <div className="space-y-4 pt-4 border-t border-white/5">
                                    <Label>Track Presentation</Label>
                                    <Select
                                        label="Text Alignment"
                                        value={settings.playlistParams.textAlign || 'left'}
                                        options={[
                                            { value: 'left', label: 'Left' },
                                            { value: 'center', label: 'Center' },
                                            { value: 'right', label: 'Right' }
                                        ]}
                                        onChange={v => updateSetting('playlistParams.textAlign', v)}
                                    />
                                    <Select
                                        label="Index Style"
                                        value={settings.playlistParams.indexStyle || 'numbers'}
                                        options={[
                                            { value: 'numbers', label: 'Numbers (01.)' },
                                            { value: 'bullets', label: 'Bullets (•)' },
                                            { value: 'hidden', label: 'Hidden' }
                                        ]}
                                        onChange={v => updateSetting('playlistParams.indexStyle', v)}
                                    />
                                    <Select
                                        label="Active Indicator"
                                        value={settings.playlistParams.activeIndicator || 'eq'}
                                        options={[
                                            { value: 'eq', label: 'EQ Bars' },
                                            { value: 'arrow', label: 'Arrow (▶)' },
                                            { value: 'note', label: 'Music Note (♪)' },
                                            { value: 'color', label: 'Color Only' }
                                        ]}
                                        onChange={v => updateSetting('playlistParams.activeIndicator', v)}
                                    />
                                    <SliderRow
                                        label="Indicator Scale"
                                        value={settings.playlistParams.activeIndicatorScale || 1.0}
                                        min={0.5}
                                        max={3}
                                        step={0.1}
                                        onChange={v => updateSetting('playlistParams.activeIndicatorScale', v)}
                                    />
                                    <SliderRow
                                        label="Item Spacing"
                                        value={settings.playlistParams.itemSpacing || 0}
                                        min={0}
                                        max={100}
                                        step={1}
                                        onChange={v => updateSetting('playlistParams.itemSpacing', v)}
                                    />
                                    <Toggle
                                        label="Show Duration"
                                        checked={settings.playlistParams.showDuration || false}
                                        onChange={v => updateSetting('playlistParams.showDuration', v)}
                                    />
                                </div>

                                <div className="space-y-4 pt-4 border-t border-white/5">
                                    <Label>Background Panel</Label>
                                    <Toggle
                                        label="Enable Background Box"
                                        checked={settings.playlistParams.showBackground || false}
                                        onChange={v => updateSetting('playlistParams.showBackground', v)}
                                    />
                                    {settings.playlistParams.showBackground && (
                                        <div className="grid grid-cols-2 gap-3 pt-2">
                                            <ColorInput
                                                label="Bg Color"
                                                value={settings.playlistParams.backgroundColor || '#000000'}
                                                onChange={v => updateSetting('playlistParams.backgroundColor', v)}
                                            />
                                            <SliderRow
                                                label="Bg Opacity"
                                                value={settings.playlistParams.backgroundOpacity ?? 0.5}
                                                min={0}
                                                max={1}
                                                step={0.05}
                                                onChange={v => updateSetting('playlistParams.backgroundOpacity', v)}
                                            />
                                            <SliderRow
                                                label="Radius"
                                                value={settings.playlistParams.backgroundRadius ?? 10}
                                                min={0}
                                                max={100}
                                                step={1}
                                                onChange={v => updateSetting('playlistParams.backgroundRadius', v)}
                                            />
                                            <SliderRow
                                                label="Padding"
                                                value={settings.playlistParams.backgroundPadding ?? 20}
                                                min={0}
                                                max={100}
                                                step={1}
                                                onChange={v => updateSetting('playlistParams.backgroundPadding', v)}
                                            />
                                        </div>
                                    )}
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
    );
}
