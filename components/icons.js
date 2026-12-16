/**
 * ============================================================================
 * FAYL ADI: components/icons.js
 * MƏQSƏDİ: Vahid, kəskin SVG ikon dəsti (0 Emoji — Athletic Broadcast UI)
 * ============================================================================
 */
import React from 'react';
import htm from 'htm';

const html = htm.bind(React.createElement);

const SvgBase = ({ className = 'w-4 h-4', children, ...rest }) => html`
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className=${`shrink-0 ${className}`}
    ...${rest}
  >
    ${children}
  </svg>
`;

export const IconHome = (props) => html`
  <${SvgBase} ...${props}>
    <path d="M3 10.5L12 3l9 7.5" />
    <path d="M5 9.5V20a1 1 0 001 1h4.5v-6h3v6H18a1 1 0 001-1V9.5" />
  <//>
`;

export const IconTable = (props) => html`
  <${SvgBase} ...${props}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M3 9.5h18" />
    <path d="M9 9.5V20" />
    <path d="M3 14.5h18" />
  <//>
`;

export const IconBall = (props) => html`
  <${SvgBase} ...${props}>
    <circle cx="12" cy="12" r="9" />
    <polygon points="12 7.5 16 10.4 14.5 15 9.5 15 8 10.4" />
    <path d="M12 3v4.5M19.8 7.5L16 10.4M17.3 19.3L14.5 15M6.7 19.3L9.5 15M4.2 7.5L8 10.4" />
  <//>
`;

export const IconUsers = (props) => html`
  <${SvgBase} ...${props}>
    <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
    <circle cx="9" cy="7" r="3.5" />
    <path d="M22 21v-2a4 4 0 00-3-3.87" />
    <path d="M16 3.13a3.5 3.5 0 010 6.75" />
  <//>
`;

export const IconTrophy = (props) => html`
  <${SvgBase} ...${props}>
    <path d="M6 9H4.5a2.5 2.5 0 010-5H6" />
    <path d="M18 9h1.5a2.5 2.5 0 000-5H18" />
    <path d="M4 22h16" />
    <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
    <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
    <path d="M18 2H6v7a6 6 0 0012 0V2z" />
  <//>
`;

export const IconNews = (props) => html`
  <${SvgBase} ...${props}>
    <path d="M4 22h16a2 2 0 002-2V4a2 2 0 00-2-2H8a2 2 0 00-2 2v16a2 2 0 01-2 2zm0 0a2 2 0 01-2-2v-9c0-1.1.9-2 2-2h2" />
    <path d="M10 6h8" />
    <path d="M10 10h8" />
    <path d="M10 14h5" />
  <//>
`;

export const IconChevronRight = (props) => html`
  <${SvgBase} ...${props}>
    <path d="M9 18l6-6-6-6" />
  <//>
`;

export const IconCalendar = (props) => html`
  <${SvgBase} ...${props}>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  <//>
`;

export const IconPlay = (props) => html`
  <${SvgBase} ...${props}>
    <polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none" />
  <//>
`;

export const IconTarget = (props) => html`
  <${SvgBase} ...${props}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" />
  <//>
`;

export const IconAssist = (props) => html`
  <${SvgBase} ...${props}>
    <path d="M5 12h14" />
    <path d="M13 5l7 7-7 7" />
  <//>
`;

export const IconPitch = (props) => html`
  <${SvgBase} ...${props}>
    <rect x="2.5" y="5" width="19" height="14" rx="1.5" />
    <path d="M12 5v14" />
    <circle cx="12" cy="12" r="2.5" />
    <path d="M2.5 9h3v6h-3M21.5 9h-3v6h3" />
  <//>
`;

export const IconShield = (props) => html`
  <${SvgBase} ...${props}>
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  <//>
`;

export const IconAdmin = (props) => html`
  <${SvgBase} ...${props}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
  <//>
`;

export const IconChart = (props) => html`
  <${SvgBase} ...${props}>
    <path d="M3 3v18h18" />
    <path d="M7 15l4-4 3 3 5-6" />
  <//>
`;

export const IconBracket = (props) => html`
  <${SvgBase} ...${props}>
    <path d="M3 6h5v4H3M3 14h5v4H3M8 8h5v8H8M13 12h8" />
  <//>
`;

export const IconSearch = (props) => html`
  <${SvgBase} ...${props}>
    <circle cx="11" cy="11" r="7.5" />
    <path d="M20 20l-3.8-3.8" />
  <//>
`;

// Unique Football Club Shield Crest per Class (so 11C, 11F, 11A, 11H, 11D, 10F are instantly distinguishable)
const CLASS_PALETTES = {
  A: { bg: 'from-rose-600 to-red-800', border: 'border-rose-400/50', text: 'text-white', pill: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  B: { bg: 'from-blue-600 to-indigo-800', border: 'border-blue-400/50', text: 'text-white', pill: 'bg-blue-500/15 text-blue-300 border-blue-500/30' },
  C: { bg: 'from-emerald-500 to-teal-700', border: 'border-emerald-300/50', text: 'text-white', pill: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  D: { bg: 'from-amber-500 to-yellow-700', border: 'border-amber-300/50', text: 'text-zinc-950', pill: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  E: { bg: 'from-violet-600 to-purple-800', border: 'border-violet-400/50', text: 'text-white', pill: 'bg-violet-500/15 text-violet-300 border-violet-500/30' },
  F: { bg: 'from-cyan-500 to-sky-700', border: 'border-cyan-300/50', text: 'text-zinc-950', pill: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  G: { bg: 'from-teal-500 to-emerald-800', border: 'border-teal-300/50', text: 'text-white', pill: 'bg-teal-500/15 text-teal-300 border-teal-500/30' },
  H: { bg: 'from-fuchsia-600 to-rose-800', border: 'border-fuchsia-400/50', text: 'text-white', pill: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30' }
};

export function getClassPalette(teamName) {
  const str = String(teamName || '').toUpperCase();
  const letterMatch = str.match(/[A-H]/);
  const key = letterMatch ? letterMatch[0] : 'E';
  return CLASS_PALETTES[key] || CLASS_PALETTES.E;
}

export const ClassCrest = ({ name, size = 'sm' }) => {
  const palette = getClassPalette(name);
  const label = String(name || '?').replace(/\s+/g, '').slice(0, 4).toUpperCase();
  const sizeClass =
    size === 'lg'
      ? 'w-9 h-9 text-xs'
      : size === 'md'
        ? 'w-7 h-7 text-[10px]'
        : 'w-6 h-6 text-[9px]';

  return html`
    <span
      className=${`inline-flex items-center justify-center shrink-0 rounded-lg bg-gradient-to-br ${palette.bg} ${palette.border} ${palette.text} border font-display font-extrabold tracking-tight shadow-sm ${sizeClass}`}
      style=${{ clipPath: 'polygon(12% 0%, 88% 0%, 100% 18%, 100% 72%, 50% 100%, 0% 72%, 0% 18%)' }}
    >
      ${label}
    </span>
  `;
};
