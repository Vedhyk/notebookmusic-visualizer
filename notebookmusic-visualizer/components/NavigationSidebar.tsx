import React from 'react';
import { HomeIcon, SettingsIcon } from './ui/Icons.tsx';
import { SparklesIcon } from './lyricsync/Icons';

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
        <div className={`w-14 border-r flex flex-col items-center py-5 gap-5 shrink-0 transition-colors ${transparentMode ? 'bg-black/40 border-transparent' : 'bg-[#13111c] border-[#2a2638] shadow-[4px_0_24px_rgba(0,0,0,0.5)] z-20'}`}>
            <button
                onClick={() => setCurrentView('home')}
                className={`p-3 rounded-2xl transition-all duration-300 ${currentView === 'home' ? 'bg-gradient-to-br from-fuchsia-600 to-fuchsia-800 text-white shadow-[0_0_15px_rgba(192,38,211,0.5)] scale-110' : 'text-neutral-500 hover:text-white hover:bg-[#2a2638]'}`}
                title="Visualizer"
            >
                <HomeIcon />
            </button>
            <button
                onClick={() => setCurrentView('ai-sync')}
                className={`p-3 rounded-2xl transition-all duration-300 ${currentView === 'ai-sync' ? 'bg-gradient-to-br from-cyan-600 to-cyan-800 text-white shadow-[0_0_15px_rgba(8,145,178,0.5)] scale-110' : 'text-neutral-500 hover:text-white hover:bg-[#2a2638]'}`}
                title="AI Lyric Generator"
            >
                <SparklesIcon className="w-5 h-5" />
            </button>
            <div className="flex-1" />
            <button className="p-3 rounded-2xl text-neutral-500 hover:text-white hover:bg-[#2a2638] transition-all duration-300"><SettingsIcon /></button>
        </div>
    );
}
