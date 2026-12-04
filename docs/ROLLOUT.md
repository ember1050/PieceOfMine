# PieceOfMine rollout plan

A living tracker for taking PieceOfMine from prototype to public web and mobile apps. Check items off as they land and review **What to watch** regularly.

**Current status:** Phase 1 is live: the installable alpha runs at <https://ember1050.github.io/PieceOfMine/>, saves on the device, works offline, and deploys on every push to `main` of [ember1050/PieceOfMine](https://github.com/ember1050/PieceOfMine). **Next up:** log 10+ real studio sessions from the Home Screen app (the Phase 1 exit), then Phase 2.

## Target setup

| Surface | How it ships | Where data lives on the device |
|---|---|---|
| Web (desktop and phone browsers) | The React app, installable as a PWA from an HTTPS domain | SQLite in the browser (PowerSync Web SDK). Treated as a cache, because browsers can delete site storage. |
| iPhone and Android | The same React app inside a Capacitor shell, published to the App Store and Google Play | Native SQLite (PowerSync Capacitor SDK), outside WebView storage that iOS can reclaim |

- **One UI codebase and one data layer.** PowerSync's Capacitor database uses native SQLite on iOS and Android and falls back to the Web SDK in browsers.
- **Native plugins** add durable storage, the native camera, push notifications, and on-device background removal for shelf cutouts (Apple Vision, iOS 17+).
- **Fallback:** if testing shows the WebView isn't smooth enough, rebuild only the mobile UI in Expo/React Native and keep the same backend.

## Sync and accounts (decided)

- **Every device keeps a full local copy** of the workspaces it can access. Thumbnails and cutouts are stored on every device; full-size photos download when opened.
- **Writes are local first.** Each change saves to local SQLite and an upload queue. A backend API validates it and writes to Supabase Postgres, the official copy. PowerSync streams the change to the user's other devices.
- **Conflicts:** stage events, diary entries, and photos are only ever added, so both copies survive. Piece details resolve field by field (last write wins) with edit history. Deletes move items to a trash. Each device reserves a block of display IDs (such as `Mug 015`) so two offline devices never assign the same one.
- **Accounts:** Supabase Auth. Data belongs to a workspace, not a login. Each account gets a personal workspace, and other accounts can be invited with a role. Row Level Security on every table enforces membership.
- **No-account users:** data lives in local-only tables. Signing up copies it into synced tables in one transaction.
- **Sync is not backup.** Production also needs point-in-time database recovery, versioned photo storage, a trash, export, and tested restores.

## Phases

### Phase 1: Installable web alpha (you, on your phone)

- [x] Put the project in git and a public GitHub repository
- [x] Local persistence with PowerSync local-only tables (no account needed)
- [x] PWA basics: manifest, icons, offline app shell, persistent-storage request (automatic in the installed app)
- [x] Real camera capture, image compression, local photo storage
- [x] Backup and restore (a zip of JSON data plus photos) as a safety net before cloud backup
- [x] Deploy to an HTTPS host: GitHub Pages, deployed by GitHub Actions on every push to `main`
- [ ] Preview URLs for branches: GitHub Pages hosts one site per repo, so this needs another host (such as Cloudflare Pages)
- [x] In-app feedback link (opens a GitHub issue)
- [ ] Error monitoring: needs a service account (such as Sentry)

**Exit:** you log 10+ real studio sessions from the Home Screen app without losing data.

### Phase 2: Accounts, sync, and backup (private beta)

- [ ] Supabase staging and production projects, with schema migrations kept in the repo
- [ ] Keep secrets out of the public repo: ignore `.env` files and store server keys only in hosting settings
- [ ] Paid Supabase plan for production (the free plan has no downloadable backups and pauses inactive projects)
- [ ] Workspace and membership tables; Row Level Security on every table, with automated tests
- [ ] Sign-in: email code or magic link, plus Sign in with Apple
- [ ] Sign-up copies local-only data into synced tables in one transaction
- [ ] PowerSync sync streams scoped by workspace
- [ ] Write API: validation, safe retries, conflict rules, display-ID reservation
- [ ] Photo upload queue to private storage; thumbnail and cutout jobs
- [ ] Sync status in the UI, such as "3 changes not backed up yet"
- [ ] Point-in-time recovery enabled and a restore drill passed
- [ ] Account and data deletion in the app and through a web link; privacy policy and terms

**Exit:** 10–20 beta potters using 2+ devices each, with zero data loss.

### Phase 3: Store apps (TestFlight and Google Play testing)

- [ ] Capacitor shell with the PowerSync Capacitor SDK
- [ ] Native camera, push notifications, and haptics
- [ ] On-device background removal for cutouts on iOS
- [ ] Apple Developer Program and Google Play Console accounts
- [ ] TestFlight beta
- [ ] Google Play closed test that meets the tester rule below
- [ ] Store listings, screenshots, App Privacy details, Data safety form, support URL

**Exit:** both stores approve the apps, and crash-free sessions stay at or above 99.5%.

### Phase 4: Public launch and paid tier

- [ ] Tier limits (storage, devices, history window) enforced by the server
- [ ] Billing: Stripe on the web and in-app purchase on iOS and Android, all feeding one entitlement record
- [ ] Onboarding, help pages, support inbox
- [ ] Load test on staging; alerts for sync errors, replication lag, storage growth, and spend

**Exit:** a subscription bought on any platform works everywhere.

### Phase 5: Studios

