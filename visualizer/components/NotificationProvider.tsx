import React, { createContext, useContext, useState, useCallback } from 'react';
import { AlertCircle, CheckCircle, Info, X } from 'lucide-react';

export type NotificationType = 'info' | 'success' | 'error';

interface Notification {
    id: string;
    message: string;
    type: NotificationType;
}

interface NotificationContextProps {
    showNotification: (message: string, type?: NotificationType) => void;
}

const NotificationContext = createContext<NotificationContextProps | undefined>(undefined);

export const useNotification = () => {
    const context = useContext(NotificationContext);
    if (!context) {
        return {
            showNotification: (message: string, type?: any) => {
                console.log(`[Notification Fallback] [${type || 'info'}]: ${message}`);
            }
        };
    }
    return context;
};

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [notifications, setNotifications] = useState<Notification[]>([]);

    const removeNotification = useCallback((id: string) => {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, []);

    const showNotification = useCallback((message: string, type: NotificationType = 'info') => {
        const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substr(2, 9);
        const newNotification: Notification = { id, message, type };

        setNotifications((prev) => [...prev, newNotification]);

        // Auto-dismiss after 4 seconds
        setTimeout(() => {
            removeNotification(id);
        }, 4000);
    }, [removeNotification]);

    return (
        <NotificationContext.Provider value={{ showNotification }}>
            {children}
            
            {/* Toast Container */}
            <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-3 max-w-sm w-full pointer-events-none">
                {notifications.map((n) => (
                    <div
                        key={n.id}
                        className={`pointer-events-auto flex items-start gap-3 p-4 rounded-xl border backdrop-blur-md shadow-2xl transition-all duration-300 transform translate-y-0 animate-slide-in-right ${
                            n.type === 'success'
                                ? 'bg-emerald-950/80 border-emerald-500/30 text-emerald-200'
                                : n.type === 'error'
                                ? 'bg-rose-950/80 border-rose-500/30 text-rose-200'
                                : 'bg-slate-900/80 border-slate-700/30 text-slate-200'
                        }`}
                        style={{
                            animation: 'slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards'
                        }}
                    >
                        <div className="flex-shrink-0 mt-0.5">
                            {n.type === 'success' && <CheckCircle className="w-5 h-5 text-emerald-400" />}
                            {n.type === 'error' && <AlertCircle className="w-5 h-5 text-rose-400" />}
                            {n.type === 'info' && <Info className="w-5 h-5 text-sky-400" />}
                        </div>
                        <div className="flex-1 text-sm font-medium leading-5">
                            {n.message}
                        </div>
                        <button
                            onClick={() => removeNotification(n.id)}
                            className="flex-shrink-0 p-0.5 rounded-lg hover:bg-white/10 transition-colors"
                        >
                            <X className="w-4 h-4 opacity-75 hover:opacity-100" />
                        </button>
                    </div>
                ))}
            </div>

            <style>{`
                @keyframes slideIn {
                    from {
                        opacity: 0;
                        transform: translateX(100%) scale(0.9);
                    }
                    to {
                        opacity: 1;
                        transform: translateX(0) scale(1);
                    }
                }
            `}</style>
        </NotificationContext.Provider>
    );
};
