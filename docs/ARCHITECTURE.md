# Tiko Wallet — Prototype Architecture

## Goal

Build a responsive, educational wallet-style interface that demonstrates common wallet concepts without handling real assets.

## Current boundaries

- Use fictional balances and sample transaction records only.
- Do not request, generate, import, display, or store seed phrases or private keys.
- Do not connect to mainnet RPC endpoints or broadcast transactions.\n- A separate Solana Devnet page may perform read-only RPC calls for public addresses only (getBalance and getSignaturesForAddress).
- Do not collect payment details or user financial credentials.
- Clearly label every balance and activity item as demo data.

## UI modules\n\n6. Solana Devnet explorer — read-only public address balance and recent signature lookup; no signing, key management, or transaction submission.

1. Dashboard — demo portfolio total and asset list.
2. Asset detail — fictional token information and sample activity.
3. Receive view — illustrative placeholder address, visibly marked as fake.
4. Send view — form demonstration only; submission must never create or broadcast a transaction.
5. Settings — display preferences and project information.

## Technical direction

Start with a small static web application using semantic HTML, CSS, and vanilla JavaScript. Keep presentation separate from demo data. Add automated checks for navigation, responsive layout, and the absence of secret-collection fields.

## Review gates

Before expanding beyond the demo, document the threat model, perform a privacy review, and obtain an independent security assessment. Never treat a UI prototype or passing UI tests as evidence that a wallet is secure.
