# PieceOfMine

A pottery tracking app in early alpha. It centers works in progress on a
visual studio shelf and builds a calendar/diary entry automatically from normal
piece updates.

**Try it:** <https://ember1050.github.io/PieceOfMine/>

## What works

- Customizable Greenware, Bisque, Glazed, and Finished shelves
- Transparent-style piece visuals with form-specific silhouette fallbacks
- Fast single-piece and quantity-based batch creation
- Separate metadata editing that does not create progress or diary events
- Tap or drag-driven progress capture with stage, measurements, photos, and notes
- Piece timelines with shrinkage-oriented measurements
- Automatic studio-day diary plus calendar view
- Pieces, progress, studio days, and photos saved on the device
- Backup and restore: one zip file with every piece, studio day, and photo
- Installable to the Home Screen or desktop, and works offline after the first visit
- Sample pieces on first launch, removable with **Start my studio**
- Clay, glaze, test-tile, firing, and insights previews with sample data
- Responsive mobile navigation and accessible compact-list fallback

Data is stored in a PowerSync SQLite database on the device (OPFS where the
browser supports it, IndexedDB otherwise), and photos are compressed into
IndexedDB. Back up from **Studio data** (the studio button in the sidebar or
the ••• menu on phones). Accounts, sync, and cloud backup come in Phase 2.

See [docs/ROLLOUT.md](docs/ROLLOUT.md) for the release phases, sync and account
design, store requirements, and what to monitor.

## Install on an iPhone

1. Open <https://ember1050.github.io/PieceOfMine/> in Safari.
2. Tap **Share**, then **Add to Home Screen**. Leave **Open as Web App** on if
   it's shown.
3. Open PieceOfMine from the Home Screen icon and log from there.
4. Open **Studio data** (the ••• button) and back up regularly.

The Home Screen app's storage is separate from Safari's: pieces added in a
Safari tab don't appear in the installed app. Move them with a backup. When a
new version is deployed, the app offers an **Update** button.

## Commands

```bash
npm install
npm run dev
npm run dev:phone
npm test
npm run build
npm run lint
npm run generate-pwa-assets   # regenerate icons from public/favicon.svg
```

Every push to `main` is linted, tested, built, and deployed to GitHub Pages by
[.github/workflows/deploy.yml](.github/workflows/deploy.yml).

### Preview on a phone from this Mac

1. Connect the Mac and iPhone to the same Wi-Fi network.
2. Run `npm run dev:phone`.
3. Open the Network URL printed by Vite in Safari on the iPhone.
4. Keep the Mac awake and the command running while testing.

Browsers only allow saving on secure (HTTPS) addresses, so over the local
network the app opens in demo mode and nothing is saved. Use the deployed site
to test saving.

## Stack

React, TypeScript, Vite, PowerSync (SQLite), vite-plugin-pwa (Workbox), date-fns,
dnd-kit, Lucide, Vitest, and Testing Library.
