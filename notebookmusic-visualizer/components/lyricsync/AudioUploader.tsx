import React, { useCallback } from 'react';
import { UploadCloudIcon, MusicIcon } from './Icons';

interface AudioUploaderProps {
    onFilesSelect: (files: File[]) => void;
    isProcessing: boolean;
}

export const AudioUploader: React.FC<AudioUploaderProps> = ({ onFilesSelect, isProcessing }) => {

    const isAudioFile = (file: File) => {
        return file.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac|webm)$/i.test(file.name);
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (isProcessing) return;

        const files = Array.from(e.dataTransfer.files).filter(isAudioFile);

        if (files.length > 0) {
            onFilesSelect(files);
        }
    }, [onFilesSelect, isProcessing]);

    const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            const files = Array.from(e.target.files).filter(isAudioFile);
            if (files.length > 0) {
                onFilesSelect(files);
            }
        }
    };

    return (
        <div
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            className={`
                border-2 border-dashed rounded-xl p-12 text-center transition-all duration-300
                ${isProcessing
                    ? 'border-neutral-700 bg-neutral-900/50 cursor-not-allowed opacity-50'
                    : 'border-neutral-700 bg-[#1e1b2e] hover:border-fuchsia-500 hover:bg-[#2a2638] cursor-pointer group shadow-lg shadow-black/20'
                }
            `}
        >
            <input
                type="file"
                accept="audio/*"
                multiple
                onChange={handleFileInput}
                className="hidden"
                id="audio-upload"
                disabled={isProcessing}
            />
            <label htmlFor="audio-upload" className={`flex flex-col items-center justify-center w-full h-full ${!isProcessing && 'cursor-pointer'}`}>
                <div className="w-16 h-16 rounded-full bg-[#2a2638] flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300 shadow-xl shadow-black/30 border border-neutral-700 group-hover:border-fuchsia-500/50">
                    <UploadCloudIcon className={`w-8 h-8 ${isProcessing ? 'text-neutral-500' : 'text-fuchsia-400'}`} />
                </div>
                <h3 className="text-xl font-bold mb-2 text-white">
                    {isProcessing ? 'Processing Audio...' : 'Drop Audio Files Here'}
                </h3>
                <p className="text-neutral-400 text-sm max-w-sm mx-auto leading-relaxed">
                    {isProcessing
                        ? 'Please wait while we generate your lyrics...'
                        : 'Support for MP3, WAV, OGG via drag & drop or click to browse. Multiple files supported.'
                    }
                </p>
                {!isProcessing && (
                    <div className="mt-6 px-4 py-2 bg-[#2a2638] rounded-lg border border-neutral-700 text-xs font-mono text-fuchsia-400 flex items-center gap-2 group-hover:bg-fuchsia-500/10 transition-colors">
                        <MusicIcon className="w-3 h-3" />
                        <span>SUPPORTS BATCH UPLOAD</span>
                    </div>
                )}
            </label>
        </div>
    );
};
