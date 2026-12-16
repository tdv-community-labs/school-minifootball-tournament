# TDV Sports Minifutbol — Athletic Broadcast & Sofascore Redesign Plan

> **For agentic workers:** Execute task-by-task, verifying syntax via `node build-check.js` after major edits and checking desktop (`1440px`) + mobile (`375px`) before pushing.

**Goal:** Rebuild TDV BTL Minifutbol Portal into an Athletic Broadcast / Sofascore-grade data-first sports hub with a clean News Bulletin, purple + green brand palette, TDV school logo, zero emojis (SVG icons only), fluid section/tab transitions, mobile-first ergonomics, and instant-updating Service Worker caching.

**Architecture:** Pure static ES modules (`React` + `htm` + Tailwind Play CDN). Design tokens, custom `ease-out` curves, view transitions, and reduced-motion rules live in `styles.css`. A new `components/icons.js` provides a single crisp SVG icon system. `app.js` manages a 4-tab navigation shell with sliding active indicators and animated view transitions. `components/Dashboard.js` becomes a dense, real-data Sofascore matchday hub + News Bulletin.

**Tech Stack:** React (ESM via esm.sh), `htm`, Tailwind CSS Play CDN, Google Fonts (`Barlow Condensed` + `Barlow`), CSS Transitions/Animations, Service Worker (`sw.js`).

**Spec:** `docs/superpowers/specs/2026-12-16-tdv-sports-redesign-design.md`

## Global Constraints
- Preserve Purple (`#7C3AED` / `#8B5CF6`) + Green (`#10B981` / `#34D399`) palette and TDV BTL logo (`assets/tdv-logo.png`).
- Zero raw emojis in UI chrome (`components/icons.js` SVG icons only).
- Zero `transition: all`; animate GPU properties (`transform`, `opacity`) with `cubic-bezier(0.23, 1, 0.32, 1)` in 150–250ms.
- Gate hover lifts with `@media (hover: hover) and (pointer: fine)` and respect `@media (prefers-reduced-motion: reduce)`.
- Maintain `node build-check.js` compatibility (`--color-zinc-950`, `--color-zinc-900`, `--color-zinc-800`, `--color-zinc-50`, `--color-zinc-200`, `zinc-950`, `emerald`).
- Mobile 375px: zero horizontal scroll, 4-tab bottom bar with ≥44×44px touch targets and safe-area padding.

## Review Focus
- Empty division/year data (0 matches, 0 standings) renders clean empty states without NaN or broken layout.
- Mobile 375px header and tables never overflow horizontally.
- Rapid tab switching (`Home` → `Standings` → `Matches` → `Players`) transitions smoothly without stuck blur/opacity.
- Service Worker (`sw.js`) serves fresh deploys on reload (Network-First for HTML/JS/CSS).
- Light mode & Dark mode both maintain ≥4.5:1 text contrast.

---

### Task 1: Design Tokens, Typography, Motion System & Service Worker
- Modify `index.html` (add `Barlow Condensed` + `Barlow` fonts, update `tailwind.config`, fix viewport meta zoom accessibility, tighten top ecosystem bar).
- Modify `styles.css` (Athletic Broadcast tokens, GPU-only transitions, view transition keyframes, stagger utilities, sliding tab indicator styles, `@media (hover: hover)` and `prefers-reduced-motion`).
- Modify `sw.js` (bump to `tdv-tournament-v2`, switch JS/CSS/HTML to Network-First with cache fallback).

### Task 2: Unified SVG Icon Kit (`components/icons.js`)
- Create `components/icons.js` exporting crisp, stroke-aligned SVG icons (`IconHome`, `IconTable`, `IconBall`, `IconUsers`, `IconTrophy`, `IconNews`, `IconChevronRight`, `IconCalendar`, `IconPlay`, `IconSpark`, `IconShield`, `IconSearch`, `IconSun`, `IconMoon`, `IconAdmin`, `IconTarget`, `IconAssist`, `IconPitch`).

### Task 3: App Shell, 4-Tab Sliding Nav & Mobile Bottom Bar (`app.js`)
- Update `app.js` to 4 core tabs (`Home`, `Standings`, `Matches`, `Players`), compact Admin icon button in header right when authorized.
- Implement sliding active indicator on Desktop Nav and crisp active state on Mobile 4-tab Bottom Bar (≥44px touch targets).
- Wrap rendered tab content in an animated view-transition container (`key={activeTab}` with smooth 220ms `viewEnter` animation).
- Replace FontAwesome/emoji icons in shell with `components/icons.js` SVG icons.

### Task 4: Sofascore Data-First Home + News Bulletin (`components/Dashboard.js`)
- Rebuild `components/Dashboard.js` from scratch:
  - Compact Athletic Broadcast header strip with TDV BTL logo, active season/division badge, and live quick metrics (`tabular-nums`).
  - 2-column responsive grid (`lg:grid-cols-12`):
    - Left (`lg:col-span-7`): Recent Matches scoreboard list (clickable → `MatchAnalyticsModal`) + Mini Standings Top 5 table (1-click link to `Standings`).
    - Right (`lg:col-span-5`): School Football News Bulletin (editorial real tournament updates + automatic latest match/leader brief, zero fake AI slop) + Top Rated / Top Scorers compact Sofascore cards.
  - Zero emojis, sharp `rounded-lg` cards, 35ms stagger entrances, tactile press states.

### Task 5: Polish Standings, Matches & Players UI
- Update `components/Standings.js`, `components/Matches.js`, `components/Players.js` to match the Athletic Broadcast visual language (sharper `rounded-lg` surfaces, `font-display` headings, `tabular-nums`, SVG icons where emojis existed, smooth Cədvəl ↔ Pley-off tab transitions).

### Task 6: Verification & Deploy
- Run `node build-check.js` and fix any issues.
- Start a local server and verify Desktop (`1440px`) and Mobile (`375px`) via browser check.
- Commit and push to `main` for automatic Vercel production deploy.
