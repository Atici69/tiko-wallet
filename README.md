# Tiko Wallet

Tiko Wallet is an educational wallet-interface prototype. The current milestone is a responsive, browser-based demo with fictional balances and simulated interactions.

## Current milestone

- [x] Repository initialized
- [x] Responsive dashboard for desktop and mobile\n- [x] Tiko Fan token project and campaign showcase\n- [x] Responsive admin dashboard prototype\n- [x] PWA manifest and offline UI shell
- [x] Fictional BTC, ETH, BNB, SOL and TRX asset cards
- [x] Example activity history
- [x] Demo receive interaction (temporary page-only simulation)
- [x] Send-flow preview without a recipient address
- [x] Demo scope and safety documentation
- [x] Dependency-free Node.js smoke tests
- [x] GitHub Actions test workflow

## Run locally\n\nAdmin dashboard prototype: `admin.html`. Android APK packaging is not included yet; see `docs/DELIVERY.md`.

Requires Node.js 20 or newer for the test command.

1. Download or clone this repository.
2. Open `index.html` for the wallet, `tiko-fan.html` for Tiko Fan, or `admin.html` for the management dashboard in a modern browser.
3. Run `npm test` to execute the smoke tests.

No build step or third-party runtime dependency is required. The page uses Google Fonts when an internet connection is available and falls back to system fonts otherwise.

## Important safety boundaries

This repository is a UI demonstration only. It does not connect to blockchain networks, create or import wallets, generate or store private keys, request recovery phrases, sign or broadcast transactions, or handle real funds. All balances, prices and activity records are fictional. Demo interactions are not persistent and must never be interpreted as financial transactions.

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
├── tests/app.test.js
├── index.html
├── package.json
└── README.md
```

## License

No license has been granted yet. All rights are reserved unless a license file is added.
