import { Send, QrCode, ArrowUpRight, ArrowLeftRight, Users, ScanLine, Settings, Clock } from 'lucide-react';

type QuickActionsProps = {
  onSend: () => void;
  onReceive: () => void;
  onRequest: () => void;
  onSwap: () => void;
  onContacts: () => void;
  onScanner: () => void;
  onSettings: () => void;
  onHistory: () => void;
};

export const QuickActions = ({
  onSend,
  onReceive,
  onRequest,
  onSwap,
  onContacts,
  onScanner,
  onSettings,
  onHistory,
}: QuickActionsProps) => {
  return (
    <nav aria-label="Wallet actions" className="px-2">
      <div className="grid grid-cols-4 gap-3 sm:flex sm:items-center sm:justify-center sm:gap-2.5">
        {[
          { label: 'Send', icon: Send, action: onSend, primary: true },
          { label: 'Receive', icon: QrCode, action: onReceive, primary: false },
          { label: 'Request', icon: ArrowUpRight, action: onRequest, primary: false },
          { label: 'Swap', icon: ArrowLeftRight, action: onSwap, primary: false },
          { label: 'Contacts', icon: Users, action: onContacts, primary: false },
          { label: 'Scan', icon: ScanLine, action: onScanner, primary: false },
          { label: 'Settings', icon: Settings, action: onSettings, primary: false },
          { label: 'History', icon: Clock, action: onHistory, primary: false },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={item.action}
            className="press-effect transition-all rounded-xl py-3 px-4 flex items-center justify-center gap-2 text-sm font-medium text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2885B]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#08090D] ${
              item.primary
                ? 'bg-[#C2885B] border-[#C2885B]'
                : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.06]'
            }"
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </button>
        ))}
      </div>
    </nav>
  );
};

export default QuickActions;