import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_STATE } from '../../constants';
import { AppState } from '../../types';
import { RenderContext } from './BaseLayer';
import { OrbitLayer } from './OrbitLayer';

const createMockContext = () => {
    const calls = new Map<string, any[][]>();
    const target: Record<string, any> = {};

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

    return { ctx, calls };
};

const createOrbitSettings = (orbit: Partial<AppState['layers']['orbit']> = {}): AppState => ({
    ...DEFAULT_STATE,
    layers: {
        ...DEFAULT_STATE.layers,
        orbit: {
            ...DEFAULT_STATE.layers.orbit,
            active: true,
            count: 4,
            count2: 4,
            radiusScale: 1,
            radiusScale2: 1.5,
            length: 1,
            color2Length: 1,
            dotSize: 4,
            color2Width: 2,
            sensitivity: 0.5,
            beatSync: 0,
            densitySync: 0,
            ...orbit,
        },
    },
    vizSettings: {
        ...DEFAULT_STATE.vizSettings,
        glow: 0,
    },
});

const createRenderContext = (
    ctx: CanvasRenderingContext2D,
    frequencyData: Uint8Array,
    bassPunch: number
): RenderContext => ({
    ctx,
    W: 1280,
    H: 720,
    CX: 640,
    CY: 360,
    isPortrait: false,
    currentTime: 0,
    duration: 10,
    frequencyData,
    lyrics: [],
    bgImage: null,
    logoImage: null,
    bassAverage: bassPunch * 255,
    midAverage: 0,
    highAverage: 0,
    average: 0,
    intensity: 1,
    bassPunch,
    midPunch: 0,
    highPunch: 0,
    rotation: 0,
    logoSpin: 0,
    logoBounce: 0,
    borderPulse: 0,
    bgPulseScale: 1,
    logoPulseScale: 1,
    ringBasePulse: 1,
    shakeX: 0,
    shakeY: 0,
    isGlitch: false,
    glitchOffsetX: 0,
    glitchOffsetY: 0,
    logoOutlineR: 0,
    dynamicRadius: 100,
});

const segmentLength = (moveTo: any[], lineTo: any[]) => Math.hypot(lineTo[0] - moveTo[0], lineTo[1] - moveTo[1]);

describe('OrbitLayer bass reaction', () => {
    it('uses bass punch to lengthen both rings while keeping start radius fixed', () => {
        const frequencyData = new Uint8Array(256).fill(128);
        const settings = createOrbitSettings();
        const quiet = createMockContext();
        const bassHeavy = createMockContext();

        new OrbitLayer().render(createRenderContext(quiet.ctx, frequencyData, 0), settings);
        new OrbitLayer().render(createRenderContext(bassHeavy.ctx, frequencyData, 1), settings);

        const quietMoves = quiet.calls.get('moveTo') || [];
        const quietLines = quiet.calls.get('lineTo') || [];
        const bassMoves = bassHeavy.calls.get('moveTo') || [];
        const bassLines = bassHeavy.calls.get('lineTo') || [];

        expect(Math.hypot(bassMoves[0][0], bassMoves[0][1])).toBeCloseTo(Math.hypot(quietMoves[0][0], quietMoves[0][1]), 5);
        expect(Math.hypot(bassMoves[4][0], bassMoves[4][1])).toBeCloseTo(Math.hypot(quietMoves[4][0], quietMoves[4][1]), 5);

        expect(segmentLength(bassMoves[0], bassLines[0])).toBeGreaterThan(segmentLength(quietMoves[0], quietLines[0]));
        expect(segmentLength(bassMoves[4], bassLines[4])).toBeGreaterThan(segmentLength(quietMoves[4], quietLines[4]));
    });

    it('uses density beat react to add ring segments without changing ring distance', () => {
        const frequencyData = new Uint8Array(256).fill(128);
        const settings = createOrbitSettings({ densitySync: 1 });
        const { ctx, calls } = createMockContext();

        new OrbitLayer().render(createRenderContext(ctx, frequencyData, 1), settings);

        const moves = calls.get('moveTo') || [];
        expect(moves).toHaveLength(16);
        expect(Math.hypot(moves[0][0], moves[0][1])).toBeCloseTo(100, 5);
        expect(Math.hypot(moves[8][0], moves[8][1])).toBeCloseTo(150, 5);
    });
});
