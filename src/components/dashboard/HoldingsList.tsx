import { memo } from 'react';
import { formatDisplayBalance, getAssetUsdValue } from '../../features/balance/balance';
import { ASSET_ICON_URLS, type AssetOption } from '../../features/app/assets';

type HoldingsListProps = {
  visibleAssets: AssetOption[];
  onSelectAsset: (assetKey: string) => void;
};

export const HoldingsList = memo(function HoldingsList({
  visibleAssets,
  onSelectAsset,
}: HoldingsListProps) {
  return (
    <section className="px-2">
      <div className="flex items-baseline justify-between mb-3">
        <p className="ledger-label text-[#8A8187]">Holdings</p>
        <span className="text-small text-[#5C565A]">{visibleAssets.length} assets</span>
      </div>
      {visibleAssets.length > 0 ? (
        <div className="-mx-2">
          {visibleAssets.map((asset) => {
            const usdEstimate = getAssetUsdValue(asset.symbol, asset.balance);
            return (
              <button
                key={asset.key}
                type="button"
                onClick={() => onSelectAsset(asset.key)}
                className="group flex w-full items-center justify-between gap-3 py-3.5 text-left transition-fast hover:bg-[#131217] hover:rounded-lg -mx-2 px-2 rounded-lg"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={
                      ASSET_ICON_URLS[asset.symbol] ??
                      `https://cryptologos.cc/logos/${asset.symbol.toLowerCase()}-${asset.symbol.toLowerCase()}-logo.png`
                    }
                    alt={`${asset.symbol} icon`}
                    width={36}
                    height={36}
                    className="h-9 w-9 shrink-0 rounded-full"
                    onError={(event) => {
                      event.currentTarget.style.display = 'none';
                      const fallback = document.createElement('div');
                      fallback.className =
                        'flex h-9 w-9 items-center justify-center rounded-full border border-[#C2885B]/20 bg-[#C2885B]/[0.06] text-[11px] font-semibold text-[#C2885B]';
                      fallback.textContent = asset.symbol.slice(0, 2).toUpperCase();
                      event.currentTarget.parentElement?.appendChild(fallback);
                    }}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold text-[#F5F3FF]">{asset.symbol}</p>
                    <p className="tabular-nums text-small text-[#71717A]">{asset.balance} available</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <p className="tabular-nums text-[15px] font-semibold text-[#F5F3FF]">
                    ${formatDisplayBalance(usdEstimate ?? 0)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="py-4 text-small text-[#71717A]">No balances above zero yet.</p>
      )}
    </section>
  );
});

export default HoldingsList;
