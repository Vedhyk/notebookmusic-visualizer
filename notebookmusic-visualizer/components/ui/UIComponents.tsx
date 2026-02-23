import React from 'react';

export const ControlGroup: React.FC<{
    title: string;
    children: React.ReactNode;
    defaultOpen?: boolean;
    icon?: React.ReactNode;
}> = ({ title, children, defaultOpen = false, icon }) => {
    return (
        <details className="group mb-1" open={defaultOpen}>
            <summary className="px-3 py-2 cursor-pointer flex items-center justify-between bg-transparent hover:bg-[#2a2638] rounded-lg transition-colors select-none text-neutral-400 hover:text-white">
                <div className="flex items-center gap-3">
                    {icon && <span className="text-lg opacity-70 group-hover:opacity-100 group-hover:text-white transition-opacity">{icon}</span>}
                    <span className="text-sm font-medium tracking-wide group-hover:text-white transition-colors">{title}</span>
                </div>
                <svg
                    className="w-4 h-4 text-neutral-600 transform group-open:rotate-180 transition-transform"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
            </summary>
            <div className="p-2 pl-8 space-y-3 border-l border-[#2a2638] ml-4 my-1">
                {children}
            </div>
        </details>
    );
};

export const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <label className="block text-[10px] text-neutral-500 font-medium mb-1 uppercase tracking-wider">{children}</label>
);

export const SliderRow: React.FC<{
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    onChange: (val: number) => void
}> = ({ label, value, min, max, step, onChange }) => (
    <div className="space-y-1">
        <div className="flex justify-between items-center">
            <Label>{label}</Label>
            <span className="text-[10px] text-neutral-400 font-mono">{value.toFixed(step < 0.1 ? 2 : 1)}</span>
        </div>
        <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => onChange(parseFloat((e.target as any).value))}
            className="w-full h-1 bg-[#2a2638] rounded-full appearance-none cursor-pointer accent-fuchsia-500 hover:accent-fuchsia-400 focus:outline-none focus:ring-1 focus:ring-fuchsia-500/50"
        />
    </div>
);

export const ColorInput: React.FC<{
    label: string;
    value: string;
    onChange: (val: string) => void;
}> = ({ label, value, onChange }) => (
    <div className="flex items-center justify-between gap-2">
        <Label>{label}</Label>
        <div className="flex items-center gap-2">
            <span className="text-[10px] text-neutral-500 font-mono">{value}</span>
            <div className="relative w-8 h-6 overflow-hidden rounded border border-[#2a2638]">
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
            <div className="w-9 h-5 bg-[#2a2638] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-neutral-400 after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-fuchsia-600 peer-checked:after:bg-white"></div>
        </label>
    </div>
);

export const Select: React.FC<{
    label: string;
    value: string;
    options: { value: string, label: string }[];
    onChange: (val: string) => void;
}> = ({ label, value, options, onChange }) => (
    <div className="mb-3">
        <Label>{label}</Label>
        <div className="relative">
            <select
                value={value}
                onChange={(e) => onChange((e.target as any).value)}
                className="w-full bg-[#13111c] border border-[#2a2638] text-neutral-300 text-[11px] rounded p-1.5 pr-8 focus:border-fuchsia-500 focus:ring-1 focus:ring-fuchsia-500 outline-none appearance-none"
            >
                {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-neutral-500">
                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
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
    const base = "w-full py-2 px-4 rounded font-bold text-[10px] uppercase tracking-widest transition-all duration-300 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed";
    const variants = {
        primary: "bg-gradient-to-r from-fuchsia-600 to-cyan-600 text-white hover:brightness-125 shadow-[0_0_15px_rgba(192,38,211,0.4)] hover:shadow-[0_0_25px_rgba(8,145,178,0.6)] border border-white/10",
        danger: "bg-red-900/40 text-red-400 border border-red-500/50 hover:bg-red-600 hover:text-white hover:border-red-400 shadow-[0_0_10px_rgba(239,68,68,0.2)] hover:shadow-[0_0_20px_rgba(239,68,68,0.6)]",
        secondary: "bg-[#1a1721] border border-[#2a2638] text-cyan-400 hover:border-cyan-500/50 hover:bg-[#201c2b] hover:text-cyan-300 hover:shadow-[0_0_15px_rgba(8,145,178,0.2)]",
        tool: "bg-[#13111c] border border-[#2a2638] text-neutral-400 hover:text-white hover:border-fuchsia-500/50 hover:bg-fuchsia-900/20 hover:shadow-[0_0_15px_rgba(192,38,211,0.2)]",
        ghost: "bg-transparent text-neutral-400 hover:text-fuchsia-400 hover:bg-[#2a2638]/50"
    };
    return (
        <button onClick={onClick} className={`${base} ${variants[variant]} ${className}`} disabled={disabled}>
            {children}
        </button>
    );
}

export const FileButton: React.FC<{
    id: string;
    icon: string;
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
            className={`flex flex-col items-center justify-center h-16 rounded-lg border border-dashed cursor-pointer transition-all group ${isLoaded
                ? 'bg-fuchsia-900/20 border-fuchsia-500/50 text-fuchsia-100'
                : 'bg-[#13111c] border-[#2a2638] text-neutral-500 hover:border-fuchsia-500/50 hover:text-neutral-300'
                }`}
        >
            <span className={`text-xl mb-1.5 transition-transform group-hover:scale-110 ${isLoaded ? 'grayscale-0' : 'grayscale opacity-70 group-hover:grayscale-0 group-hover:opacity-100'}`}>{icon}</span>
            <span className="text-[8px] font-bold uppercase tracking-wider">{label}</span>
        </label>
    </>
);