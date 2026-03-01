import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from './UIComponents';
import { describe, it, expect, vi } from 'vitest';
import React from 'react';

describe('Button Component', () => {
    it('renders with children', () => {
        render(<Button onClick={() => { }}>Test Button</Button>);
        expect(screen.getByText('Test Button')).toBeInTheDocument();
    });

    it('handles click events', () => {
        const handleClick = vi.fn();
        render(<Button onClick={handleClick}>Click Me</Button>);
        fireEvent.click(screen.getByText('Click Me'));
        expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it('is disabled when the disabled prop is true', () => {
        render(<Button onClick={() => { }} disabled={true}>Disabled</Button>);
        expect(screen.getByText('Disabled')).toBeDisabled();
    });

    it('applies the correct variant class', () => {
        const { container } = render(<Button onClick={() => { }} variant="danger">Danger</Button>);
        // Check for specific variant styles (e.g., bg-red-900/40)
        expect(container.firstChild).toHaveClass('bg-red-900/40');
    });
});
