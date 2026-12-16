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

// Restrained, Apple/UEFA-grade translucent class emblems (subtle accent tint + crisp ring, never loud neon fills)
const CLASS_PALETTES = {
  A: { bg: 'bg-rose-500/12', border: 'border-rose-400/35', dot: 'bg-rose-400', text: 'text-rose-100', pill: 'bg-rose-500/10 text-rose-300 border-rose-400/25' },
  B: { bg: 'bg-blue-500/12', border: 'border-blue-400/35', dot: 'bg-blue-400', text: 'text-blue-100', pill: 'bg-blue-500/10 text-blue-300 border-blue-400/25' },
  C: { bg: 'bg-emerald-500/12', border: 'border-emerald-400/35', dot: 'bg-emerald-400', text: 'text-emerald-100', pill: 'bg-emerald-500/10 text-emerald-300 border-emerald-400/25' },
  D: { bg: 'bg-amber-500/12', border: 'border-amber-300/35', dot: 'bg-amber-300', text: 'text-amber-100', pill: 'bg-amber-500/10 text-amber-200 border-amber-300/25' },
  E: { bg: 'bg-purple-500/12', border: 'border-purple-400/35', dot: 'bg-purple-400', text: 'text-purple-100', pill: 'bg-purple-500/10 text-purple-200 border-purple-400/25' },
  F: { bg: 'bg-sky-500/12', border: 'border-sky-400/35', dot: 'bg-sky-400', text: 'text-sky-100', pill: 'bg-sky-500/10 text-sky-200 border-sky-400/25' },
  G: { bg: 'bg-teal-500/12', border: 'border-teal-400/35', dot: 'bg-teal-400', text: 'text-teal-100', pill: 'bg-teal-500/10 text-teal-200 border-teal-400/25' },
  H: { bg: 'bg-indigo-500/12', border: 'border-indigo-400/35', dot: 'bg-indigo-400', text: 'text-indigo-100', pill: 'bg-indigo-500/10 text-indigo-200 border-indigo-400/25' }
};

export function getClassPalette(teamName) {
  const str = String(teamName || '').toUpperCase();
  const letterMatch = str.match(/[A-H]/);
  const key = letterMatch ? letterMatch[0] : 'E';
  return CLASS_PALETTES[key] || CLASS_PALETTES.E;
}

export const ClassCrest = ({ name, size = 'sm' }) => {
  const palette = getClassPalette(name);
  const raw = String(name || '?').replace(/\s+/g, '').toUpperCase();
  const letter = (raw.match(/[A-Z]/) || [raw.slice(0, 1)])[0];
  const sizeClass =
    size === 'lg'
      ? 'w-8 h-8 text-xs'
      : size === 'md'
        ? 'w-7 h-7 text-[11px]'
        : 'w-5 h-5 text-[10px]';

  return html`
    <span
      className=${`inline-flex items-center justify-center shrink-0 rounded-full ${palette.bg} ${palette.border} ${palette.text} border font-display font-extrabold tracking-tight ${sizeClass}`}
    >
      ${letter}
    </span>
  `;
};
