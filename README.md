# UbiPay: Self-Custodial Stablecoin Payments

> A mobile-first, non-custodial PWA wallet for sending, requesting, and receiving stablecoins across EVM networks — no browser extension, no server custody, no account signup. Create a wallet in seconds, set a PIN, scan a QR code, and pay.

[![Chains](https://img.shields.io/badge/networks-EVM%20multichain-C2885B)](#supported-networks)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

- **Repository:** https://github.com/JxhanPatel/ubipay
- **Demo video:**  `coming soon`
- **Live demo:** run locally with `npm run dev` (see [Quick start](#quick-start)) 

UbiPay is **multichain by design**: every balance, send, history, and fee path is driven by a single [chain registry](src/config/chains.ts), so adding a network is a config change, not a rewrite.

---

## The problem

Stablecoin payments on-chain are still clumsy for everyday users:

- Browser-extension wallets assume a desktop and a long onboarding
- Raw `0x…` addresses are error-prone to copy and share
- Sending feels like a black box: no fee preview, no instant feedback, long waits for confirmation state
- Requesting payment ("charge me 25 USDC for this") has no simple, standard QR flow
- Every new network means another wallet, another mental model, another place to check

## The solution

**UbiPay** is a progressive web app wallet designed around one flow: *request → scan → pay → verify* — the same on every supported network.

1. **Onboard in under a minute** — create a new wallet (12-word mnemonic shown once), import a seed phrase / private key, or jump straight in with the built-in test wallet.
2. **Lock it with a PIN** — keys are encrypted locally with an AES-GCM vault (PBKDF2-derived key). Nothing is ever sent to a server.
3. **Get paid by QR** — generate a payment-request QR (`ubipay://request?...`) with amount and note, or share your address QR.
4. **Pay by scanning** — point the camera at a UbiPay QR and the send sheet opens pre-filled. Works with native browser QR detection, with a ZXing fallback.
5. **See it settle** — live network-fee estimates before signing, optimistic balance/history updates the moment the tx is broadcast, confirmation polling, and one-tap explorer links.

---

## Quick start (2-minute reproduction)

```bash
git clone https://github.com/JxhanPatel/ubipay.git
cd ubipay
npm install
npm run dev        # http://localhost:3000
```

Then:

1. Tap **Try with a test wallet** (or create/import your own) and set a PIN.
2. Use the network switcher in the header to pick any [supported network](#supported-networks).
3. Confirm your native and token balances load from that network's explorer API.
4. Tap **Request**, enter an amount + note, and show the QR. Open a second device/profile, tap **Scan**, and point the camera at it — the send sheet opens pre-filled.
5. Review the recipient, amount, and estimated network fee → **Send**. Watch the optimistic pending state → confirmation.
6. Open the transaction in the network's block explorer to verify it on-chain.
7. Save the counterparty as a contact and re-send from **Contacts** to see the saved-payee flow.

> ⚠️ The built-in test wallet uses a **publicly known seed phrase** for demo purposes. Use it only on testnets — never for real funds.

---

## Features

### Wallet & security
- **Create / import / test wallet** — BIP-39 mnemonic (12/15/18/21/24 words) or raw private key import, with guided mnemonic backup reveal.
- **PIN vault** — private key and seed phrase encrypted with **AES-GCM-256**, key derived via **PBKDF2-SHA-256 (100,000 iterations)** with a fresh random salt + 96-bit IV per entry (`src/lib/pinVault.ts`). Only ciphertext, salt, and IV persist in `localStorage`.
- **Keystore fallback** — per-account ethers keystores (`src/lib/walletStorage.ts`) with legacy migration.
- **Session hygiene** — the decrypted mnemonic lives only in memory during an unlocked session and is wiped on lock; unlock failures return a generic error that doesn't reveal whether the PIN or the data was wrong.
- **Multiple accounts** — derive additional HD accounts from the session seed, rename, switch instantly (no PIN re-entry), or remove accounts.

### Payments
- **Send** native coins and ERC-20 tokens with recipient validation, contact picking, and a review step with live gas/fee estimation. On networks with name services, human-readable handles resolve automatically (e.g. `.arc` handles on Arc).
- **Request & Receive via QR** — payment-request links encode recipient, amount, note, and chain; receive screen shows a scannable address QR.
- **Scan to pay** — camera QR scanning using the native `BarcodeDetector` API with an automatic `@zxing/browser` fallback; parses `ubipay://` deep links (and raw addresses) straight into a pre-filled send.
- **Optimistic send UX** — balances and history update instantly on broadcast with rollback on revert, full pending → confirming → success/error lifecycle, and 120s confirmation-timeout handling.
- **Contacts** — save, label, edit, and remove payees; add by `0x` address or a supported handle (auto-resolved); one-tap send to any contact. Counterparties are auto-saved after a successful send.
- **History & holdings** — transaction history from each network's explorer API with TTL caching, deduped against optimistic items; asset detail sheets with per-asset send/receive and USD valuation.

### Multichain & extras
- **Network switcher** — one-tap switching across every network in the registry; the signer rebinds to the active chain so sends can never broadcast on the wrong network.
- **Name resolution where available** — reverse-resolves your address to a human-readable handle on the dashboard, and resolves handles when sending/saving contacts, on networks that support it.
- **Swap where a router exists** — token quotes and execution against a Uniswap-style router with allowances, slippage tolerance, deadlines, and fee estimation. Networks without a configured router show a clear "coming soon" state instead of a broken form.
- **PWA** — installable manifest, standalone display, themed splash colors, safe-area mobile layout.

---

## Supported networks

> **The [chain registry](src/config/chains.ts) is the source of truth.** The table below is a snapshot of what ships today; once a network is registered (see [Adding a network](#adding-a-network)), it flows through the switcher, send, receive, history, and fee paths without per-feature changes.

| | Aevum Testnet (QDay) | Arc Testnet |
|---|---|---|
| Chain ID | `44005` | `5042002` |
| RPC | `https://rpc-test.qday.info` | `https://rpc.testnet.arc.io` |
| Explorer | https://explorer-test.qday.info | https://testnet.arcscan.app |
| Native currency | tQDAY (18 dp) | USDC (18 dp) |
| Tokens | tUSD8, tQDAY | USDC, EURC, cirBTC |
| Name resolution | — | `.arc` handles |
| Swap | Coming soon | USDC ⇄ EURC |

---

## Adding a network

UbiPay is built so that supporting a new EVM network is a configuration task:

1. **Register the chain** — add an entry to `CHAIN_REGISTRY` in [`src/config/chains.ts`](src/config/chains.ts) with its chain ID, RPC URLs, explorer URL, explorer API URL, native currency, and supported tokens:

   ```ts
   'my-network': {
     id: 'my-network',
     name: 'My Network',
     shortName: 'MyNet',
     chainId: 12345,
     rpcUrls: ['https://rpc.my-network.example'],
     explorerUrl: 'https://explorer.my-network.example',
     apiUrl: 'https://explorer.my-network.example/api/v2',
     nativeCurrency: { symbol: 'TOKEN', name: 'My Token', decimals: 18 },
     supportedTokens: ['USDC', 'TOKEN'],
     tokenAddresses: {
       USDC: '0x…',
       TOKEN: 'native',
     },
   },
   ```

2. **Widen the chain-key types** — add the new key to the `'arc-testnet' | 'aevum-testnet'` union in [`src/WalletRuntime.tsx`](src/WalletRuntime.tsx) and [`src/components/ui/NetworkSwitcher.tsx`](src/components/ui/NetworkSwitcher.tsx), and optionally drop a logo into the switcher's `CHAIN_LOGO` map.
3. **Core payments now work** — the switcher, balances, sends, QR requests, history, contacts, and fee estimation all read from the registry.
4. **Optional capabilities** are additive:
   - **Name resolution** — set `arcNameSupported: true` if the network's name service is supported by the resolver.
   - **Swap** — wire a router for the network in [`src/features/swap/swap.ts`](src/features/swap/swap.ts); until then the swap screen degrades to a "coming soon" state.

---

## Architecture

```mermaid
flowchart TD
    subgraph Client["UbiPay PWA (browser, no backend)"]
        A["App.tsx — bootstrap<br/>(setup vs unlock gate)"] --> B["WalletRuntime<br/>session orchestration"]
        B --> C["PIN vault (AES-GCM + PBKDF2)<br/>localStorage only"]
        B --> D["features/send · scan · swap<br/>contacts · balance · gas"]
        B --> E["config/chains.ts<br/>multichain registry"]
        D --> F["ethers.js<br/>signer + provider"]
        E --> F
    end
    F -->|"signed tx + reads"| G["Active network RPC"]
    B -->|"history / balances"| I["Network explorer APIs<br/>/api/v2"]
    C -.->|"ciphertext only"| J["localStorage"]
```

**Key design decisions** (full rationale in [`docs/adr/`](docs/adr)):

- **No backend, ever.** Keys never leave the device; the app talks directly to chain RPCs and explorer APIs. There is no server to breach and no custody risk.
- **Dual key storage.** An AES-GCM PIN vault is the primary store; per-account ethers keystores provide fallback and migration paths for older data.
- **Chain-aware everything.** A single chain registry drives decimals, token addresses, explorer URLs, and history APIs. Switching networks rebinds the signer provider so transactions can't leak across chains.
- **Optimistic UI with honest reconciliation.** Sends render instantly from a local snapshot, then reconcile against the receipt and explorer record — reverting cleanly (exact balance rollback) if the tx fails.
- **Lazy everything heavy.** Swap, scanner, modals, and the wallet runtime itself are code-split (`React.lazy`), with a bundle-budget check in CI-style scripts.
- **Scanner resilience.** Native `BarcodeDetector` when available, ZXing otherwise; camera streams are always torn down; undecodable frames are ignored rather than erroring the user out.

### Module map

| Path | Responsibility |
|---|---|
| `src/App.tsx` | Entry gate: setup screen vs PIN unlock, then lazy wallet runtime |
| `src/WalletRuntime.tsx` | Session state machine: unlock, accounts, send execution, network switching |
| `src/lib/pinVault.ts`, `src/lib/walletStorage.ts` | AES-GCM vault + ethers keystore persistence |
| `src/features/*` | Domain logic: accounts, send, scan, swap, contacts, balance, gas, wallet data |
| `src/config/chains.ts` | Multichain registry — the single source of truth for every supported network |
| `src/utils/deepLink.ts` | `ubipay://` payment-link parsing & building |
| `src/components/*` | Dashboard, modals, scanner, passcode pad, token icons |
| `docs/adr/` | Architecture decision records |
| `docs/performance/` | Bundle & rendering performance notes |

---

## Payment link format

UbiPay QR codes encode standard URLs — any scanner can read them, and UbiPay parses them into a pre-filled send:

```
ubipay://request?id=<address-or-handle>&amount=<amount>&note=<optional>&chain=<chain-key>
```
```
ubipay://pay?id=<address-or-handle>&amount=<amount>&note=<optional>&chain=<chain-key>
```

`chain` is the network's registry key (e.g. a key from `CHAIN_REGISTRY`). Legacy `arcpay://` links and raw `0x` addresses are also accepted by the scanner/parser.

---

## Tech stack

| Layer | Technology |
|---|---|
| Framework | React 18 + Vite 5 (PWA, code-split routes) |
| Language | TypeScript 5.6 |
| Styling | Tailwind CSS 3.4, Lucide icons |
| Blockchain | ethers.js 6 (signing, ERC-20, Uniswap V2 router calls) |
| QR | `qrcode.react` (render), `@zxing/browser` + native `BarcodeDetector` (scan) |
| Crypto | WebCrypto AES-GCM-256 + PBKDF2-SHA-256; ethers HD wallets & keystores |
| Testing | Vitest + Testing Library, Playwright UI smoke test, bundle-budget gate |

---

## Development

**Prerequisites:** Node.js ≥ 20, npm 10.

```bash
npm install
npm run dev           # dev server on http://localhost:3000
npm run build         # typecheck + production build
npm run preview       # preview the production build
npm run test          # unit/component tests (Vitest)
npm run test:e2e      # Playwright smoke test
npm run typecheck     # TypeScript check only
npm run budget:bundle # build + enforce bundle-size budget
```

**Environment variables:** none required — chain endpoints and token addresses live in `src/config/chains.ts`. Camera QR scanning requires a secure context (HTTPS or `localhost`).

**Funding a test account:** use the built-in test wallet, or import any wallet funded on the network you want to try. Each network's native token, supported assets, and explorer are listed under [Supported networks](#supported-networks); use that ecosystem's faucet to get testnet funds.

---

## Security model & limitations

UbiPay is intentionally transparent about its trust assumptions:

- **Self-custodial by construction.** Private keys exist only as AES-GCM ciphertext at rest and in memory during an unlocked session. There is no backend, analytics, or key escrow.
- **Threats it does not solve.** Browser `localStorage` encryption does not defend against a compromised device/browser or XSS in the page context; users must back up their mnemonic and lock the wallet on shared devices.
- **Testnet demo wallet.** The one-tap test wallet is a public, known seed — a convenience for trying the app, never for real funds.
- **Network honesty.** History and balances come from public explorer APIs; the app reconciles optimistic state against receipts and refetches rather than trusting either alone.
- **Status:** unaudited build. Testnets only — do not use with real funds or mainnet keys.

---

## Roadmap

- **More networks** — keep expanding the registry; add swap routers per network as liquidity/routing becomes available.
- **Smart-account features** — session keys with spend caps/expiry for agent-assisted payments.
- **Merchant mode** — reusable request links, expiry, and multi-amount bill splitting.
- **Notifications & watch-only wallets** — track addresses without holding keys.
- **Post-quantum readiness** — track post-quantum EVM tooling as it matures; the EVM surface stays compatible.
