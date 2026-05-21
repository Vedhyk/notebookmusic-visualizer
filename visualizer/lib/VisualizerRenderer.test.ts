import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_STATE } from '../constants';
import { VisualizerRenderer } from './VisualizerRenderer';

const createMockContext = () => {
    const calls = new Map<string, any[][]>();
    const gradient = { addColorStop: vi.fn() };
    const target: Record<string, any> = {
        canvas: { width: 1280, height: 720 },
        measureText: vi.fn(() => ({ width: 20 })),
        createLinearGradient: vi.fn(() => gradient),
        createRadialGradient: vi.fn(() => gradient),
    };

    const ctx = new Proxy(target, {
        get(obj, prop: string) {
            if (prop in obj) return obj[prop];
            obj[prop] = vi.fn((...args: any[]) => {
                const existing = calls.get(prop) || [];
                existing.push(args);
                calls.set(prop, existing);
            });
            return obj[prop];
        },
        set(obj, prop: string, value) {
            obj[prop] = value;
            return true;
        }
    }) as unknown as CanvasRenderingContext2D;

    return { ctx, calls, target };
};

describe('VisualizerRenderer', () => {
    const originalOffscreenCanvas = globalThis.OffscreenCanvas;

    afterEach(() => {
        globalThis.OffscreenCanvas = originalOffscreenCanvas;
        vi.restoreAllMocks();
    });

    it('reuses cached static backgrounds across frames', () => {
        const main = createMockContext();
        const cache = createMockContext();
        globalThis.OffscreenCanvas = vi.fn(function OffscreenCanvasMock(width: number, height: number) {
            return {
                width,
                height,
                getContext: vi.fn(() => cache.ctx)
            };
        }) as any;

        const renderer = new VisualizerRenderer();
        const settings = {
            ...DEFAULT_STATE,
            bgParams: {
                ...DEFAULT_STATE.bgParams,
                type: 'gradient' as const,
                flash: 0,
                shake: false,
            },
            vizSettings: {
                ...DEFAULT_STATE.vizSettings,
                glitch: false,
            },
            layers: {
                ...DEFAULT_STATE.layers,
                orbit: { ...DEFAULT_STATE.layers.orbit, active: false },
                bars: { ...DEFAULT_STATE.layers.bars, active: false },
                wave: { ...DEFAULT_STATE.layers.wave, active: false },
                snow: { ...DEFAULT_STATE.layers.snow, active: false },
            },
            playlist: [],
            textOverlay: {
                ...DEFAULT_STATE.textOverlay,
                text: '',
            },
            progressParams: {
                ...DEFAULT_STATE.progressParams,
                type: 'none' as const,
            },
            logoParams: {
                ...DEFAULT_STATE.logoParams,
                bgOpacity: 0,
                borderWidth: 0,
                pulse: 0,
            }
        };

        renderer.render(main.ctx, 1280, 720, settings, [], 0, 10, null, null, null);
        renderer.render(main.ctx, 1280, 720, settings, [], 1, 10, null, null, null);

        expect(globalThis.OffscreenCanvas).toHaveBeenCalledTimes(1);
        expect(cache.target.createLinearGradient).toHaveBeenCalledTimes(1);
        expect(main.calls.get('drawImage')).toHaveLength(2);
    });
});
