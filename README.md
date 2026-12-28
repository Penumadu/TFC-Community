# TFC Community Portal

A privacy-first, bilingual (English / Telugu) community platform for Telugu families in Halton Region (Milton, Oakville, Burlington, Halton Hills) and the Greater Toronto Area.

Built with **Next.js 16**, **React 19**, **Tailwind CSS v4**, **Firebase Auth & Cloud Firestore**, and **Dexie** offline caching.

## Core Modules & Features

- **Circle of Trust Security**
  - **Tier 1 (Verified Member)**: Signed-in via Google, Email/Password, Canadian Phone OTP, or Guest.
  - **Tier 2 (Community Poster)**: Peer-vouching workflow (`vouches`) promoting members after 2 accepted vouches.
  - **Tier 3 (VSC Verified)**: Vulnerable Sector Check reference submission in `/profile#vsc` with admin approval/rejection in `/admin`.
  - **Two-Way Handshake**: Private contact details stay hidden until both parties explicitly accept.
  - **HMAC-SHA256 Signed Sessions**: `HttpOnly`, `SameSite=Lax` signed session cookies verified on every protected route via `src/proxy.ts`.
  - **Hardened Firestore Rules** (`firestore.rules`): Default-deny rules isolating PII in private subcollections.
- **Tradesperson Directory** (`/directory`, `/directory/new`, `/directory/[id]`): Searchable, filterable by trade/town/Telugu/24-7 emergency/community vouched, bilingual GTA Pro-Tips, community reviews, and Two-Way Handshakes.
- **Venues & Halls** (`/venues`, `/venues/new`, `/venues/[id]`): Admin-verified halls with South Asian event checklist (vegetarian kitchen, external catering, alcohol, fire permits, noise curfew) and reviews.
- **Trusted Childcare** (`/childcare`, `/childcare/new`, `/childcare/[id]`): VSC-verified status derived strictly from admin approval (cannot be self-checked), dietary/safety filters, schedules, and reviews.
- **Co-op Time Banking & School Bus Buddy** (`/coop`): Mutual-confirmation childcare hour ledger with live balance tracking plus HDSB/HDCSB school run matching.
- **Admin Dashboard** (`/admin`): Multi-tab moderation for Pending Venues, VSC Verifications, Flagged Reviews, Members (Admin/Suspend/Vouch Sync), and bilingual GTA Pro-Tips.
- **PWA & Bilingual Telugu UI**: Complete English & Telugu (`en.json` / `te.json`) translations, Service Worker (`public/sw.js`), Dexie IndexedDB caching, offline banner, and sync queue.

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.local.example` to `.env.local` and fill in your Firebase project values and `SESSION_SECRET` (minimum 16 characters).
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Seed sample Firestore data (optional):
   ```bash
   node --env-file=.env.local scripts/seed-firestore.mjs
   ```
5. Promote an admin user:
   ```bash
   node --env-file=.env.local scripts/make-admin.mjs <USER_UID>
   ```
6. Deploy Firestore rules after validating with the Firebase CLI / emulator:
   ```bash
   firebase deploy --only firestore:rules
   ```

## Scripts

- `npm run dev` — Start local Next.js dev server
- `npm run build` — Production build (with strict TypeScript checks)
- `npm run lint` — ESLint checks
- `npx tsc --noEmit` — TypeScript type check
