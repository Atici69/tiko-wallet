# Tiko Wallet

Tiko Wallet currently contains a responsive wallet UI demo plus a read-only Solana Devnet explorer for public testnet addresses. It is not a production wallet and does not custody or transfer assets.

## Current milestone

- [x] Repository initialized
- [x] Responsive dashboard for desktop and mobile
- [x] Tiko Fan token project and campaign showcase
- [x] Responsive admin dashboard prototype
- [x] PWA manifest and offline UI shell
- [x] Fictional BTC, ETH, BNB, SOL and TRX asset cards
- [x] Example activity history
- [x] Demo receive interaction (temporary page-only simulation)
- [x] Send-flow preview without a recipient address
- [x] Demo scope and safety documentation
- [x] Dependency-free Node.js smoke tests
- [x] GitHub Actions test workflow
- [x] Read-only Solana Devnet public-address balance and signature lookup

## Run locally

Admin dashboard prototype: `admin.html`. Android APK packaging is not included yet; see `docs/DELIVERY.md`.

Requires Node.js 20 or newer for the test command.

1. Download or clone this repository.
2. Open `index.html` for the wallet demo, `solana-devnet.html` for the read-only Solana Devnet explorer, `tiko-fan.html` for Tiko Fan, or `admin.html` for the management dashboard in a modern browser.
3. Run `npm test` to execute the smoke tests.

No build step or third-party runtime dependency is required. The page uses Google Fonts when an internet connection is available and falls back to system fonts otherwise.

## Tiko Community prototype

`community.html` provides fictional project discovery, a local nickname profile, join/leave controls, 1–5 star ratings, comments and a local report/moderation queue. All data stays in this browser; there is no server authentication or production moderation. See `docs/COMMUNITY_PROTOTYPE.md`.

## Tiko Fan project studio

`tiko-fan.html` now includes a local-only project planner: project metadata, supply plan, decimal precision, allocation validation (must total 100%), live preview, browser-local draft saving and JSON export. It does not mint tokens, connect wallets, sign transactions, trade, or send data to a blockchain.

## Important safety boundaries

The portfolio dashboard remains fictional. The separate Solana Devnet page makes read-only RPC calls for a public address (balance and recent signatures) on the Solana test network. It does not create/import wallets, generate/store private keys, request recovery phrases, sign/broadcast transactions, or handle real funds. All balances, prices and activity records are fictional. Demo interactions are not persistent and must never be interpreted as financial transactions.

Never enter real wallet credentials, private keys, recovery phrases or other secrets into this prototype.

## Project structure

```
tiko-wallet/
├── .github/workflows/ci.yml
├── docs/
│   ├── ARCHITECTURE.md
│   └── DEMO_SCOPE.md
├── src/
│   ├── app/app.js
│   └── styles/main.css
├── src/devnet/
│   ├── solana-devnet.mjs
│   └── solana-devnet-ui.mjs
├── tests/
│   ├── app.test.js
│   └── solana-devnet.test.mjs
├── index.html
├── solana-devnet.html
├── package.json
└── README.md
```

## License

No license has been granted yet. All rights are reserved unless a license file is added.
