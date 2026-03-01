import { renderHook, act } from '@testing-library/react';
import { expect, it, describe, vi } from 'vitest';
import { useAudioPlayer } from './useAudioPlayer';

describe('useAudioPlayer', () => {
    it('should initialize with default values', () => {
        const { result } = renderHook(() => useAudioPlayer());
        expect(result.current.isPlaying).toBe(false);
        expect(result.current.currentTime).toBe(0);
        expect(result.current.duration).toBe(0);
        expect(result.current.audioBuffer).toBe(null);
    });

    it('should load an audio file', async () => {
        const { result } = renderHook(() => useAudioPlayer());
        const file = new File([''], 'test.mp3', { type: 'audio/mp3' });

        await act(async () => {
            await result.current.loadAudioFile(file);
        });

        expect(result.current.duration).toBe(100);
        expect(result.current.audioBuffer).not.toBe(null);
    });

    it('should toggle play/pause', async () => {
        const { result } = renderHook(() => useAudioPlayer());
        const file = new File([''], 'test.mp3', { type: 'audio/mp3' });

        await act(async () => {
            await result.current.loadAudioFile(file);
        });

        act(() => {
            result.current.togglePlay();
        });
        expect(result.current.isPlaying).toBe(true);

        act(() => {
            result.current.togglePlay();
        });
        expect(result.current.isPlaying).toBe(false);
    });

    it('should handle seeking', async () => {
        const { result } = renderHook(() => useAudioPlayer());
        const file = new File([''], 'test.mp3', { type: 'audio/mp3' });

        await act(async () => {
            await result.current.loadAudioFile(file);
        });

        act(() => {
            result.current.seek(50);
        });
        expect(result.current.currentTime).toBe(50);
    });

    it('should start and stop mic', async () => {
        const { result } = renderHook(() => useAudioPlayer());

        await act(async () => {
            await result.current.startMic();
        });
        expect(result.current.usingMic).toBe(true);
        expect(result.current.isPlaying).toBe(true);

        act(() => {
            result.current.stopMic();
        });
        expect(result.current.usingMic).toBe(false);
        expect(result.current.isPlaying).toBe(false);
    });

    it('should handle precise time retrieval', async () => {
        const { result } = renderHook(() => useAudioPlayer());
        const file = new File([''], 'test.mp3', { type: 'audio/mp3' });

        await act(async () => {
            await result.current.loadAudioFile(file);
        });

        act(() => {
            result.current.seek(25);
        });

        expect(result.current.getPreciseTime()).toBe(25);
    });
});
