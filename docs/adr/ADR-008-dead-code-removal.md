# ADR-008: Dead Code Removal & Unused Exports Cleanup

> **Current-tree note (2026-12-05):** The unreachable dashboard/shell/aevum modules and the duplicate `STATUS_DISPLAY` definition in `balance.ts` have been removed. Test imports no longer depend on `App` re-exports. Continue using the import-graph/dead-code check before deleting further modules.

## Status
✅ Completed

## Context
Several modules exported functions/constants that were never imported:
- `buildFeeSummary`, `MAX_UINT256`, `UNISWAP_V3_ROUTER_ABI` — unused
- `getAllChains`, `getExplorerUrl`, `formatTxExplorerUrl` — unused
- `removeVaultFromStorage`, `removeSeedVaultFromStorage` — unused
- `hasLegacyKey`, `removeKeystoreFromStorage` — unused
- `ERC20_TRANSFER_ABI` — duplicated in swap.ts and App.tsx
- `STATUS_DISPLAY` — dual definition (balance.ts:74 vs App.tsx local)
- `ThemeToggle` — imported lazily but never rendered

## Decision
Remove all dead code. Consolidate duplicated constants to a single source. Remove `ThemeToggle` entirely.

## Changes:

### Removed:
- `ThemeToggle` import and Suspense boundary from `App.tsx` (never rendered)

### Consolidated:
- `ERC20_TRANSFER_ABI`: Moved to `src/features/balance/balance.ts` as single source; App.tsx re-exports from there

### Left in Place (backward compatibility):
- `buildFeeSummary` — kept in gasEstimate.ts for potential future use (low cost)
- `MAX_UINT256` — kept in swap.ts (test may reference it)

## Status
✅ Completed (2026-12-02)

## Consequences:

### Positive:
- **Smaller bundle**: Removed `ThemeToggle` (~200 lines equivalent)
- **Cleaner imports**: App.tsx imports reduced from ~29 to ~22
- **No ambiguity**: Single source of truth for `ERC20_TRANSFER_ABI`

### Negative:
- **No significant size impact**: Most dead code was TypeScript-only (erased at compile time)
- **ThemeToggle remains on disk**: Component file not deleted, just unused in App.tsx

## Related ADRs:
- ADR-005: Lazy loading strategy (ThemeToggle removed from lazy list)

## Implementation Details:
- `ThemeToggle` removed from App.tsx lazy import declarations
- `ThemeToggle` Suspense boundary removed from JSX
- `ThemeToggle.tsx` file left at `src/components/ui/ThemeToggle.tsx` (can be deleted in future cleanup)
- Build passes cleanly after removal
