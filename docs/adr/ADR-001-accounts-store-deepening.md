# ADR-001: Deepen `accounts.ts` → `AccountStore` Module

## Status
✅ Completed

## Context
The `src/features/accounts/accounts.ts` file contained both business logic (account derivation, session seed management) and storage implementation (localStorage read/write). This created a violation of the single responsibility principle and made testing difficult.

## Decision
Extract all storage operations into a dedicated `AccountStore` module that handles only storage operations. The `accounts.ts` file will import storage helpers from `AccountStore` and re-export them unchanged, preserving backward compatibility.

## Status
✅ Completed (2026-12-01)

## Consequences

### Positive:
- **Single Responsibility Principle**: `AccountStore` now has a single responsibility (storage operations only)
- **Testability**: `AccountStore` is now a pure module that can be tested without business logic
- **Backward Compatibility**: Existing imports to `./features/accounts/accounts` continue to work unchanged
- **Testability Improvement**: 19 regression tests now cover all account storage operations

### Negative:
- **Temporary**: Increased import chain length for some files (`accounts.ts` → `AccountStore`)
- **Build Impact**: Minor (only affected files that import from `accounts.ts`)

## Related ADRs:
- ADR-002: Split `App.tsx` into components
- ADR-003: Merge balance/gas pipeline into one module

## Implementation Details:
- Created `src/features/accounts/AccountStore.ts` with storage-only functions
- `accounts.ts` now imports `getStoredAccountsMeta`, `saveAccountsMeta`, etc. from `AccountStore`
- Module-level `sessionSeedMnemonic` remains in `accounts.ts` (not in `AccountStore`)
- `AccountStore` exports types (`AccountMeta`, `AccountSource`) and constants (`ACCOUNTS_META_KEY`, `ACTIVE_ACCOUNT_KEY`)
- All storage operations use `localStorage` with proper error handling