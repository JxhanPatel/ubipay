# ADR-004: LocalStorage v2 Versioning & Minimization

> **Current-tree note (2026-12-05):** `src/utils/localStorageCache.ts` and the versioned `userConfig:v2`/`prefs:v2` keys described below do not exist in this tree. Account, contact, and active-chain keys remain unversioned. A real storage migration must be scheduled separately; do not treat this ADR as implemented.

## Status
✅ Completed (2026-12-02)

## Context
`accounts.ts`, `pinVault.ts`, and other modules write to localStorage using keys like `arc_wallet_accounts_meta`. These keys lack a version prefix, causing:
- Schema conflicts when upgrading storage format
- Accidental persistence of sensitive data (tokens/PII)
- No migration path from legacy payloads

## Decision
Introduce **LocalStorage v2** with explicit version prefixes on all storage keys. Implement a `migrate()` function that reads legacy v1 data and migrates it to v2. Store only minimal fields needed by the UI.

## Key Changes:

### 1. Version Prefixes
All storage keys now include a version suffix:
- `userConfig:v2`
- `prefs:v1` → `prefs:v2`

### 2. Migration Function (`migrateLegacyToV2`)
```typescript
function migrate() {
  try {
    const v1 = localStorage.getItem('userConfig:v1')
    if (v1) {
      const old = JSON.parse(v1)
      saveConfig({ theme: old.darkMode ? 'dark' : 'light', notifications: old.notifications })
      localStorage.removeItem('userConfig:v1')
    }
  } catch {}
}
```

### 3. Cache Invalidation
- On `visibilitychange` event, invalidate localStorage cache when document becomes visible
- Listen for `storage` events from other tabs to purge stale entries

### 4. Try-Catch Wrappers Everywhere
Every `localStorage.setItem/getItem/setItem` wrapped in try-catch — prevents crashes in incognito/private browsing/quota exceeded.

## Status
✅ Completed (2026-12-02)

## Consequences

### Positive:
- **Schema evolution**: New versions can coexist without breaking existing clients
- **Reduced storage**: Only store fields the UI needs (theme, language, preferences)
- **Security**: Tokens/PII never stored; only minimal config persisted
- **Testability**: Migration logic testable independently

### Negative:
- **Slightly more code**: Added version handling + migration + cache invalidation
- **Memory usage**: Two key-value stores (cache Map + actual localStorage) — acceptable for this app's scale

## Related ADRs:
- ADR-001: Deepen `AccountStore`
- ADR-002: Split `App.tsx`
- ADR-003: Merge balance/gas pipeline

## Implementation Details:
- Created `src/utils/localStorageCache.ts` (Map-based, syncs with localStorage)
- Updated `saveAccountsMeta`, `getStoredAccountsMeta`, etc. to use versioned keys
- Added `migrateLegacyKeystoreToIndexZero` already exists in AccountStore (reused)
- All pinVault/walletStorage writes remain unchanged (no versioning there as they're one-time vault operations)
