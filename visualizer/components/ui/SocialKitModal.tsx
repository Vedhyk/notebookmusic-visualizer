import React from 'react';
import { AutoThemeSocial } from '../../types';
import { Button } from './UIComponents';

interface SocialKitModalProps {
    isOpen: boolean;
    onClose: () => void;
    socialData: AutoThemeSocial | null;
}

export const SocialKitModal: React.FC<SocialKitModalProps> = ({ isOpen, onClose, socialData }) => {
    if (!isOpen || !socialData) return null;

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text).then(() => {
            // A small notification could go here, but relying on the system clipboard is fine for now
            console.log("Copied to clipboard!");
        });
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm transition-opacity">
            <div className="bg-neutral-900 border border-white/10 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
                
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-white/10 bg-gradient-to-r from-fuchsia-900/20 to-transparent">
                    <div>
                        <h2 className="text-2xl font-bold text-white tracking-tight">AI Social Kit</h2>
                        <p className="text-sm text-neutral-400 mt-1">Generated metadata ready for YouTube and TikTok</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-neutral-500 hover:text-white transition-colors"
                    >
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 overflow-y-auto space-y-6">
                    
                    {/* YouTube Title */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="text-sm font-semibold text-neutral-300 uppercase tracking-wider">YouTube Title</label>
                            <button 
                                onClick={() => copyToClipboard(socialData.youtubeTitle)}
                                className="text-xs text-fuchsia-400 hover:text-fuchsia-300 flex items-center gap-1"
                            >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                                Copy
                            </button>
                        </div>
                        <div className="p-3 bg-black/50 border border-white/5 rounded-lg text-white font-medium">
                            {socialData.youtubeTitle}
                        </div>
                    </div>

                    {/* YouTube Description */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="text-sm font-semibold text-neutral-300 uppercase tracking-wider">YouTube Description</label>
                            <button 
                                onClick={() => copyToClipboard(socialData.description)}
                                className="text-xs text-fuchsia-400 hover:text-fuchsia-300 flex items-center gap-1"
                            >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                                Copy
                            </button>
                        </div>
                        <textarea 
                            readOnly
                            value={socialData.description}
                            className="w-full p-3 bg-black/50 border border-white/5 rounded-lg text-white font-medium h-32 resize-none outline-none"
                        />
                    </div>

                    {/* TikTok Hashtags */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="text-sm font-semibold text-neutral-300 uppercase tracking-wider">TikTok Hashtags</label>
                            <button 
                                onClick={() => copyToClipboard(socialData.tiktokHashtags)}
                                className="text-xs text-fuchsia-400 hover:text-fuchsia-300 flex items-center gap-1"
                            >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                                Copy
                            </button>
                        </div>
                        <div className="p-3 bg-black/50 border border-white/5 rounded-lg text-fuchsia-300 font-medium break-words">
                            {socialData.tiktokHashtags}
                        </div>
                    </div>

                </div>

                {/* Footer */}
                <div className="p-6 border-t border-white/10 bg-neutral-900 flex justify-end">
                    <Button onClick={onClose} variant="primary">
                        Done
                    </Button>
                </div>
            </div>
        </div>
    );
};
