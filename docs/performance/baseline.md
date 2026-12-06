# UbiPay performance baseline and verification record

## Baseline captured 2026-12-05

| Measurement | Original baseline | Current verified result |
|---|---:|---:|
| Existing tests | 189 passed / 10 failed (199 total) | **228 passed / 0 failed (24 files)** |
| Initial entry JS | 568.58 kB / 204.47 kB gzip | **155.29 kB / 50.49 kB gzip** |
| Wallet runtime chunk | Eagerly reachable from entry | **422.29 kB / 161.14 kB gzip, lazy** |
| Lazy ZXing chunk | 457.40 kB / 118.41 kB gzip | 457.40 kB / 118.41 kB gzip, still lazy |
| Source runtime assets | About 2.45 MB raster | **22,842 bytes including SVGs** |
| `logo-for-qr.png` | 1,421,471 bytes; favicon + 32 px overlay | Replaced by **3,106-byte WebP**; favicon is 3,495 bytes |
| `App.tsx` | 2,090 lines / 71 `useState` calls | **119-line shell / 3 `useState` calls** |
| Wallet runtime | Same monolith as entry | `WalletRuntime.tsx` 1,348 lines / 19 `useState` calls |
| History fixture | 2 list + 2 duplicate detail calls for duplicate fixture | **2 list calls when list has complete token data; 0 duplicate detail calls** |
| Detail concurrency | Unbounded `Promise.all` | **Maximum 4 in flight** |
| Scanner | Overlapping async intervals, unresolved readiness waits | Self-scheduling detection, bounded/cancellable readiness, tracks stopped |

## Reproduce

```bash
npm ci
npm run typecheck
npm test -- --reporter=dot
npm run build
npm run budget:bundle
```

The budget script reads `dist/index.html`, measures initial JS gzip size, and
fails if `WalletRuntime` or the ZXing chunk is referenced eagerly. The current
initial JS gzip total is **49.31 kB** against a **125 kB** budget.

For browser verification, start `npm run preview -- --host 127.0.0.1 --port 4173`
and run `npm run test:e2e`. The Playwright smoke test intercepts explorer calls,
creates a test wallet, sets/confirms a PIN, and checks that the runtime is not
requested before the setup action. Latest result:

```json
{
  "ok": true,
  "initialRuntimeRequests": 0,
  "runtimeRequestsAfterAction": 1,
  "finalText": "Total Balance",
  "qrOverlayWidth": 96
}
```

## Scenario coverage

- History request-count/duplicate/concurrency/failure tests.
- Deferred balance responses resolving out of order; abort errors ignored.
- Lock during request and same-identity history failure preserving data.
- SendFlow `.arc` resolution reused for gas and execution.
- Swap quote failure is non-executable; allowance skips redundant approval.
- Unlock seed staging does not commit before private-wallet success.
- StrictMode PIN completion runs once; create/confirm mode clears the PIN.
- Scanner starts once, stops after accepted decode, and stops late streams after close.
- Shell setup does not load runtime; legacy-keystore wallet lands on unlock.