import React from 'react';
import { AppState } from '../types';
import { Button } from './ui/UIComponents';

interface RenderModalProps {
    isRendering: boolean;
    isConverting: boolean;
    renderProgress: number;
    currentTime: number;
    estimatedSecondsRemaining: number | null;
    cancelRender: () => void;
    previewUrl: string | null;
    previewExt: 'mp4' | 'webm';
    closePreview: () => void;
    downloadPreview: () => void;
}

export function RenderModal({
    isRendering,
    isConverting,
    renderProgress,
    currentTime,
    estimatedSecondsRemaining,
    cancelRender,
    previewUrl,
    previewExt,
    closePreview,
    downloadPreview
}: RenderModalProps) {
    if (!isRendering && !previewUrl) return null;

    if (previewUrl) {
        return (
            <div className="absolute inset-0 bg-[#0f0e17]/95 z-50 flex flex-col items-center justify-center p-8 backdrop-blur-md">
                <div className="bg-[#1e1b2e] border border-cyan-500/50 rounded-2xl p-6 max-w-4xl w-full shadow-[0_0_50px_rgba(8,145,178,0.2)] flex flex-col items-center relative overflow-hidden">
                    <div className="absolute top-0 w-full h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent opacity-50"></div>

                    <h2 className="text-3xl font-black mb-4 text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-fuchsia-400 tracking-tight" style={{ fontFamily: "'Orbitron', sans-serif" }}>
                        RENDER COMPLETE
                    </h2>

                    <div className="w-full aspect-video bg-black rounded-lg overflow-hidden border border-[#2a2638] mb-6 shadow-2xl relative group">
                        <video src={previewUrl} controls autoPlay playsInline loop className="w-full h-full object-contain" />
                    </div>

                    <div className="flex gap-4 w-full">
                        <button onClick={closePreview} className="flex-1 py-3 rounded-lg font-bold text-sm uppercase tracking-wide bg-[#2a2638] text-neutral-400 hover:bg-[#342f45] hover:text-white transition-all border border-transparent hover:border-neutral-500">
                            Close
                        </button>
                        <button onClick={downloadPreview} className="flex-[2] py-3 rounded-lg font-black text-sm uppercase tracking-widest bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-[0_0_20px_rgba(8,145,178,0.6)] hover:shadow-[0_0_30px_rgba(8,145,178,0.8)] transition-all flex items-center justify-center gap-2 hover:-translate-y-1">
                            <span>Download {previewExt.toUpperCase()}</span>
                            <span className="text-lg animate-bounce">↓</span>
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="absolute inset-0 bg-[#0f0e17]/98 z-50 flex flex-col items-center justify-center backdrop-blur-xl">
            {isConverting ? (
                <div className="flex flex-col items-center animate-pulse">
                    <div className="w-16 h-16 border-4 border-[#2a2638] border-t-fuchsia-500 rounded-full animate-spin mb-4 shadow-[0_0_20px_rgba(192,38,211,0.5)]"></div>
                    <h2 className="text-2xl font-black mb-1 text-fuchsia-400 tracking-wider">ENCODING MP4...</h2>
                    <p className="text-neutral-400 text-xs tracking-widest uppercase">Finalizing multiplexing</p>
                </div>
            ) : (
                <div className="flex flex-col items-center w-full max-w-lg px-10">
                    <div className="relative mb-8">
                        <div className="w-32 h-32 border-4 border-[#2a2638] border-t-cyan-500 border-l-cyan-500 rounded-full animate-spin shadow-[0_0_30px_rgba(8,145,178,0.3)]"></div>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-2xl font-mono text-cyan-400 font-bold tracking-tighter shadow-cyan-400/50 drop-shadow-md">
                                {renderProgress.toFixed(0)}%
                            </span>
                        </div>
                    </div>

                    <h2 className="text-4xl font-black mb-2 tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-white to-cyan-200 uppercase italic">
                        Processing Video
                    </h2>
                    <p className="text-cyan-600/70 text-[10px] mb-8 uppercase tracking-[0.4em] font-black">
                        Compiling Audio & Visuals
                    </p>

                    <div className="w-full h-3 bg-[#13111c] rounded-full overflow-hidden shadow-2xl border border-cyan-900/50 relative">
                        <div
                            className="h-full bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-400 transition-all duration-300 relative shadow-[0_0_20px_rgba(8,145,178,0.8)]"
                            style={{ width: `${renderProgress}%` }}
                        >
                            <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                            <div className="absolute top-0 right-0 bottom-0 w-1 bg-white shadow-[0_0_10px_white]"></div>
                        </div>
                    </div>

                    <div className="flex justify-between w-full mt-6 px-1">
                        <div className="flex flex-col">
                            <span className="text-[9px] text-cyan-700 uppercase font-black tracking-widest">Progress</span>
                            <span className="text-sm font-mono text-cyan-400 font-bold">{Math.floor(currentTime * 60)} Frames</span>
                        </div>

                        {estimatedSecondsRemaining !== null && (
                            <div className="flex flex-col items-end">
                                <span className="text-[9px] text-cyan-700 uppercase font-black tracking-widest">Est. Remaining</span>
                                <span className="text-sm font-mono text-white font-bold">
                                    {Math.floor(estimatedSecondsRemaining / 60)}m {Math.floor(estimatedSecondsRemaining % 60)}s
                                </span>
                            </div>
                        )}
                    </div>
                </div>
            )}
            <button
                onClick={cancelRender}
                className="mt-16 px-8 py-3 border border-red-500/30 text-red-400 rounded-full hover:bg-red-500/10 hover:border-red-500 hover:text-red-300 transition-all text-[10px] font-black uppercase tracking-[0.2em] shadow-[0_0_15px_rgba(239,68,68,0.0)] hover:shadow-[0_0_15px_rgba(239,68,68,0.2)]"
            >
                Abort Sequence
            </button>
        </div>
    );
}
