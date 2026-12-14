import { memo, useState } from 'react';
import { ASSET_ICON_URLS } from '../../features/app/assets';

type TokenIconProps = {
  symbol: string;
  size?: number;
  className?: string;
};

/** Local-first token icon with a deterministic, React-owned fallback. */
export const TokenIcon = memo(function TokenIcon({
  symbol,
  size = 32,
  className = '',
}: TokenIconProps) {
  const [failed, setFailed] = useState(false);
  const src = ASSET_ICON_URLS[symbol];
  const dimension = { width: size, height: size };

  if (!src || failed) {
    return (
      <span
        aria-hidden="true"
        style={dimension}
        className={`flex shrink-0 items-center justify-center rounded-full border border-[color:var(--accent)]/20 bg-[color:var(--accent)]/[0.06] text-[11px] font-semibold text-[color:var(--accent)] ${className}`}
      >
        {symbol.slice(0, 2).toUpperCase()}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      style={dimension}
      className={`shrink-0 rounded-full object-cover ${className}`}
    />
  );
});

export default TokenIcon;