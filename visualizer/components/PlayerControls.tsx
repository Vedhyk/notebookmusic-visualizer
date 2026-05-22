import React from 'react';
import { Play, Pause, SkipForward, SkipBack, Info } from 'lucide-react';

interface PlayerControlsProps {
    currentTime: number;
    duration: number;
    isPlaying: boolean;
    seek: (time: number) => void;
    togglePlay: () => void;
    prevTrack: () => void;
    nextTrack: () => void;
    transparentMode?: boolean;
    abTestActive?: boolean;
    abTestGenerating?: boolean;
    toggleABTest?: () => void;
    hasAnalysis?: boolean;
}

export function PlayerControls({
    currentTime,
    duration,
    isPlaying,
    seek,
    togglePlay,
    prevTrack,
    nextTrack,
    transparentMode = false,
    abTestActive = false,
    abTestGenerating = false,
    toggleABTest,
    hasAnalysis = false
}: PlayerControlsProps) {
    const formatTime = (time: number) => {
        const min = Math.floor(time / 60);
        const sec = Math.floor(time % 60);
        return `${min}:${sec.toString().padStart(2, '0')}`;
    };

    return (
        <div className={`relative pt-3 pb-4 px-6 border-t shrink-0 z-20 transition-all duration-500 ${transparentMode ? 'bg-black/80 border-transparent' : 'bg-[var(--bg-surface)] border-white/5 shadow-[0_-10px_30px_rgba(0,0,0,0.5)]'}`}>
            <div className="max-w-4xl mx-auto w-full">
                    {/* Progress Area */}
                    <div className="group mb-3 relative">
                        <div className="flex justify-between text-[10px] font-bold text-neutral-500 mb-1.5 px-1 uppercase tracking-tighter">
                            <span className="text-fuchsia-400 font-mono">{formatTime(currentTime)}</span>
                            <span className="font-mono">{formatTime(duration)}</span>
                        </div>
                        <input
                            type="range"
                            min={0}
                            max={duration || 100}
                            value={currentTime}
                            onChange={(e) => seek(parseFloat(e.target.value))}
                            className="w-full h-1.5 bg-white/5 rounded-full appearance-none cursor-pointer accent-fuchsia-600 hover:accent-fuchsia-500 transition-all"
                        />
                    </div>

                    {/* Controls Row */}
                    <div className="flex items-center justify-between">
                        <div className="flex-1 hidden sm:flex items-center gap-2 text-neutral-500">
                            {/* Placeholder for track info if needed */}
                        </div>

                        <div className="flex items-center justify-center gap-6">
                            <button
                                onClick={prevTrack}
                                className="text-neutral-400 hover:text-white transition-all transform active:scale-90"
                                title="Previous Track"
                            >
                                <SkipBack className="w-5 h-5" />
                            </button>

                            <button
                                onClick={togglePlay}
                                className="w-11 h-11 flex items-center justify-center rounded-full bg-white text-black hover:scale-110 active:scale-95 transition-all shadow-xl shadow-fuchsia-600/20"
                                title={isPlaying ? 'Pause' : 'Play'}
                            >
                                {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
                            </button>

                            <button
                                onClick={nextTrack}
                                className="text-neutral-400 hover:text-white transition-all transform active:scale-90"
                                title="Next Track"
                            >
                                <SkipForward className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="flex-1 hidden sm:flex justify-end items-center gap-3">
                            {hasAnalysis && toggleABTest && (
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">A/B Test</span>
                                    <button
                                        onClick={toggleABTest}
                                        disabled={abTestGenerating}
                                        className={`px-3 py-1.5 rounded-full text-[10px] font-bold tracking-wider uppercase transition-all duration-300 border ${
                                            abTestGenerating 
                                                ? 'bg-neutral-800 border-neutral-700 text-neutral-500 animate-pulse cursor-wait' 
                                                : abTestActive 
                                                    ? 'bg-fuchsia-600 border-fuchsia-500 text-white shadow-[0_0_15px_rgba(192,38,211,0.5)]' 
                                                    : 'bg-white/5 border-white/10 text-neutral-400 hover:bg-white/10 hover:text-white'
                                        }`}
                                    >
                                        {abTestGenerating ? 'Preparing...' : abTestActive ? 'Remastered' : 'Original'}
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
        </div>
    );
}
