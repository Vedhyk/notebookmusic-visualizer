import React from 'react';
import { Home, Sparkles, Settings2 } from 'lucide-react';

interface NavigationSidebarProps {
    currentView: 'home' | 'ai-sync';
    setCurrentView: (view: 'home' | 'ai-sync') => void;
    transparentMode: boolean;
}

export function NavigationSidebar({
    currentView,
    setCurrentView,
    transparentMode
}: NavigationSidebarProps) {
    return (
        <div className={`w-20 border-r flex flex-col items-center py-6 gap-6 shrink-0 transition-all duration-500 ${transparentMode ? 'bg-black/40 border-transparent backdrop-blur-md' : 'bg-[var(--bg-surface)] border-white/5 shadow-[4px_0_24px_rgba(0,0,0,0.3)] z-20'}`}>
            <button
                onClick={() => setCurrentView('home')}
                className={`flex flex-col items-center gap-1.5 p-2 rounded-2xl transition-all duration-300 transform hover:scale-105 active:scale-95 w-16 ${currentView === 'home' ? 'bg-fuchsia-600/20 text-fuchsia-400 border border-fuchsia-500/30 shadow-[0_0_20px_rgba(192,38,211,0.2)]' : 'text-neutral-500 hover:text-white hover:bg-white/5 border border-transparent'}`}
            >
                <Home className="w-5 h-5" />
                <span className="text-[9px] font-bold uppercase tracking-wider text-center">Visualizer</span>
            </button>
            <button
                onClick={() => setCurrentView('ai-sync')}
                className={`flex flex-col items-center gap-1.5 p-2 rounded-2xl transition-all duration-300 transform hover:scale-105 active:scale-95 w-16 ${currentView === 'ai-sync' ? 'bg-cyan-600/20 text-cyan-400 border border-cyan-500/30 shadow-[0_0_20px_rgba(8,145,178,0.2)]' : 'text-neutral-500 hover:text-white hover:bg-white/5 border border-transparent'}`}
            >
                <Sparkles className="w-5 h-5" />
                <span className="text-[9px] font-bold uppercase tracking-wider text-center">AI Sync</span>
            </button>

            <div className="flex-1" />

            <button
                className="flex flex-col items-center gap-1.5 p-2 rounded-2xl text-neutral-500 hover:text-white hover:bg-white/5 transition-all transform hover:scale-105 active:scale-95 w-16 border border-transparent"
            >
                <Settings2 className="w-5 h-5" />
                <span className="text-[9px] font-bold uppercase tracking-wider text-center">Settings</span>
            </button>
        </div>
    );
}
