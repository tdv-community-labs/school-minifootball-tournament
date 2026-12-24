# DESIGN.md — TDV BTL Football (v2)

Single Source of Truth for the **TDV BTL Məktəb Mini-Futbol Turniri** redesign.
Every public screen, component, and modal MUST obey these tokens and rules.

## 1. Visual Direction
**FotMob / Sofascore utility-first sports interface** — calm, dense, high-contrast, dark graphite by default with a clean light theme equivalent.
Zero neon glows, zero purple/indigo gradients, zero "card-itis".

## 2. Color Tokens (3-Layer System)

### Dark Mode (Default)
- `--bg-canvas`: `#0B0D10` (deep graphite page background)
- `--bg-surface`: `#111418` (flat structural regions, tables, match lists)
- `--bg-elevated`: `#181C22` (sticky headers, league group bars, hover rows, modals)
- `--bg-subtle`: `#1F242C` (segmented control track, crest backing)
- `--border-hairline`: `rgba(255, 255, 255, 0.08)` (1px dividers between rows/sections)
- `--border-strong`: `rgba(255, 255, 255, 0.16)` (focused inputs, modal edges)
- `--text-primary`: `#F3F5F7`
- `--text-secondary`: `#9AA4B2`
- `--text-muted`: `#6B7482`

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

### Semantic & Sports Accents
- `--accent`: `#22C55E` (sports pitch green — active tab indicator, live dot, primary action)
- `--accent-hover`: `#16A34A`
- `--accent-soft`: `rgba(34, 197, 94, 0.14)`
- `--accent-ink`: `#052E16` (high-contrast text on `--accent` fill)
- `--status-win`: `#22C55E` (paired with `W` / `Q`)
- `--status-draw`: `#94A3B8` (paired with `D` / `H`)
- `--status-loss`: `#EF4444` (paired with `L` / `M`)
- `--status-warn`: `#F59E0B` (yellow card, qualification boundary)
- `--status-danger`: `#EF4444` (red card, error, knockout exit)

### Sofascore Rating Ramp
- `>= 9.0`: `#0284C7` (world-class blue)
- `>= 8.0`: `#0EA5E9` (cyan-blue)
- `>= 7.0`: `#22C55E` (green)
- `>= 6.5`: `#EAB308` (amber)
- `>= 6.0`: `#F97316` (orange)
- `< 6.0`: `#EF4444` (red)

## 3. Typography
- **Display & Big Scores:** `'Space Grotesk', 'PremierLeague-Bold', system-ui, sans-serif` (`letter-spacing: -0.025em`)
- **UI, Tables & Azerbaijani Copy:** `'Inter', system-ui, sans-serif` (native crisp rendering for `ə, ğ, ı, ö, ş, ü, ç`)
- **Numerals:** `font-variant-numeric: tabular-nums` on EVERY score, minute, ranking, point, goal, and rating.
- **Scale:** Page title `22–28px`, Section header `13px uppercase tracking-[0.06em]` muted, Row text `14px`, Meta/table header `11–12px`, Body base `16px` inputs (prevents iOS zoom).

## 4. Layout & Surface Rules (Anti-AI-Slop)
- **Hairlines over Boxes:** Match rows, standings rows, player rows, and leaders live on a single flat `--bg-surface` separated by `1px solid var(--border-hairline)`. Never wrap every item in `rounded-xl border p-6`.
- **Border Radius Hierarchy:**
  - App chrome / containers: `10px–12px`
  - Controls / buttons / pills: `8px`
  - Badges / form chips / rating pills: `4px–6px`
  - Avatars / club crests: `full` or clean shield
- **No Glows / No Glass Spam:** Ban decorative `box-shadow` neon halos, `blur-3xl` orbs, and `backdrop-blur` over opaque surfaces. Only sticky header & modals use subtle translucency.
- **Compact Sports Density:** Match row height `52px–60px`, table row height `40px–44px`, max content width `1200px` (`max-w-[1200px]`).

## 5. Motion & Mobile-Native Baseline
- **Curves:** `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`, `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`. Never `ease-in`.
- **Press feedback:** `:active { transform: scale(0.97) }` in `120ms`.
- **Hover gating:** `@media (hover: hover) and (pointer: fine)`.
- **Viewport:** `100dvh`, `viewport-fit=cover`, `env(safe-area-inset-*)`, `-webkit-tap-highlight-color: transparent`, `touch-action: manipulation`, min `44x44px` tap targets on mobile.
- **Reduced motion:** Respect `@media (prefers-reduced-motion: reduce)`.
