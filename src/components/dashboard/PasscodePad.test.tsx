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

  it('accepts hardware digits after clicking a digit button', () => {
    const onComplete = vi.fn();
    render(<PasscodePad mode="unlock" onComplete={onComplete} />);

    fireEvent.click(screen.getByRole('button', { name: '1' }));
    for (const digit of ['2', '3', '4']) {
      fireEvent.keyDown(screen.getByRole('button', { name: digit }), { key: digit });
    }

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith('1234');
  });

  it('shakes on error while keeping the entered dots visible briefly', () => {
    const onComplete = vi.fn();
    const { rerender } = render(<PasscodePad mode="unlock" onComplete={onComplete} />);

    fireEvent.click(screen.getByRole('button', { name: '1' }));
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    rerender(<PasscodePad mode="unlock" onComplete={onComplete} error="Incorrect PIN. Try again." />);

    expect(screen.getByText('Incorrect PIN. Try again.')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'PIN entry' }).className).toContain('pin-shake');
  });

  it('disables entry during lockout and shows the countdown', () => {
    const onComplete = vi.fn();
    render(
      <PasscodePad
        mode="unlock"
        onComplete={onComplete}
        lockoutUntil={Date.now() + 30_000}
      />,
    );

    expect(screen.getByText(/Too many incorrect attempts/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '1' }));
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('shows wallet-setup busy copy in create mode, not Unlocking', () => {
    render(<PasscodePad mode="create" onComplete={vi.fn()} isBusy />);
    expect(screen.getByText('Setting up your wallet…')).toBeInTheDocument();
    expect(screen.queryByText('Unlocking…')).not.toBeInTheDocument();
  });

  it('supports 6-digit PINs via the length selector', () => {
    const onComplete = vi.fn();
    render(<PasscodePad mode="create" onComplete={onComplete} />);

    fireEvent.click(screen.getByRole('button', { name: '6 digits' }));
    expect(screen.getByText('0 of 6 digits entered')).toBeInTheDocument();
    for (const digit of ['9', '0', '5', '4', '1', '7']) {
      fireEvent.click(screen.getByRole('button', { name: digit }));
    }
    expect(onComplete).toHaveBeenCalledWith('905417');
  });

  it('offers Forgot PIN in unlock mode', () => {
    const onForgotPin = vi.fn();
    render(<PasscodePad mode="unlock" onComplete={vi.fn()} onForgotPin={onForgotPin} />);

    fireEvent.click(screen.getByRole('button', { name: 'Forgot PIN?' }));
    expect(onForgotPin).toHaveBeenCalledTimes(1);
  });
});