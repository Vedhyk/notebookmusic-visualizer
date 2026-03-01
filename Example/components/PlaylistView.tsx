import React, { useState } from 'react';
import { Track } from '../types';

interface PlaylistViewProps {
    tracks: Track[];
    currentIndex: number;
    onPlayTrack: (index: number) => void;
    onRemoveTrack: (index: number) => void;
    onReorderPlaylist: (fromIndex: number, toIndex: number) => void;
}

export const PlaylistView: React.FC<PlaylistViewProps> = ({ tracks, currentIndex, onPlayTrack, onRemoveTrack, onReorderPlaylist }) => {
    const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

    // If no tracks, we don't need to render anything
    if (tracks.length === 0) return null;

    const handleDragStart = (e: React.DragEvent, index: number) => {
        setDraggedIndex(index);
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    };

    const handleDrop = (e: React.DragEvent, dropIndex: number) => {
        e.preventDefault();
        if (draggedIndex === null || draggedIndex === dropIndex) return;
        onReorderPlaylist(draggedIndex, dropIndex);
        setDraggedIndex(null);
    };

    const moveUp = (e: React.MouseEvent, index: number) => {
        e.preventDefault();
        e.stopPropagation();
        if (index > 0) onReorderPlaylist(index, index - 1);
    };

    const moveDown = (e: React.MouseEvent, index: number) => {
        e.preventDefault();
        e.stopPropagation();
        if (index < tracks.length - 1) onReorderPlaylist(index, index + 1);
    };

    const remove = (e: React.MouseEvent, index: number) => {
        e.preventDefault();
        e.stopPropagation();
        // Use timeout to ensure event propagation is fully blocked before blocking UI with confirm
        setTimeout(() => {
            if(window.confirm(`Remove "${tracks[index].name}" from queue?`)) {
                onRemoveTrack(index);
            }
        }, 10);
    };

    return (
        <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col max-h-[35vh] bg-black/60 border-t border-white/10 transition-all backdrop-blur-sm">
            <style>{`
                @keyframes eq-bar {
                    0%, 100% { height: 20%; }
                    50% { height: 100%; }
                }
                .animate-eq-1 { animation: eq-bar 0.8s ease-in-out infinite; }
                .animate-eq-2 { animation: eq-bar 1.2s ease-in-out infinite; animation-delay: 0.1s; }
                .animate-eq-3 { animation: eq-bar 0.9s ease-in-out infinite; animation-delay: 0.2s; }
                .animate-eq-4 { animation: eq-bar 1.1s ease-in-out infinite; animation-delay: 0.3s; }
            `}</style>
            
            <div className="flex items-center justify-between px-6 py-2 border-b border-white/10 bg-black/40 shrink-0">
                <div className="flex items-center gap-3">
                    <span className="text-xs font-black text-white uppercase tracking-widest drop-shadow-md">Playlist</span>
                    <span className="text-[10px] font-mono text-white/90 bg-white/10 px-2 py-0.5 rounded">
                        {tracks.length}
                    </span>
                </div>
                <div className="text-[10px] text-fuchsia-400 font-bold uppercase tracking-widest drop-shadow-md">
                    {currentIndex > -1 ? `Playing #${currentIndex + 1}` : 'Ready'}
                </div>
            </div>

            <div className="overflow-y-auto custom-scrollbar p-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1">
                    {tracks.map((track, i) => {
                        const isActive = i === currentIndex;
                        const isDragged = i === draggedIndex;
                        return (
                            <div 
                                key={track.id}
                                draggable
                                onDragStart={(e) => handleDragStart(e, i)}
                                onDragOver={handleDragOver}
                                onDrop={(e) => handleDrop(e, i)}
                                onClick={() => onPlayTrack(i)}
                                className={`group relative flex items-center gap-3 px-2 py-1.5 rounded cursor-pointer transition-all border border-transparent ${
                                    isActive 
                                        ? 'bg-fuchsia-500/30 border-fuchsia-500/40' 
                                        : 'hover:bg-white/10 hover:border-white/20'
                                } ${isDragged ? 'opacity-40 border-dashed border-white/50' : ''}`}
                            >
                                {/* Active Indicator / Number */}
                                <div className="w-5 flex justify-center shrink-0">
                                    {isActive ? (
                                        <div className="flex items-end gap-[1px] h-3 w-3.5 pb-0.5">
                                            <div className="w-0.5 bg-fuchsia-400 rounded-t-[1px] animate-eq-1"></div>
                                            <div className="w-0.5 bg-fuchsia-400 rounded-t-[1px] animate-eq-2"></div>
                                            <div className="w-0.5 bg-fuchsia-400 rounded-t-[1px] animate-eq-3"></div>
                                            <div className="w-0.5 bg-fuchsia-400 rounded-t-[1px] animate-eq-4"></div>
                                        </div>
                                    ) : (
                                        <span className="font-mono text-[10px] text-white/60 group-hover:text-white drop-shadow-sm">
                                            {(i + 1).toString().padStart(2, '0')}
                                        </span>
                                    )}
                                </div>

                                {/* Track Info - Single Line */}
                                <div className="flex-1 min-w-0 flex items-center gap-2 overflow-hidden">
                                    <span className={`text-sm font-medium truncate ${
                                        isActive ? 'text-white' : 'text-white/90 group-hover:text-white'
                                    } drop-shadow-md`}>
                                        {track.name.replace(/\.[^/.]+$/, "")}
                                    </span>
                                </div>

                                {/* Duration */}
                                <span className="text-[10px] font-mono text-white/60 shrink-0 drop-shadow-sm">
                                    {track.duration > 0 
                                        ? `${Math.floor(track.duration / 60)}:${(Math.floor(track.duration % 60)).toString().padStart(2, '0')}`
                                        : ''}
                                </span>

                                {/* Controls (Hover Only) */}
                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-black/90 rounded px-1 absolute right-2 top-1/2 -translate-y-1/2 border border-white/20 z-10 shadow-xl">
                                     <button 
                                        onClick={(e) => moveUp(e, i)} 
                                        disabled={i === 0} 
                                        className="p-1.5 text-neutral-300 hover:text-white disabled:opacity-20 hover:bg-white/10 rounded"
                                        title="Move Up"
                                    >
                                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4"><polyline points="18 15 12 9 6 15"></polyline></svg>
                                    </button>
                                    <button 
                                        onClick={(e) => moveDown(e, i)} 
                                        disabled={i === tracks.length - 1} 
                                        className="p-1.5 text-neutral-300 hover:text-white disabled:opacity-20 hover:bg-white/10 rounded"
                                        title="Move Down"
                                    >
                                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4"><polyline points="6 9 12 15 18 9"></polyline></svg>
                                    </button>
                                    <button 
                                        onClick={(e) => remove(e, i)} 
                                        className="p-1.5 text-neutral-300 hover:text-red-400 hover:bg-white/10 rounded" 
                                        title="Remove"
                                    >
                                         <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};