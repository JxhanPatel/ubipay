import { memo } from 'react';

type ActivitySkeletonProps = {
  rows?: number;
  compact?: boolean;
  label?: string;
};

/**
 * Shared placeholder rows for transaction/activity lists. Keeps the loading
 * state visually consistent between the dashboard widget and the modals.
 */
export const ActivitySkeleton = memo(function ActivitySkeleton({
  rows = 3,
  compact = false,
  label = 'Loading activity',
}: ActivitySkeletonProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={compact ? 'space-y-1.5' : 'space-y-0.5'}
    >
      <span className="sr-only">{label}…</span>
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className={`flex items-center gap-3 ${compact ? 'px-3 py-2.5' : 'py-4'}`}
        >
          <div
            className={`shrink-0 animate-pulse rounded-full bg-[color:var(--raised)] ${
              compact ? 'h-8 w-8' : 'h-10 w-10'
            }`}
          />
          <div className="min-w-0 flex-1 space-y-2">
            <div
              className={`animate-pulse rounded bg-[color:var(--raised)] ${
                compact ? 'h-3 w-24' : 'h-4 w-28'
              }`}
            />
            <div
              className={`animate-pulse rounded bg-[color:var(--raised)] ${
                compact ? 'h-2.5 w-36' : 'h-3 w-40'
              }`}
            />
          </div>
          <div className="flex shrink-0 flex-col items-end space-y-2">
            <div
              className={`animate-pulse rounded bg-[color:var(--raised)] ${
                compact ? 'h-3 w-14' : 'h-4 w-16'
              }`}
            />
            <div
              className={`animate-pulse rounded bg-[color:var(--raised)] ${
                compact ? 'h-2.5 w-10' : 'h-3 w-12'
              }`}
            />
          </div>
        </div>
      ))}
    </div>
  );
});

export default ActivitySkeleton;
