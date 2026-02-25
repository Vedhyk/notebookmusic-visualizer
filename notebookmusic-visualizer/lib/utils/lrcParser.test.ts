import { describe, it, expect } from 'vitest';
import { parseLrc } from './lrcParser';

describe('parseLrc', () => {
    it('should parse basic LRC lines correctly', () => {
        const lrc = '[00:01.50]Hello world';
        const result = parseLrc(lrc);
        expect(result).toHaveLength(1);
        expect(result[0].time).toBe(1.5);
        expect(result[0].text).toBe('Hello world');
    });

    it('should parse LRC with word-level timestamps', () => {
        const lrc = '[00:01.00] <00:01.00> Hello <00:01.50> world';
        const result = parseLrc(lrc);
        expect(result).toHaveLength(1);
        expect(result[0].time).toBe(1);
        expect(result[0].words).toBeDefined();
        expect(result[0].words).toHaveLength(2);
        expect(result[0].words![0].text).toBe('Hello');
        expect(result[0].words![1].text).toBe('world');
    });

    it('should handle empty or malformed lines gracefully', () => {
        const lrc = '\n[invalid] test\n[00:02.00]Valid line';
        const result = parseLrc(lrc);
        expect(result).toHaveLength(1);
        expect(result[0].time).toBe(2);
        expect(result[0].text).toBe('Valid line');
    });

    it('should handle multiple lines', () => {
        const lrc = '[00:01.00]Line 1\n[00:02.00]Line 2';
        const result = parseLrc(lrc);
        expect(result).toHaveLength(2);
        expect(result[0].text).toBe('Line 1');
        expect(result[1].text).toBe('Line 2');
    });
});
