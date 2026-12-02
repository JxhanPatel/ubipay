import { memo, useState, useEffect, useRef } from 'react';
import { ChevronRight, CheckCircle2 } from 'lucide-react';
import { formatDisplayBalance } from '../../features/balance/balance';

const ASSET_ICON_URLS: Record<string, string> = {
  USDC: 'https://cryptologos.cc/logos/usdc-usdc-logo.png',
  EURC: 'https://cryptologos.cc/logos/eurc-eurc-logo.png',
  cirBTC: 'https://cryptologos.cc/logos/cirbtc-cirbtc-logo.png',
  CIRBTC: 'https://cryptologos.cc/logos/cirbtc-cirbtc-logo.png',
  tQDAY: 'https://cryptologos.cc/logos/qday-qday-logo.png',
  tUSD8: 'https://cryptologos.cc/logos/usd8-usd8-logo.png',
};

type AssetOption = {
  key: string;
  symbol: string;
  balance: string;
  decimals: number;
};

type AssetSelectorProps = {
  id: string;
  label: string;
  assets: AssetOption[];
  value: string;
  onChange: (key: string) => void;
};

const AssetSelector = memo(({ id, label, assets, value, onChange }: AssetSelectorProps) => {
  const [open, setOpen] = useState(false);
  const [focusedOptionKey, setFocusedOptionKey] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = assets.find((asset) => asset.key === value) ?? assets[0] ?? null;
  const listId = `${id}-listbox`;
  const optionId = (key: string) => `${id}-opt-${key}`;
  const orderedAssets = open ? assets : assets;

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  useEffect(() => {
    if (!open || !focusedOptionKey) return;
    const node = document.getElementById(optionId(focusedOptionKey));
    if (node) node.focus();
  }, [open, focusedOptionKey]);

  const getFocusableKeys = (): string[] => {
    if (!open) return [];
    return orderedAssets.map((asset) => asset.key);
  };

  const moveFocus = (direction: 1 | -1) => {
    const keys = getFocusableKeys();
    if (keys.length === 0) return;
    const currentIndex = focusedOptionKey ? keys.indexOf(focusedOptionKey) : Math.max(keys.indexOf(value), 0);
    let nextIndex = currentIndex + direction;
    if (nextIndex < 0) nextIndex = keys.length - 1;
    if (nextIndex >= keys.length) nextIndex = 0;
    setFocusedOptionKey(keys[nextIndex]);
  };

  const handleOptionKeyDown = (assetKey: string) => (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveFocus(1);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveFocus(-1);
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setFocusedOptionKey(assetKey);
      onChange(assetKey);
      setOpen(false);
      setFocusedOptionKey(null);
    }
  };

  const iconUrl = (symbol: string) =>
    ASSET_ICON_URLS[symbol] ?? `https://cryptologos.cc/logos/${symbol.toLowerCase()}-${symbol.toLowerCase()}-logo.png`;

  const isZero = (asset: AssetOption) => {
    const n = Number(asset.balance);
    return !Number.isFinite(n) || n <= 0;
  };

  return (
    <div ref={containerRef} className="relative" role="combobox" aria-expanded={open} aria-haspopup="listbox" aria-controls={open ? listId : undefined}>
      <label htmlFor={`${id}-trigger`} className="block text-sm text-[#A1A1AA] mb-1.5">
        {label}
      </label>
      <button
        id={`${id}-trigger`}
        type="button"
        aria-expanded={open}
        aria-label={`${label}: ${selected?.symbol ?? 'None'}`}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
          if (e.key === 'ArrowDown' && !open) {
            setOpen(true);
            setFocusedOptionKey(value);
          }
        }}
        className="group flex w-full items-center gap-3 rounded-xl border border-white/[0.06] bg-[#0B0C11] px-4 py-3 text-left transition-all duration-200 hover:border-[#C2885B]/30 hover:bg-[#16171C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2885B]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#08090D]"
      >
        {selected ? (
          <>
            <img
              src={iconUrl(selected.symbol)}
              alt=""
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 rounded-full"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
            />
            <div className="min-w-0 flex-1 text-left">
              <span className="block text-sm font-medium text-[#F5F3FF] truncate">{selected.symbol}</span>
              <span className={`block text-[11px] font-variant-numeric-tabular ${isZero(selected) ? 'text-[#555]' : 'text-[#71717A]'}`}>
                {formatDisplayBalance(selected.balance)} available
              </span>
            </div>
          </>
        ) : (
          <span className="text-sm text-[#71717A]">Select asset…</span>
        )}
        <ChevronRight className={`h-4 w-4 text-[#C2885B] opacity-70 transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
      </button>
      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label={`${label} options`}
          className="absolute z-50 mt-1 w-full max-h-[90vh] sm:max-h-72 overflow-y-auto overflow-x-hidden rounded-xl border border-white/[0.08] bg-[#0F1115] overscroll-contain p-1"
        >
          {assets.map((asset) => {
            const zero = isZero(asset);
            const active = asset.key === value;
            return (
              <button
                key={asset.key}
                id={optionId(asset.key)}
                type="button"
                role="option"
                tabIndex={focusedOptionKey === asset.key ? 0 : -1}
                aria-selected={active}
                aria-label={`${asset.symbol}, ${formatDisplayBalance(asset.balance)}`}
                onClick={() => { onChange(asset.key); setOpen(false); }}
                onKeyDown={handleOptionKeyDown(asset.key)}
                className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-fast ${active ? 'bg-[#C2885B]/10' : 'hover:bg-white/[0.04]'} ${zero ? 'opacity-60' : ''} focus-visible:outline-none`}
              >
                <img
                  src={iconUrl(asset.symbol)}
                  alt=""
                  width={32}
                  height={32}
                  className="h-8 w-8 shrink-0 rounded-full"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                />
                <div className="min-w-0 flex-1">
                  <span className={`block text-sm font-medium truncate ${zero ? 'text-[#71717A]' : 'text-[#F5F3FF]'}`}>{asset.symbol}</span>
                  <span className={`block text-[11px] font-variant-numeric-tabular ${zero ? 'text-[#555]' : 'text-[#71717A]'}`}>
                    {formatDisplayBalance(asset.balance)} available
                  </span>
                </div>
                {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C2885B]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});

export default AssetSelector;
