import React from 'react';

export const ControlGroup: React.FC<{
    title: string;
    children: React.ReactNode;
    defaultOpen?: boolean;
    icon?: React.ReactNode;
    onReset?: () => void;
}> = ({ title, children, icon, onReset }) => {
    return (
        <div className="mb-4 overflow-hidden">
            <div className="px-3 py-2 flex items-center justify-between bg-transparent select-none text-neutral-400 border-b border-white/10 mb-2">
                <div className="flex items-center gap-3">
                    {icon && <span className="text-lg opacity-70 text-fuchsia-400">{icon}</span>}
                    <span className="text-xs font-semibold uppercase tracking-widest text-white">{title}</span>
                </div>
                {onReset && (
                    <button
                        onClick={onReset}
                        className="text-neutral-500 hover:text-red-400 p-1 rounded-md hover:bg-red-500/10 transition-colors"
                        title={`Reset ${title} to Default`}
                    >
                        <svg className="w-3.5 h-3.5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
                    </button>
                )}
            </div>
            <div className="px-3 pt-2 space-y-4 border-l border-white/5 ml-4.5 mb-2">
                {children}
            </div>
        </div>
    );
};

export const Label: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
    <label className={`block text-[10px] text-neutral-500 font-bold mb-1.5 uppercase tracking-widest ${className}`}>{children}</label>
);

export const SliderRow: React.FC<{
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    onChange: (val: number) => void
}> = ({ label, value, min, max, step, onChange }) => (
    <div className="space-y-1.5">
        <div className="flex justify-between items-center">
            <Label className="mb-0">{label}</Label>
            <span className="text-[10px] text-neutral-400 font-mono bg-white/5 px-2 py-0.5 rounded">{value.toFixed(step < 0.1 ? 2 : 1)}</span>
        </div>
        <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => onChange(parseFloat((e.target as any).value))}
            className="w-full"
        />
    </div>
);

export const ColorInput: React.FC<{
    label: string;
    value: string;
    onChange: (val: string) => void;
}> = ({ label, value, onChange }) => (
    <div className="flex items-center justify-between gap-3">
        <Label className="mb-0">{label}</Label>
        <div className="flex items-center gap-2 bg-white/5 p-1 rounded-lg border border-white/5">
            <span className="text-[9px] text-neutral-500 font-mono px-1">{value.toUpperCase()}</span>
            <div className="relative w-8 h-5 overflow-hidden rounded-md">
                <input
                    type="color"
                    value={value}
                    onChange={(e) => onChange((e.target as any).value)}
                    className="absolute inset-0 w-[150%] h-[150%] -top-[25%] -left-[25%] cursor-pointer p-0 border-0"
                />
            </div>
        </div>
    </div>
);

export const Toggle: React.FC<{
    label: string;
    checked: boolean;
    onChange: (val: boolean) => void;
}> = ({ label, checked, onChange }) => (
    <div className="flex items-center justify-between py-1">
        <span className="text-xs font-medium text-neutral-300">{label}</span>
        <label className="relative inline-flex items-center cursor-pointer">
            <input
                type="checkbox"
                checked={checked}
                onChange={(e) => onChange((e.target as any).checked)}
                className="sr-only peer"
            />
            <div className="w-9 h-5 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-neutral-500 after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-fuchsia-600 peer-checked:after:bg-white neon-glow-fuchsia"></div>
        </label>
    </div>
);

export const Select: React.FC<{
    label?: string;
    value: string;
    options: { value: string, label: string }[];
    onChange: (val: string) => void;
    className?: string;
    selectClassName?: string;
}> = ({ label, value, options, onChange, className = 'mb-3', selectClassName = '' }) => (
    <div className={className}>
        {label && <Label>{label}</Label>}
        <div className="relative">
            <select
                value={value}
                onChange={(e) => onChange((e.target as any).value)}
                className={`w-full bg-white/5 border border-white/10 text-neutral-300 text-[11px] rounded-lg p-2 pr-8 hover:border-white/20 focus:border-fuchsia-500/50 outline-none appearance-none transition-colors ${selectClassName}`}
            >
                {options.map(opt => <option key={opt.value} value={opt.value} className="bg-[#1a1721]">{opt.label}</option>)}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-neutral-500">
                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" /></svg>
            </div>
        </div>
    </div>
);

export const Button: React.FC<{
    children: React.ReactNode;
    onClick: () => void;
    variant?: 'primary' | 'danger' | 'secondary' | 'tool' | 'ghost';
    className?: string;
    disabled?: boolean;
}> = ({ children, onClick, variant = 'secondary', className = '', disabled = false }) => {
    const base = "w-full py-2.5 px-4 rounded-xl font-bold text-[10px] uppercase tracking-widest transition-all duration-300 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed";
    const variants = {
        primary: "bg-gradient-to-r from-fuchsia-600 to-cyan-600 text-white hover:brightness-110 shadow-lg hover:shadow-fuchsia-600/20 border border-white/20",
        danger: "bg-red-900/40 text-red-400 border border-red-500/30 hover:bg-red-600 hover:text-white hover:border-red-400",
        secondary: "bg-white/5 border border-white/10 text-cyan-400 hover:border-cyan-500/50 hover:bg-white/10 hover:text-cyan-300",
        tool: "bg-white/5 border border-white/10 text-neutral-400 hover:text-white hover:border-fuchsia-500/50 hover:bg-fuchsia-600/10",
        ghost: "bg-transparent text-neutral-400 hover:text-fuchsia-400 hover:bg-white/5"
    };
    return (
        <button onClick={onClick} className={`${base} ${variants[variant]} ${className}`} disabled={disabled}>
            {children}
        </button>
    );
}

export const FileButton: React.FC<{
    id: string;
    icon: React.ReactNode;
    label: string;
    accept: string;
    onChange: (file: File) => void;
    isLoaded?: boolean;
}> = ({ id, icon, label, accept, onChange, isLoaded }) => (
    <>
        <input
            type="file"
            id={id}
            accept={accept}
            className="hidden"
            onChange={(e) => {
                const target = e.target as any;
                if (target.files?.[0]) onChange(target.files[0]);
            }}
        />
        <label
            htmlFor={id}
            className={`flex flex-col items-center justify-center h-20 rounded-xl border border-dashed transition-all group ${isLoaded
                ? 'bg-fuchsia-600/10 border-fuchsia-500 text-fuchsia-200 shadow-inner'
                : 'bg-white/5 border-white/10 text-neutral-500 hover:border-fuchsia-500/50 hover:bg-white/10 hover:text-neutral-300'
                }`}
        >
            <span className={`text-xl mb-2 transition-transform group-hover:scale-110 ${isLoaded ? 'text-fuchsia-400' : 'opacity-70 group-hover:opacity-100 group-hover:text-fuchsia-400'}`}>{icon}</span>
            <span className="text-[9px] font-bold uppercase tracking-widest">{label}</span>
        </label>
    </>
);