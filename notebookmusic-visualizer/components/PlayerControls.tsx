import React from 'react';
import { PlayIcon, PauseIcon, SkipForwardIcon, SkipBackIcon } from './ui/Icons.tsx';

interface PlayerControlsProps {
    currentTime: number;
    duration: number;
    isPlaying: boolean;
    usingMic: boolean;
    seek: (time: number) => void;
    togglePlay: () => void;
    prevTrack: () => void;
    nextTrack: () => void;
    transparentMode?: boolean;
}

export function PlayerControls({
    currentTime,
    duration,
    isPlaying,
    usingMic,
    seek,
    togglePlay,
    prevTrack,
    nextTrack,
    transparentMode = false
}: PlayerControlsProps) {
    return (
        <div className={`pt-2 pb-1.5 px-4 border-t shrink-0 z-20 transition-colors ${transparentMode ? 'bg-black/80 border-transparent' : 'bg-[#15141b] border-[#2a2638]'}`}>
            {!usingMic ? (
                <>
                    <div className="flex justify-between text-[10px] font-mono text-neutral-500 mb-1 font-medium">
                        <span>{(currentTime / 60).toFixed(0)}:{(currentTime % 60).toFixed(0).padStart(2, '0')}</span>
                        <span>{(duration / 60).toFixed(0)}:{(duration % 60).toFixed(0).padStart(2, '0')}</span>
                    </div>
                    <input
                        type="range"
                        min={0}
                        max={duration || 100}
                        value={currentTime}
                        onChange={(e) => seek(parseFloat(e.target.value))}
                        className="w-full h-1.5 bg-[#2a2638] rounded-full appearance-none cursor-pointer accent-fuchsia-600 hover:accent-fuchsia-500 mb-2"
                    />
                    <div className="flex items-center justify-center gap-5">
                        <button onClick={prevTrack} className="text-neutral-500 hover:text-white transition-colors"><SkipBackIcon className="w-4 h-4" /></button>
                        <button onClick={togglePlay} className="w-8 h-8 flex items-center justify-center rounded-full bg-white text-black hover:scale-105 transition-transform shadow-lg shadow-white/10">
                            {isPlaying ? <PauseIcon className="w-4 h-4" /> : <PlayIcon className="w-4 h-4" />}
                        </button>
                        <button onClick={nextTrack} className="text-neutral-500 hover:text-white transition-colors"><SkipForwardIcon className="w-4 h-4" /></button>
                    </div>
                </>
            ) : (
                <div className="flex flex-col items-center justify-center h-24 gap-3">
                    <div className="flex items-center gap-2 text-red-500 animate-pulse font-bold text-xs uppercase tracking-widest">
                        <div className="w-3 h-3 bg-red-500 rounded-full shadow-[0_0_10px_rgba(239,68,68,0.8)]"></div>
                        Live Audio Active
                    </div>
                    <p className="text-[10px] text-neutral-500 font-mono tracking-wider">Visualizer responding to ambient sound</p>
                </div>
            )}
        </div>
    );
}
