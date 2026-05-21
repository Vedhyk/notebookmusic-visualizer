import React from 'react';

interface ErrorBoundaryState {
    hasError: boolean;
    error: Error | null;
}

export class ErrorBoundary extends React.Component<
    { children: React.ReactNode },
    ErrorBoundaryState
> {
    constructor(props: { children: React.ReactNode }) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        console.error('[ErrorBoundary] Caught render error:', error);
        console.error('[ErrorBoundary] Component stack:', info.componentStack);
    }

    handleReload = () => {
        window.location.reload();
    };

    handleDismiss = () => {
        this.setState({ hasError: false, error: null });
    };

    render() {
        if (this.state.hasError) {
            return (
                <div className="flex items-center justify-center h-screen bg-[#0f0e17] text-white font-sans p-8">
                    <div className="max-w-lg w-full text-center space-y-6">
                        <div className="text-6xl">💥</div>
                        <h1
                            className="text-3xl font-black uppercase tracking-tight"
                            style={{ fontFamily: "'Orbitron', sans-serif" }}
                        >
                            Something Went Wrong
                        </h1>
                        <p className="text-white/60 text-sm leading-relaxed">
                            The visualizer hit an unexpected error. Your audio files and settings
                            are safe — reload to get back on track.
                        </p>
                        {this.state.error && (
                            <pre className="text-left text-xs text-red-400/80 bg-red-950/30 border border-red-500/20 rounded-lg p-4 overflow-auto max-h-40 whitespace-pre-wrap break-words">
                                {this.state.error.message}
                            </pre>
                        )}
                        <div className="flex gap-3 justify-center pt-2">
                            <button
                                onClick={this.handleReload}
                                className="px-6 py-2.5 bg-fuchsia-600 hover:bg-fuchsia-500 rounded-lg font-bold text-sm uppercase tracking-wider transition-colors"
                            >
                                Reload App
                            </button>
                            <button
                                onClick={this.handleDismiss}
                                className="px-6 py-2.5 bg-white/10 hover:bg-white/20 rounded-lg font-medium text-sm transition-colors"
                            >
                                Try to Continue
                            </button>
                        </div>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}
