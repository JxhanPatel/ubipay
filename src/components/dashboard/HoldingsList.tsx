import { memo } from 'react';
import { formatUsd, getAssetUsdValue } from '../../features/balance/balance';
import type { AssetOption } from '../../features/app/assets';
import { TokenIcon } from '../ui/TokenIcon';

type HoldingsListProps = {
  visibleAssets: AssetOption[];
  onSelectAsset: (assetKey: string) => void;
};

export const HoldingsList = memo(function HoldingsList({
  visibleAssets,
  onSelectAsset,
}: HoldingsListProps) {
  return (
    <section className="px-2" aria-label="Holdings">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="ledger-label text-[color:var(--ink-2)]">Holdings</h2>
        <span className="text-small tabular-nums text-[color:var(--ink-3)]">{visibleAssets.length} assets</span>
      </div>
      {visibleAssets.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {visibleAssets.map((asset) => {
            const usdEstimate = getAssetUsdValue(asset.symbol, asset.balance);
            return (
              <li key={asset.key}>
                <button
                  type="button"
                  onClick={() => onSelectAsset(asset.key)}
                  aria-label={`${asset.symbol}, ${asset.balance} available${usdEstimate !== null ? `, worth ${formatUsd(usdEstimate)}` : ''}. View asset details.`}
                  className="focus-ring group flex min-h-[60px] w-full items-center justify-between gap-3 rounded-[var(--radius-card)] bg-[color:var(--surface)] px-3.5 py-3 text-left transition-colors hover:bg-[color:var(--raised)]"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <TokenIcon symbol={asset.symbol} size={36} className="h-9 w-9 shrink-0" />
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-semibold text-[color:var(--ink)]" translate="no">{asset.symbol}</span>
                      <span className="block tabular-nums text-small text-[color:var(--ink-2)]">{asset.balance} available</span>
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums text-[15px] font-semibold text-[color:var(--ink)]">
                    {usdEstimate !== null ? formatUsd(usdEstimate) : '—'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="py-4 text-small text-[color:var(--ink-2)]">No balances above zero yet.</p>
      )}
    </section>
  );
});

export default HoldingsList;
