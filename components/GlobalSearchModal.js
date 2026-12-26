/**
 * ============================================================================
 * FAYL ADI: components/GlobalSearchModal.js
 * MƏQSƏDİ: Sofascore Tipli Bölməli Qlobal Axtarış (Hamısı | Siniflər | Oyunçular | Matçlar)
 * ============================================================================
 */
import React, { useState, useEffect, useRef } from 'react';
import htm from 'htm';
import { db, getSofascoreBadgeStyle } from '../services/database.js';
import { t as fallbackT } from '../services/i18n.js';
import { IconSearch, IconUsers, IconShield, IconBall, IconChevronRight } from './icons.js';

const html = htm.bind(React.createElement);

export default function GlobalSearchModal({
  isOpen,
  onClose,
  onSelectPlayer,
  onSelectClass,
  onSelectMatch,
  activeYear = '2022-2023',
  lang = 'en',
  t = (k) => fallbackT(k, lang)
}) {
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'classes' | 'players' | 'matches'
  const [results, setResults] = useState({ players: [], classes: [], matches: [] });
  const [browseData, setBrowseData] = useState({ classes: [], players: [] });
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);

  // Focus input & preload quick browse classes/players on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        if (inputRef.current) inputRef.current.focus();
      }, 40);

      Promise.all([db.getClasses(activeYear), db.getPlayers(activeYear)])
        .then(([cls, pls]) => {
          const uniqueClasses = Array.from(
            new Map((cls || []).map((c) => [c.name, c])).values()
          );
          const topPlayers = (pls || [])
            .filter((p) => !p.isOwnGoal && !/avtoqol|özünə qol|ö\.q/i.test(p.name || ''))
            .sort((a, b) => Number(b.overallRating || 0) - Number(a.overallRating || 0))
            .slice(0, 12);
          setBrowseData({ classes: uniqueClasses, players: topPlayers });
        })
        .catch(() => {});
    } else {
      setQuery('');
      setActiveFilter('all');
      setResults({ players: [], classes: [], matches: [] });
    }
  }, [isOpen, activeYear]);

  // Handle ESC key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Debounced live search (1+ characters)
  useEffect(() => {
    if (!query || query.trim().length < 1) {
      setResults({ players: [], classes: [], matches: [] });
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(() => {
      db.searchAll(query.trim())
        .then((res) => {
          setResults(res || { players: [], classes: [], matches: [] });
          setLoading(false);
        })
        .catch((err) => {
          console.error('Global search error:', err);
          setLoading(false);
        });
    }, 120);

    return () => clearTimeout(timer);
  }, [query]);

  if (!isOpen) return null;

  const hasQuery = query.trim().length > 0;
  const totalResults =
    results.players.length + results.classes.length + results.matches.length;

  const handleEnterSelect = (e) => {
    if (e.key !== 'Enter') return;
    if ((activeFilter === 'all' || activeFilter === 'classes') && results.classes.length > 0) {
      const c = results.classes[0];
      onClose();
      onSelectClass && onSelectClass(c.name, c.year || activeYear, c.division);
    } else if ((activeFilter === 'all' || activeFilter === 'players') && results.players.length > 0) {
      onClose();
      onSelectPlayer && onSelectPlayer(results.players[0].name);
    } else if ((activeFilter === 'all' || activeFilter === 'matches') && results.matches.length > 0) {
      onClose();
      onSelectMatch && onSelectMatch(results.matches[0]);
    }
  };

  const tabs = [
    { id: 'all', label: lang === 'az' ? 'Hamısı' : 'All', count: hasQuery ? totalResults : null },
    { id: 'classes', label: lang === 'az' ? 'Siniflər' : 'Classes', count: hasQuery ? results.classes.length : browseData.classes.length },
    { id: 'players', label: lang === 'az' ? 'Oyunçular' : 'Players', count: hasQuery ? results.players.length : browseData.players.length },
    { id: 'matches', label: lang === 'az' ? 'Matçlar' : 'Matches', count: hasQuery ? results.matches.length : null }
  ];

  const showClasses = activeFilter === 'all' || activeFilter === 'classes';
  const showPlayers = activeFilter === 'all' || activeFilter === 'players';
  const showMatches = activeFilter === 'all' || activeFilter === 'matches';

  return html`
    <div
      role="dialog"
      aria-modal="true"
      aria-label=${lang === 'az' ? 'Qlobal axtarış' : 'Global search'}
      className="fixed inset-0 z-50 overflow-y-auto bg-black/75 backdrop-blur-md flex items-start justify-center p-3 sm:p-6 pt-10 sm:pt-16"
      onClick=${(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="view-transition-enter bg-white dark:bg-[#11131B] rounded-2xl max-w-2xl w-full shadow-2xl border border-zinc-200 dark:border-white/[0.12] overflow-hidden flex flex-col max-h-[84vh]">
        <!-- Search Input Bar -->
        <div className="p-4 border-b border-zinc-200 dark:border-white/[0.08] flex items-center gap-3 bg-zinc-50 dark:bg-[#0B0D13]">
          <${IconSearch} className="w-5 h-5 text-[var(--accent)] shrink-0" />
          <input
            ref=${inputRef}
            type="text"
            value=${query}
            onChange=${(e) => setQuery(e.target.value)}
            onKeyDown=${handleEnterSelect}
            aria-label=${lang === 'az' ? 'Sinif, oyunçu və ya matç axtarın' : 'Search class, player, or match'}
            placeholder=${lang === 'az'
              ? 'Sinif, oyunçu və ya matç axtarın... (Məs: 11A, 10F, Taleh)'
              : 'Search class, player, or match... (e.g. 11A, 10F, Taleh)'}
            className="flex-1 min-w-0 bg-transparent text-sm sm:text-base font-semibold text-zinc-900 dark:text-white placeholder-zinc-400 focus-visible:outline-2 focus-visible:outline-[var(--accent)] rounded"
          />
          ${loading && html`
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-[var(--border-hairline)] border-t-transparent shrink-0"></div>
          `}
          ${query && html`
            <button
              type="button"
              onClick=${() => setQuery('')}
              className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1 cursor-pointer"
              aria-label="Clear"
            >
              <i className="fas fa-times-circle text-sm"></i>
            </button>
          `}
          <button
            type="button"
            onClick=${onClose}
            aria-label=${lang === 'az' ? 'Axtarışı bağla' : 'Close search'}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[11px] font-bold uppercase text-zinc-600 dark:text-zinc-300 bg-zinc-200/80 dark:bg-white/[0.07] hover:bg-zinc-300 dark:hover:bg-white/[0.14] px-2.5 py-1 rounded-md cursor-pointer"
          >
            ESC
          </button>
        </div>

        <!-- Sofascore Category Tabs (All | Classes | Players | Matches) -->
        <div className="px-4 py-2.5 border-b border-zinc-200 dark:border-white/[0.07] bg-zinc-50/50 dark:bg-[#0D0F16] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          ${tabs.map(
            (tab) => html`
              <button
                key=${tab.id}
                type="button"
                onClick=${() => setActiveFilter(tab.id)}
                className=${`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-display text-xs font-bold uppercase tracking-wider whitespace-nowrap cursor-pointer pressable ${
                  activeFilter === tab.id
                    ? 'bg-[var(--accent)] text-white shadow-xs'
                    : 'bg-zinc-100 dark:bg-white/[0.05] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                <span>${tab.label}</span>
                ${tab.count !== null && html`
                  <span className=${`text-[10px] px-1.5 py-0.2 rounded tabular-nums ${
                    activeFilter === tab.id
                      ? 'bg-white/20 text-white'
                      : 'bg-zinc-200 dark:bg-white/[0.08] text-zinc-600 dark:text-zinc-300'
                  }`}>
                    ${tab.count}
                  </span>
                `}
              </button>
            `
          )}
        </div>

        <!-- Search Body -->
        <div className="p-4 overflow-y-auto flex-1 space-y-5">
          <!-- BROWSE MODE (When input is empty: Instant Siniflər & Top Oyunçular) -->
          ${!hasQuery && html`
            <div className="space-y-5">
              ${showClasses && browseData.classes.length > 0 && html`
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-[var(--accent)] dark:text-[var(--accent)]">
                      <${IconShield} className="w-3.5 h-3.5" />
                      ${lang === 'az' ? `Siniflər (${activeYear})` : `Classes (${activeYear})`}
                    </span>
                    <span className="text-[10px] font-semibold text-zinc-400">
                      ${lang === 'az' ? 'Profil üçün kliklə' : 'Click for profile'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                    ${browseData.classes.map(
                      (cls) => html`
                        <button
                          key=${cls.id || cls.name}
                          type="button"
                          onClick=${() => {
                            onClose();
                            onSelectClass && onSelectClass(cls.name, activeYear, cls.division);
                          }}
                          className="px-3 py-2.5 rounded-xl bg-zinc-100/80 dark:bg-white/[0.04] hover:bg-[var(--accent-soft)] border border-zinc-200/80 dark:border-white/[0.08] hover:border-[var(--border-hairline)] font-display text-base font-extrabold text-zinc-900 dark:text-white flex items-center justify-between cursor-pointer pressable group"
                        >
                          <span className="truncate">${cls.name}</span>
                          <${IconChevronRight} className="w-3.5 h-3.5 text-zinc-400 group-hover:text-[var(--accent)] shrink-0" />
                        </button>
                      `
                    )}
                  </div>
                </div>
              `}

              ${showPlayers && browseData.players.length > 0 && html`
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      <${IconUsers} className="w-3.5 h-3.5" />
                      ${lang === 'az' ? 'Top Oyunçular' : 'Top Players'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    ${browseData.players.map(
                      (p) => html`
                        <button
                          key=${p.id || p.name}
                          type="button"
                          onClick=${() => {
                            onClose();
                            onSelectPlayer && onSelectPlayer(p.name);
                          }}
                          className="p-2.5 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-emerald-500/10 border border-zinc-200/80 dark:border-white/[0.07] hover:border-emerald-500/40 flex items-center justify-between gap-2 text-left cursor-pointer pressable group"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-zinc-900 dark:text-white group-hover:text-emerald-500 truncate">
                              ${p.name}
                            </div>
                            <div className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
                              ${p.class} • ${p.goals || 0}G / ${p.assists || 0}A
                            </div>
                          </div>
                          <span className=${`px-2 py-0.5 rounded-md font-display text-xs font-extrabold tabular-nums shrink-0 ${getSofascoreBadgeStyle(p.overallRating || 6.5)}`}>
                            ${p.overallRating || 6.5}
                          </span>
                        </button>
                      `
                    )}
                  </div>
                </div>
              `}

              ${activeFilter === 'matches' && html`
                <div className="py-8 text-center text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  ${lang === 'az' ? 'Matç tapmaq üçün komanda adı yazın (məs: 11A, 10F, Final).' : 'Type a team or stage name to search matches (e.g. 11A, Final).'}
                </div>
              `}
            </div>
          `}

          <!-- NO RESULTS -->
          ${hasQuery && !loading && totalResults === 0 && html`
            <div className="py-10 text-center space-y-1.5">
              <${IconSearch} className="w-8 h-8 text-zinc-400 mx-auto opacity-50" />
              <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
                "${query}" ${lang === 'az' ? 'üzrə nəticə tapılmadı' : 'not found'}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                ${lang === 'az' ? 'Başqa sinif və ya oyunçu adı sınayın.' : 'Try another class or player name.'}
              </p>
            </div>
          `}

          <!-- RESULTS: CLASSES / TEAMS -->
          ${hasQuery && showClasses && results.classes.length > 0 && html`
            <div className="space-y-2">
              <div className="flex items-center justify-between pb-1 border-b border-zinc-200/80 dark:border-white/[0.07]">
                <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-[var(--accent)] dark:text-[var(--accent)]">
                  <${IconShield} className="w-3.5 h-3.5" />
                  ${lang === 'az' ? 'Siniflər / Komandalar' : 'Classes / Teams'}
                </span>
                <span className="text-[10px] font-bold text-zinc-400 tabular-nums">${results.classes.length}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${results.classes.map(
                  (c) => html`
                    <button
                      key=${`${c.name}_${c.year || ''}_${c.division || ''}`}
                      type="button"
                      onClick=${() => {
                        onClose();
                        onSelectClass && onSelectClass(c.name, c.year || activeYear, c.division);
                      }}
                      className="p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-[var(--accent-soft)] border border-zinc-200/80 dark:border-white/[0.08] hover:border-[var(--border-hairline)] flex items-center justify-between gap-2 text-left cursor-pointer pressable group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-[var(--accent-soft)] border border-[var(--border-hairline)] text-[var(--accent)] dark:text-[var(--accent)] font-display text-sm font-extrabold flex items-center justify-center shrink-0">
                          ${String(c.name || '?').slice(0, 3)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-display text-base font-extrabold text-zinc-900 dark:text-white group-hover:text-[var(--accent)] truncate">
                            ${c.name} ${lang === 'az' ? 'Sinfi' : ''}
                          </div>
                          <div className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 truncate">
                            ${c.years ? c.years.join(' • ') : (c.year || activeYear)}
                          </div>
                        </div>
                      </div>
                      <${IconChevronRight} className="w-4 h-4 text-zinc-400 group-hover:text-[var(--accent)] shrink-0" />
                    </button>
                  `
                )}
              </div>
            </div>
          `}

          <!-- RESULTS: PLAYERS -->
          ${hasQuery && showPlayers && results.players.length > 0 && html`
            <div className="space-y-2">
              <div className="flex items-center justify-between pb-1 border-b border-zinc-200/80 dark:border-white/[0.07]">
                <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  <${IconUsers} className="w-3.5 h-3.5" />
                  ${lang === 'az' ? 'Oyunçular' : 'Players'}
                </span>
                <span className="text-[10px] font-bold text-zinc-400 tabular-nums">${results.players.length}</span>
              </div>

              <div className="space-y-1.5">
                ${results.players.map(
                  (p) => html`
                    <button
                      key=${p.normalizedName || p.name}
                      type="button"
                      onClick=${() => {
                        onClose();
                        onSelectPlayer && onSelectPlayer(p.name);
                      }}
                      className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-emerald-500/10 border border-zinc-200/80 dark:border-white/[0.07] hover:border-emerald-500/40 flex items-center justify-between gap-3 text-left cursor-pointer pressable group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-emerald-500/12 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 font-display text-sm font-extrabold flex items-center justify-center shrink-0 uppercase">
                          ${(p.name || '?').slice(0, 2)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-bold text-zinc-900 dark:text-white group-hover:text-emerald-500 truncate">
                              ${p.name}
                            </span>
                            ${p.classes && p.classes.length > 0 && html`
                              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-zinc-200/80 dark:bg-white/[0.07] text-zinc-700 dark:text-zinc-300">
                                ${p.classes.join(', ')}
                              </span>
                            `}
                          </div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                            ${(p.years || []).join(' • ')}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        ${p.totalGoals > 0 && html`
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-display text-xs font-extrabold tabular-nums">
                            ${p.totalGoals}G
                          </span>
                        `}
                        ${p.avgRating && html`
                          <span className=${`px-2 py-0.5 rounded-md font-display text-xs font-extrabold tabular-nums ${getSofascoreBadgeStyle(p.avgRating)}`}>
                            ${p.avgRating}
                          </span>
                        `}
                        <${IconChevronRight} className="w-4 h-4 text-zinc-400 group-hover:text-emerald-400" />
                      </div>
                    </button>
                  `
                )}
              </div>
            </div>
          `}

          <!-- RESULTS: MATCHES -->
          ${hasQuery && showMatches && results.matches.length > 0 && html`
            <div className="space-y-2">
              <div className="flex items-center justify-between pb-1 border-b border-zinc-200/80 dark:border-white/[0.07]">
                <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                  <${IconBall} className="w-3.5 h-3.5" />
                  ${lang === 'az' ? 'Matçlar' : 'Matches'}
                </span>
                <span className="text-[10px] font-bold text-zinc-400 tabular-nums">${results.matches.length}</span>
              </div>

              <div className="space-y-1.5">
                ${results.matches.slice(0, 10).map(
                  (m) => html`
                    <button
                      key=${m.id || `${m.teamA}_${m.teamB}_${m.date}`}
                      type="button"
                      onClick=${() => {
                        onClose();
                        onSelectMatch && onSelectMatch(m);
                      }}
                      className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-orange-500/10 border border-zinc-200/80 dark:border-white/[0.07] hover:border-orange-500/40 flex items-center justify-between gap-3 text-left cursor-pointer pressable group"
                    >
                      <div className="min-w-0">
                        <div className="font-display text-base font-extrabold text-zinc-900 dark:text-white group-hover:text-orange-400 truncate">
                          ${m.teamA} ${m.scoreA} – ${m.scoreB} ${m.teamB}
                        </div>
                        <div className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                          ${m.stage || ''} • ${m.year || activeYear}
                        </div>
                      </div>
                      <${IconChevronRight} className="w-4 h-4 text-zinc-400 group-hover:text-orange-400 shrink-0" />
                    </button>
                  `
                )}
              </div>
            </div>
          `}
        </div>
      </div>
    </div>
  `;
}
