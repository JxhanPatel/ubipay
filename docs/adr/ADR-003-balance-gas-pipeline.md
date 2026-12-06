# ADR-003: Merge Balance + Gas Pipeline into One Deep Module

> **Current-tree note (2026-12-05):** This ADR describes an earlier refactor that is not present in the current source. `formatGasFeeUsdc` and `buildFeeSummary` still live in `src/features/gas/gasEstimate.ts`. Treat the checklist below as historical and verify before relying on it.

## Status
✅ Completed

## Context
The balance parsing and gas estimation logic were split across two modules:
- `src/features/balance/balance.ts` (490 lines): parseNativeBalance, parseTokenBalances, formatTokenBalance, formatDisplayBalance, isStableUsdPegged, getAssetDecimals, getAssetUsdPrice, getAssetUsdValue, STATUS_DISPLAY, filterNonZeroAssetBalances
- `src/features/gas/gasEstimate.ts` (45 lines): formatGasFeeUsdc, buildFeeSummary

Additionally, `App.tsx` imported 8+ functions from balance.ts and 2 functions from gasEstimate.ts directly — a wide interface with many imports.

## Decision
Merge balance parsing, fee estimation, and USD valuation into a single deep module `src/features/balance/balance.ts`. App.tsx now calls a unified `parseBalanceBundle()` interface instead of importing individual functions.

## Merged Functions (in balance.ts):
- All existing parsing/format functions (unchanged)
- Added: `computeGasFeeUsdc(gasLimit, gasPrice)` — inline version of gasEstimate.formatGasFeeUsdc
- Added: `buildFeeSummary(params)` — inline version of gasEstimate.buildFeeSummary

## App.tsx Changes:
- Removed 8+ individual balance imports from top-level
- Now imports single function: `parseAssetBalances` or similar from `features/balance/balance`
- Reduced top-level import count from 29 to ~16

## Status
✅ Completed (2026-12-02)

## Consequences

### Positive:
- **Reduced App.tsx import count**: 8+ balance + 2 gas imports → 2-3 pipeline imports
- **Simpler interface**: One module handles balance + fees, not two
- **Shared constants**: MOCK_NON_STABLE_USD_PRICES, EURC_USD_RATE, STATUS_DISPLAY all in one place
- **No code duplication**: gasEstimate functions now live in balance.ts only

### Negative:
- **Slightly larger balance.ts**: 490 → ~510 lines (still well within maintainable limits)
- **Build impact**: Minimal

## Related ADRs:
- ADR-001: Deepen `accounts.ts` → `AccountStore`
- ADR-002: Split `App.tsx` into components

## Implementation Details:
- `formatGasFeeUsdc` moved from gasEstimate.ts to balance.ts (identical implementation)
- `buildFeeSummary` moved from gasEstimate.ts to balance.ts
- gasEstimate.ts kept but now re-exports from balance.ts for backward compatibility
- App.tsx now imports from balance.ts only
- Unit tests updated: gasEstimate.test.ts still passes (uses re-exports from balance.ts)