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
        <div className={`w-16 border-r flex flex-col items-center py-6 gap-6 shrink-0 transition-all duration-500 ${transparentMode ? 'bg-black/40 border-transparent backdrop-blur-md' : 'bg-[var(--bg-surface)] border-white/5 shadow-[4px_0_24px_rgba(0,0,0,0.3)] z-20'}`}>
            <button
                onClick={() => setCurrentView('home')}
                className={`p-3 rounded-2xl transition-all duration-300 transform hover:scale-110 active:scale-95 ${currentView === 'home' ? 'bg-fuchsia-600 text-white shadow-[0_0_20px_rgba(192,38,211,0.4)]' : 'text-neutral-500 hover:text-white hover:bg-white/5'}`}
                title="Visualizer"
            >
                <Home className="w-5 h-5" />
            </button>
            <button
                onClick={() => setCurrentView('ai-sync')}
                className={`p-3 rounded-2xl transition-all duration-300 transform hover:scale-110 active:scale-95 ${currentView === 'ai-sync' ? 'bg-cyan-600 text-white shadow-[0_0_20px_rgba(8,145,178,0.4)]' : 'text-neutral-500 hover:text-white hover:bg-white/5'}`}
                title="AI Lyric Generator"
            >
                <Sparkles className="w-5 h-5" />
            </button>

            <div className="flex-1" />

            <button
                className="p-3 rounded-2xl text-neutral-500 hover:text-white hover:bg-white/5 transition-all transform hover:rotate-90 active:scale-90"
                title="System Settings"
            >
                <Settings2 className="w-5 h-5" />
            </button>
        </div>
    );
}
