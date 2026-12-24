// TDV BTL Football — Core UI Primitives (v2 Graphite Sports)
// Flat, high-contrast, zero glow, zero card-itis.

import React from 'react';
import htm from 'htm';

const html = htm.bind(React.createElement);

export const Badge = ({ children, variant = 'default', className = '' }) => {
  const variants = {
    default: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)]',
    primary: 'bg-[var(--accent-soft)] text-[var(--accent)] border-transparent',
    brand: 'bg-[var(--accent-soft)] text-[var(--accent)] border-transparent',
    success: 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 border-transparent',
    warning: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-transparent',
    danger: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-transparent',
    info: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-transparent'
  };

  return html`
    <span className=${`inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] text-[10px] font-bold uppercase tracking-wider border whitespace-nowrap ${variants[variant] || variants.default} ${className}`}>
      ${children}
    </span>
  `;
};

export const Button = ({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  disabled = false,
  className = '',
  icon = null,
  type = 'button',
  title = ''
}) => {
  const sizeClasses = {
    xs: 'px-2.5 py-1 text-[11px] gap-1 rounded-[6px] min-h-[28px]',
    sm: 'px-3 py-1.5 text-xs gap-1.5 rounded-[8px] min-h-[34px]',
    md: 'px-4 py-2 text-xs gap-2 rounded-[8px] min-h-[40px]',
    lg: 'px-5 py-2.5 text-sm gap-2 rounded-[10px] min-h-[44px]'
  };

  const variantClasses = {
    primary: 'bg-[var(--accent)] hover:opacity-90 text-[var(--accent-ink)] border border-transparent',
    secondary: 'bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-hairline)]',
    outline: 'bg-transparent hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)]',
    ghost: 'bg-transparent hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent',
    danger: 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 border border-rose-500/25'
  };

  return html`
    <button
      type=${type}
      onClick=${onClick}
      disabled=${disabled}
      title=${title}
      className=${`inline-flex items-center justify-center font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed pressable ${sizeClasses[size] || sizeClasses.md} ${variantClasses[variant] || variantClasses.primary} ${className}`}
    >
      ${icon && html`<i className=${`${icon} text-[11px]`} aria-hidden="true"></i>`}
      ${children}
    </button>
  `;
};

export const Card = ({ children, className = '', hover = false, onClick = null }) => {
  return html`
    <div
      onClick=${onClick}
      className=${`tdv-surface p-4 ${hover ? 'tdv-row-interactive' : ''} ${onClick ? 'cursor-pointer pressable' : ''} ${className}`}
    >
      ${children}
    </div>
  `;
};

export const EmptyState = ({
  icon = 'fas fa-futbol',
  title = 'Məlumat tapılmadı',
  description = 'Bu seçim üzrə hazırda aktiv qeyd yoxdur.',
  action = null
}) => {
  return html`
    <div className="py-12 px-6 text-center max-w-sm mx-auto flex flex-col items-center justify-center animate-fadeIn">
      <div className="w-11 h-11 rounded-[10px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-base text-[var(--text-muted)] mb-3">
        <i className=${icon} aria-hidden="true"></i>
      </div>
      <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-1">${title}</h3>
      <p className="text-xs text-[var(--text-secondary)] leading-relaxed mb-4">${description}</p>
      ${action}
    </div>
  `;
};

export const Skeleton = ({ className = 'h-4 w-full' }) =>
  React.createElement('div', { className: 'skeleton-pulse rounded-[5px] ' + className });

/**
 * Clean flat crest badge — high contrast on dark & light, deterministic tint per team.
 */
export const TeamBadge = ({ teamName, className = 'w-7 h-7 text-[10px]' }) => {
  const safeName = String(teamName || '?').trim() || '?';
  const hash = safeName.split('').reduce((a, b) => a + b.charCodeAt(0), 0);

  const tints = [
    '#16A34A', '#0284C7', '#D97706', '#DC2626',
    '#0D9488', '#4F46E5', '#EA580C', '#475569'
  ];
  const bg = safeName === '?' ? '#334155' : tints[hash % tints.length];
  const label = safeName.length <= 4 ? safeName.toUpperCase() : safeName.slice(0, 3).toUpperCase();

  return html`
    <span
      title=${safeName}
      aria-hidden="true"
      className=${`inline-flex items-center justify-center shrink-0 rounded-full font-display font-bold text-white tracking-tight select-none border border-white/15 ${className}`}
      style=${{ backgroundColor: bg }}
    >
      ${label}
    </span>
  `;
};

/**
 * Clean site crest logo — no pulsing neon halo.
 */
export const SiteLogo = ({ className = 'w-8 h-8' }) => {
  return html`
    <span className=${`inline-flex items-center justify-center shrink-0 rounded-full overflow-hidden bg-white border border-[var(--border-hairline)] p-0.5 ${className}`}>
      <img src="assets/tdv-logo.png" className="w-full h-full object-contain" alt="TDV BTL" />
    </span>
  `;
};
