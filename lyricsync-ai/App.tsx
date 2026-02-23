import React, { useState, useRef, useEffect } from 'react';
import { generateLrcFromAudio, translateLrc } from './services/geminiService';
import { fileToBase64, downloadLrcFile } from './utils/fileUtils';
import { AppStatus, AudioFile, LrcGenerationResult } from './types';
import { AudioUploader } from './components/AudioUploader';
import { MusicIcon, DownloadIcon, CopyIcon, CheckIcon, AlertCircleIcon, Wand2Icon, GlobeIcon, LanguagesIcon } from './components/Icons';

const LANGUAGES = ['Khmer', 'English', 'Spanish', 'French', 'Japanese', 'Korean', 'Chinese', 'Thai', 'Vietnamese', 'German'];

function App() {
  const [status, setStatus] = useState<AppStatus>(AppStatus.IDLE);
  const [audioFile, setAudioFile] = useState<AudioFile | null>(null);
  const [lrcData, setLrcData] = useState<string>("");
  const [fileName, setFileName] = useState<string>("lyrics");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isWordByWord, setIsWordByWord] = useState(false);
  
  // Translation state
  const [targetLang, setTargetLang] = useState("Khmer");
  const [isTranslating, setIsTranslating] = useState(false);

  const audioRef = useRef<HTMLAudioElement>(null);

  const handleFileSelect = async (file: File) => {
    setStatus(AppStatus.UPLOADING);
    setErrorMsg(null);
    setLrcData("");
    
    try {
      const base64 = await fileToBase64(file);
      const previewUrl = URL.createObjectURL(file);
      
      setAudioFile({
        file,
        previewUrl,
        base64
      });
      setFileName(file.name.replace(/\.[^/.]+$/, ""));
      setStatus(AppStatus.IDLE); // Ready to generate
    } catch (err) {
      setErrorMsg("Failed to read file.");
      setStatus(AppStatus.ERROR);
    }
  };

  const handleGenerate = async () => {
    if (!audioFile) return;

    setStatus(AppStatus.PROCESSING);
    setErrorMsg(null);

    try {
      const result = await generateLrcFromAudio(
        audioFile.base64, 
        audioFile.file.type,
        isWordByWord
      );
      setLrcData(result.lrcContent);
      if (result.artist && result.songTitle) {
        setFileName(`${result.artist} - ${result.songTitle}`);
      }
      setStatus(AppStatus.SUCCESS);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Failed to generate lyrics. Please try again.");
      setStatus(AppStatus.ERROR);
    }
  };

  const handleTranslate = async () => {
    if (!lrcData) return;
    setIsTranslating(true);
    setErrorMsg(null);

    try {
      const translated = await translateLrc(lrcData, targetLang);
      setLrcData(translated);
    } catch (err: any) {
      console.error(err);
      setErrorMsg("Failed to translate lyrics. Please try again.");
    } finally {
      setIsTranslating(false);
    }
  };

  const handleDownload = () => {
    if (lrcData) {
      downloadLrcFile(lrcData, fileName);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(lrcData);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = () => {
    if (audioFile?.previewUrl) {
      URL.revokeObjectURL(audioFile.previewUrl);
    }
    setAudioFile(null);
    setLrcData("");
    setStatus(AppStatus.IDLE);
    setErrorMsg(null);
    setIsWordByWord(false);
    setIsTranslating(false);
  };

  // Cleanup URL on unmount
  useEffect(() => {
    return () => {
      if (audioFile?.previewUrl) {
        URL.revokeObjectURL(audioFile.previewUrl);
      }
    };
  }, [audioFile]);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col items-center py-10 px-4 sm:px-6">
      
      {/* Header */}
      <header className="w-full max-w-4xl flex items-center justify-between mb-12">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-br from-purple-500 to-indigo-600 p-2.5 rounded-xl shadow-lg shadow-purple-500/20">
            <MusicIcon className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">LyricSync <span className="text-purple-400">AI</span></h1>
        </div>
        <div className="text-sm font-medium text-slate-400 bg-slate-800/50 px-3 py-1 rounded-full border border-slate-700">
          Powered by Gemini 2.5 Flash
        </div>
      </header>

      <main className="w-full max-w-4xl space-y-8">
        
        {/* Step 1: Upload */}
        {!audioFile && (
          <div className="w-full max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
             <div className="text-center mb-6">
                <h2 className="text-3xl font-bold mb-2">MP3 to LRC</h2>
                <p className="text-slate-400">Upload a song, get synchronized lyrics instantly.</p>
             </div>
             <AudioUploader 
                onFileSelect={handleFileSelect} 
                disabled={status === AppStatus.PROCESSING} 
             />
          </div>
        )}

        {/* Step 2 & 3: Player and Result */}
        {audioFile && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-in fade-in duration-500">
            
            {/* Left Column: Player & Controls */}
            <div className="space-y-6">
              
              {/* Audio Card */}
              <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-6 shadow-xl backdrop-blur-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-lg text-white truncate pr-4">{fileName}</h3>
                  <button 
                    onClick={handleReset}
                    className="text-xs text-slate-400 hover:text-white transition-colors"
                  >
                    Change File
                  </button>
                </div>
                
                <audio 
                  ref={audioRef} 
                  src={audioFile.previewUrl} 
                  controls 
                  className="w-full mb-6 accent-purple-500" 
                />

                {status === AppStatus.IDLE && !lrcData && (
                   <div className="space-y-4">
                     {/* Toggle Switch */}
                     <div 
                        className="flex items-center justify-between bg-slate-900/40 p-3 rounded-xl border border-slate-700/50 cursor-pointer hover:bg-slate-900/60 transition-colors" 
                        onClick={() => setIsWordByWord(!isWordByWord)}
                      >
                        <span className="text-sm text-slate-300 font-medium select-none flex items-center gap-2">
                          Word by Word (Karaoke)
                          <span className="text-xs text-purple-400 bg-purple-400/10 px-1.5 py-0.5 rounded border border-purple-400/20">Beta</span>
                        </span>
                        <div className={`relative w-11 h-6 rounded-full transition-colors duration-200 ease-in-out ${isWordByWord ? 'bg-purple-600' : 'bg-slate-600'}`}>
                            <div className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${isWordByWord ? 'translate-x-5' : 'translate-x-0'}`} />
                        </div>
                     </div>

                     <button
                      onClick={handleGenerate}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-semibold shadow-lg shadow-purple-900/20 transition-all flex items-center justify-center gap-2 group"
                     >
                       <Wand2Icon className="w-5 h-5 group-hover:rotate-12 transition-transform" />
                       Generate LRC
                     </button>
                   </div>
                )}

                {/* Translation Controls (Only show when LRC exists) */}
                {(status === AppStatus.SUCCESS || lrcData) && (
                   <div className="space-y-4 pt-2">
                     <div className="h-px bg-slate-700 w-full mb-4" />
                     <h4 className="text-sm font-semibold text-slate-400 mb-2 flex items-center gap-2">
                        <GlobeIcon className="w-4 h-4" /> Translate Lyrics
                     </h4>
                     <div className="flex gap-2">
                        <div className="relative flex-1">
                          <select 
                             value={targetLang}
                             onChange={(e) => setTargetLang(e.target.value)}
                             disabled={isTranslating}
                             className="w-full bg-slate-900/50 border border-slate-700 text-slate-200 text-sm rounded-lg focus:ring-purple-500 focus:border-purple-500 block p-2.5 appearance-none disabled:opacity-50"
                          >
                            {LANGUAGES.map(lang => (
                              <option key={lang} value={lang}>{lang}</option>
                            ))}
                          </select>
                          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-400">
                             <LanguagesIcon className="w-4 h-4" />
                          </div>
                        </div>
                        <button
                          onClick={handleTranslate}
                          disabled={isTranslating}
                          className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed min-w-[100px]"
                        >
                          {isTranslating ? '...' : 'Translate'}
                        </button>
                     </div>
                   </div>
                )}

                {status === AppStatus.PROCESSING && (
                  <div className="w-full py-3 rounded-xl bg-slate-700 text-slate-300 font-medium flex items-center justify-center gap-3 cursor-not-allowed">
                     <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                     Analyzing Audio...
                  </div>
                )}

                {(status === AppStatus.ERROR || errorMsg) && (
                   <div className="mt-4 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3">
                     <AlertCircleIcon className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                     <div className="text-sm text-red-200">
                       <p className="font-semibold">Error</p>
                       <p className="opacity-80">{errorMsg}</p>
                       <button onClick={() => { setStatus(AppStatus.IDLE); setErrorMsg(null); }} className="mt-2 text-xs underline hover:text-white">Dismiss</button>
                     </div>
                   </div>
                )}
              </div>

              {/* Instructions / Tips */}
              <div className="bg-slate-900/50 p-6 rounded-2xl border border-slate-800">
                 <h4 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3">How it works</h4>
                 <ul className="space-y-2 text-sm text-slate-500">
                   <li className="flex items-center gap-2">
                     <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
                     AI listens to the audio track.
                   </li>
                   <li className="flex items-center gap-2">
                     <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
                     Transcribes lyrics (supports multiple languages).
                   </li>
                   <li className="flex items-center gap-2">
                     <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
                     Synchronizes timestamps [mm:ss.xx].
                   </li>
                   <li className="flex items-center gap-2">
                     <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
                     Translate generated lyrics to Khmer, English, etc.
                   </li>
                 </ul>
              </div>
            </div>

            {/* Right Column: Editor */}
            <div className="flex flex-col h-full min-h-[500px]">
              <div className="flex-1 bg-slate-800 border border-slate-700 rounded-2xl p-1 flex flex-col shadow-2xl relative overflow-hidden group">
                
                {/* Editor Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700 bg-slate-800/80 backdrop-blur z-10">
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">LRC Editor</span>
                  <div className="flex gap-1">
                    <button 
                      onClick={handleCopy}
                      disabled={!lrcData}
                      className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                      title="Copy to clipboard"
                    >
                      {copied ? <CheckIcon className="w-4 h-4 text-green-400" /> : <CopyIcon className="w-4 h-4" />}
                    </button>
                    <button 
                      onClick={handleDownload}
                      disabled={!lrcData}
                      className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                      title="Download .lrc file"
                    >
                      <DownloadIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Editor Area */}
                <div className="relative flex-1 bg-slate-900/50">
                   {!lrcData && status !== AppStatus.PROCESSING && (
                     <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-600">
                        <MusicIcon className="w-12 h-12 mb-2 opacity-20" />
                        <p className="text-sm">Lyrics will appear here</p>
                     </div>
                   )}
                   
                   {(status === AppStatus.PROCESSING || isTranslating) && (
                     <div className="absolute inset-0 flex flex-col items-center justify-center z-20 bg-slate-900/20 backdrop-blur-[1px]">
                        <div className="flex space-x-1">
                          <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                          <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                          <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce"></div>
                        </div>
                        {isTranslating && <p className="mt-4 text-xs font-medium text-purple-400">Translating...</p>}
                     </div>
                   )}

                   <textarea
                    value={lrcData}
                    onChange={(e) => setLrcData(e.target.value)}
                    className="w-full h-full bg-transparent p-4 font-mono text-sm leading-relaxed text-slate-300 focus:outline-none resize-none"
                    spellCheck={false}
                    placeholder="[00:00.00] ..."
                   />
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;