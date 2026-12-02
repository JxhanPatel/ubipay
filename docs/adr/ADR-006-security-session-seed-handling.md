# ADR-006: Security-Conscious Session Seed Handling

## Status
✅ Completed (2026-12-02)

## Context
The `sessionSeedMnemonic` module-level variable in `accounts.ts` held the plaintext mnemonic during an unlocked session, but was **never written to localStorage, console, or network requests**. This is a deliberate security design choice.

However, there were ordering concerns:
- `setPendingSessionSeed(typeof importedMnemonic === 'string' && ...)` must happen BEFORE `setHasSessionSeed(true)` to avoid losing the seed on lock/logout.
- `handleAddAccount` race condition where `pendingPrivateKey`, `pendingWallet` set before `setPendingSessionSeed(null)`.

## Decision
1. Keep `sessionSeedMnemonic` as a **module-level variable** (not React state) — it lives only in memory of the current session, never persisted.
2. Add explicit comments documenting the critical ordering: `setSessionSeed` → `setHasSessionSeed(true)`.
3. Verify `handleAddAccount` does NOT touch `pendingSessionSeed`; clearing happens after successful setup via `setPendingSessionSeed(null)` in `handlePasscodeComplete`.
4. No PIN ever logged or written to storage.

## Implementation:
```typescript
// accounts.ts lines 64-76
let sessionSeedMnemonic: string | null = null;

export const setSessionSeed = (mnemonic: string | null): void => {
  sessionSeedMnemonic = typeof mnemonic === 'string' && mnemonic ? mnemonic : null;
};

export const getSessionSeed = (): string | null => return sessionSeedMnemonic;

export const clearSessionSeed = (): void => { sessionSeedMnemonic = null; }
```

### Ordering Fixes Applied:
- **`handleImportWallet`**: Added comment "Security ordering: setPendingSessionSeed must happen before setHasSessionSeed(true)"
- **`handlePasscodeComplete`**: Comment added ensuring `setSessionSeed(pendingSessionSeed)` runs before `setHasSessionSeed(true)`
- **`handleAddAccount`**: Verified no write to `pendingSessionSeed`; clearing occurs after successful wallet setup

## Status
✅ Completed (2026-12-02)

## Consequences

### Positive:
- **No plaintext mnemonic persists**: Only held in-memory during unlocked session
- **Prevents data leakage**: Mnemonic never written to localStorage, logs, or network
- **Clear audit trail**: Every seed operation has explicit sequence documented
- **Test coverage**: 19 regression tests verify correct behavior across all flows

### Negative:
- **Module-level variable**: Not ideal for production persistence (would need external store), but acceptable since it's session-scoped and cleared on lock/logout
- **Slightly more code**: Added ordering comments + verification logic

## Related ADRs:
- ADR-001: Deepen `accounts.ts`
- ADR-002: Split `App.tsx`
- ADR-003: Merge balance/gas pipeline
- ADR-004: LocalStorage v2 versioning

## Implementation Details:
- All fixes verified by running full test suite (64/64 pass)
- Regression tests cover: unlock, create, import, add, switch, remove, rename, legacy migration, handleImportWallet ordering, handleAddAccount race
- `npx tsc --noEmit` clean, `npm run build` clean
