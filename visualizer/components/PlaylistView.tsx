import React, { useState, useEffect, useRef } from 'react';
import { Track } from '../types';
import { SparklesIcon, Loader2Icon, Wand2Icon, CheckCircleIcon } from './lyricsync/Icons';
import { Zap } from 'lucide-react';

interface PlaylistViewProps {
    tracks: Track[];
    currentIndex: number;
    onPlayTrack: (index: number) => void;
    onRemoveTrack: (index: number) => void;
    onReorderPlaylist: (fromIndex: number, toIndex: number) => void;
    onAttachLyrics: (index: number, file: File) => void;
    onRenameTrack: (index: number, newName: string) => void;
    onGenerateLyrics?: (index: number, syncMode?: 'auto' | 'karaoke' | 1 | 2 | 3) => Promise<void>;
    onDetectDrops?: (index: number) => Promise<void>;
    onActivateRemaster?: (index: number) => void;
    onReleaseRemaster?: (index: number) => void;
    activeRemasterTrackId?: string | null;
    processingRemasterTrackId?: string | null;
    isTransparent?: boolean;
    opacity?: number;
    blur?: number;
    fontSize?: number;
    fontFamily?: string;
    activeIndicatorScale?: number;
}

export const PlaylistView: React.FC<PlaylistViewProps> = ({
    tracks, currentIndex, onPlayTrack, onRemoveTrack, onReorderPlaylist, onAttachLyrics, onRenameTrack, onGenerateLyrics, onDetectDrops,
    onActivateRemaster, onReleaseRemaster, activeRemasterTrackId, processingRemasterTrackId,
    isTransparent, opacity = 0.6, blur = 4, fontSize = 14, fontFamily = "'Montserrat', sans-serif", activeIndicatorScale = 1.0
}) => {
    const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [targetTrackIndex, setTargetTrackIndex] = useState<number>(-1);
    
    // Rename state
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [editName, setEditName] = useState("");

    // AI Sync state
    const [processingTracks, setProcessingTracks] = useState<Set<number>>(new Set());
    const [detectingDrops, setDetectingDrops] = useState<Set<number>>(new Set());
    const [isBatchSyncing, setIsBatchSyncing] = useState(false);
    const [batchQueue, setBatchQueue] = useState<number[]>([]);
    
    // AI Sync Mode
    const [syncMode, setSyncMode] = useState<'auto' | 'karaoke' | 1 | 2 | 3>('auto');

    // Process batch sync queue
    useEffect(() => {
        if (!isBatchSyncing || batchQueue.length === 0 || !onGenerateLyrics) return;
        
        const currentIdx = batchQueue[0];
        
        // Skip if already has lyrics or is already processing
        if (tracks[currentIdx]?.lyricFile || processingTracks.has(currentIdx)) {
            setBatchQueue(prev => prev.slice(1));
            return;
        }

        let isCancelled = false;

        const processNext = async () => {
            setProcessingTracks(prev => {
                const newSet = new Set(prev);
                newSet.add(currentIdx);
                return newSet;
            });

            try {
                await onGenerateLyrics(currentIdx, syncMode);
            } catch (error) {
                console.error("Batch sync error for index", currentIdx, error);
            } finally {
                if (!isCancelled) {
                    setProcessingTracks(prev => {
                        const newSet = new Set(prev);
                        newSet.delete(currentIdx);
                        return newSet;
                    });
                    setBatchQueue(prev => prev.slice(1));
                }
            }
        };

        processNext();

        return () => {
            isCancelled = true;
        };
    }, [batchQueue, isBatchSyncing, onGenerateLyrics, tracks, processingTracks]);

    useEffect(() => {
        if (isBatchSyncing && batchQueue.length === 0) {
            setIsBatchSyncing(false);
        }
    }, [batchQueue, isBatchSyncing]);

    const handleBatchSync = () => {
        // Find all tracks without lyrics
        const tracksToSync = (Array.isArray(tracks) ? tracks : [])
            .map((t, i) => (!t?.lyricFile ? i : -1))
            .filter(i => i !== -1);
            
        if (tracksToSync.length > 0) {
            setBatchQueue(tracksToSync);
            setIsBatchSyncing(true);
        }
    };

    const handleSingleSync = async (e: React.MouseEvent, index: number) => {
        e.preventDefault();
        e.stopPropagation();
        if (!onGenerateLyrics || processingTracks.has(index)) return;

        setProcessingTracks(prev => {
            const newSet = new Set(prev);
            newSet.add(index);
            return newSet;
        });

        try {
            await onGenerateLyrics(index, syncMode);
        } catch (error) {
            console.error("Single sync error", error);
        } finally {
            setProcessingTracks(prev => {
                const newSet = new Set(prev);
                newSet.delete(index);
                return newSet;
            });
        }
    };

    const getTrackDisplayName = (track: Track) => track.name.replace(/\.[^/.]+$/, "");

    const handleDetectDropsClick = async (e: React.MouseEvent, index: number) => {
        e.preventDefault();
        e.stopPropagation();
        if (!onDetectDrops || detectingDrops.has(index)) return;
        
        setDetectingDrops(prev => new Set(prev).add(index));
        try {
            await onDetectDrops(index);
        } finally {
            setDetectingDrops(prev => {
                const next = new Set(prev);
                next.delete(index);
                return next;
            });
        }
    };

    const getReleaseRemasterState = (track: Track) => {
        const displayName = getTrackDisplayName(track);
        const isRendering = processingRemasterTrackId === track.id;
        const isPending = track.analysisStatus === 'pending';
        const isUnavailable = track.analysisStatus === 'error' || !track.analysis;
        const label = isRendering
            ? `Rendering Remaster for ${displayName}`
            : isPending
                ? `Analyzing Remaster for ${displayName}`
                : isUnavailable
                    ? `Remaster Unavailable for ${displayName}`
                    : `Release Remaster for ${displayName}`;

        return {
            label,
            disabled: !onReleaseRemaster || isRendering || isPending || isUnavailable,
            isRendering,
            isPending,
            isUnavailable,
        };
    };

    const releaseRemaster = (e: React.MouseEvent, index: number) => {
        e.preventDefault();
        e.stopPropagation();
        const track = tracks[index];
        if (!track || getReleaseRemasterState(track).disabled) return;
        onReleaseRemaster?.(index);
    };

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

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0] && targetTrackIndex !== -1) {
            onAttachLyrics(targetTrackIndex, e.target.files[0]);
            setTargetTrackIndex(-1);
            e.target.value = ''; // Reset
        }
    };

    const triggerFileSelect = (e: React.MouseEvent, index: number) => {
        e.preventDefault();
        e.stopPropagation();
        setTargetTrackIndex(index);
        fileInputRef.current?.click();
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
            if (window.confirm(`Remove "${tracks[index].name}" from queue?`)) {
                onRemoveTrack(index);
            }
        }, 10);
    };

    const startRename = (e: React.MouseEvent, index: number) => {
        e.preventDefault();
        e.stopPropagation();
        setEditingIndex(index);
        setEditName(tracks[index].name.replace(/\.[^/.]+$/, ""));
    };

    const saveRename = (index: number) => {
        if (editName.trim()) {
            onRenameTrack(index, editName.trim());
        }
        setEditingIndex(null);
    };

    const handleRenameKeyDown = (e: React.KeyboardEvent, index: number) => {
        if (e.key === 'Enter') {
            saveRename(index);
        } else if (e.key === 'Escape') {
            setEditingIndex(null);
        }
    };

    // Calculate background color based on transparency mode or explicit opacity
    const bgStyle: React.CSSProperties = {
        backgroundColor: `rgba(0, 0, 0, ${opacity})`,
        backdropFilter: `blur(${blur}px)`,
        WebkitBackdropFilter: `blur(${blur}px)`
    };
    const activeTrack = currentIndex >= 0 ? tracks[currentIndex] : undefined;
    const remasterIsActive = !!activeTrack && activeRemasterTrackId === activeTrack.id;
    const remasterIsPending = activeTrack?.analysisStatus === 'pending';
    const remasterIsUnavailable = activeTrack?.analysisStatus === 'error' || !activeTrack?.analysis;
    const remasterButtonLabel = remasterIsActive
        ? 'Remaster Active'
        : remasterIsPending
            ? 'Analyzing Remaster'
            : remasterIsUnavailable
                ? 'Remaster Unavailable'
                : 'Activate Remaster';
    const remasterDisabled = !activeTrack || !onActivateRemaster || remasterIsActive || remasterIsPending || remasterIsUnavailable;

    return (
        <div
            className="flex flex-col h-full transition-all overflow-hidden"
            style={bgStyle}
        >
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                accept=".lrc,.txt"
                className="hidden"
            />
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
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/5 bg-white/[0.02] shrink-0">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-fuchsia-500/10 flex items-center justify-center border border-fuchsia-500/20">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-fuchsia-400"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>
                    </div>
                    <div>
                        <h3 className="text-[11px] font-black text-white uppercase tracking-[0.2em]">Playback Queue</h3>
                        <p className="text-[9px] text-neutral-500 font-bold uppercase tracking-widest">{tracks.length} Tracks Loaded</p>
                    </div>
                </div>
                {onGenerateLyrics && (
                    <div className="flex items-center gap-2">
                        <select
                            value={syncMode}
                            onChange={(e) => {
                                const val = e.target.value;
                                setSyncMode(val === '1' || val === '2' || val === '3' ? Number(val) as any : val as any);
                            }}
                            className="bg-[#2a2638] text-[10px] font-bold text-white px-2 py-1.5 rounded-lg border border-white/10 outline-none hover:border-white/20 transition-colors"
                        >
                            <option value="auto">Auto (Line)</option>
                            <option value="karaoke">Karaoke (Word-level)</option>
                            <option value="1">1 Word / Line</option>
                            <option value="2">2 Words / Line</option>
                            <option value="3">3 Words / Line</option>
                        </select>
                        <button
                            onClick={handleBatchSync}
                            disabled={isBatchSyncing}
                            className={`text-[10px] font-bold px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-colors ${
                                isBatchSyncing 
                                ? 'bg-white/5 border-white/10 text-white/50 cursor-not-allowed'
                                : 'bg-fuchsia-500/10 border-fuchsia-500/20 text-fuchsia-400 hover:bg-fuchsia-500/20 hover:text-fuchsia-300'
                            }`}
                        >
                            {isBatchSyncing ? (
                                <><Loader2Icon className="w-3.5 h-3.5 animate-spin" /> SYNCING ({batchQueue.length})</>
                            ) : (
                                <><SparklesIcon className="w-3.5 h-3.5" /> BATCH AI SYNC</>
                            )}
                        </button>
                    </div>
                )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3">
                <div className="flex flex-col gap-1">
                    {(Array.isArray(tracks) ? tracks : []).map((track, i) => {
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
                                className={`group relative flex items-center gap-3 px-3 py-2 rounded-xl cursor-pointer transition-all border border-transparent ${isActive
                                    ? 'bg-fuchsia-500/10 border-fuchsia-500/20 shadow-[0_0_20px_rgba(192,38,211,0.1)]'
                                    : 'hover:bg-white/[0.03] hover:border-white/5'
                                    } ${isDragged ? 'opacity-40 border-dashed border-white/50' : ''}`}
                            >
                                <div className="min-w-[24px] flex justify-center shrink-0">
                                    {isActive ? (
                                        <div className="flex items-end gap-[1px] h-3 w-3.5 pb-0.5" style={{ transform: `scale(${(fontSize / 14) * activeIndicatorScale})`, transformOrigin: 'bottom' }}>
                                            <div className="w-0.5 bg-fuchsia-400 rounded-t-[1px] animate-eq-1"></div>
                                            <div className="w-0.5 bg-fuchsia-400 rounded-t-[1px] animate-eq-2"></div>
                                            <div className="w-0.5 bg-fuchsia-400 rounded-t-[1px] animate-eq-3"></div>
                                            <div className="w-0.5 bg-fuchsia-400 rounded-t-[1px] animate-eq-4"></div>
                                        </div>
                                    ) : (
                                        <span
                                            className="font-mono text-white/60 group-hover:text-white drop-shadow-sm"
                                            style={{ fontSize: `${fontSize}px` }}
                                        >
                                            {(i + 1).toString().padStart(2, '0')}
                                        </span>
                                    )}
                                </div>

                                <div className="flex-1 min-w-0 flex items-center gap-2 overflow-hidden">
                                    {editingIndex === i ? (
                                        <input
                                            type="text"
                                            autoFocus
                                            value={editName}
                                            onChange={(e) => setEditName(e.target.value)}
                                            onKeyDown={(e) => handleRenameKeyDown(e, i)}
                                            onBlur={() => saveRename(i)}
                                            onClick={(e) => e.stopPropagation()}
                                            className="bg-black/50 text-white px-2 py-0.5 rounded outline-none border border-fuchsia-500/50 w-full"
                                            style={{ fontSize: `${fontSize}px`, fontFamily: fontFamily }}
                                        />
                                    ) : (
                                        <span
                                            className={`font-medium truncate ${isActive ? 'text-white' : 'text-white/90 group-hover:text-white'} drop-shadow-md`}
                                            style={{ fontSize: `${fontSize}px`, fontFamily: fontFamily }}
                                            onDoubleClick={(e) => startRename(e, i)}
                                        >
                                            {getTrackDisplayName(track)}
                                        </span>
                                    )}
                                </div>

                                <span className="text-[10px] font-mono text-white/60 shrink-0 drop-shadow-sm">
                                    {track.duration > 0
                                        ? `${Math.floor(track.duration / 60)}:${(Math.floor(track.duration % 60)).toString().padStart(2, '0')}`
                                        : ''}
                                </span>

                                <div className="flex items-center gap-1 opacity-100 bg-black/40 group-hover:bg-black/90 rounded px-1 absolute right-2 top-1/2 -translate-y-1/2 border border-white/10 group-hover:border-white/20 z-10 shadow-xl transition-all">
                                    {onDetectDrops && (
                                        <button
                                            onClick={(e) => handleDetectDropsClick(e, i)}
                                            disabled={detectingDrops.has(i) || (track as any).songStructure !== undefined}
                                            className={`p-1.5 rounded transition-colors ${
                                                detectingDrops.has(i) ? 'text-indigo-400 cursor-wait' :
                                                (track as any).songStructure !== undefined ? 'text-indigo-400' :
                                                'text-neutral-400 hover:text-indigo-400 hover:bg-indigo-400/10'
                                            }`}
                                            title={(track as any).songStructure !== undefined ? "Structure Detected" : "AI Detect Drops & Structure"}
                                        >
                                            {detectingDrops.has(i) ? (
                                                <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
                                            ) : (
                                                <Zap className="w-3.5 h-3.5" />
                                            )}
                                        </button>
                                    )}
                                    <button
                                        onClick={(e) => moveUp(e, i)}
                                        disabled={i === 0}
                                        className="p-1.5 text-neutral-400 hover:text-white disabled:opacity-20 hover:bg-white/10 rounded"
                                        title="Move Up"
                                    >
                                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4"><polyline points="18 15 12 9 6 15"></polyline></svg>
                                    </button>
                                    {track.lyricFile && (
                                        <button
                                            onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                const url = URL.createObjectURL(track.lyricFile!);
                                                const a = document.createElement('a');
                                                a.href = url;
                                                a.download = track.lyricFile!.name;
                                                document.body.appendChild(a);
                                                a.click();
                                                document.body.removeChild(a);
                                                URL.revokeObjectURL(url);
                                            }}
                                            className="p-1.5 text-neutral-400 hover:text-emerald-400 hover:bg-emerald-400/10 rounded"
                                            title="Download Lyrics (.lrc)"
                                        >
                                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                                        </button>
                                    )}
                                    <button
                                        onClick={(e) => moveDown(e, i)}
                                        disabled={i === tracks.length - 1}
                                        className="p-1.5 text-neutral-400 hover:text-white disabled:opacity-20 hover:bg-white/10 rounded"
                                        title="Move Down"
                                    >
                                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4"><polyline points="6 9 12 15 18 9"></polyline></svg>
                                    </button>
                                    <button
                                        onClick={(e) => triggerFileSelect(e, i)}
                                        className={`p-1.5 hover:bg-white/10 rounded ${track.lyricFile ? 'text-fuchsia-400' : 'text-neutral-400 hover:text-white'}`}
                                        title={track.lyricFile ? `Lyrics attached: ${track.lyricFile.name}` : "Attach Lyrics (.lrc)"}
                                    >
                                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                                    </button>
                                    {onGenerateLyrics && (
                                        <button
                                            onClick={(e) => handleSingleSync(e, i)}
                                            disabled={processingTracks.has(i)}
                                            className={`p-1.5 hover:bg-white/10 rounded ${processingTracks.has(i) ? 'text-fuchsia-400' : 'text-neutral-400 hover:text-white'}`}
                                            title="AI Sync Lyrics"
                                        >
                                            {processingTracks.has(i) ? (
                                                <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
                                            ) : (
                                                <SparklesIcon className="w-3.5 h-3.5" />
                                            )}
                                        </button>
                                    )}
                                    {(() => {
                                        const remasterState = getReleaseRemasterState(track);
                                        return (
                                            <button
                                                type="button"
                                                onClick={(e) => releaseRemaster(e, i)}
                                                disabled={remasterState.disabled}
                                                className={`p-1.5 rounded transition-colors ${
                                                    remasterState.isRendering || remasterState.isPending
                                                        ? 'text-cyan-300 cursor-wait'
                                                        : remasterState.isUnavailable
                                                            ? 'text-neutral-600 cursor-not-allowed'
                                                            : 'text-cyan-300 hover:text-white hover:bg-cyan-300/10'
                                                }`}
                                                title={remasterState.label}
                                                aria-label={remasterState.label}
                                            >
                                                {remasterState.isRendering || remasterState.isPending ? (
                                                    <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
                                                ) : (
                                                    <Wand2Icon className="w-3.5 h-3.5" />
                                                )}
                                            </button>
                                        );
                                    })()}
                                    <button
                                        onClick={(e) => startRename(e, i)}
                                        className="p-1.5 text-neutral-400 hover:text-white hover:bg-white/10 rounded"
                                        title="Rename Track"
                                    >
                                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                                    </button>
                                    <button
                                        onClick={(e) => remove(e, i)}
                                        className="p-1.5 text-neutral-400 hover:text-red-400 hover:bg-white/10 rounded"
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
            <div className="shrink-0 border-t border-white/10 bg-black/35 px-3 py-3">
                <button
                    type="button"
                    onClick={() => {
                        if (!remasterDisabled && activeTrack) {
                            onActivateRemaster?.(currentIndex);
                        }
                    }}
                    disabled={remasterDisabled}
                    className={`w-full h-10 rounded-lg border text-[11px] font-black uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-all ${
                        remasterIsActive
                            ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                            : remasterDisabled
                                ? 'bg-white/[0.03] border-white/10 text-white/35 cursor-not-allowed'
                                : 'bg-cyan-400/10 border-cyan-300/25 text-cyan-200 hover:bg-cyan-400/18 hover:border-cyan-200/45 hover:text-white'
                    }`}
                    title={remasterButtonLabel}
                >
                    {remasterIsActive ? (
                        <CheckCircleIcon className="w-4 h-4" />
                    ) : remasterIsPending ? (
                        <Loader2Icon className="w-4 h-4 animate-spin" />
                    ) : (
                        <Wand2Icon className="w-4 h-4" />
                    )}
                    <span>{remasterButtonLabel}</span>
                </button>
            </div>
        </div>
    );
};
