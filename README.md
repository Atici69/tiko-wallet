# Tiko Wallet

Tiko Wallet is an educational, non-custodial wallet interface prototype. The current milestone is limited to a local demo with fictional balances and simulated activity.

## Project status

- [x] Repository initialized
- [ ] Responsive wallet dashboard
- [ ] Demo assets and fictional balances
- [ ] Simulated receive/send screens (no blockchain submission)
- [ ] Accessibility and UI tests
- [ ] Security and architecture review

## Safety boundaries

This repository is currently a demo project. It does not connect to blockchain networks, create or import private keys, store seed phrases, broadcast transactions, or handle real funds. Do not enter real wallet credentials or secrets.

Any future test-network experiment must use clearly labeled test assets and be reviewed separately. Production custody, key management, and real-value transfers are out of scope for this prototype.

## Planned structure

```
tiko-wallet/
├── docs/
│   └── ARCHITECTURE.md
├── src/
│   ├── styles/
│   └── app/
├── tests/
├── .gitignore
└── README.md
```

## Local preview

A runnable interface will be added in a later commit. Until then, this repository contains project documentation and setup conventions.

## License

No license has been granted yet. All rights are reserved unless a license file is added.
