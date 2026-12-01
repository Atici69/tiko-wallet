# Tiko Fan — Product and UX Blueprint

## Product position
Tiko Fan is the token creation, launch, discovery and promotion area inside Tiko Wallet. It is an original Tiko-branded product experience, not a copy of Pump.fun. The core promise is: **Tokenini üret. Satışa hazırla. Tiko'da pazarla.**

## Primary navigation
- Cüzdan
- Tiko Fan
- Keşfet
- Kampanyalar
- Hareketler
- Profil / Ayarlar

On mobile, Tiko Fan is a prominent home-screen feature card and a persistent bottom-navigation destination.

## Wallet home — first-screen hierarchy
1. Header: Tiko Wallet identity, search, notifications and profile.
2. Portfolio summary: clearly marked demo until connected to a verified data provider.
3. Primary action banner: **Tiko Fan — Tokenini üret, topluluğunu kur, tanıtımını yönet.**
   - Primary CTA: Token Oluştur
   - Secondary CTA: Tokenleri Keşfet
   - Third action: Kampanya Başlat
4. Quick actions: Gönder, Al, Takas, Tiko Fan.
5. Featured token campaigns: curated cards with token name/symbol, project description, network, campaign status and verified/unverified disclosure.
6. Trending / recently added tokens, with transparent data source and timestamp.
7. Asset list and recent wallet activity.
8. Bottom navigation: Ana Sayfa, Keşfet, Tiko Fan, Cüzdan, Profil.

## Tiko Fan landing page
Hero headline: **Fikrini tokene dönüştür. Topluluğuna anlat.**
Supporting copy: Create a project profile, prepare token details, and manage its launch and promotion journey from one place.
Primary CTA: **Token Oluştur**
Secondary CTA: **Tokenleri Keşfet**

Core modules:
- Token Oluştur: guided project setup; name, symbol, description, logo, network selection, supply and allocation disclosures.
- Önizleme: token profile preview and a plain-language checklist before submission.
- Yayına Hazırla: metadata validation, risk disclosures, moderation and compliance review status.
- Token Pazarlama: project page, campaign brief, approved promotional assets, campaign schedule and performance reporting.
- Keşfet: searchable token directory with filters for network, launch stage and review status.
- Topluluk: project updates, announcements and moderated discussion.
- Dashboard: project owner sees setup progress, campaign status, and sourced metrics.

## Token profile card
Show logo, project name, ticker, short description, network, creation/review status, launch stage and links. Any price, liquidity, volume, holder count or performance metric must be sourced, timestamped and labelled; never show fabricated live metrics. Clearly distinguish project-provided claims from independently verified facts.

## Admin dashboard
- Overview: registrations, submitted projects, review queue, active campaigns, reported content and system health.
- Token review: project metadata, disclosure checklist, moderation decision and audit trail.
- Campaign review: creative assets, claims, targeting policy, approval status and expiry.
- User/project management: roles, restrictions, appeals and account status.
- Risk & security: suspicious activity alerts, rate limits, access logs and incident history.
- Analytics: sourced aggregate metrics with date range and data provenance.
- Settings: supported networks, fee configuration, disclosure templates and feature flags.

## Safety, trust and operational boundaries
- The initial build is a non-custodial product prototype and must not request seed phrases or private keys.
- Do not imply that a token is audited, safe, profitable, approved or guaranteed.
- No real token deployment, trading, custody, payments or promotional distribution is enabled by this UX blueprint.
- Before any mainnet launch, require a legal/compliance review, network-specific security review, independent smart-contract audit, abuse controls, clear fees and user disclosures.
- Label demo/testnet data visibly. Do not represent simulated balances, volume, holders, prices or campaign results as live.
- Promotion must not use guaranteed-return language, deceptive urgency, undisclosed paid endorsements or fabricated social proof.

## Visual direction
Deep navy foundation; Tiko blue as the primary action color; purple for discovery; orange for campaign highlights. High-contrast typography, spacious cards, clear status labels and mobile-first layouts. The visual identity should feel recognizably Tiko, with familiar wallet usability but its own token-creator brand.

## Delivery sequence
1. Add the Tiko Fan landing page and navigation to the existing demo UI.
2. Build responsive token discovery and project-profile screens using clearly labelled sample data.
3. Build a separate admin dashboard prototype with moderation and campaign queues.
4. Add automated UI/accessibility tests and verify desktop/mobile layouts.
5. Only after legal, security and provider decisions: design isolated testnet integrations; mainnet features remain disabled until formally approved.
