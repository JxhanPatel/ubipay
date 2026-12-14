import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ContactsScreen } from './ContactsScreen';
import type { Contact } from './contacts';

const MAYA: Contact = {
  id: `0x${'9'.repeat(40)}`,
  label: 'Maya Chen',
  address: `0x${'9'.repeat(40)}`,
  lastUsedAt: Date.now(),
};

const UNNAMED: Contact = {
  id: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
  label: '',
  address: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
  lastUsedAt: Date.now() - 86_400_000,
};

const renderScreen = (overrides: Partial<React.ComponentProps<typeof ContactsScreen>> = {}) =>
  render(
    <ContactsScreen
      contacts={[]}
      transactions={[]}
      addContactInput=""
      addContactLabel=""
      addContactError={null}
      addContactStatus="idle"
      onChangeAddContactInput={vi.fn()}
      onChangeAddContactLabel={vi.fn()}
      onAddContact={vi.fn()}
      onSendTo={vi.fn()}
      onRemoveContact={vi.fn()}
      onEditContactLabel={vi.fn()}
      onClose={vi.fn()}
      {...overrides}
    />,
  );

describe('ContactsScreen empty state', () => {
  it('shows one primary CTA, no search field, and a scan action', () => {
    const onScanContact = vi.fn();
    renderScreen({ onScanContact });

    expect(screen.queryByPlaceholderText('Search by name or address')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add' })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Add a contact' })).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: /scan a qr code/i }));
    expect(onScanContact).toHaveBeenCalledTimes(1);
  });
});

describe('ContactsScreen detail', () => {
  it('opens detail from a row and Escape steps back to the list before closing', () => {
    const onClose = vi.fn();
    renderScreen({ contacts: [MAYA], onClose });

    expect(screen.getByRole('button', { name: /maya chen/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /maya chen/i }));

    expect(screen.getByRole('heading', { name: 'Maya Chen' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send' })).toBeTruthy();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('heading', { name: 'Maya Chen' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Contacts' })).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('prompts to name an unnamed contact and focuses the edit input', () => {
    renderScreen({ contacts: [UNNAMED] });

    fireEvent.click(screen.getByRole('button', { name: /unnamed contact/i }));
    expect(screen.getByText(/give this address a name/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Edit name' }));
    const input = screen.getByPlaceholderText('e.g. Barney Stinson');
    expect(document.activeElement).toBe(input);
  });

  it('offers undo after deleting a contact', () => {
    const onRemoveContact = vi.fn();
    const onRestoreContact = vi.fn();
    renderScreen({ contacts: [MAYA], onRemoveContact, onRestoreContact });

    fireEvent.click(screen.getByRole('button', { name: /maya chen/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete contact' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(onRemoveContact).toHaveBeenCalledWith(MAYA.address);
    expect(screen.getByText(/maya chen deleted/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onRestoreContact).toHaveBeenCalledWith(MAYA);
  });
});
