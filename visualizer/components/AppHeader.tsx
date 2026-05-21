import React from 'react';
import { Eye, Download, ShieldCheck } from 'lucide-react';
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
        <header className={`h-14 border-b flex items-center justify-between px-5 z-30 shrink-0 transition-all duration-500 ${transparentMode ? 'bg-black/60 border-transparent backdrop-blur-md' : 'bg-[var(--bg-surface)] border-white/5 shadow-lg'}`}>
            <div className="flex items-center gap-4 select-none">
                <button
                    onClick={toggleTransparentMode}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all duration-300 transform hover:scale-105 active:scale-95 ${transparentMode ? 'bg-fuchsia-600 text-white shadow-lg shadow-fuchsia-600/40 border border-fuchsia-500/50' : 'text-neutral-500 hover:text-white hover:bg-white/5 border border-transparent'}`}
                >
                    <Eye className="w-4 h-4" />
                    <span>{transparentMode ? 'Opaque Mode' : 'Focus Mode'}</span>
                </button>

                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-gradient-to-br from-fuchsia-600 to-cyan-600 rounded-xl flex items-center justify-center font-black text-lg shadow-xl shadow-fuchsia-900/30 border border-white/20 transform -rotate-3 hover:rotate-0 transition-transform cursor-default">
                        N
                    </div>
                    <div className="flex flex-col justify-center">
                        <h1 className="text-sm font-black tracking-[0.1em] text-white leading-none uppercase" style={{ fontFamily: "'Orbitron', sans-serif" }}>
                            Notebook <span className="text-fuchsia-500">Music</span>
                        </h1>
                        <span className="text-[8px] tracking-[0.4em] text-neutral-500 font-bold uppercase mt-1">Advanced Visualizer</span>
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-4">
                <Button
                    onClick={onExportClick}
                    variant="primary"
                    disabled={isRendering || !hasDuration}
                    className="!w-auto px-6 py-2.5 !rounded-full !text-[10px] !font-black uppercase tracking-[0.2em] shadow-xl shadow-fuchsia-900/20 hover:shadow-fuchsia-600/30 border border-fuchsia-400/20 overflow-hidden relative group transition-all"
                >
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]"></div>
                    <div className="relative z-10 flex items-center gap-2">
                        {isRendering ? (
                            <div className="flex items-center gap-2">
                                <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                Rendering...
                            </div>
                        ) : (
                            <>
                                <Download className="w-3.5 h-3.5" />
                                <span>{renderMode === 'offline' ? 'Export MP4' : 'Export Preview'}</span>
                            </>
                        )}
                    </div>
                </Button>
            </div>
        </header>
    );
}
