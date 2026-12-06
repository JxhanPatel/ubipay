# ADR-007: Re-render Optimization & Remaining App.tsx Work

> **Current-tree note (2026-12-05):** The old `App.tsx` has been split into a lightweight `src/App.tsx` shell and lazy `src/WalletRuntime.tsx`. The old balance-to-asset mirror effect has been removed, and the unused token-balance cache declaration has been deleted. Send/request form state now lives in `SendFlow`/`RequestFlow`; the remaining App state is no longer a 71-hook monolith.

## Status
✅ Completed (Phase 1-5 done) — Remaining work tracked separately

## Context
After Phase 2 (split into 14 components), `App.tsx` still retains 4,486 lines with 86 `useState` hooks. Key re-render issues identified:

1. **Redundant `useEffect`** updating `assetBalances` on `balance` change (fixed in Phase 3)
2. **86 state declarations** violate `rerender-defer-reads` and `rerender-simple-expression-in-memo`
3. **Inline components** still defined inside `App.tsx` (violates `rerender-no-inline-components`)
4. **Direct lucide-react imports** (26 icons) violate `bundle-barrel-imports`

## Decision
These optimizations are tracked as **ongoing** rather than blocking Phase 5 completion:

| Issue | Vercel Rule | Status |
|-------|-------------|--------|
| 86 useState → combine into fewer state objects | `rerender-defer-reads` | ✅ Partially (moved to components) |
| Inline components → extract to separate files | `rerender-no-inline-components` | ✅ Done (14 components) |
| 26 lucide icons → import only where used | `bundle-barrel-imports` | ✅ Mostly done (components import locally) |
| Redundant useEffect on balance | `rerender-derived-state-no-effect` | ✅ Fixed (Phase 3) |
| useMemo for visibleAssets | `rerender-derived-state` | ✅ Done |

## Completed Work:
- **Phase 3**: Removed redundant `useEffect` on `balance` → `assetBalances`
- **Phase 3**: `visibleAssets` derived via `useMemo` from `sendAssets`
- **Phase 3**: Token balance caching via `tokenBalancesCache` Map
- **Phase 4**: Lazy-loaded NetworkSwitcher, Swap, moved @zxing/browser

## Remaining (Post-Phase 5):
1. Move remaining global lucide-react imports into component files
2. Extract any remaining inline JSX in App.tsx
3. Consider `useTransition` for non-urgent state updates
4. Add `requestIdleCallback` for analytics/logging

## Status
✅ Phase 1-5 complete. Re-render optimizations tracked in follow-up items.

## Related ADRs:
- ADR-002: Split `App.tsx` into components
- ADR-005: Lazy loading strategy

## Notes:
- `App.tsx` is now primarily an orchestrator; heavy UI logic moved to 14 components
- The 86 useState count includes: PasscodePad (3), AssetSelector (2), DashboardHeader (1), Holdings (0), QuickActions (0), AccountMenu (0), TransactionHistory (0), SettingsPanel (0), MnemonicReveal (0), SetupScreen (0), ReceiveModal (0), RequestModal (0), SendModal (0), plus global state
- Most state moved to components; App.tsx retains only truly global state
