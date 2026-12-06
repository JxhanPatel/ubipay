# ADR-009: Lazy Wallet Runtime and Account-Scoped Request Coordination

## Status
Accepted (2026-12-05)

## Context
The wallet UI needs ethers, account derivation, scanner, and transaction code, but the setup/unlock shell does not. Eagerly importing the wallet made the initial entry about 570 kB and also mixed request ownership with rendering.

## Decision
- `src/App.tsx` is a lightweight boot shell. It checks wallet presence using ethers-free storage helpers and lazy-loads `src/WalletRuntime.tsx` only after a setup action or PIN entry.
- Legacy keystore presence is checked without importing the ethers-dependent decryption module. Decryption stays in the lazy runtime.
- `useWalletData` is the single balance/history coordinator. It uses per-scope generation counters and abort controllers, account/chain-keyed memory snapshots, bounded TTLs, and explicit reset on lock/removal.
- Transaction detail caching is memory-only, bounded, keyed by chain/hash, and short-lived for pending records. History enrichment is deduplicated and concurrency-limited.
- Send and request form state lives in `SendFlow` and `RequestFlow`, mounted only while their UI is open. Long-lived transaction confirmation state stays in the wallet layer.
- Scanner ownership lives in `useScanner` inside the lazily mounted scanner modal.

## Consequences
- Initial JavaScript is about 50 kB gzip; the wallet runtime and ZXing load on demand.
- Async work cannot commit after lock/unmount, and account switches do not share optimistic history.
- Features must pass through the wallet-data coordinator rather than starting independent polling loops.
- Any future pre-enrichment history cutoff must prove it cannot change ordering, approval visibility, or swap-pair completeness.