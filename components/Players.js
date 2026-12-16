/**
 * ============================================================================
 * FAYL ADI: components/Players.js
 * MƏQSƏDİ: Bütün Turnir Oyunçularının Kataloqu və Reytinq Kartları
 * 
 * BU KOMPONENTİN VƏZİFƏLƏRİ:
 *   1. Oyunçuların ada, sinfə və mövqeyə (Hücumçu, Yarımmüdafiəçi, Müdafiəçi, Qapıçı) görə süzgəci.
 *   2. Hər oyunçunun Sofascore canlı reytinq nişanı, qol, assist və oyun sayı.
 *   3. Kart üzərinə kliklədikdə oyunçunun tam fərdi karyera profilinin açılması.
 * ============================================================================
 */
import React, { useState, useEffect } from 'react';
import htm from 'htm';
import { db, getSofascoreBadgeStyle } from '../services/database.js';
import { EmptyState, Skeleton } from './ui.js?v=2026';
import { t as fallbackT, getDivisionLabel as fallbackGetDivisionLabel, isMatchDivision } from '../services/i18n.js';

const html = htm.bind(React.createElement);

export default function Players({ activeDivision, activeYear, lang = 'en', t = (k) => fallbackT(k, lang), onOpenPlayerProfile }) {
  const [players, setPlayers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClass, setSelectedClass] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadPlayersData = async () => {
      const allPlayers = await db.getPlayers(activeYear);
      const allClasses = await db.getClasses(activeYear);
      setPlayers(allPlayers);
      setClasses(allClasses);
      setLoading(false);
    };
    loadPlayersData();
  }, [activeDivision, activeYear]);

  useEffect(() => {
    setSelectedClass('All');
  }, [activeDivision, activeYear]);

  const activeClasses = classes.filter(c => isMatchDivision(c.division, activeDivision));
  const activePlayers = players.filter(p => 
    isMatchDivision(p.division, activeDivision) &&
    !p.isOwnGoal &&
    !/avtoqol|özünə qol|ö\.q|ozune qol/i.test(p.name || '')
  );

  // Guarantee strict uniqueness per card
  const seenPlayerKeys = new Set();
  const uniqueActivePlayers = [];
  activePlayers.forEach(p => {
    const key = p.id || `${p.name}_${p.class}_${p.year}`;
    if (!seenPlayerKeys.has(key)) {
      seenPlayerKeys.add(key);
      uniqueActivePlayers.push(p);
    }
  });

  const filteredPlayers = uniqueActivePlayers.filter(player => {
    const matchesSearch = player.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesClass = selectedClass === 'All' || player.class === selectedClass;
    return matchesSearch && matchesClass;
  });

  // Sort by overall rating descending, then goals descending
  const sortedPlayers = [...filteredPlayers].sort((a, b) => {
    if ((b.overallRating || 0) !== (a.overallRating || 0)) return (b.overallRating || 0) - (a.overallRating || 0);
    return (b.goals || 0) - (a.goals || 0);
  });

  const getDivisionLabel = (div) => fallbackGetDivisionLabel(div, lang);

  return html`
    <div className="space-y-5">
      <!-- Title & Header -->
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-zinc-900 dark:text-white leading-tight">
            ${t('playersTitle')} — <span className="text-purple-600 dark:text-purple-400">${getDivisionLabel(activeDivision)}</span>
          </h2>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">${lang === 'az' ? 'Sofascore reytinq sistemi ilə hesablanmış performans statistikası' : 'Performance statistics evaluated with the Sofascore rating engine'}</p>
        </div>
        <span className="text-xs font-bold tabular-nums text-zinc-500 dark:text-zinc-400">
          ${sortedPlayers.length} ${lang === 'az' ? 'oyunçu' : 'players'}
        </span>
      </div>

      <!-- Filters Panel -->
      <div className="broadcast-card p-3.5 sm:p-4 flex flex-col md:flex-row gap-3 justify-between items-stretch">
        <div className="relative flex-1">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-zinc-400">
            <i className="fas fa-search text-xs"></i>
          </span>
          <input
            type="text"
            value=${searchTerm}
            onChange=${(e) => setSearchTerm(e.target.value)}
            placeholder=${t('searchPlayerPlaceholder')}
            className="w-full bg-zinc-50 dark:bg-[#0A0B0F] border border-zinc-200 dark:border-white/[0.1] text-zinc-900 dark:text-white placeholder-zinc-400 text-xs rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 focus:border-purple-500 block pl-9 pr-3 py-2.5"
          />
        </div>
        <div className="w-full md:w-56">
          <select
            value=${selectedClass}
            onChange=${(e) => setSelectedClass(e.target.value)}
            className="w-full bg-zinc-50 dark:bg-[#0A0B0F] border border-zinc-200 dark:border-white/[0.1] text-zinc-900 dark:text-white text-xs rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 focus:border-purple-500 block p-2.5 font-semibold cursor-pointer"
          >
            <option value="All" className="bg-white dark:bg-[#12141C] text-zinc-900 dark:text-white">${t('filterClassAll')}</option>
            ${activeClasses.map(cls => html`
              <option key=${cls.id} value=${cls.name} className="bg-white dark:bg-[#12141C] text-zinc-900 dark:text-white">${cls.name} ${lang === 'az' ? 'Sinfi' : 'Grade'}</option>
            `)}
          </select>
        </div>
      </div>

      <!-- Players Cards Grid -->
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        ${sortedPlayers.length === 0 
          ? html`
              <div className="col-span-full text-center py-12 text-zinc-500 dark:text-zinc-400 broadcast-card border-dashed text-sm font-semibold">
                ${t('noPlayersFound')}
              </div>
            `
          : sortedPlayers.map((player, idx) => {
              const rating = player.overallRating || 6.5;
              const badgeClass = getSofascoreBadgeStyle(rating);
              const isKeeper = player.isKeeper ||
                (player.position || '').toLowerCase().includes('qap');

              const rankColors = [
                'bg-emerald-500 text-zinc-950',
                'bg-purple-500 text-white',
                'bg-zinc-600 text-white'
              ];

              return html`
                <div
                  key=${player.id}
                  onClick=${() => onOpenPlayerProfile?.(player.name)}
                  className="stagger-item group broadcast-card broadcast-card-interactive p-4 flex flex-col justify-between relative overflow-hidden cursor-pointer"
                >
                  <!-- Top colour accent bar -->
                  <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-purple-600 to-emerald-500 opacity-75 group-hover:opacity-100 transition-opacity"></div>

                  <!-- Player Details row -->
                  <div className="flex justify-between items-start mb-4 gap-2 pt-1">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        ${idx < 3 && html`
                          <span className=${`w-5 h-5 rounded flex items-center justify-center font-display font-extrabold text-xs ${rankColors[idx]}`}>
                            ${idx + 1}
                          </span>
                        `}
                        <span className="text-[10px] font-bold text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-[#191C26] border border-zinc-200/80 dark:border-white/[0.08] px-2 py-0.5 rounded uppercase tracking-wider tabular-nums">
                          ${player.class}
                        </span>
                        ${isKeeper ? html`
                          <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 rounded uppercase tracking-wider">
                            ${lang === 'az' ? 'Qapıçı' : 'GK'}
                          </span>
                        ` : null}
                      </div>
                      <h3
                        className="font-display text-lg font-extrabold text-zinc-900 dark:text-white mt-1.5 leading-snug group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors truncate"
                      >
                        ${player.name}
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">${player.position || '—'}</p>
                    </div>

                    <!-- Sofascore rating badge -->
                    <div className=${`min-w-[3rem] h-12 rounded-lg flex flex-col items-center justify-center px-2 shrink-0 ${badgeClass}`}>
                      <span className="font-display text-lg font-extrabold leading-none tabular-nums">${rating}</span>
                      <span className="text-[8px] font-bold uppercase tracking-wider opacity-85 mt-0.5">${t('rating')}</span>
                    </div>
                  </div>

                  <!-- Stats row -->
                  <div className="grid grid-cols-3 gap-2 bg-zinc-50 dark:bg-[#0A0B0F] p-2.5 rounded-lg border border-zinc-200/70 dark:border-white/[0.06] text-center tabular-nums">
                    <div>
                      <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-semibold uppercase tracking-wider block">${t('matchesPlayed')}</span>
                      <span className="font-display text-lg font-extrabold text-zinc-900 dark:text-white">${player.matchesPlayed || 0}</span>
                    </div>
                    <div className="border-x border-zinc-200 dark:border-white/[0.08]">
                      ${isKeeper
                        ? html`
                          <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-semibold uppercase tracking-wider block">${lang === 'az' ? 'Qurtarış' : 'Saves'}</span>
                          <span className="font-display text-lg font-extrabold text-emerald-600 dark:text-emerald-400">${player.saves || 0}</span>
                        `
                        : html`
                          <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-semibold uppercase tracking-wider block">${t('goals')}</span>
                          <span className="font-display text-lg font-extrabold text-emerald-600 dark:text-emerald-400">${player.goals || 0}</span>
                        `
                      }
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-semibold uppercase tracking-wider block">${t('assists')}</span>
                      <span className="font-display text-lg font-extrabold text-purple-600 dark:text-purple-400">${player.assists || 0}</span>
                    </div>
                  </div>
                </div>
              `;
            })
        }
      </div>
    </div>
  `;
}
