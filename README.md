# PieceOfMine

A pottery tracking app in early alpha. It centers works in progress on a
visual studio shelf and builds a calendar/diary entry automatically from normal
piece updates.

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

## Commands

```bash
npm install
npm run dev
npm run dev:phone
npm test
npm run build
npm run lint
```

### Test on an iPhone

1. Connect the Mac and iPhone to the same Wi-Fi network.
2. Run `npm run dev:phone`.
3. Open the Network URL printed by Vite in Safari on the iPhone.
4. Keep the Mac awake and the command running while testing.

Browsers only allow saving on secure (HTTPS) addresses, so over the local
network the app opens in demo mode and nothing is saved. Use an HTTPS
deployment to test saving.

## Stack

React, TypeScript, Vite, date-fns, dnd-kit, Lucide, Vitest, and Testing Library.
