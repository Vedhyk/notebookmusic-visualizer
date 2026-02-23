import React from 'react';
import { EyeIcon } from './ui/Icons.tsx';
import { Button } from './ui/UIComponents';

interface AppHeaderProps {
    transparentMode: boolean;
    toggleTransparentMode: () => void;
    renderMode: 'realtime' | 'offline';
    isRendering: boolean;
    hasDuration: boolean;
    onExportClick: () => void;
}

export function AppHeader({
    transparentMode,
    toggleTransparentMode,
    renderMode,
    isRendering,
    hasDuration,
    onExportClick
}: AppHeaderProps) {
    return (
        <header className={`h-14 border-b flex items-center justify-between px-5 z-30 shrink-0 transition-colors ${transparentMode ? 'bg-black/60 border-transparent backdrop-blur-sm' : 'bg-[#13111c] border-[#2a2638]'}`}>
            <div className="flex items-center gap-3 select-none">
                <button
                    onClick={toggleTransparentMode}
                    className={`p-1.5 rounded transition-colors mr-2 ${transparentMode ? 'bg-fuchsia-600 text-white shadow-[0_0_15px_rgba(192,38,211,0.5)]' : 'text-neutral-500 hover:text-white hover:bg-[#2a2638]'}`}
                    title="Toggle Transparent UI"
                >
                    <EyeIcon />
                </button>
                <div className="w-8 h-8 bg-gradient-to-br from-fuchsia-600 to-cyan-600 rounded-lg flex items-center justify-center font-black text-lg shadow-lg shadow-fuchsia-900/40 border border-white/10">
                    N
                </div>
                <div className="flex flex-col justify-center">
                    <h1 className="text-base font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-white to-neutral-400 leading-none" style={{ fontFamily: "'Orbitron', sans-serif" }}>NOTEBOOK</h1>
                    <span className="text-[9px] tracking-[0.3em] text-cyan-400 font-bold uppercase">MUSIC VISUALIZER</span>
                </div>
            </div>

            <div className="flex items-center gap-4">
                <Button
                    onClick={onExportClick}
                    variant="primary"
                    disabled={isRendering || !hasDuration}
                    className="!w-auto px-6 py-2.5 !rounded-full !text-xs !font-black uppercase tracking-widest shadow-[0_0_20px_rgba(192,38,211,0.4)] hover:shadow-[0_0_30px_rgba(192,38,211,0.6)] border border-fuchsia-400/30 overflow-hidden relative group"
                >
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]"></div>
                    <span className="relative z-10">
                        {isRendering ? 'Processing...' : `Export Video (${renderMode === 'offline' ? 'Offline' : 'Realtime'})`}
                    </span>
                </Button>
            </div>
        </header>
    );
}
