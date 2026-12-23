# Nannu Private Space

A private, **100% free**, Instagram-style DM web app designed strictly for **two people**, with real password authentication, PostgreSQL Row-Level Security (RLS), and **AES-256-GCM End-to-End Encryption (E2EE)**.

## Security Highlights
- **Real Authentication:** Supabase Auth (server-side bcrypt-hashed passwords, no public signup).
- **Strict 2-Person Whitelist:** PostgreSQL RLS + `auth.users` trigger block ANY unauthorized account — even if someone guesses the URL or calls the API directly.
- **True End-to-End Encryption (Web Crypto API):**
  - Derived in the browser using **PBKDF2-SHA256 (310,000 iterations)**.
  - Messages, notes, replies, photos, and voice notes are encrypted with **AES-256-GCM** and a fresh random 96-bit IV **before leaving your device**.
  - Only ciphertext travels over HTTPS/WSS and only ciphertext is stored in Supabase.
- **Anti-Indexing:** `robots.txt` blocks crawlers + `noindex, nofollow, noarchive` + `no-referrer`.
- **Discreet Lock Screen:** Neutral title (`Private Space`) and auto-lock timer when idle.

## Features (Instagram DM Style)
- Dark & Light mode
- 6 customizable chat themes (Classic IG, Love & Rose, Lavender Mist, Midnight Ocean, Golden Sunset, Minimal Mono)
- Encrypted Instagram-style **Notes**
- Double-tap heart reactions & emoji reaction picker
- Reply to specific messages with jump-to-original
- Edit & Unsend messages
- Encrypted photo sharing + lightbox viewer
- Encrypted voice notes with waveform player
- Typing indicator, Online status & Seen receipts
- In-chat search across decrypted messages
- PWA ready ("Add to Home Screen" on Android / iPhone!)

## Free Hosting & Backend Setup
1. **Supabase (Free Tier, no credit card needed)**
   - Create a project at https://supabase.com
   - Open **SQL Editor**, edit the 2 emails in `supabase/schema.sql`, and click **Run**.
   - Go to **Authentication -> Providers -> Email** and **disable "Allow new users to sign up"** (and create only your 2 users under **Authentication -> Users -> Add user**).
   - Copy **Project URL** and **Anon Key** from **Project Settings -> API**.
2. **GitHub Pages (Free Hosting, HTTPS included)**
   - Push this repo to GitHub (recommended name: `nannu` -> live URL: `https://<username>.github.io/nannu/`).
   - Add **Repository Secrets**:
     - `VITE_SUPABASE_URL`
     - `VITE_SUPABASE_ANON_KEY`
     - `VITE_APP_NAME` (optional, e.g., `Nannu`)
   - Go to **Settings -> Pages -> Source: GitHub Actions**.
   - The `.github/workflows/deploy.yml` workflow builds and publishes automatically.
   - The `.github/workflows/keepalive.yml` workflow pings Supabase every 3 days so the free database never pauses!

## Local Development
```bash
cp .env.example .env
npm install
npm run dev
```

## Run Encryption Verification
```bash
npm run test:crypto
```
