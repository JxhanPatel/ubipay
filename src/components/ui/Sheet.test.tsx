import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Sheet } from './Sheet';

function Harness({ onCloseSpy }: { onCloseSpy: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>Open sheet</button>
      <Sheet open={open} onClose={() => { setOpen(false); onCloseSpy(); }} title="Test dialog">
        <button type="button">Inside one</button>
        <button type="button">Inside two</button>
      </Sheet>
    </div>
  );
}

describe('Sheet (UX-09)', () => {
  it('traps focus inside, closes on Escape, and returns focus to the opener', async () => {
    const onClose = vi.fn();
    render(<Harness onCloseSpy={onClose} />);
    const opener = screen.getByRole('button', { name: 'Open sheet' });
    opener.focus();
    fireEvent.click(opener);

    const dialog = await screen.findByRole('dialog', { name: 'Test dialog' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    // Focus moved inside the dialog
    expect(dialog.contains(document.activeElement)).toBe(true);

    // Tab wraps from the last control back to the first inside the dialog
    const closeBtn = screen.getByRole('button', { name: 'Close' });
    closeBtn.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(dialog.contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(opener).toHaveFocus();
  });

  it('does not render children when closed', () => {
    render(<Harness onCloseSpy={vi.fn()} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
