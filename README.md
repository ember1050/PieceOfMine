# PieceOfMine

A responsive coded prototype for a pottery tracking app. It centers works in
progress on a visual studio shelf and builds a calendar/diary entry
automatically from normal piece updates.

## Prototype flows

- Customizable Greenware, Bisque, Glazed, and Finished shelves
- Transparent-style piece visuals with form-specific silhouette fallbacks
- Fast single-piece and quantity-based batch creation
- Separate metadata editing that does not create progress or diary events
- Tap or drag-driven progress capture with stage, measurements, photos, and notes
- Piece timelines with shrinkage-oriented measurements
- Automatic studio-day diary plus calendar view
- Clay, glaze, test-tile, firing, and insights screens with realistic sample data
- Responsive mobile navigation and accessible compact-list fallback

This phase intentionally uses in-memory fixture data. Authentication,
persistence, sync, and production photo segmentation come after the UX flow is
reviewed.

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

The current prototype is fixture-backed and in-memory: changes disappear on
reload and do not sync between the Mac and iPhone. A deployed HTTPS build plus
local persistence is required before treating it as an installable test app.

## Stack

React, TypeScript, Vite, date-fns, dnd-kit, Lucide, Vitest, and Testing Library.
