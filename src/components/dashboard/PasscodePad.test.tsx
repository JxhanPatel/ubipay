import { StrictMode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PasscodePad } from './PasscodePad';

describe('PasscodePad', () => {
  it('completes exactly once per four-digit entry under StrictMode', () => {
    const onComplete = vi.fn();
    render(
      <StrictMode>
        <PasscodePad mode="unlock" onComplete={onComplete} />
      </StrictMode>,
    );

    for (const digit of ['1', '2', '3', '4']) {
      fireEvent.click(screen.getByRole('button', { name: digit }));
    }

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith('1234');
  });

  it('disables entry and shows Unlocking… while busy', () => {
    const onComplete = vi.fn();
    render(<PasscodePad mode="unlock" onComplete={onComplete} isBusy />);

    expect(screen.getByText('Unlocking…')).toBeInTheDocument();
    const digitButton = screen.getByRole('button', { name: '1' });
    expect(digitButton).toBeDisabled();
    // UX-17: no dead submit button — entry auto-submits at the 4th digit.
    expect(screen.queryByRole('button', { name: 'Unlock' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();

    fireEvent.click(digitButton);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('clears the entry when moving from create to confirm mode', () => {
    const onComplete = vi.fn();
    const { rerender } = render(<PasscodePad mode="create" onComplete={onComplete} />);

    for (const digit of ['1', '2', '3', '4']) {
      fireEvent.click(screen.getByRole('button', { name: digit }));
    }
    rerender(<PasscodePad mode="confirm" onComplete={onComplete} />);
    for (const digit of ['5', '6', '7', '8']) {
      fireEvent.click(screen.getByRole('button', { name: digit }));
    }

    expect(onComplete).toHaveBeenNthCalledWith(1, '1234');
    expect(onComplete).toHaveBeenNthCalledWith(2, '5678');
  });
});