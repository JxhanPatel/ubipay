# ADR-005: Lazy Loading Strategy — NetworkSwitcher & Swap

> **Current-tree note (2026-12-05):** The app shell now lazy-loads the whole wallet runtime. Within that runtime, `NetworkSwitcher` is statically imported because it is always rendered on the dashboard; calling it "deferred until opened" would be inaccurate. Swap and the scanner remain feature-triggered lazy chunks.

## Status
✅ Completed

## Context
`NetworkSwitcher` (~155 lines) and `Swap` (~905 lines) are heavy UI components not needed on initial render. The main bundle was growing (~1,106 KB), degrading initial load time and Time to Interactive (TTI).

## Decision
Use `React.lazy()` + `<Suspense fallback={null}>` for code-splitting:

| Component | Chunk Size | Lazy-Loaded |
|-----------|-----------|-------------|
| `NetworkSwitcher` | 3.1 KB | ✅ |
| `Swap` | 19.9 KB | ✅ |
| `ThemeToggle` | — | ❌ Removed (dead code) |

Also moved `@zxing/browser` import from top-level into `startScanner()` as a dynamic import.

## Implementation:
```typescript
// App.tsx
const Swap = lazy(() => import('./components/Swap'))
const NetworkSwitcher = lazy(() => import('./components/ui/NetworkSwitcher'))

// In JSX:
<Suspense fallback={null}>
  <NetworkSwitcher />
</Suspense>

// startScanner() function:
const { BrowserQRCodeReader } = await import('@zxing/browser')
```

## Bundle Impact:
| Metric | Before | After |
|--------|--------|-------|
| Main bundle | ~1,106 KB | ~630 KB |
| Total JS | — | ~453 KB (shared deps) |
| Reduction | — | **~43%** |

## Status
✅ Completed (2026-12-02)

## Consequences

### Positive:
- **Faster initial paint**: Main bundle reduced from ~1,106 KB → ~630 KB
- **Deferred loading**: NetworkSwitcher/Swap load only when user opens those features
- **Dead code removed**: `ThemeToggle` was imported lazily but never rendered — removed entirely
- **`@zxing/browser` deferred**: Heavy QR scanner library loads only when scanner is opened

### Negative:
- **Slight rendering delay**: Lazy-loaded components show `fallback={null}` flash on first open (acceptable given fallback=null)
- **More chunks**: Additional files in build output (NetworkSwitcher-*.js, Swap-*.js)

## Related ADRs:
- ADR-002: Split `App.tsx` into components

## Implementation Details:
- `App.tsx` now has `lazy` imports at lines 83-84
- `Suspense` boundaries at lines ~2988 (NetworkSwitcher) and ~4437 (Swap)
- `@zxing/browser` dynamic import at line 2358 inside `startScanner()`
- Build passes cleanly (`npm run build`, `npx tsc --noEmit`)
