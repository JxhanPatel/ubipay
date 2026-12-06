import { memo } from 'react';
import { Users, ScanLine, Settings } from 'lucide-react';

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
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-10 pt-2 bg-[#08090D]/95">
      <div className="relative mx-auto flex h-[72px] max-w-md items-center justify-around">
        {/* Left: Contacts */}
        <button
          onClick={() => setShowContacts(!showContacts)}
          className="group flex h-11 w-11 items-center justify-center rounded-full transition-fast hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2885B]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#08090D]"
          aria-label="Contacts"
          aria-pressed={showContacts}
        >
          <Users className={`h-5 w-5 transition-fast group-hover:text-[#A1A1AA] ${showContacts ? 'text-[#F2F0EC]' : 'text-[#71717A]'}`} />
        </button>

        {/* Center: Scan — primary action, filled copper accent for distinction */}
        <button
          onClick={() => setShowScanner(true)}
          className="group flex h-14 w-14 items-center justify-center rounded-full bg-[#C2885B] shadow-none transition-fast hover:bg-[#C27750] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2885B]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#08090D] press-effect"
          aria-label="Scan QR code"
        >
          <ScanLine className="h-6 w-6 text-white transition-fast" strokeWidth={2} />
        </button>

        {/* Right: Settings */}
        <button
          onClick={() => setShowSettings(!showSettings)}
          className="group flex h-11 w-11 items-center justify-center rounded-full transition-fast hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2885B]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#08090D]"
          aria-label="Settings"
          aria-pressed={showSettings}
        >
          <Settings className={`h-5 w-5 transition-fast group-hover:text-[#A1A1AA] ${showSettings ? 'text-[#F2F0EC]' : 'text-[#71717A]'}`} />
        </button>
      </div>
    </nav>
  );
});