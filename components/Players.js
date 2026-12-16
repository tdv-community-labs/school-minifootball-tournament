/**
 * ============================================================================
 * FAYL ADI: components/Players.js
 * MƏQSƏDİ: Təmiz, Sıralana Bilən Sofascore Oyunçu Reytinq Cədvəli & Kataloqu
 * ============================================================================
 */
import React, { useState, useEffect, useMemo } from 'react';
import htm from 'htm';
import { db, getSofascoreBadgeStyle } from '../services/database.js';
import { t as fallbackT, getDivisionLabel as fallbackGetDivisionLabel, isMatchDivision } from '../services/i18n.js';
import { IconUsers, IconChevronRight, ClassCrest, getClassPalette, cleanPlayerName } from './icons.js';

const html = htm.bind(React.createElement);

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
  const [sortBy, setSortBy] = useState('rating'); // 'rating' | 'goals' | 'assists' | 'matches'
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
    return () => {
      isMounted = false;
    };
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
      ) {
        return;
      }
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
        if (sortBy === 'goals') {
          return (Number(b.goals || 0) - Number(a.goals || 0)) || (Number(b.overallRating || 0) - Number(a.overallRating || 0));
        }
        if (sortBy === 'assists') {
          return (Number(b.assists || 0) - Number(a.assists || 0)) || (Number(b.overallRating || 0) - Number(a.overallRating || 0));
        }
        if (sortBy === 'matches') {
          return (Number(b.matchesPlayed || 0) - Number(a.matchesPlayed || 0)) || (Number(b.overallRating || 0) - Number(a.overallRating || 0));
        }
        return (Number(b.overallRating || 0) - Number(a.overallRating || 0)) || (Number(b.goals || 0) - Number(a.goals || 0));
      });
  }, [players, activeDivision, searchTerm, selectedClass, sortBy]);

  const sortOptions = [
    { id: 'rating', label: lang === 'az' ? 'Reytinq' : 'Rating' },
    { id: 'goals', label: lang === 'az' ? 'Qollar' : 'Goals' },
    { id: 'assists', label: lang === 'az' ? 'Assist' : 'Assists' },
    { id: 'matches', label: lang === 'az' ? 'Oyunlar' : 'Matches' }
  ];

  return html`
    <div className="space-y-5">
      <!-- Header -->
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-zinc-900 dark:text-white leading-tight">
            ${t('playersTitle')} — <span className="text-purple-600 dark:text-purple-400">${fallbackGetDivisionLabel(activeDivision, lang)}</span>
          </h2>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            ${lang === 'az'
              ? `${sortedPlayers.length} oyunçu • Karyera profili üçün istənilən oyunçuya klikləyin`
              : `${sortedPlayers.length} players • Click any player to open career profile`}
          </p>
        </div>

        <!-- Sort Segmented Pills -->
        <div className="flex items-center gap-1 bg-zinc-100 dark:bg-[#12141C] border border-zinc-200 dark:border-white/[0.08] p-1 rounded-xl overflow-x-auto no-scrollbar shrink-0">
          ${sortOptions.map(
            (opt) => html`
              <button
                key=${opt.id}
                type="button"
                onClick=${() => setSortBy(opt.id)}
                className=${`px-3 py-1.5 rounded-lg font-display text-xs font-bold uppercase tracking-wider whitespace-nowrap cursor-pointer pressable ${
                  sortBy === opt.id
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                ${opt.label}
              </button>
            `
          )}
        </div>
      </div>

      <!-- Search & Class Filter Bar -->
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-zinc-400">
            <i className="fas fa-search text-xs"></i>
          </span>
          <input
            type="text"
            value=${searchTerm}
            onChange=${(e) => setSearchTerm(e.target.value)}
            placeholder=${t('searchPlayerPlaceholder')}
            className="w-full bg-white dark:bg-[#12141C] border border-zinc-200 dark:border-white/[0.1] text-zinc-900 dark:text-white placeholder-zinc-400 text-xs rounded-xl focus:outline-none focus:ring-1 focus:ring-purple-500 pl-9 pr-3 py-2.5"
          />
        </div>
        <select
          value=${selectedClass}
          onChange=${(e) => setSelectedClass(e.target.value)}
          className="w-full sm:w-48 bg-white dark:bg-[#12141C] border border-zinc-200 dark:border-white/[0.1] text-zinc-900 dark:text-white text-xs rounded-xl focus:outline-none focus:ring-1 focus:ring-purple-500 px-3 py-2.5 font-semibold cursor-pointer"
        >
          <option value="All" className="bg-white dark:bg-[#12141C]">${t('filterClassAll')}</option>
          ${activeClasses.map(
            (cls) => html`
              <option key=${cls.id} value=${cls.name} className="bg-white dark:bg-[#12141C]">
                ${cls.name} ${lang === 'az' ? 'Sinfi' : 'Grade'}
              </option>
            `
          )}
        </select>
      </div>

      <!-- Top 3 Podium Showcase (Gives Players tab real visual weight & hierarchy) -->
      ${!loading && sortedPlayers.length >= 3 && !searchTerm && selectedClass === 'All' && html`
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          ${sortedPlayers.slice(0, 3).map((p, idx) => {
            const rating = p.overallRating || 6.5;
            const rankStyles = [
              'border-amber-400/40 bg-gradient-to-br from-amber-500/12 via-[#121624] to-[#121624]',
              'border-emerald-400/35 bg-gradient-to-br from-emerald-500/10 via-[#121624] to-[#121624]',
              'border-purple-400/35 bg-gradient-to-br from-purple-500/10 via-[#121624] to-[#121624]'
            ];
            return html`
              <button
                key=${p.id || p.name}
                type="button"
                onClick=${() => onOpenPlayerProfile?.(p.name)}
                className=${`broadcast-card broadcast-card-interactive p-4 text-left cursor-pointer group ${rankStyles[idx]}`}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span className=${`w-6 h-6 rounded-md font-display text-xs font-extrabold flex items-center justify-center ${
                      idx === 0 ? 'bg-amber-400 text-zinc-950' : idx === 1 ? 'bg-emerald-400 text-zinc-950' : 'bg-purple-500 text-white'
                    }`}>
                      #${idx + 1}
                    </span>
                    <${ClassCrest} name=${p.class} size="sm" rank=${idx + 1} />
                  </div>
                  <span className=${`px-2.5 py-1 rounded-lg font-display text-base font-extrabold tabular-nums ${getSofascoreBadgeStyle(rating)}`}>
                    ${rating}
                  </span>
                </div>
                <div className="font-display text-lg font-bold text-zinc-900 dark:text-white group-hover:text-purple-400 transition-colors truncate">
                  ${cleanPlayerName(p.name)}
                </div>
                <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-zinc-200/70 dark:border-white/[0.07] text-center tabular-nums">
                  <div>
                    <span className="text-[10px] text-zinc-400 uppercase block">${lang === 'az' ? 'Oyun' : 'MP'}</span>
                    <span className="font-display text-sm font-bold text-zinc-900 dark:text-white">${p.matchesPlayed || 0}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-400 uppercase block">${lang === 'az' ? 'Qol' : 'G'}</span>
                    <span className="font-display text-sm font-bold text-emerald-400">${p.goals || 0}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-400 uppercase block">${lang === 'az' ? 'Ast' : 'A'}</span>
                    <span className="font-display text-sm font-bold text-purple-400">${p.assists || 0}</span>
                  </div>
                </div>
              </button>
            `;
          })}
        </div>
      `}

      <!-- Clean Sofascore Leaderboard Table -->
      <section key=${sortBy + '_' + selectedClass} className="view-transition-enter broadcast-card overflow-hidden">
        ${loading
          ? html`
              <div className="p-5 space-y-3">
                ${Array.from({ length: 6 }).map(
                  (_, i) => html`<div key=${i} className="h-11 rounded-xl skeleton-pulse"></div>`
                )}
              </div>
            `
          : sortedPlayers.length === 0
            ? html`
                <div className="py-12 px-4 text-center">
                  <${IconUsers} className="w-8 h-8 text-zinc-400 dark:text-zinc-600 mx-auto mb-2" />
                  <p className="text-sm font-bold text-zinc-600 dark:text-zinc-300">${t('noPlayersFound')}</p>
                </div>
              `
            : html`
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-zinc-200/70 dark:border-white/[0.06] bg-zinc-50/80 dark:bg-white/[0.02] text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        <th className="py-3 pl-4 pr-2 w-10">#</th>
                        <th className="py-3 px-2">${lang === 'az' ? 'Oyunçu' : 'Player'}</th>
                        <th className="py-3 px-2 text-center w-14 hidden sm:table-cell">${lang === 'az' ? 'Oyun' : 'MP'}</th>
                        <th className="py-3 px-2 text-center w-14">${lang === 'az' ? 'Qol' : 'G'}</th>
                        <th className="py-3 px-2 text-center w-14">${lang === 'az' ? 'Ast' : 'A'}</th>
                        <th className="py-3 pl-2 pr-4 text-right w-20">${t('rating')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200/60 dark:divide-white/[0.05] text-xs sm:text-sm">
                      ${sortedPlayers.map((player, idx) => {
                        const rating = player.overallRating || 6.5;
                        const badgeClass = getSofascoreBadgeStyle(rating);
                        const isKeeper =
                          player.isKeeper || (player.position || '').toLowerCase().includes('qap');

                        return html`
                          <tr
                            key=${player.id || player.name}
                            onClick=${() => onOpenPlayerProfile?.(player.name)}
                            className="hover:bg-zinc-50 dark:hover:bg-white/[0.03] cursor-pointer transition-colors group"
                          >
                            <td className="py-3 pl-4 pr-2">
                              <span
                                className=${`inline-flex items-center justify-center w-6 h-6 rounded-md font-display text-xs font-extrabold tabular-nums ${
                                  idx === 0
                                    ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/35'
                                    : idx === 1
                                      ? 'bg-purple-500/20 text-purple-600 dark:text-purple-300 border border-purple-500/35'
                                      : idx === 2
                                        ? 'bg-zinc-200 dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-200'
                                        : 'text-zinc-500 dark:text-zinc-400'
                                }`}
                              >
                                ${idx + 1}
                              </span>
                            </td>

                            <td className="py-3 px-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="min-w-0">
                                  <div className="font-bold text-zinc-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors truncate">
                                    ${cleanPlayerName(player.name)}
                                  </div>
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <span className=${`text-[10px] font-extrabold px-1.5 py-0.2 rounded border ${getClassPalette(player.class).pill}`}>
                                      ${player.class}
                                    </span>
                                    ${isKeeper && html`
                                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                        ${lang === 'az' ? 'Qapıçı' : 'GK'}
                                      </span>
                                    `}
                                    ${player.position && !isKeeper && html`
                                      <span className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate hidden min-[420px]:inline">
                                        ${player.position}
                                      </span>
                                    `}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-2 text-center tabular-nums text-zinc-600 dark:text-zinc-400 hidden sm:table-cell">
                              ${player.matchesPlayed || 0}
                            </td>
                            <td className="py-3 px-2 text-center font-display text-base font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                              ${player.goals || 0}
                            </td>
                            <td className="py-3 px-2 text-center font-display text-base font-extrabold tabular-nums text-purple-600 dark:text-purple-400">
                              ${player.assists || 0}
                            </td>
                            <td className="py-3 pl-2 pr-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <span className=${`px-2.5 py-1 rounded-lg font-display text-sm font-extrabold tabular-nums ${badgeClass}`}>
                                  ${rating}
                                </span>
                                <${IconChevronRight} className="w-3.5 h-3.5 text-zinc-400 opacity-0 group-hover:opacity-100 transition-opacity hidden sm:block" />
                              </div>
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
