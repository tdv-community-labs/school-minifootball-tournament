/**
 * TDV BTL Football — Players Directory (v2 FotMob / Sofascore Graphite Utility)
 * Dense sortable rating table with hairline dividers, sticky name column & tabular stats.
 */
import React, { useState, useEffect, useMemo } from 'react';
import htm from 'htm';
import { db } from '../services/database.js';
import { t as fallbackT, getDivisionLabel as fallbackGetDivisionLabel, isMatchDivision } from '../services/i18n.js';
import { ClassCrest, cleanPlayerName } from './icons.js';

const html = htm.bind(React.createElement);

function ratingBgColor(rating) {
  const r = Number(rating || 0);
  if (r >= 9) return '#0284C7';
  if (r >= 8) return '#0EA5E9';
  if (r >= 7) return '#16A34A';
  if (r >= 6.5) return '#CA8A04';
  if (r >= 6) return '#EA580C';
  if (r > 0) return '#DC2626';
  return '#475569';
}

export default function Players({
  activeDivision,
  activeYear,
  lang = 'en',
  t = (k) => fallbackT(k, lang),
  onOpenPlayerProfile
}) {
  const [players, setPlayers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClass, setSelectedClass] = useState('All');
  const [sortBy, setSortBy] = useState('rating');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    const loadPlayersData = async () => {
      const [allPlayers, allClasses] = await Promise.all([
        db.getPlayers(activeYear),
        db.getClasses(activeYear)
      ]);
      if (!isMounted) return;
      setPlayers(allPlayers || []);
      setClasses(allClasses || []);
      setLoading(false);
    };
    loadPlayersData();
    return () => { isMounted = false; };
  }, [activeDivision, activeYear]);

  useEffect(() => {
    setSelectedClass('All');
  }, [activeDivision, activeYear]);

  const activeClasses = useMemo(
    () => classes.filter((c) => isMatchDivision(c.division, activeDivision)),
    [classes, activeDivision]
  );

  const sortedPlayers = useMemo(() => {
    const seen = new Set();
    const unique = [];
    players.forEach((p) => {
      if (
        !isMatchDivision(p.division, activeDivision) ||
        p.isOwnGoal ||
        /avtoqol|özünə qol|ö\.q|ozune qol/i.test(p.name || '')
      ) return;
      const key = p.id || `${p.name}_${p.class}_${p.year}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(p);
      }
    });

    const q = searchTerm.trim().toLowerCase();
    return unique
      .filter((p) => {
        const matchesSearch = !q || (p.name || '').toLowerCase().includes(q) || (p.class || '').toLowerCase().includes(q);
        const matchesClass = selectedClass === 'All' || p.class === selectedClass;
        return matchesSearch && matchesClass;
      })
      .sort((a, b) => {
        if (sortBy === 'goals') return (Number(b.goals || 0) - Number(a.goals || 0)) || (Number(b.overallRating || 0) - Number(a.overallRating || 0));
        if (sortBy === 'assists') return (Number(b.assists || 0) - Number(a.assists || 0)) || (Number(b.overallRating || 0) - Number(a.overallRating || 0));
        if (sortBy === 'matches') return (Number(b.matchesPlayed || 0) - Number(a.matchesPlayed || 0)) || (Number(b.overallRating || 0) - Number(a.overallRating || 0));
        return (Number(b.overallRating || 0) - Number(a.overallRating || 0)) || (Number(b.goals || 0) - Number(a.goals || 0));
      });
  }, [players, activeDivision, searchTerm, selectedClass, sortBy]);

  const sortOptions = [
    { id: 'rating', label: lang === 'az' ? 'Reytinq' : 'Rating' },
    { id: 'goals', label: lang === 'az' ? 'Qol' : 'Goals' },
    { id: 'assists', label: lang === 'az' ? 'Assist' : 'Assists' },
    { id: 'matches', label: lang === 'az' ? 'Oyun' : 'Matches' }
  ];

  return html`
    <div className="space-y-4">
      <!-- Page Header + Search -->
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            ${t('navPlayers')} · <span className="text-[var(--accent)]">${fallbackGetDivisionLabel(activeDivision, lang)}</span>
          </h1>
          <p aria-live="polite" className="text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums">
            ${sortedPlayers.length} ${lang === 'az' ? 'oyunçu · Karyera statistikası üçün sətirə klikləyin' : 'players · Click any row for career profile'}
          </p>
        </div>

        <div className="relative w-full sm:w-64 shrink-0">
          <i className="fas fa-search text-xs text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true"></i>
          <input
            type="text"
            value=${searchTerm}
            onChange=${(e) => setSearchTerm(e.target.value)}
            placeholder=${lang === 'az' ? 'Oyunçu və ya sinif axtar...' : 'Search player or class...'}
            aria-label=${lang === 'az' ? 'Oyunçu axtar' : 'Search player'}
            className="w-full h-9 pl-8 pr-3 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] focus:border-[var(--accent)] focus:outline-none text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)]"
          />
        </div>
      </div>

      <!-- Sort + Class Filters -->
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[8px] p-0.5 gap-0.5 overflow-x-auto no-scrollbar">
          ${sortOptions.map((opt) => html`
            <button
              key=${opt.id}
              type="button"
              onClick=${() => setSortBy(opt.id)}
              className=${`px-3 py-1.5 rounded-[6px] text-xs font-semibold whitespace-nowrap cursor-pointer pressable ${
                sortBy === opt.id
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              ${opt.label}
            </button>
          `)}
        </div>

        ${activeClasses.length > 0 && html`
          <select
            value=${selectedClass}
            onChange=${(e) => setSelectedClass(e.target.value)}
            aria-label=${lang === 'az' ? 'Sinif üzrə filtr' : 'Filter by class'}
            className="h-9 px-3 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
          >
            <option value="All">${lang === 'az' ? 'Bütün siniflər' : 'All classes'}</option>
            ${activeClasses.map(c => html`<option key=${c.id || c.name} value=${c.name}>${c.name}</option>`)}
          </select>
        `}
      </div>

      <!-- Players Data Table -->
      <section className="tdv-surface">
        ${loading ? html`
          <div className="divide-y divide-[var(--border-hairline)]">
            ${[1, 2, 3, 4, 5, 6].map(i => html`<div key=${i} className="skeleton-pulse h-11"></div>`)}
          </div>
        ` : sortedPlayers.length === 0 ? html`
          <div className="p-10 text-center text-xs text-[var(--text-muted)]">
            ${lang === 'az' ? 'Bu filtrə uyğun oyunçu tapılmadı.' : 'No players match this filter.'}
          </div>
        ` : html`
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-xs border-collapse tabular-nums">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="py-2.5 pl-3.5 pr-2 text-left w-11 sticky-rank" style=${{ background: 'var(--bg-elevated)' }}>#</th>
                  <th className="py-2.5 px-2 text-left sticky-col" style=${{ background: 'var(--bg-elevated)' }}>${lang === 'az' ? 'Oyunçu' : 'Player'}</th>
                  <th className="py-2.5 px-2 text-left hidden sm:table-cell">${lang === 'az' ? 'Sinif' : 'Class'}</th>
                  <th className="py-2.5 px-2 text-right">${lang === 'az' ? 'O' : 'MP'}</th>
                  <th className="py-2.5 px-2 text-right">${lang === 'az' ? 'Q' : 'G'}</th>
                  <th className="py-2.5 px-2 text-right">${lang === 'az' ? 'A' : 'A'}</th>
                  <th className="py-2.5 pl-2 pr-3.5 text-right">${lang === 'az' ? 'Reytinq' : 'Rating'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                ${sortedPlayers.map((p, idx) => {
                  const displayName = cleanPlayerName(p.name || '—');
                  return html`
                    <tr
                      key=${p.id || idx}
                      className="tdv-table-row tdv-row-interactive"
                    >
                      <td className="py-2.5 pl-3.5 pr-2 text-[var(--text-muted)] font-semibold sticky-rank w-11">
                        <span className=${idx === 0 ? 'rank-badge rank-1' : idx === 1 ? 'rank-badge rank-2' : idx === 2 ? 'rank-badge rank-3' : ''}>${idx + 1}</span>
                      </td>
                      <td className="py-2.5 px-2 sticky-col">
                        <button
                          type="button"
                          onClick=${() => onOpenPlayerProfile && onOpenPlayerProfile(displayName)}
                          className="flex items-center gap-2 min-w-0 max-w-[190px] sm:max-w-none w-full text-left cursor-pointer focus-visible:underline"
                        >
                          <${ClassCrest} name=${p.class} size="sm" />
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--text-primary)] truncate">${displayName}</div>
                            <div className="text-[10px] text-[var(--text-muted)] sm:hidden truncate">${p.class || '—'}</div>
                          </div>
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-[var(--text-secondary)] hidden sm:table-cell">${p.class || '—'}</td>
                      <td className="py-2.5 px-2 text-right text-[var(--text-secondary)]">${Number(p.matchesPlayed || 0)}</td>
                      <td className=${`py-2.5 px-2 text-right font-semibold ${sortBy === 'goals' ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'}`}>${Number(p.goals || 0)}</td>
                      <td className=${`py-2.5 px-2 text-right font-semibold ${sortBy === 'assists' ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'}`}>${Number(p.assists || 0)}</td>
                      <td className="py-2.5 pl-2 pr-3.5 text-right">
                        <span className="rating-pill" style=${{ backgroundColor: ratingBgColor(p.overallRating) }}>
                          ${Number(p.overallRating || 0).toFixed(1)}
                        </span>
                      </td>
                    </tr>
                  `;
                })}
              </tbody>
            </table>
          </div>
        `}
      </section>
    </div>
  `;
}
