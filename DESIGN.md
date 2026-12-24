# DESIGN.md — TDV BTL Football (v4)

Single Source of Truth for the **TDV BTL Məktəb Mini-Futbol Turniri** platform.
Every public screen, component, and modal MUST obey these tokens and rules.

## 1. Visual Direction
**FotMob / Sofascore Stadium Utility × TDV Royal Purple Brand Chrome** — deep stadium midnight surfaces for crisp data readability, anchored by TDV's signature royal purple (`#38003C` / `#28002C`) in the top brand bar, boot intro, and featured hero chrome.
Zero neon glows, zero floating `blur-3xl` orbs, zero nested card-itis.

## 2. Color Tokens (3-Layer System)

### Dark Mode (Default — Stadium Midnight)
- `--bg-canvas`: `#090D16` (deep stadium midnight navy-slate)
- `--bg-surface`: `#101724` (flat structural panels, tables, match lists)
- `--bg-elevated`: `#172133` (section headers, hover rows, modals)
- `--bg-subtle`: `#1F2C44` (segmented tracks, badge backing)
- `--border-hairline`: `rgba(148, 163, 184, 0.14)`
- `--border-strong`: `rgba(148, 163, 184, 0.26)`
- `--text-primary`: `#F8FAFC`
- `--text-secondary`: `#A5B4C8`
- `--text-muted`: `#8A9BB3` (WCAG 2.1 AA ≥ 4.5:1 on surface & elevated)

### Light Mode
- `--bg-canvas`: `#F4F6F8`
- `--bg-surface`: `#FFFFFF`
- `--bg-elevated`: `#ECEFF3`
- `--bg-subtle`: `#E4E8EE`
- `--border-hairline`: `rgba(11, 13, 16, 0.08)`
- `--border-strong`: `rgba(11, 13, 16, 0.16)`
- `--text-primary`: `#0B0D10`
- `--text-secondary`: `#4B5563`
- `--text-muted`: `#6B7280`

### Brand Chrome & 4 Semantic Sports Accents
- `--brand-purple`: `#38003C` / `--brand-purple-deep`: `#28002C` (header bar, boot intro, hero badge ONLY — never on data tables)
- `--accent`: `#22C55E` (pitch green — active states, goals, wins; paired with `--accent-ink: #052E16`)
- `--gold`: `#FBBF24` (#1 rank medallion, champions, biggest win)
- `--sky`: `#38BDF8` (#2 rank medallion, Elo ratings, playmakers, seasons)
- `--crimson`: `#FB7185` (video highlights, losses, red cards)

## 3. Typography
- **Display & Scores:** `'Space Grotesk', 'PremierLeague-Bold', system-ui, sans-serif` (`letter-spacing: -0.025em`)
- **UI & Azerbaijani Copy:** `'Inter', system-ui, sans-serif` (crisp `ə, ğ, ı, ö, ş, ü, ç`)
- **Broadcast Scorebar:** `'Pack Poppins'` (local TTF for `SmartScorebar.js`)
- **Numerals:** `font-variant-numeric: tabular-nums` on every score, minute, rank, point, goal, and rating.

## 4. Layout, Motion & Mobile-Native Baseline
- **Hairlines over Boxes:** Match rows, standings, and players use `tdv-surface` + `1px` hairline dividers.
- **Sticky Tables:** Rank column `w-11` (`44px`, `.sticky-rank`) + Team/Player column `.sticky-col` (`left: 44px` + right edge shadow).
- **Motion:** `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, GPU-only directional tab transitions (`170ms`), `prefers-reduced-motion` supported.
- **Mobile:** `100dvh`, `viewport-fit=cover`, `font-size: 16px !important` on coarse pointers, `hoverOnlyWhenSupported: true`, `min-h-[44px]` tap targets.
