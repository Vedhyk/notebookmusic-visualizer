import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { DEFAULT_STATE } from '../../constants';
import { EffectsTab } from './EffectsTab';

describe('EffectsTab Neon Orbit controls', () => {
    it('shows length and width controls for both orbit rings', () => {
        render(<EffectsTab settings={DEFAULT_STATE} updateSetting={vi.fn()} />);

        expect(screen.getByText('Ring 1 Length')).toBeInTheDocument();
        expect(screen.getByText('Ring 1 Width')).toBeInTheDocument();
        expect(screen.getByText('Ring 2 Length')).toBeInTheDocument();
        expect(screen.getByText('Ring 2 Width')).toBeInTheDocument();
    });
});
