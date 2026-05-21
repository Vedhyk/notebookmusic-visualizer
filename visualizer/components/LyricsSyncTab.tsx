import React, { useState, useCallback, useRef, useEffect } from 'react';
import { generateLrcFromAudio, translateLrc } from '../lib/services/gemini';
import { AudioUploader } from './lyricsync/AudioUploader';
import { DownloadIcon, CopyIcon, CheckCircleIcon, PlayIcon, AlertTriangleIcon, Loader2Icon, Trash2Icon, FileTextIcon, SparklesIcon } from './lyricsync/Icons';
import { LrcGenerationResult, BatchItem, BatchItemStatus } from '../types';
import { downloadLrcFile } from '../lib/utils/lyricsync';
import { parseLrc } from '../lib/utils/lrcParser';
import JSZip from 'jszip';
import { useNotification } from './NotificationProvider';

interface LyricsSyncTabProps {
    onApplyLyrics?: (lyrics: any[]) => void;
}

export const LyricsSyncTab: React.FC<LyricsSyncTabProps> = ({ onApplyLyrics }) => {
    const { showNotification } = useNotification();
    // Batch State
    const [queue, setQueue] = useState<BatchItem[]>([]);
    const [isProcessing, setIsProcessing] = useState(false);

    // Editor State (for viewing/editing a specific result)
    const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
    const [editedLrc, setEditedLrc] = useState<string>('');

    // --- Queue Management ---

    const handleFilesSelect = useCallback((files: File[]) => {
        const newItems: BatchItem[] = files.map(file => ({
            id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36),
            file,
            status: 'pending' as BatchItemStatus
        }));

        setQueue(prev => [...prev, ...newItems]);
    }, []);

    const removeFromQueue = (id: string) => {
        setQueue(prev => prev.filter(item => item.id !== id));
        if (selectedItemId === id) {
            setSelectedItemId(null);
            setEditedLrc('');
        }
    };

    const clearCompleted = () => {
        setQueue(prev => prev.filter(item => item.status === 'pending' || item.status === 'processing'));
    };

    const handleDownloadAll = async () => {
        const completedItems = queue.filter(item => item.status === 'completed' && item.result);
        if (completedItems.length === 0) return;

        const zip = new JSZip();

        completedItems.forEach(item => {
            if (item.result) {
                const fileName = `${item.file.name.replace(/\.[^/.]+$/, "")}.lrc`;
                zip.file(fileName, item.result.lrcContent || "");
            }
        });

        try {
            const content = await zip.generateAsync({ type: 'blob' });
            const url = URL.createObjectURL(content);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'lyrics-batch.zip';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error("Failed to zip files:", error);
            showNotification("Failed to create zip file.", "error");
        }
    };

    // --- Batch Processing Logic ---

    const MAX_CONCURRENT = 3;

    useEffect(() => {
        if (!isProcessing) return;

        const processingCount = queue.filter(i => i.status === 'processing').length;

        // If we reached concurrency limit, do nothing
        if (processingCount >= MAX_CONCURRENT) return;

        // Find items to start
        const pendingItems = queue.filter(i => i.status === 'pending');

        if (pendingItems.length === 0) {
            // If nothing is pending AND nothing is processing, we are done
            if (processingCount === 0) {
                setIsProcessing(false);
            }
            return;
        }

        const slots = MAX_CONCURRENT - processingCount;
        const itemsToStart = pendingItems.slice(0, slots);

        if (itemsToStart.length > 0) {
            // 1. Mark them as processing immediately to "claim" the slots
            setQueue(prev => prev.map(i =>
                itemsToStart.some(start => start.id === i.id)
                    ? { ...i, status: 'processing' }
                    : i
            ));

            // 2. Start the async work for each
            itemsToStart.forEach(item => processSingleItem(item));
        }

    }, [queue, isProcessing]);

    const processSingleItem = async (item: BatchItem) => {
        try {
            const result = await generateLrcFromAudio(
                await fileToBase64(item.file),
                item.file.type || 'audio/mp3',
                false
            );

            setQueue(prev => prev.map(i =>
                i.id === item.id
                    ? { ...i, status: 'completed', result }
                    : i
            ));
        } catch (error) {
            console.error(`Error processing ${item.file.name}:`, error);
            setQueue(prev => prev.map(i =>
                i.id === item.id
                    ? { ...i, status: 'error', error: error instanceof Error ? error.message : 'Generation failed' }
                    : i
            ));
        }
    };

    // fileToBase64 helper
    const fileToBase64 = (file: File): Promise<string> => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => {
                const result = reader.result as string;
                // Remove prefix data:audio/xyz;base64,
                const base64 = result.split(',')[1];
                resolve(base64);
            };
            reader.onerror = error => reject(error);
        });
    };

    // Auto-start when items added
    useEffect(() => {
        if (!isProcessing && queue.some(i => i.status === 'pending')) {
            setIsProcessing(true);
        }
    }, [queue]);


    // --- Editor Logic ---

    const handleSelectItem = (item: BatchItem) => {
        setSelectedItemId(item.id);
        if (item.result) {
            setEditedLrc(item.result.lrcContent || "");
        }
    };

    const handleLrcChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        setEditedLrc(e.target.value);
        // Update the result in the queue as well so it persists if we switch away
        if (selectedItemId) {
            setQueue(prev => prev.map(i =>
                i.id === selectedItemId && i.result
                    ? { ...i, result: { ...i.result, lrcContent: e.target.value } }
                    : i
            ));
        }
    };

    const handleApplyToViz = (item: BatchItem) => {
        if (!onApplyLyrics || !item.result) return;

        const lrcToParse = editedLrc || item.result.lrcContent;
        const lines = parseLrc(lrcToParse);

        onApplyLyrics(lines);
        // alert("Lyrics applied to visualizer!");
    };

    // --- Render Helpers ---

    const getStatusIcon = (status: BatchItemStatus) => {
        switch (status) {
            case 'pending': return <div className="w-5 h-5 rounded-full border-2 border-neutral-600 border-t-neutral-400 animate-spin opacity-0" />;
            case 'processing': return <Loader2Icon className="w-5 h-5 text-fuchsia-400 animate-spin" />;
            case 'completed': return <CheckCircleIcon className="w-5 h-5 text-emerald-400" />;
            case 'error': return <AlertTriangleIcon className="w-5 h-5 text-red-500" />;
        }
    };

    const selectedItem = queue.find(i => i.id === selectedItemId);

    return (
        <div className="flex flex-col h-full bg-[#13111c] text-white">

            {/* Header */}
            <div className="p-6 border-b border-[#2a2638] flex items-center justify-between shrink-0 bg-[#13111c]/95 backdrop-blur z-10">
                <div>
                    <h1 className="text-2xl font-black tracking-tight flex items-center gap-3">
                        <SparklesIcon className="w-6 h-6 text-fuchsia-500" />
                        BATCH AI LYRIC SYNC
                        <span className="px-2 py-0.5 rounded-full bg-fuchsia-500/10 text-fuchsia-400 text-[10px] font-mono border border-fuchsia-500/20">PRO</span>
                    </h1>
                    <p className="text-neutral-500 text-xs font-mono mt-1 tracking-wide">
                        POWERED BY GEMINI 2.5 FLASH • MULTI-FILE PROCESSING
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    {queue.filter(i => i.status === 'completed').length > 0 && (
                        <>
                            <button
                                onClick={handleDownloadAll}
                                className="text-xs font-bold text-fuchsia-400 hover:text-fuchsia-300 transition-colors flex items-center gap-1 bg-fuchsia-500/10 px-3 py-1.5 rounded-lg border border-fuchsia-500/20"
                            >
                                <DownloadIcon className="w-3.5 h-3.5" />
                                DOWNLOAD ALL ZIP
                            </button>
                            <button
                                onClick={clearCompleted}
                                className="text-xs font-bold text-neutral-500 hover:text-white transition-colors px-3 py-1.5"
                            >
                                CLEAR COMPLETED
                            </button>
                        </>
                    )}
                </div>
            </div>

            <div className="flex flex-1 overflow-hidden">

                {/* Left Panel: Upload & Queue */}
                <div className="w-[400px] flex flex-col border-r border-[#2a2638] bg-[#1e1b2e]/30">

                    {/* Uploader */}
                    <div className="p-4 shrink-0">
                        <AudioUploader
                            onFilesSelect={handleFilesSelect}
                            isProcessing={isProcessing && false} // Allow adding more files even while processing others
                        />
                    </div>

                    {/* Queue List */}
                    <div className="flex-1 overflow-y-auto custom-scrollbar px-2 pb-4">
                        <div className="space-y-2">
                            {queue.map(item => (
                                <div
                                    key={item.id}
                                    onClick={() => item.status === 'completed' && handleSelectItem(item)}
                                    className={`
                                        group relative p-3 rounded-xl border transition-all duration-200
                                        ${item.id === selectedItemId
                                            ? 'bg-[#2a2638] border-fuchsia-500/50 shadow-lg shadow-fuchsia-900/10'
                                            : 'bg-[#1e1b2e] border-[#2a2638] hover:border-neutral-600 hover:bg-[#252236]'
                                        }
                                        ${item.status === 'completed' ? 'cursor-pointer' : 'cursor-default'}
                                    `}
                                >
                                    <div className="flex items-center gap-3">
                                        {/* Status Icon */}
                                        <div className="shrink-0">
                                            {getStatusIcon(item.status)}
                                        </div>

                                        {/* File Info */}
                                        <div className="flex-1 min-w-0">
                                            <h4 className={`text-sm font-bold truncate ${item.status === 'completed' ? 'text-white' : 'text-neutral-400'}`}>
                                                {item.file.name}
                                            </h4>
                                            <p className="text-[10px] text-neutral-500 font-mono mt-0.5">
                                                {(item.file.size / 1024 / 1024).toFixed(2)} MB • {item.status.toUpperCase()}
                                            </p>
                                        </div>

                                        {/* Actions */}
                                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            {item.status === 'completed' && (
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        if (item.result) {
                                                            const lrc = item.result.lrcContent;
                                                            downloadLrcFile(lrc, item.file.name.replace(/\.[^/.]+$/, ""));
                                                        }
                                                    }}
                                                    className="p-1.5 rounded-lg text-neutral-400 hover:text-emerald-400 hover:bg-emerald-400/10"
                                                    title="Download LRC"
                                                >
                                                    <DownloadIcon />
                                                </button>
                                            )}
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    removeFromQueue(item.id);
                                                }}
                                                className="p-1.5 rounded-lg text-neutral-500 hover:text-red-400 hover:bg-red-400/10"
                                                title="Remove"
                                            >
                                                <Trash2Icon className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Progress Bar (if processing) */}
                                    {item.status === 'processing' && (
                                        <div className="absolute inset-x-0 bottom-0 h-0.5 bg-neutral-800 rounded-b-xl overflow-hidden">
                                            <div className="h-full bg-fuchsia-500 animate-loading-bar" />
                                        </div>
                                    )}
                                </div>
                            ))}

                            {queue.length === 0 && (
                                <div className="text-center py-12 text-neutral-600">
                                    <p className="text-sm font-bold">Queue is empty</p>
                                    <p className="text-xs">Upload audio files to start batch processing</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right Panel: Editor & Details */}
                <div className="flex-1 flex flex-col bg-[#0f0e17] relative">
                    {selectedItem && selectedItem.status === 'completed' ? (
                        <>
                            <div className="flex items-center justify-between p-4 border-b border-[#2a2638] bg-[#13111c]">
                                <div>
                                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                                        <FileTextIcon className="w-5 h-5 text-neutral-500" />
                                        LRC Editor
                                    </h2>
                                    <p className="text-xs text-neutral-500 font-mono">{selectedItem.file.name}</p>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => {
                                            if (selectedItem.result) {
                                                const lrc = editedLrc || selectedItem.result.lrcContent;
                                                downloadLrcFile(lrc, selectedItem.file.name.replace(/\.[^/.]+$/, ""));
                                            }
                                        }}
                                        className="btn-secondary text-xs py-1.5 px-3 flex items-center bg-[#2a2638] text-white rounded hover:bg-[#322d45]"
                                    >
                                        <DownloadIcon className="w-3 h-3 mr-1.5" />
                                        Save .LRC
                                    </button>
                                    <button
                                        onClick={() => handleApplyToViz(selectedItem)}
                                        className="btn-primary text-xs py-1.5 px-3 bg-fuchsia-600 hover:bg-fuchsia-500 text-white rounded flex items-center"
                                    >
                                        <PlayIcon className="w-3 h-3 mr-1.5" />
                                        Apply to Viz
                                    </button>
                                </div>
                            </div>

                            <div className="flex-1 p-0 relative">
                                <textarea
                                    value={editedLrc}
                                    onChange={handleLrcChange}
                                    className="w-full h-full bg-[#0f0e17] text-neutral-300 font-mono text-sm p-6 resize-none focus:outline-none focus:ring-0 leading-relaxed custom-scrollbar"
                                    spellCheck={false}
                                />
                            </div>
                        </>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-neutral-600 p-8 text-center">
                            <div className="w-20 h-20 rounded-2xl bg-[#1e1b2e] border-2 border-dashed border-[#2a2638] flex items-center justify-center mb-6">
                                <FileTextIcon className="w-8 h-8 opacity-50" />
                            </div>
                            <h3 className="text-lg font-bold text-neutral-400 mb-2">Select a completed item</h3>
                            <p className="text-sm max-w-xs mx-auto">
                                Click on a completed item in the queue to view, edit, and download the generated LRC lyrics.
                            </p>
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
};
