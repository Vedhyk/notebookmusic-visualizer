import React, { useCallback, useState } from 'react';
import { UploadCloudIcon, MusicIcon } from './Icons';

interface AudioUploaderProps {
  onFileSelect: (file: File) => void;
  disabled: boolean;
}

export const AudioUploader: React.FC<AudioUploaderProps> = ({ onFileSelect, disabled }) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  }, [disabled]);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('audio/')) {
        onFileSelect(file);
      } else {
        alert("Please upload a valid audio file (MP3, WAV, etc.)");
      }
    }
  }, [disabled, onFileSelect]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onFileSelect(e.target.files[0]);
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`
        relative overflow-hidden rounded-2xl border-2 border-dashed transition-all duration-300
        flex flex-col items-center justify-center p-10 cursor-pointer
        ${isDragging 
          ? 'border-purple-500 bg-purple-500/10' 
          : 'border-slate-600 hover:border-purple-400 hover:bg-slate-800/50 bg-slate-800/30'}
        ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
      `}
    >
      <input
        type="file"
        accept="audio/*"
        onChange={handleInputChange}
        disabled={disabled}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
      />
      
      <div className="rounded-full bg-slate-700/50 p-4 mb-4">
        {isDragging ? (
          <MusicIcon className="w-10 h-10 text-purple-400 animate-bounce" />
        ) : (
          <UploadCloudIcon className="w-10 h-10 text-slate-300" />
        )}
      </div>
      
      <h3 className="text-xl font-semibold text-slate-100 mb-2">
        {isDragging ? 'Drop it like it\'s hot!' : 'Upload your MP3'}
      </h3>
      <p className="text-sm text-slate-400 text-center max-w-xs">
        Drag & drop or click to select a song.
        <br />
        <span className="text-xs opacity-70">Supports MP3, WAV, OGG</span>
      </p>
    </div>
  );
};
