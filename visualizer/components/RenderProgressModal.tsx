import React from 'react';
import type { RenderProgress } from '../lib/FrameRenderer';

interface RenderProgressModalProps {
    progress: RenderProgress;
    onCancel: () => void;
    previewFrame?: ImageData | null;
}

export const RenderProgressModal: React.FC<RenderProgressModalProps> = ({
    progress,
    onCancel,
    previewFrame
}) => {
    const formatTime = (seconds: number): string => {
        if (!isFinite(seconds) || seconds < 0) return '--:--';
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const getPhaseText = (phase: RenderProgress['phase']): string => {
        switch (phase) {
            case 'audio': return 'Preparing Audio';
            case 'capturing': return 'Rendering Frames';
            case 'encoding': return 'Encoding Video';
            case 'finalizing': return 'Finalizing';
            default: return 'Processing';
        }
    };

    const getProgressUnit = (phase: RenderProgress['phase']): string => {
        if (phase === 'audio') return 'Audio chunk';
        return 'Frame';
    };

    return (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center">
            <div className="bg-[#1e1b2e] border border-[#2a2638] rounded-2xl p-8 max-w-2xl w-full mx-4 shadow-2xl">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h2 className="text-2xl font-bold text-white">Rendering Video</h2>
                        <p className="text-sm text-neutral-400 mt-1">{getPhaseText(progress.phase)}</p>
                    </div>
                    <div className="text-right">
                        <div className="text-3xl font-black text-fuchsia-500">
                            {progress.percentage.toFixed(1)}%
                        </div>
                        {progress.fps > 0 && (
                            <div className="text-xs text-neutral-500 mt-1">
                                {progress.fps.toFixed(1)} fps
                            </div>
                        )}
                    </div>
                </div>

                {/* Progress Bar */}
                <div className="mb-6">
                    <div className="h-3 bg-[#13111c] rounded-full overflow-hidden relative">
                        <div
                            className="h-full bg-gradient-to-r from-fuchsia-600 to-purple-600 transition-all duration-300 ease-out relative"
                            style={{ width: `${Math.min(100, progress.percentage)}%` }}
                        >
                            <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                        </div>
                    </div>

                    <div className="flex justify-between items-center mt-2 text-xs text-neutral-500">
                        <span>{getProgressUnit(progress.phase)} {progress.currentFrame.toLocaleString()} / {progress.totalFrames.toLocaleString()}</span>
                        <span>ETA: {formatTime(progress.estimatedSeconds)}</span>
                    </div>
                </div>

                {/* Preview Frame */}
                {previewFrame && (
                    <div className="mb-6 rounded-lg overflow-hidden bg-black border border-[#2a2638]">
                        <canvas
                            ref={(canvas) => {
                                if (canvas && previewFrame) {
                                    canvas.width = previewFrame.width;
                                    canvas.height = previewFrame.height;
                                    const ctx = canvas.getContext('2d');
                                    if (ctx) ctx.putImageData(previewFrame, 0, 0);
                                }
                            }}
                            className="w-full h-auto"
                        />
                        <div className="px-3 py-2 bg-[#13111c] text-xs text-neutral-400 text-center">
                            Live Preview
                        </div>
                    </div>
                )}

                {/* Stats Grid */}
                <div className="grid grid-cols-3 gap-4 mb-6">
                    <div className="bg-[#13111c] rounded-lg p-3 text-center">
                        <div className="text-xs text-neutral-500 mb-1">Phase</div>
                        <div className="text-sm font-bold text-white uppercase tracking-wider">
                            {progress.phase}
                        </div>
                    </div>
                    <div className="bg-[#13111c] rounded-lg p-3 text-center">
                        <div className="text-xs text-neutral-500 mb-1">{progress.phase === 'audio' ? 'Current Chunk' : 'Current Frame'}</div>
                        <div className="text-sm font-bold text-white">
                            {progress.currentFrame.toLocaleString()}
                        </div>
                    </div>
                    <div className="bg-[#13111c] rounded-lg p-3 text-center">
                        <div className="text-xs text-neutral-500 mb-1">Render Speed</div>
                        <div className="text-sm font-bold text-white">
                            {progress.fps > 0 ? `${progress.fps.toFixed(1)} fps` : '--'}
                        </div>
                    </div>
                </div>

                {progress.phase === 'capturing' && (progress.batchSize || progress.queuedBatches) && (
                    <div className="grid grid-cols-2 gap-4 mb-6">
                        <div className="bg-[#13111c] rounded-lg p-3 text-center">
                            <div className="text-xs text-neutral-500 mb-1">Batch Size</div>
                            <div className="text-sm font-bold text-white">
                                {progress.batchSize ?? '--'}
                            </div>
                        </div>
                        <div className="bg-[#13111c] rounded-lg p-3 text-center">
                            <div className="text-xs text-neutral-500 mb-1">Queued Batches</div>
                            <div className="text-sm font-bold text-white">
                                {progress.queuedBatches ?? '--'}
                            </div>
                        </div>
                    </div>
                )}

                {/* Cancel Button */}
                <button
                    onClick={onCancel}
                    className="w-full py-3 px-6 rounded-full bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 hover:border-red-500/50 font-bold transition-all"
                >
                    Cancel Rendering
                </button>

                {/* Warning for closing */}
                <p className="text-center text-xs text-neutral-600 mt-4">
                    ⚠️ Do not close this tab while rendering
                </p>
            </div>
        </div>
    );
};
