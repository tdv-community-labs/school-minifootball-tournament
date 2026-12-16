/**
 * ============================================================================
 * FAYL ADI: components/Dashboard.js
 * MƏQSƏDİ: Sofascore Data-First Turnir Mərkəzi & Məktəb Futbolu Xəbər Bülleteni
 * ============================================================================
 */
import React, { useState, useEffect, useMemo } from 'react';
import htm from 'htm';
import { db, getSofascoreBadgeStyle } from '../services/database.js';
import { t as fallbackT, getDivisionLabel as fallbackGetDivisionLabel, isMatchDivision } from '../services/i18n.js';
import MatchAnalyticsModal from './MatchAnalyticsModal.js';
import {
  IconBall,
  IconTable,
  IconTrophy,
  IconUsers,
  IconNews,
  IconChevronRight,
  IconPlay,
  IconTarget,
  IconAssist,
  IconPitch,
  IconChart,
  IconCalendar
} from './icons.js';

const html = htm.bind(React.createElement);

const getRatingClass = (rating) => getSofascoreBadgeStyle(rating);

export default function Dashboard({
  setActiveTab,
  activeDivision,
  activeYear,
  lang = 'en',
  t = (k) => fallbackT(k, lang),
  onOpenPlayerProfile
}) {
  const [stats, setStats] = useState({
    totalPlayers: 0,
    totalMatches: 0,
    totalGoals: 0,
    leader: '-'
  });
  const [miniStandings, setMiniStandings] = useState([]);
  const [topPlayers, setTopPlayers] = useState([]);
  const [topScorers, setTopScorers] = useState([]);
  const [topAssists, setTopAssists] = useState([]);
  const [recentMatches, setRecentMatches] = useState([]);
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [allPlayersList, setAllPlayersList] = useState([]);
  const [leaderTab, setLeaderTab] = useState('rating'); // 'rating' | 'goals' | 'assists'
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const loadDashboardData = async () => {
      setIsLoading(true);
      const [allPlayers, allMatches, standings] = await Promise.all([
        db.getPlayers(activeYear),
        db.getMatches(activeYear),
        db.getStandings(activeDivision, activeYear)
      ]);
      if (!isMounted) return;

      setAllPlayersList(allPlayers || []);

      const players = (allPlayers || []).filter(
        (p) =>
          isMatchDivision(p.division, activeDivision) &&
          !p.isOwnGoal &&
          !/avtoqol|özünə qol|ö\.q|ozune qol/i.test(p.name || '')
      );
      const matches = (allMatches || []).filter((m) => isMatchDivision(m.division, activeDivision));

      const totalPlayers = players.length;
      const totalMatches = matches.length;
      const totalGoals = matches.reduce((sum, m) => {
        const sA = Number(m.scoreA);
        const sB = Number(m.scoreB);
        return sum + (Number.isFinite(sA) ? sA : 0) + (Number.isFinite(sB) ? sB : 0);
      }, 0);
      const leader = standings && standings[0] ? standings[0].class : '-';

      setStats({ totalPlayers, totalMatches, totalGoals, leader });
      setMiniStandings((standings || []).slice(0, 5));

      const rankedPlayers = [...players]
        .filter((p) => p.matchesPlayed > 0 || p.goals > 0 || p.assists > 0)
        .sort((a, b) => Number(b.overallRating || 0) - Number(a.overallRating || 0))
        .slice(0, 5);
      setTopPlayers(rankedPlayers);

      const scorers = [...players]
        .filter((p) => Number(p.goals || 0) > 0)
        .sort((a, b) => b.goals - a.goals || b.overallRating - a.overallRating)
        .slice(0, 5);
      setTopScorers(scorers);

      const assists = [...players]
        .filter((p) => Number(p.assists || 0) > 0)
        .sort((a, b) => b.assists - a.assists || b.overallRating - a.overallRating)
        .slice(0, 5);
      setTopAssists(assists);

      const recent = [...matches]
        .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
        .slice(0, 5);
      setRecentMatches(recent);
      setIsLoading(false);
    };

    loadDashboardData();
    return () => {
      isMounted = false;
    };
  }, [activeDivision, activeYear]);

  // Build authentic, data-backed News Bulletin entries (zero fake AI slop)
  const bulletinItems = useMemo(() => {
    const items = [];
    const divName = fallbackGetDivisionLabel(activeDivision, lang);

    if (recentMatches.length > 0) {
      const m = recentMatches[0];
      const sA = Number(m.scoreA);
      const sB = Number(m.scoreB);
      const hasScore = Number.isFinite(sA) && Number.isFinite(sB);
      items.push({
        id: 'latest-match',
        tag: lang === 'az' ? 'SON NƏTİCƏ' : 'LATEST RESULT',
        tagTone: 'emerald',
        date: m.date || activeYear,
        title: hasScore
          ? `${m.teamA} ${sA} – ${sB} ${m.teamB}`
          : `${m.teamA} vs ${m.teamB}`,
        summary:
          lang === 'az'
            ? `${m.stage || divName} mərhələsində qeydə alınan son qarşılaşma. Detallı 5v5 analiz üçün matça klikləyin.`
            : `Latest fixture recorded in ${m.stage || divName}. Click the match to open 5v5 analytics.`,
        onClick: () => setSelectedMatch(m)
      });
    }

    if (miniStandings.length > 0) {
      const top = miniStandings[0];
      items.push({
        id: 'table-leader',
        tag: lang === 'az' ? 'LİDERLİK' : 'TABLE LEADER',
        tagTone: 'purple',
        date: activeYear,
        title:
          lang === 'az'
            ? `${top.class} ${top.points} xalla zirvədədir`
            : `${top.class} leads the table with ${top.points} pts`,
        summary:
          lang === 'az'
            ? `${divName} üzrə ${top.played} oyunda ${top.won} qələbə və ${top.gd > 0 ? '+' + top.gd : top.gd} top fərqi.`
            : `${top.won} wins in ${top.played} matches with ${top.gd > 0 ? '+' + top.gd : top.gd} goal difference in ${divName}.`,
        onClick: () => setActiveTab('standings')
      });
    }

    if (topScorers.length > 0) {
      const s = topScorers[0];
      items.push({
        id: 'top-scorer',
        tag: lang === 'az' ? 'BOMBARDİR' : 'TOP SCORER',
        tagTone: 'emerald',
        date: activeYear,
        title:
          lang === 'az'
            ? `${s.name} (${s.class}) — ${s.goals} qol`
            : `${s.name} (${s.class}) — ${s.goals} goals`,
        summary:
          lang === 'az'
            ? `${divName} bombardirlər yarışının lideri (${s.overallRating} reytinq).`
            : `Leading the ${divName} scoring charts with a ${s.overallRating} rating.`,
        onClick: () => onOpenPlayerProfile && onOpenPlayerProfile(s.name)
      });
    }

    if (items.length === 0) {
      items.push({
        id: 'archive-notice',
        tag: lang === 'az' ? 'ARXİV' : 'ARCHIVE',
        tagTone: 'purple',
        date: activeYear,
        title:
          lang === 'az'
            ? `${activeYear} • ${divName} arxivi hazırdır`
            : `${activeYear} • ${divName} archive ready`,
        summary:
          lang === 'az'
            ? 'Bu kateqoriya üzrə hələ matç əlavə edilməyib. Yuxarıdakı mövsüm seçicisindən əvvəlki illərə baxa bilərsiniz.'
            : 'No fixtures recorded for this division yet. Switch seasons above to browse archived tournaments.',
        onClick: () => setActiveTab('matches')
      });
    }

    return items;
  }, [recentMatches, miniStandings, topScorers, activeDivision, activeYear, lang]);

  const activeLeaderList =
    leaderTab === 'rating' ? topPlayers : leaderTab === 'goals' ? topScorers : topAssists;

  const avgGoalsPerMatch =
    stats.totalMatches > 0 ? (stats.totalGoals / stats.totalMatches).toFixed(1) : '0.0';

  return html`
    <div className="space-y-5">
      <!-- Top Broadcast Header Strip (TDV BTL School Crest + Live Season Summary) -->
      <section className="broadcast-card relative overflow-hidden p-4 sm:p-5">
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-purple-600 via-purple-500 to-emerald-500"
        ></div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg bg-zinc-100 dark:bg-[#191C26] border border-zinc-200 dark:border-white/[0.1] p-1.5 flex items-center justify-center shrink-0">
              <img
                src="assets/tdv-logo.png"
                alt="TDV BTL Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-purple-600/12 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/25">
                  <${IconCalendar} className="w-3 h-3" />
                  ${activeYear}
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25">
                  ${fallbackGetDivisionLabel(activeDivision, lang)}
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-zinc-900 dark:text-white leading-tight mt-1 truncate">
                ${lang === 'az' ? 'TDV BTL Minifutbol Mərkəzi' : 'TDV BTL Football Hub'}
              </h2>
            </div>
          </div>

          <!-- Compact Inline KPI Strip + Actions -->
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="grid grid-cols-4 gap-2 sm:gap-3 bg-zinc-100/80 dark:bg-[#0A0B0F] border border-zinc-200/80 dark:border-white/[0.07] rounded-lg px-3 py-2 w-full md:w-auto">
              <div className="text-center md:text-left">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  ${lang === 'az' ? 'Oyun' : 'Matches'}
                </div>
                <div className="font-display text-xl font-extrabold tabular-nums text-zinc-900 dark:text-white leading-none mt-0.5">
                  ${stats.totalMatches}
                </div>
              </div>
              <div className="text-center md:text-left border-l border-zinc-200 dark:border-white/[0.08] pl-2 sm:pl-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  ${lang === 'az' ? 'Qol' : 'Goals'}
                </div>
                <div className="font-display text-xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400 leading-none mt-0.5">
                  ${stats.totalGoals}
                </div>
              </div>
              <div className="text-center md:text-left border-l border-zinc-200 dark:border-white/[0.08] pl-2 sm:pl-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  ${lang === 'az' ? 'Orta' : 'Avg'}
                </div>
                <div className="font-display text-xl font-extrabold tabular-nums text-zinc-900 dark:text-white leading-none mt-0.5">
                  ${avgGoalsPerMatch}
                </div>
              </div>
              <div className="text-center md:text-left border-l border-zinc-200 dark:border-white/[0.08] pl-2 sm:pl-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  ${lang === 'az' ? 'Lider' : 'Leader'}
                </div>
                <div className="font-display text-xl font-extrabold text-purple-600 dark:text-purple-400 leading-none mt-0.5 truncate max-w-[70px]">
                  ${stats.leader}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick=${() => setActiveTab('standings')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-display text-sm font-bold uppercase tracking-wider cursor-pointer pressable shadow-xs"
            >
              <${IconTable} className="w-4 h-4" />
              <span>${lang === 'az' ? 'Cədvəl' : 'Standings'}</span>
            </button>
          </div>
        </div>
      </section>

      <!-- Main Sofascore 2-Column Data Grid -->
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- LEFT COLUMN (7 cols): Recent Matches + Mini Standings -->
        <div className="lg:col-span-7 space-y-5">
          <!-- Recent Matches Scoreboard -->
          <section className="broadcast-card overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200/80 dark:border-white/[0.07]">
              <div className="flex items-center gap-2">
                <span className="w-1 h-4 rounded-full bg-emerald-500"></span>
                <${IconBall} className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-display text-base sm:text-lg font-extrabold uppercase tracking-wider text-zinc-900 dark:text-white">
                  ${t('recentMatches')}
                </h3>
              </div>
              <button
                type="button"
                onClick=${() => setActiveTab('matches')}
                className="inline-flex items-center gap-1 text-xs font-bold text-purple-600 dark:text-purple-400 hover:text-purple-500 cursor-pointer pressable"
              >
                <span>${t('viewAllMatches')}</span>
                <${IconChevronRight} className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
              ${isLoading
                ? Array.from({ length: 3 }).map(
                    (_, i) => html`
                      <div key=${i} className="px-4 py-3.5 flex items-center justify-between gap-3">
                        <div className="h-4 w-16 rounded skeleton-pulse"></div>
                        <div className="h-5 w-40 rounded skeleton-pulse"></div>
                        <div className="h-4 w-12 rounded skeleton-pulse"></div>
                      </div>
                    `
                  )
                : recentMatches.length === 0
                  ? html`
                      <div className="px-4 py-10 text-center">
                        <${IconBall} className="w-8 h-8 text-zinc-400 dark:text-zinc-600 mx-auto mb-2" />
                        <p className="text-sm font-bold text-zinc-600 dark:text-zinc-300">${t('noMatchesYet')}</p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">${t('noMatchesArchiveHint')}</p>
                      </div>
                    `
                  : recentMatches.map((match) => {
                      const sA = Number(match.scoreA);
                      const sB = Number(match.scoreB);
                      const aWon = Number.isFinite(sA) && Number.isFinite(sB) && sA > sB;
                      const bWon = Number.isFinite(sA) && Number.isFinite(sB) && sB > sA;
                      const hasVideo = Boolean(match.videoUrl || match.youtubeUrl);

                      return html`
                        <button
                          key=${match.id}
                          type="button"
                          onClick=${() => setSelectedMatch(match)}
                          className="stagger-item w-full text-left px-3.5 sm:px-4 py-3 hover:bg-zinc-50 dark:hover:bg-[#191C26]/80 flex items-center justify-between gap-2 sm:gap-3 cursor-pointer pressable group"
                        >
                          <div className="flex flex-col min-w-[64px] sm:min-w-[80px] shrink-0">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 truncate">
                              ${match.stage || (lang === 'az' ? 'Qrup' : 'Group')}
                            </span>
                            <span className="text-[10px] text-zinc-500 dark:text-zinc-500 tabular-nums">
                              ${match.date || activeYear}
                            </span>
                          </div>

                          <div className="flex items-center justify-center flex-1 min-w-0 gap-2 sm:gap-3">
                            <span
                              className=${`flex-1 text-right text-xs sm:text-sm font-bold truncate ${
                                aWon
                                  ? 'text-zinc-950 dark:text-white'
                                  : 'text-zinc-600 dark:text-zinc-400'
                              }`}
                            >
                              ${match.teamA}
                            </span>

                            <div className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-100 dark:bg-[#0A0B0F] border border-zinc-200/80 dark:border-white/[0.08] font-display text-base sm:text-lg font-extrabold tabular-nums shrink-0">
                              <span className=${aWon ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-900 dark:text-zinc-100'}>
                                ${match.scoreA}
                              </span>
                              <span className="text-zinc-400 text-xs">-</span>
                              <span className=${bWon ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-900 dark:text-zinc-100'}>
                                ${match.scoreB}
                              </span>
                            </div>

                            <span
                              className=${`flex-1 text-left text-xs sm:text-sm font-bold truncate ${
                                bWon
                                  ? 'text-zinc-950 dark:text-white'
                                  : 'text-zinc-600 dark:text-zinc-400'
                              }`}
                            >
                              ${match.teamB}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            ${hasVideo && html`
                              <span
                                title=${lang === 'az' ? 'Video icmal' : 'Video highlight'}
                                className="w-6 h-6 rounded bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center"
                              >
                                <${IconPlay} className="w-3 h-3" />
                              </span>
                            `}
                            <span className="w-6 h-6 rounded bg-zinc-100 dark:bg-white/[0.05] text-zinc-400 group-hover:text-purple-500 flex items-center justify-center transition-colors">
                              <${IconChevronRight} className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </button>
                      `;
                    })}
            </div>
          </section>

          <!-- Mini Standings Table (Sofascore Top 5) -->
          <section className="broadcast-card overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200/80 dark:border-white/[0.07]">
              <div className="flex items-center gap-2">
                <span className="w-1 h-4 rounded-full bg-purple-600"></span>
                <${IconTable} className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                <h3 className="font-display text-base sm:text-lg font-extrabold uppercase tracking-wider text-zinc-900 dark:text-white">
                  ${lang === 'az' ? 'Turnir Cədvəli • Top 5' : 'Standings • Top 5'}
                </h3>
              </div>
              <button
                type="button"
                onClick=${() => setActiveTab('standings')}
                className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 cursor-pointer pressable"
              >
                <span>${lang === 'az' ? 'Tam Cədvəl & Pley-off' : 'Full Table & Bracket'}</span>
                <${IconChevronRight} className="w-3.5 h-3.5" />
              </button>
            </div>

            ${miniStandings.length === 0
              ? html`
                  <div className="px-4 py-8 text-center text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    ${lang === 'az' ? 'Bu diviziya üçün cədvəl məlumatı hələ yoxdur.' : 'No standings data yet for this division.'}
                  </div>
                `
              : html`
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-zinc-200/70 dark:border-white/[0.06] text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 bg-zinc-50/70 dark:bg-[#0A0B0F]/60">
                          <th className="py-2 pl-4 pr-2 w-8">#</th>
                          <th className="py-2 px-2">${lang === 'az' ? 'Komanda' : 'Team'}</th>
                          <th className="py-2 px-2 text-center w-10">${lang === 'az' ? 'O' : 'P'}</th>
                          <th className="py-2 px-2 text-center w-10 hidden sm:table-cell">${lang === 'az' ? 'Q' : 'W'}</th>
                          <th className="py-2 px-2 text-center w-12">${lang === 'az' ? 'TF' : 'GD'}</th>
                          <th className="py-2 pl-2 pr-4 text-right w-12">${lang === 'az' ? 'X' : 'PTS'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200/60 dark:divide-white/[0.05] text-xs sm:text-sm">
                        ${miniStandings.map((row, idx) => {
                          const isTopTwo = idx < 2;
                          return html`
                            <tr
                              key=${row.class}
                              onClick=${() => setActiveTab('standings')}
                              className="stagger-item hover:bg-zinc-50 dark:hover:bg-[#191C26]/70 cursor-pointer transition-colors"
                            >
                              <td className="py-2.5 pl-4 pr-2 relative">
                                ${isTopTwo && html`
                                  <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-emerald-500"></span>
                                `}
                                <span
                                  className=${`font-display font-bold tabular-nums text-sm ${
                                    isTopTwo
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-zinc-500 dark:text-zinc-400'
                                  }`}
                                >
                                  ${idx + 1}
                                </span>
                              </td>
                              <td className="py-2.5 px-2 font-bold text-zinc-900 dark:text-white">
                                ${row.class}
                                ${row.group && html`
                                  <span className="ml-1.5 text-[10px] font-semibold text-zinc-400 uppercase">
                                    ${row.group}
                                  </span>
                                `}
                              </td>
                              <td className="py-2.5 px-2 text-center tabular-nums text-zinc-600 dark:text-zinc-400">
                                ${row.played}
                              </td>
                              <td className="py-2.5 px-2 text-center tabular-nums text-zinc-600 dark:text-zinc-400 hidden sm:table-cell">
                                ${row.won}
                              </td>
                              <td className="py-2.5 px-2 text-center tabular-nums font-semibold text-zinc-700 dark:text-zinc-300">
                                ${row.gd > 0 ? `+${row.gd}` : row.gd}
                              </td>
                              <td className="py-2.5 pl-2 pr-4 text-right font-display text-base font-extrabold tabular-nums text-purple-600 dark:text-purple-400">
                                ${row.points}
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

        <!-- RIGHT COLUMN (5 cols): News Bulletin + Sofascore Leaders -->
        <div className="lg:col-span-5 space-y-5">
          <!-- School Football News Bulletin -->
          <section className="broadcast-card overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200/80 dark:border-white/[0.07]">
              <div className="flex items-center gap-2">
                <span className="w-1 h-4 rounded-full bg-purple-600"></span>
                <${IconNews} className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                <h3 className="font-display text-base sm:text-lg font-extrabold uppercase tracking-wider text-zinc-900 dark:text-white">
                  ${lang === 'az' ? 'Xəbər Bülleteni' : 'News Bulletin'}
                </h3>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                TDV BTL
              </span>
            </div>

            <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
              ${bulletinItems.map(
                (item) => html`
                  <button
                    key=${item.id}
                    type="button"
                    onClick=${item.onClick}
                    className="stagger-item w-full text-left px-4 py-3.5 hover:bg-zinc-50 dark:hover:bg-[#191C26]/70 cursor-pointer pressable group block"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className=${`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                          item.tagTone === 'emerald'
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                            : 'bg-purple-500/12 text-purple-700 dark:text-purple-300'
                        }`}
                      >
                        ${item.tag}
                      </span>
                      <span className="text-[10px] font-semibold text-zinc-400 tabular-nums">${item.date}</span>
                    </div>
                    <h4 className="font-display text-base font-bold text-zinc-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors leading-snug">
                      ${item.title}
                    </h4>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed">
                      ${item.summary}
                    </p>
                  </button>
                `
              )}
            </div>
          </section>

          <!-- Season Leaders (Sofascore Rating / Goals / Assists Switcher) -->
          <section className="broadcast-card overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-200/80 dark:border-white/[0.07] space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-1 h-4 rounded-full bg-emerald-500"></span>
                  <${IconChart} className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="font-display text-base sm:text-lg font-extrabold uppercase tracking-wider text-zinc-900 dark:text-white">
                    ${lang === 'az' ? 'Mövsüm Liderləri' : 'Season Leaders'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick=${() => setActiveTab('players')}
                  className="inline-flex items-center gap-1 text-xs font-bold text-purple-600 dark:text-purple-400 hover:text-purple-500 cursor-pointer pressable"
                >
                  <span>${lang === 'az' ? 'Hamısı' : 'All'}</span>
                  <${IconChevronRight} className="w-3.5 h-3.5" />
                </button>
              </div>

              <!-- Segmented Tab Control -->
              <div className="grid grid-cols-3 gap-1 bg-zinc-100 dark:bg-[#0A0B0F] p-1 rounded-lg border border-zinc-200/70 dark:border-white/[0.06]">
                ${[
                  { id: 'rating', label: lang === 'az' ? 'Reytinq' : 'Rating' },
                  { id: 'goals', label: lang === 'az' ? 'Qollar' : 'Goals' },
                  { id: 'assists', label: lang === 'az' ? 'Assist' : 'Assists' }
                ].map(
                  (tab) => html`
                    <button
                      key=${tab.id}
                      type="button"
                      onClick=${() => setLeaderTab(tab.id)}
                      className=${`py-1.5 rounded-md font-display text-xs font-bold uppercase tracking-wider cursor-pointer pressable ${
                        leaderTab === tab.id
                          ? 'bg-white dark:bg-purple-600 text-purple-700 dark:text-white shadow-xs'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      ${tab.label}
                    </button>
                  `
                )}
              </div>
            </div>

            <div className="divide-y divide-zinc-200/60 dark:divide-white/[0.05]">
              ${activeLeaderList.length === 0
                ? html`
                    <div className="px-4 py-8 text-center text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                      ${t('noMatchesYet')}
                    </div>
                  `
                : activeLeaderList.map((player, idx) => {
                    const metricValue =
                      leaderTab === 'rating'
                        ? player.overallRating
                        : leaderTab === 'goals'
                          ? player.goals
                          : player.assists;

                    return html`
                      <button
                        key=${player.id || player.name}
                        type="button"
                        onClick=${() => onOpenPlayerProfile && onOpenPlayerProfile(player.name)}
                        className="stagger-item w-full text-left px-4 py-2.5 hover:bg-zinc-50 dark:hover:bg-[#191C26]/70 flex items-center justify-between gap-3 cursor-pointer pressable group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className=${`font-display text-sm font-extrabold tabular-nums w-5 text-center shrink-0 ${
                              idx === 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-zinc-400 dark:text-zinc-500'
                            }`}
                          >
                            ${idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-zinc-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors truncate">
                              ${player.name}
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                              <span className="font-semibold">${player.class}</span>
                              <span className="inline-flex items-center gap-0.5 tabular-nums">
                                <${IconTarget} className="w-3 h-3 text-emerald-500" />
                                ${player.goals || 0}
                              </span>
                              <span className="inline-flex items-center gap-0.5 tabular-nums">
                                <${IconAssist} className="w-3 h-3 text-purple-400" />
                                ${player.assists || 0}
                              </span>
                              <span className="inline-flex items-center gap-0.5 tabular-nums">
                                <${IconPitch} className="w-3 h-3 text-zinc-400" />
                                ${player.matchesPlayed || 0}
                              </span>
                            </div>
                          </div>
                        </div>

                        ${leaderTab === 'rating'
                          ? html`
                              <span
                                className=${`px-2 py-1 rounded-md font-display text-sm font-extrabold tabular-nums shrink-0 ${getRatingClass(
                                  metricValue
                                )}`}
                              >
                                ${metricValue}
                              </span>
                            `
                          : html`
                              <span className="px-2.5 py-1 rounded-md bg-purple-600/12 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/25 font-display text-base font-extrabold tabular-nums shrink-0">
                                ${metricValue}
                              </span>
                            `}
                      </button>
                    `;
                  })}
            </div>
          </section>
        </div>
      </div>

      ${selectedMatch && html`
        <${MatchAnalyticsModal}
          match=${selectedMatch}
          allPlayers=${allPlayersList}
          lang=${lang}
          onClose=${() => setSelectedMatch(null)}
          onOpenPlayerProfile=${onOpenPlayerProfile}
        />
      `}
    </div>
  `;
}
