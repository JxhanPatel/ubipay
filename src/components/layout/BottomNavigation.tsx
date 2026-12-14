import { memo } from 'react';
import { ScanLine, Settings, Users } from 'lucide-react';

type BottomNavigationProps = {
  showContacts: boolean;
  setShowContacts: (value: boolean) => void;
  showScanner: boolean;
  setShowScanner: (value: boolean) => void;
  showSettings: boolean;
  setShowSettings: (value: boolean) => void;
};

export const BottomNavigation = memo(function BottomNavigation({
  showContacts,
  setShowContacts,
  showScanner,
  setShowScanner,
  showSettings,
  setShowSettings,
}: BottomNavigationProps) {
  const itemClass = (active: boolean) =>
    `focus-ring group flex min-h-11 min-w-11 flex-col items-center justify-center gap-1 rounded-[var(--radius-control)] px-3 py-1.5 transition-colors hover:bg-white/[0.04] ${active ? 'text-[color:var(--ink)]' : 'text-[color:var(--ink-2)] hover:text-[color:var(--ink)]'}`;
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-white/5 bg-[color:var(--ground)]/95"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="relative mx-auto flex h-[76px] max-w-md items-center justify-around lg:max-w-6xl">
        <button
          type="button"
          onClick={() => setShowContacts(!showContacts)}
          className={itemClass(showContacts)}
          aria-label="Contacts"
          aria-pressed={showContacts}
          aria-expanded={showContacts}
        >
          <Users className="h-5 w-5" aria-hidden="true" />
          <span className="text-[11px] font-medium leading-none">Contacts</span>
        </button>

        <button
          type="button"
          onClick={() => setShowScanner(true)}
          className="focus-ring group flex min-h-11 flex-col items-center justify-center gap-1 px-3 py-1"
          aria-label="Scan QR code"
          aria-haspopup="dialog"
          aria-pressed={showScanner}
        >
          <span className="press-effect flex h-11 w-11 items-center justify-center rounded-full bg-[color:var(--accent)] transition-colors group-hover:bg-[color:var(--accent-hover)]">
            <ScanLine className="h-6 w-6 text-[color:var(--accent-ink)]" strokeWidth={2} aria-hidden="true" />
          </span>
          <span className="text-[11px] font-medium leading-none text-[color:var(--ink-2)]">Scan</span>
        </button>

        <button
          type="button"
          onClick={() => setShowSettings(!showSettings)}
          className={itemClass(showSettings)}
          aria-label="Settings"
          aria-pressed={showSettings}
          aria-expanded={showSettings}
        >
          <Settings className="h-5 w-5" aria-hidden="true" />
          <span className="text-[11px] font-medium leading-none">Settings</span>
        </button>
      </div>
    </nav>
  );
});