- [ ] Shared workspaces with roles and seats, member shelves, kiln scheduling, firing fees

## What to watch

| Area | Signals | Why |
|---|---|---|
| Data safety | Unsynced changes and the age of the oldest one; upload error rate; date of the last restore drill | Fear of losing records is one of the most-cited reasons potters return to paper |
| Quality | Crash-free sessions; store ratings; top support issues | Problems show up here first |
| Engagement | Activation (first piece plus first progress log); weekly active loggers; logs per active user; 7- and 30-day retention | Shows whether logging fits real studio habits |
| Cost | Photo storage per user; bandwidth; infrastructure spend per active user | Photos drive most storage and bandwidth |
| Revenue | Free-to-paid conversion; churn; refunds | Shows whether the paid tier is worth it |

## Store and platform rules (checked December 2026)

- **Apple Developer Program:** US$99 a year. TestFlight allows up to 10,000 external testers.
- **Google Play Console:** US$25 one-time fee and identity verification. Personal accounts created after November 13, 2023 must run a closed test with at least 12 testers opted in for 14 continuous days before releasing to production, and must verify an Android device.
- **Apple Guideline 4.2:** an app must include features that "elevate it beyond a repackaged website." Native storage, camera, cutouts, and notifications are what make this app more than a website, but approval isn't guaranteed.
- **Account deletion:** Apple requires in-app account deletion for apps that create accounts (5.1.1(v)). Google Play requires an in-app path and a web link.
- **Sign-in:** adding Google or another social login means Apple Guideline 4.8 also requires an equivalent privacy-focused login.
- **Subscriptions:** a web subscription can unlock the iOS app only if it is also sold as an in-app purchase (3.1.3(b)). US storefront apps may link to web checkout (3.1.1(a)).
- **iPhone web apps:** Home Screen web apps support push notifications since iOS 16.4, and any site added to the Home Screen opens as a web app by default since iOS 26. Browser storage can still be evicted.

Sources: [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) · [Apple Developer Program](https://developer.apple.com/programs/) · [TestFlight](https://developer.apple.com/testflight/) · [Play Console registration](https://support.google.com/googleplay/android-developer/answer/6112435) · [Play testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465) · [Play account deletion](https://support.google.com/googleplay/android-developer/answer/13327111) · [WebKit: Web Push](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) · [WebKit: storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/) · [iOS 26 web apps (heise)](https://www.heise.de/en/news/iOS-26-and-iPadOS-26-Changed-web-app-behaviour-on-the-home-screen-10749652.html) · [Capacitor storage](https://capacitorjs.com/docs/guides/storage) · [PowerSync Capacitor SDK](https://docs.powersync.com/client-sdks/reference/capacitor) · [PowerSync local-only usage](https://docs.powersync.com/client-sdks/advanced/local-only-usage) · [Supabase production checklist](https://supabase.com/docs/guides/deployment/going-into-prod) · [Vision foreground mask](https://developer.apple.com/documentation/vision/vngenerateforegroundinstancemaskrequest)

## Running costs to track

- Apple Developer Program (US$99/year) and Google Play Console (US$25 once)
- Domain and web hosting
- Supabase production plan plus database, storage, and bandwidth usage
- PowerSync Cloud
- Auth email delivery (custom SMTP)
- Error monitoring
- Payment processing and store commissions

## Open decisions

- [ ] Final name and domain
- [ ] License for the public repo (with none, you keep all rights, but GitHub users can still view and fork it)
- [ ] Whether the free account includes capped cloud backup (recommended)
- [ ] Pricing for Plus and Studio
- [ ] Publish as an individual or a business (Google's tester rule applies to personal accounts)
- [ ] PowerSync Cloud or self-hosted
- [ ] How long full-size originals are kept on each tier

## Risks to re-check

- **Local-only data can be wiped by a schema mistake.** Changing a table from local-only to synced makes PowerSync delete that table's data, and it can't be recovered. Keep the two kinds of table separate from day one and test the sign-up copy step.
- **PowerSync's Capacitor SDK is in beta.** Its native SQLite driver is described as production-ready for tested use cases, but native encryption isn't supported yet. Re-check before Phase 3; the fallback is Expo/React Native with PowerSync's React Native SDK.
- **App Review can reject WebView-based apps** under Guideline 4.2. Ship real native capabilities.
- **Store billing rules change often.** Re-read Guideline 3.1 before Phase 4.
- **The alpha's data belongs to the `ember1050.github.io` origin.** Every GitHub Pages site on that account shares its storage, and a custom domain starts empty. Back up before switching domains, then restore on the new one.
- **Home Screen web apps on iPhone don't share storage with Safari tabs.** Pieces added in Safari stay there; backups move them.

## Decision log

- **Oct 2026:** Pieces-first visual shelf; Logbook with diary and calendar views; studio-day entries created automatically.
- **Oct 2026:** "Edit details" is separate from "Log progress" and never creates timeline or diary entries.
- **Dec 2026:** Phase 1 is hosted on GitHub Pages. New versions are offered with an Update button rather than reloading mid-entry.
- **Dec 2026:** The lockfile omits registry URLs (`.npmrc`), so installs work from both the public npm registry and private mirrors.
- **Nov 2026:** Local-first sync with PowerSync and Supabase; workspace-based accounts; tiered backup.
- **Dec 2026:** Mobile apps use Capacitor around the same React app. This replaces the earlier Expo/React Native plan to keep one UI codebase; Expo remains the fallback.
