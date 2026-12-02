# ADR-002: Split `App.tsx` into Focused Components

## Status
✅ Completed

## Context
`src/App.tsx` was a 4,486-line monolith containing all UI components, state management (86 useState hooks), business logic, and event handlers. This made the file extremely difficult to navigate, test, and extend. Every new feature added ~50+ lines to the same file.

## Decision
Split `App.tsx` into focused component files organized under `src/components/dashboard/` and `src/components/modals/`. `App.tsx` becomes a thin orchestrator that handles global state (wallet, auth, accounts) and delegates rendering to child components.

## Components Created:
### `src/components/dashboard/`:
- `PasscodePad.tsx` — Passcode input UI
- `AssetSelector.tsx` — Asset selection for send/request
- `DashboardHeader.tsx` — Header with account info
- `Holdings.tsx` — Asset holdings display
- `QuickActions.tsx` — Quick action buttons (Send/Receive/etc.)
- `AccountMenu.tsx` — Account switch menu
- `TransactionHistory.tsx` — Transaction history list
- `SettingsPanel.tsx` — Settings UI
- `Dashboard.tsx` — Main dashboard composition

### `src/components/modals/`:
- `MnemonicReveal.tsx` — Seed phrase display
- `SetupScreen.tsx` — Wallet setup flow
- `ReceiveModal.tsx` — Receive address display
- `RequestModal.tsx` — Payment request creation
- `SendModal.tsx` — Send transaction UI

## Status
✅ Completed

## Consequences

### Positive:
- **Reduced cognitive load**: Each component has a single responsibility (~194-490 lines vs 4,486)
- **Testability**: Individual components can now be tested in isolation
- **Parallel development**: Multiple developers can work on different features simultaneously
- **Reusability**: Components can be reused across different screens

### Negative:
- **Prop drilling**: Many props pass through multiple levels (mitigated by composition patterns)
- **Initial complexity**: Required understanding of component boundaries and data flow

## Related ADRs:
- ADR-001: Deepen `accounts.ts` → `AccountStore`
- ADR-003: Merge balance/gas pipeline into one module

## Implementation Details:
- `App.tsx` retains: wallet state, account state, session management, auth state
- `App.tsx` imports: Dashboard, SetupScreen, and other focused components
- No circular imports verified
- Build passes cleanly