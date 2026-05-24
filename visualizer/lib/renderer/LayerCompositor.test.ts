import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_STATE } from '../../constants';
import { AppState } from '../../types';
import { RenderContext } from './BaseLayer';
import { LayerCompositor } from './LayerCompositor';

const createMockContext = () => {
    const target: Record<string, any> = {
        canvas: { width: 1280, height: 720 },
        measureText: vi.fn(() => ({ width: 20 })),
        createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
        createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    };

    return new Proxy(target, {
        get(obj, prop: string) {
            if (prop in obj) return obj[prop];
            obj[prop] = vi.fn();
            return obj[prop];
        },
        set(obj, prop: string, value) {
            obj[prop] = value;
            return true;
        }
    }) as unknown as CanvasRenderingContext2D;
};

const createRenderSettings = (overrides: Partial<AppState> = {}): AppState => ({
    ...DEFAULT_STATE,
    ...overrides,
    bgParams: {
        ...DEFAULT_STATE.bgParams,
        type: 'solid',
        flash: 0,
        shake: false,
        ...(overrides.bgParams ?? {}),
    },
    logoParams: {
        ...DEFAULT_STATE.logoParams,
        animationMode: 'static',
        pulse: 0,
        ...(overrides.logoParams ?? {}),
    },
    layers: {
        ...DEFAULT_STATE.layers,
        bars: { ...DEFAULT_STATE.layers.bars, active: false },
        wave: { ...DEFAULT_STATE.layers.wave, active: false },
        snow: { ...DEFAULT_STATE.layers.snow, active: false },
        ...(overrides.layers ?? {}),
    },
    vizSettings: {
        ...DEFAULT_STATE.vizSettings,
        glow: 0,
        glitch: false,
        ...(overrides.vizSettings ?? {}),
    },
    progressParams: {
        ...DEFAULT_STATE.progressParams,
        type: 'none',
        ...(overrides.progressParams ?? {}),
    },
    playlist: overrides.playlist ?? [],
    textOverlay: {
        ...DEFAULT_STATE.textOverlay,
        text: '',
        ...(overrides.textOverlay ?? {}),
    },
});

const stubNonOrbitLayers = (compositor: LayerCompositor) => {
    compositor.backgroundLayer.render = vi.fn();
    compositor.particleLayer.render = vi.fn();
    compositor.barsLayer.render = vi.fn();
    compositor.waveformLayer.render = vi.fn();
    compositor.logoLayer.render = vi.fn();
    compositor.progressLayer.render = vi.fn();
    compositor.lyricLayer.render = vi.fn();
    compositor.playlistLayer.render = vi.fn();
};

const renderAndCaptureOrbitContext = (
    settings: AppState,
    frequencyData: Uint8Array,
    compositor = new LayerCompositor(),
    currentTime = 0
) => {
    let capturedContext: RenderContext | null = null;
    stubNonOrbitLayers(compositor);
    compositor.orbitLayer.render = vi.fn((rctx) => {
        capturedContext = rctx;
    });

    compositor.render(createMockContext(), 1280, 720, settings, [], currentTime, 120, frequencyData, null, null);

    if (!capturedContext) throw new Error('Orbit layer was not rendered');
    return capturedContext;
};

describe('LayerCompositor orbit timing and radius', () => {
    it('keeps orbit radius stable when bass increases so the ring does not zoom', () => {
        const settings = createRenderSettings({
            layers: {
                ...DEFAULT_STATE.layers,
                orbit: {
                    ...DEFAULT_STATE.layers.orbit,
                    beatSync: 1,
                },
            },
        });
        const quietData = new Uint8Array(1024);
        const bassHeavyData = new Uint8Array(1024);
        bassHeavyData.fill(255, 0, Math.floor(1024 * 0.05));

        const quiet = renderAndCaptureOrbitContext(settings, quietData);
        const bassHeavy = renderAndCaptureOrbitContext(settings, bassHeavyData);

        expect(bassHeavy.bassPunch).toBeGreaterThan(quiet.bassPunch);
        expect(bassHeavy.dynamicRadius).toBeCloseTo(quiet.dynamicRadius, 5);
    });

    it('does not rotate the orbit when rotate speed is zero', () => {
        const settings = createRenderSettings({
            layers: {
                ...DEFAULT_STATE.layers,
                orbit: {
                    ...DEFAULT_STATE.layers.orbit,
                    speed: 0,
                },
            },
        });
        const frequencyData = new Uint8Array(1024).fill(255);
        const compositor = new LayerCompositor();
        stubNonOrbitLayers(compositor);
        compositor.orbitLayer.render = vi.fn();

        compositor.render(createMockContext(), 1280, 720, settings, [], 0, 10, frequencyData, null, null);
        compositor.render(createMockContext(), 1280, 720, settings, [], 1, 10, frequencyData, null, null);

        expect(compositor.rotation).toBe(0);
    });

    it('keeps orbit radius stable when the track enters a drop section', () => {
        const settings = createRenderSettings({
            playlist: [{
                id: 'drop-check',
                file: new File([], 'drop-check.wav'),
                name: 'drop-check',
                duration: 120,
                songStructure: [{ time: 30, type: 'drop' }],
            }],
            currentTrackIndex: 0,
        });
        const frequencyData = new Uint8Array(1024).fill(255);
        const compositor = new LayerCompositor();

        const beforeDrop = renderAndCaptureOrbitContext(settings, frequencyData, compositor, 10);
        const duringDrop = renderAndCaptureOrbitContext(settings, frequencyData, compositor, 45);

        expect(beforeDrop.dynamicRadius).toBeCloseTo(duringDrop.dynamicRadius, 5);
    });
});
