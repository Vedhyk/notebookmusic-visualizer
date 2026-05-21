import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PlaylistView } from './PlaylistView';
import type { Track } from '../types';

const makeTrack = (overrides: Partial<Track> = {}): Track => ({
    id: 'track-1',
    file: new File(['audio'], 'song.wav', { type: 'audio/wav' }),
    name: 'song',
    duration: 180,
    ...overrides,
});

const renderPlaylist = (overrides: Partial<React.ComponentProps<typeof PlaylistView>> = {}) => {
    const props: React.ComponentProps<typeof PlaylistView> = {
        tracks: [makeTrack()],
        currentIndex: 0,
        onPlayTrack: vi.fn(),
        onRemoveTrack: vi.fn(),
        onReorderPlaylist: vi.fn(),
        onAttachLyrics: vi.fn(),
        onRenameTrack: vi.fn(),
        ...overrides,
    };

    render(<PlaylistView {...props} />);
    return props;
};

describe('PlaylistView remaster activation', () => {
    it('shows a bottom one-click remaster action for the active analyzed track', () => {
        const onActivateRemaster = vi.fn();
        renderPlaylist({
            tracks: [
                makeTrack({
                    id: 'track-42',
                    analysisStatus: 'completed',
                    analysis: {
                        remasterStrategy: {},
                        visualizerMetadata: {},
                    } as any,
                }),
            ],
            onActivateRemaster,
        });

        const button = screen.getByRole('button', { name: /activate remaster/i });
        expect(button).toBeEnabled();

        fireEvent.click(button);

        expect(onActivateRemaster).toHaveBeenCalledWith(0);
    });

    it('keeps the remaster action disabled while the active track is still being analyzed', () => {
        const onActivateRemaster = vi.fn();
        renderPlaylist({
            tracks: [makeTrack({ analysisStatus: 'pending' })],
            onActivateRemaster,
        });

        const button = screen.getByRole('button', { name: /^analyzing remaster$/i });
        expect(button).toBeDisabled();

        fireEvent.click(button);

        expect(onActivateRemaster).not.toHaveBeenCalled();
    });
});

describe('PlaylistView remaster release action', () => {
    it('shows a per-track remaster icon for analyzed songs and releases that song', () => {
        const onReleaseRemaster = vi.fn();
        renderPlaylist({
            tracks: [
                makeTrack({
                    id: 'track-42',
                    name: 'midnight.wav',
                    analysisStatus: 'completed',
                    analysis: {
                        remasterStrategy: {},
                        visualizerMetadata: {},
                    } as any,
                }),
            ],
            onReleaseRemaster,
        });

        const button = screen.getByRole('button', { name: /release remaster for midnight/i });
        expect(button).toBeEnabled();

        fireEvent.click(button);

        expect(onReleaseRemaster).toHaveBeenCalledWith(0);
    });

    it('keeps the per-track remaster icon disabled while analysis is pending', () => {
        const onReleaseRemaster = vi.fn();
        renderPlaylist({
            tracks: [makeTrack({ name: 'pending.wav', analysisStatus: 'pending' })],
            onReleaseRemaster,
        });

        const button = screen.getByRole('button', { name: /analyzing remaster for pending/i });
        expect(button).toBeDisabled();

        fireEvent.click(button);

        expect(onReleaseRemaster).not.toHaveBeenCalled();
    });

    it('shows rendering state for the track currently being remastered', () => {
        const onReleaseRemaster = vi.fn();
        renderPlaylist({
            tracks: [
                makeTrack({
                    id: 'rendering-track',
                    name: 'rendering.wav',
                    analysisStatus: 'completed',
                    analysis: {
                        remasterStrategy: {},
                        visualizerMetadata: {},
                    } as any,
                }),
            ],
            onReleaseRemaster,
            processingRemasterTrackId: 'rendering-track',
        });

        const button = screen.getByRole('button', { name: /rendering remaster for rendering/i });
        expect(button).toBeDisabled();
    });
});
