/**
 * ============================================================================
 * FAYL ADI: components/Dashboard.js
 * MƏQSƏDİ: Flagship TDV BTL Broadcast & Sofascore Matchday Hub + Xəbər Bülleteni
 * ============================================================================
 */
import React, { useState, useEffect, useMemo } from 'react';
import htm from 'htm';
import { db, getSofascoreBadgeStyle } from '../services/database.js';
import { t as fallbackT, getDivisionLabel as fallbackGetDivisionLabel, isMatchDivision } from '../services/i18n.js';
import MatchAnalyticsModal from './MatchAnalyticsModal.js';
import { YOUTUBE_RECAPS, TDV_YOUTUBE_CHANNEL } from '../data/youtubeRecaps.js';
import { FEATURED_MATCH_ARTICLE } from '../data/matchArticle.js';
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

const TeamMonogram = ({ name, isWinner }) => {
  const short = String(name || '?').replace(/\s+/g, '').slice(0, 3).toUpperCase();
  return html`
    <div
      className=${`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center font-display font-extrabold text-sm tracking-wide shrink-0 border ${
        isWinner
          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-400/35 shadow-[0_0_16px_-4px_rgba(16,185,129,0.45)]'
          : 'bg-white/[0.06] text-zinc-200 border-white/[0.12]'
      }`}
    >
      ${short}
    </div>
  `;
};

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
  const [allDivisionMatches, setAllDivisionMatches] = useState([]);
  const [allStandings, setAllStandings] = useState([]);
  const [topPlayers, setTopPlayers] = useState([]);
  const [topScorers, setTopScorers] = useState([]);
  const [topAssists, setTopAssists] = useState([]);
  const [recentMatches, setRecentMatches] = useState([]);
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [activeYoutubeVideo, setActiveYoutubeVideo] = useState(null);
  const [isArticleOpen, setIsArticleOpen] = useState(false);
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
      setAllStandings(standings || []);
      setMiniStandings((standings || []).slice(0, 5));
      setAllDivisionMatches(matches);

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

  // Authentic, data-backed News Bulletin entries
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
            ? `${m.stage || divName} mərhələsinin son oyunu qeydə alındı. 5v5 taktiki analiz və oyunçu reytinqlərinə baxın.`
            : `Latest fixture recorded in ${m.stage || divName}. Open the match for 5v5 analytics and player ratings.`,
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
            : `${top.class} tops the table with ${top.points} pts`,
        summary:
          lang === 'az'
            ? `${divName} üzrə ${top.played} oyunda ${top.won} qələbə, ${top.gd > 0 ? '+' + top.gd : top.gd} top fərqi.`
            : `${top.won} wins in ${top.played} matches (${top.gd > 0 ? '+' + top.gd : top.gd} GD) in ${divName}.`,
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
            ? `${divName} bombardirlər yarışının lideri (${s.overallRating} Sofascore reytinqi).`
            : `Leading the ${divName} scoring charts with a ${s.overallRating} Sofascore rating.`,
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
            ? `${activeYear} • ${divName} arxivi`
            : `${activeYear} • ${divName} archive`,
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

  const featuredMatch = recentMatches[0] || null;
  const secondaryMatches = recentMatches.slice(1);

  // Real data-driven Season Recap (MVP, Biggest Win, Highest Scoring Match, Best Attack, Best Defense)
  const seasonRecap = useMemo(() => {
    let biggestWin = null;
    let maxMargin = -1;
    let highestScoring = null;
    let maxGoals = -1;

    allDivisionMatches.forEach((m) => {
      const sA = Number(m.scoreA);
      const sB = Number(m.scoreB);
      if (!Number.isFinite(sA) || !Number.isFinite(sB)) return;
      const margin = Math.abs(sA - sB);
      const total = sA + sB;
      if (margin > maxMargin && margin > 0) {
        maxMargin = margin;
        biggestWin = { match: m, winner: sA > sB ? m.teamA : m.teamB, score: `${sA}–${sB}`, margin };
      }
      if (total > maxGoals) {
        maxGoals = total;
        highestScoring = { match: m, score: `${sA}–${sB}`, total };
      }
    });

    const bestAttack = allStandings.length > 0
      ? [...allStandings].sort((a, b) => Number(b.gf || 0) - Number(a.gf || 0))[0]
      : null;

    const bestDefense = allStandings.length > 0
      ? [...allStandings]
          .filter((t) => Number(t.played || 0) > 0)
          .sort((a, b) => Number(a.ga || 0) - Number(b.ga || 0))[0]
      : null;

    const mvp = topPlayers[0] || null;
    const videoMatches = allDivisionMatches.filter((m) => m.videoUrl || m.youtubeUrl).slice(0, 4);

    // Compute last-5 match form (W / D / L) per team for Sofascore Mini Standings
    const formMap = {};
    [...allDivisionMatches]
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
      .forEach((m) => {
        const sA = Number(m.scoreA);
        const sB = Number(m.scoreB);
        if (!Number.isFinite(sA) || !Number.isFinite(sB)) return;
        const addForm = (team, res) => {
          if (!team) return;
          if (!formMap[team]) formMap[team] = [];
          if (formMap[team].length < 5) formMap[team].push(res);
        };
        if (sA > sB) {
          addForm(m.teamA, 'W');
          addForm(m.teamB, 'L');
        } else if (sB > sA) {
          addForm(m.teamA, 'L');
          addForm(m.teamB, 'W');
        } else {
          addForm(m.teamA, 'D');
          addForm(m.teamB, 'D');
        }
      });

    return { biggestWin, highestScoring, bestAttack, bestDefense, mvp, videoMatches, formMap };
  }, [allDivisionMatches, allStandings, topPlayers]);

  return html`
    <div className="space-y-6">
      <!-- Signature TDV BTL Royal Purple & Pitch Emerald Hero Banner (Elevated Broadcast Identity) -->
      <section className="tdv-hero-surface relative overflow-hidden p-5 sm:p-7 text-white">
        <!-- Subtle Embossed TDV School Crest Watermark on Right -->
        <img
          src="assets/tdv-logo.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute -right-6 -bottom-10 sm:right-6 sm:-bottom-8 w-44 h-44 sm:w-56 sm:h-56 object-contain opacity-[0.13] mix-blend-luminosity"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <!-- Left: Crest, Season Tags & Broadcast Title -->
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-white/10 border border-white/15 backdrop-blur-md text-purple-200">
                <${IconCalendar} className="w-3.5 h-3.5 text-emerald-400" />
                ${activeYear}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                ${fallbackGetDivisionLabel(activeDivision, lang)}
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/10 border border-white/20 p-1.5 backdrop-blur-md shadow-lg shrink-0 flex items-center justify-center">
                <img
                  src="assets/tdv-logo.png"
                  alt="TDV BTL Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide leading-none text-white">
                  TDV BTL <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-300 to-emerald-300">MINIFUTBOL</span>
                </h2>
                <p className="text-xs sm:text-sm text-zinc-300/90 mt-1 font-medium">
                  ${lang === 'az'
                    ? 'Canlı turnir cədvəli, 5v5 matç arxivi, oyunçu reytinqləri və məktəb futbol xəbərləri.'
                    : 'Live standings, 5v5 match archive, Sofascore ratings, and school football dispatches.'}
                </p>
              </div>
            </div>

            <!-- Compact Inline KPI Row inside Hero -->
            <div className="grid grid-cols-4 gap-2 pt-2 max-w-lg">
              <div className="rounded-xl bg-white/[0.07] border border-white/[0.11] backdrop-blur-md px-3 py-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-300/80">
                  ${lang === 'az' ? 'Oyun' : 'Matches'}
                </div>
                <div className="font-display text-xl sm:text-2xl font-extrabold tabular-nums text-white leading-tight mt-0.5">
                  ${stats.totalMatches}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.07] border border-white/[0.11] backdrop-blur-md px-3 py-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-300/80">
                  ${lang === 'az' ? 'Qol' : 'Goals'}
                </div>
                <div className="font-display text-xl sm:text-2xl font-extrabold tabular-nums text-emerald-300 leading-tight mt-0.5">
                  ${stats.totalGoals}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.07] border border-white/[0.11] backdrop-blur-md px-3 py-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-300/80">
                  ${lang === 'az' ? 'Orta' : 'Avg'}
                </div>
                <div className="font-display text-xl sm:text-2xl font-extrabold tabular-nums text-white leading-tight mt-0.5">
                  ${avgGoalsPerMatch}
                </div>
              </div>
              <div className="rounded-xl bg-amber-500/18 border border-amber-400/35 backdrop-blur-md px-3 py-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200">
                  ${lang === 'az' ? 'Lider' : 'Leader'}
                </div>
                <div className="font-display text-xl sm:text-2xl font-extrabold text-amber-300 leading-tight mt-0.5 truncate">
                  ${stats.leader}
                </div>
              </div>
            </div>
          </div>

          <!-- Right: Real TDV-BTL YouTube Match Visual Spotlight (Makes First Screen Come Alive) -->
          ${YOUTUBE_RECAPS[0] && html`
            <button
              type="button"
              onClick=${() => setActiveYoutubeVideo(YOUTUBE_RECAPS[0])}
              className="group relative w-full lg:w-[340px] xl:w-[370px] aspect-video rounded-2xl overflow-hidden border border-white/20 shadow-2xl shadow-black/60 shrink-0 cursor-pointer pressable text-left bg-black"
            >
              <img
                src=${YOUTUBE_RECAPS[0].thumbnail}
                alt=${YOUTUBE_RECAPS[0].title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/15"></div>

              <div className="absolute top-3 left-3 flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-md bg-gradient-to-r from-orange-500 to-rose-600 text-white font-display text-[11px] font-extrabold uppercase tracking-wider shadow-md">
                  ${lang === 'az' ? 'SEÇİLMİŞ MATÇ' : 'FEATURED VIDEO'}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-sm text-zinc-200 text-[10px] font-bold tabular-nums border border-white/15">
                  ${YOUTUBE_RECAPS[0].duration}
                </span>
              </div>

              <div className="absolute inset-0 flex items-center justify-center">
                <span className="w-14 h-14 rounded-full bg-gradient-to-br from-orange-500 to-rose-600 text-white flex items-center justify-center shadow-xl shadow-orange-950/70 border-2 border-white/30 group-hover:scale-110 transition-transform">
                  <${IconPlay} className="w-6 h-6 ml-0.5" />
                </span>
              </div>

              <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                    ${TDV_YOUTUBE_CHANNEL.handle}
                  </div>
                  <div className="font-display text-2xl font-extrabold text-white tracking-wide leading-none mt-0.5 truncate">
                    ${YOUTUBE_RECAPS[0].title}
                  </div>
                </div>
                <span className="text-[10px] font-bold text-white/90 bg-white/15 backdrop-blur-sm px-2 py-1 rounded-lg tabular-nums shrink-0">
                  ${YOUTUBE_RECAPS[0].views} ${lang === 'az' ? 'baxış' : 'views'}
                </span>
              </div>
            </button>
          `}
        </div>
      </section>

      <!-- Season Recap Strip (Real Data Highlights: MVP, Biggest Win, Goal Fest, Best Attack) -->
      ${(seasonRecap.mvp || seasonRecap.biggestWin || seasonRecap.highestScoring || seasonRecap.bestAttack) && html`
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-4 rounded-full bg-gradient-to-b from-purple-500 to-emerald-400"></span>
              <h3 className="font-display text-lg font-extrabold uppercase tracking-wider text-zinc-900 dark:text-white">
                ${lang === 'az' ? 'Mövsüm İcmalı & Rekordlar' : 'Season Recap & Highlights'}
              </h3>
            </div>
            <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 tabular-nums">
              ${activeYear} • ${fallbackGetDivisionLabel(activeDivision, lang)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            ${seasonRecap.mvp && html`
              <button
                type="button"
                onClick=${() => onOpenPlayerProfile && onOpenPlayerProfile(seasonRecap.mvp.name)}
                className="stagger-item broadcast-card broadcast-card-interactive p-4 text-left cursor-pointer group relative overflow-hidden border-amber-500/30 dark:border-amber-400/25"
              >
                <div aria-hidden="true" className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-500"></div>
                <div aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full bg-amber-500/15 blur-2xl"></div>
                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-2 mb-2 pt-0.5">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-amber-600 dark:text-amber-400">
                      <${IconTrophy} className="w-3.5 h-3.5" />
                      ${lang === 'az' ? 'Mövsümün MVP-si' : 'Season MVP'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-700 dark:text-amber-300 font-display text-sm font-extrabold tabular-nums">
                      ${seasonRecap.mvp.overallRating}
                    </span>
                  </div>
                  <div className="font-display text-2xl font-extrabold text-zinc-900 dark:text-white group-hover:text-amber-400 transition-colors truncate">
                    ${seasonRecap.mvp.name}
                  </div>
                  <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mt-1 tabular-nums">
                    ${seasonRecap.mvp.class} • ${seasonRecap.mvp.goals || 0}G / ${seasonRecap.mvp.assists || 0}A
                  </div>
                </div>
              </button>
            `}

            ${seasonRecap.biggestWin && html`
              <button
                type="button"
                onClick=${() => setSelectedMatch(seasonRecap.biggestWin.match)}
                className="stagger-item broadcast-card broadcast-card-interactive p-4 text-left cursor-pointer group relative overflow-hidden border-orange-500/30 dark:border-orange-500/25"
              >
                <div aria-hidden="true" className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-orange-500 via-amber-500 to-rose-500"></div>
                <div aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full bg-orange-500/15 blur-2xl"></div>
                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-2 mb-2 pt-0.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-orange-600 dark:text-orange-400">
                      ${lang === 'az' ? 'Ən Böyük Qələbə' : 'Biggest Win'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-orange-500/20 border border-orange-400/35 text-orange-700 dark:text-orange-300 font-display text-sm font-extrabold tabular-nums">
                      ${seasonRecap.biggestWin.score}
                    </span>
                  </div>
                  <div className="font-display text-2xl font-extrabold text-zinc-900 dark:text-white group-hover:text-orange-400 transition-colors truncate">
                    ${seasonRecap.biggestWin.match.teamA} vs ${seasonRecap.biggestWin.match.teamB}
                  </div>
                  <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mt-1 truncate">
                    ${seasonRecap.biggestWin.winner} (+${seasonRecap.biggestWin.margin} ${lang === 'az' ? 'fərq' : 'GD'})
                  </div>
                </div>
              </button>
            `}

            ${seasonRecap.highestScoring && html`
              <button
                type="button"
                onClick=${() => setSelectedMatch(seasonRecap.highestScoring.match)}
                className="stagger-item broadcast-card broadcast-card-interactive p-4 text-left cursor-pointer group relative overflow-hidden border-rose-500/30 dark:border-rose-500/25"
              >
                <div aria-hidden="true" className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-rose-500 via-orange-500 to-amber-400"></div>
                <div aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full bg-rose-500/15 blur-2xl"></div>
                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-2 mb-2 pt-0.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-rose-600 dark:text-rose-400">
                      ${lang === 'az' ? 'Alovlu Matç • Qol Yağışı' : 'Goal Fest'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/35 text-rose-700 dark:text-rose-300 font-display text-sm font-extrabold tabular-nums">
                      ${seasonRecap.highestScoring.total} ${lang === 'az' ? 'QOL' : 'GLS'}
                    </span>
                  </div>
                  <div className="font-display text-2xl font-extrabold text-zinc-900 dark:text-white group-hover:text-rose-400 transition-colors truncate">
                    ${seasonRecap.highestScoring.match.teamA} ${seasonRecap.highestScoring.score} ${seasonRecap.highestScoring.match.teamB}
                  </div>
                  <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mt-1 truncate">
                    ${seasonRecap.highestScoring.match.stage || activeYear}
                  </div>
                </div>
              </button>
            `}

            ${seasonRecap.bestAttack && html`
              <button
                type="button"
                onClick=${() => setActiveTab('standings')}
                className="stagger-item broadcast-card broadcast-card-interactive p-4 text-left cursor-pointer group relative overflow-hidden border-emerald-500/30 dark:border-emerald-500/25"
              >
                <div aria-hidden="true" className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400"></div>
                <div aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full bg-emerald-500/15 blur-2xl"></div>
                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-2 mb-2 pt-0.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                      ${lang === 'az' ? 'Ən Güclü Hücum' : 'Top Attack'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/35 text-emerald-700 dark:text-emerald-300 font-display text-sm font-extrabold tabular-nums">
                      ${seasonRecap.bestAttack.gf} ${lang === 'az' ? 'QOL' : 'GF'}
                    </span>
                  </div>
                  <div className="font-display text-2xl font-extrabold text-zinc-900 dark:text-white group-hover:text-emerald-400 transition-colors truncate">
                    ${seasonRecap.bestAttack.class}
                  </div>
                  <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mt-1 tabular-nums">
                    ${seasonRecap.bestAttack.played} ${lang === 'az' ? 'oyun' : 'matches'} • ${seasonRecap.bestDefense ? `${lang === 'az' ? 'Müdafiə' : 'Def'}: ${seasonRecap.bestDefense.class} (${seasonRecap.bestDefense.ga})` : `${seasonRecap.bestAttack.points} pts`}
                  </div>
                </div>
              </button>
            `}
          </div>
        </section>
      `}

      <!-- Main Sofascore 2-Column Data Grid -->
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- LEFT COLUMN (7 cols): Featured Match + Recent Results + Mini Standings -->
        <div className="lg:col-span-7 space-y-5">
          <!-- Matchday Scoreboard Card -->
          <section className="broadcast-card overflow-hidden">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-zinc-200/80 dark:border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <${IconBall} className="w-4 h-4" />
                </div>
                <h3 className="font-display text-lg font-extrabold uppercase tracking-wider text-zinc-900 dark:text-white">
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

            ${isLoading
              ? html`
                  <div className="p-4 space-y-3">
                    ${Array.from({ length: 3 }).map(
                      (_, i) => html`
                        <div key=${i} className="h-14 rounded-xl skeleton-pulse"></div>
                      `
                    )}
                  </div>
                `
              : !featuredMatch
                ? html`
                    <div className="px-4 py-12 text-center">
                      <${IconBall} className="w-9 h-9 text-zinc-400 dark:text-zinc-600 mx-auto mb-2" />
                      <p className="text-sm font-bold text-zinc-700 dark:text-zinc-300">${t('noMatchesYet')}</p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">${t('noMatchesArchiveHint')}</p>
                    </div>
                  `
                : html`
                    <!-- Featured Match Spotlight -->
                    ${(() => {
                      const sA = Number(featuredMatch.scoreA);
                      const sB = Number(featuredMatch.scoreB);
                      const aWon = Number.isFinite(sA) && Number.isFinite(sB) && sA > sB;
                      const bWon = Number.isFinite(sA) && Number.isFinite(sB) && sB > sA;
                      const hasVideo = Boolean(featuredMatch.videoUrl || featuredMatch.youtubeUrl);

                      return html`
                        <div className="p-3.5 sm:p-4 border-b border-zinc-200/70 dark:border-white/[0.06]">
                          <button
                            type="button"
                            onClick=${() => setSelectedMatch(featuredMatch)}
                            className="w-full text-left rounded-xl p-4 bg-gradient-to-r from-purple-950/90 via-[#151722] to-emerald-950/80 border border-purple-500/25 hover:border-purple-400/50 text-white cursor-pointer pressable group relative overflow-hidden"
                          >
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-purple-500/25 text-purple-200 border border-purple-400/30">
                                ${featuredMatch.stage || (lang === 'az' ? 'Son Matç' : 'Featured')}
                              </span>
                              <span className="text-[11px] font-semibold text-zinc-400 tabular-nums">
                                ${featuredMatch.date || activeYear}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                                <${TeamMonogram} name=${featuredMatch.teamA} isWinner=${aWon} />
                                <span className=${`font-display text-lg sm:text-xl font-extrabold truncate ${aWon ? 'text-white' : 'text-zinc-300'}`}>
                                  ${featuredMatch.teamA}
                                </span>
                              </div>

                              <div className="px-3.5 py-1.5 rounded-xl bg-black/45 border border-white/15 font-display text-2xl sm:text-3xl font-extrabold tabular-nums flex items-center gap-2 shrink-0">
                                <span className=${aWon ? 'text-emerald-400' : 'text-white'}>${featuredMatch.scoreA}</span>
                                <span className="text-zinc-500 text-lg">:</span>
                                <span className=${bWon ? 'text-emerald-400' : 'text-white'}>${featuredMatch.scoreB}</span>
                              </div>

                              <div className="flex items-center justify-end gap-2.5 flex-1 min-w-0">
                                <span className=${`font-display text-lg sm:text-xl font-extrabold truncate text-right ${bWon ? 'text-white' : 'text-zinc-300'}`}>
                                  ${featuredMatch.teamB}
                                </span>
                                <${TeamMonogram} name=${featuredMatch.teamB} isWinner=${bWon} />
                              </div>
                            </div>

                            <div className="mt-3 pt-2.5 border-t border-white/[0.08] flex items-center justify-between text-[11px] font-semibold text-zinc-300">
                              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                                ${hasVideo && html`<${IconPlay} className="w-3 h-3" />`}
                                ${lang === 'az' ? '5v5 Matç Analizi & Reytinqlər' : '5v5 Match Analytics & Ratings'}
                              </span>
                              <span className="inline-flex items-center gap-1 text-purple-300 group-hover:translate-x-0.5 transition-transform">
                                ${lang === 'az' ? 'Bax' : 'Open'}
                                <${IconChevronRight} className="w-3.5 h-3.5" />
                              </span>
                            </div>
                          </button>
                        </div>
                      `;
                    })()}

                    <!-- Secondary Recent Matches List -->
                    ${secondaryMatches.length > 0 && html`
                      <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                        ${secondaryMatches.map((match) => {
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
                              className="stagger-item w-full text-left px-4 py-3 hover:bg-zinc-50 dark:hover:bg-white/[0.03] flex items-center justify-between gap-2 sm:gap-3 cursor-pointer pressable group"
                            >
                              <div className="flex flex-col min-w-[64px] sm:min-w-[78px] shrink-0">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 truncate">
                                  ${match.stage || (lang === 'az' ? 'Qrup' : 'Group')}
                                </span>
                                <span className="text-[10px] text-zinc-500 tabular-nums">
                                  ${match.date || activeYear}
                                </span>
                              </div>

                              <div className="flex items-center justify-center flex-1 min-w-0 gap-2 sm:gap-3">
                                <span className=${`flex-1 text-right text-xs sm:text-sm font-bold truncate ${aWon ? 'text-zinc-950 dark:text-white' : 'text-zinc-600 dark:text-zinc-400'}`}>
                                  ${match.teamA}
                                </span>
                                <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-[#0A0B0F] border border-zinc-200/80 dark:border-white/[0.09] font-display text-base font-extrabold tabular-nums shrink-0">
                                  <span className=${aWon ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-900 dark:text-zinc-100'}>${match.scoreA}</span>
                                  <span className="text-zinc-400 text-xs">-</span>
                                  <span className=${bWon ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-900 dark:text-zinc-100'}>${match.scoreB}</span>
                                </div>
                                <span className=${`flex-1 text-left text-xs sm:text-sm font-bold truncate ${bWon ? 'text-zinc-950 dark:text-white' : 'text-zinc-600 dark:text-zinc-400'}`}>
                                  ${match.teamB}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                ${hasVideo && html`
                                  <span className="w-6 h-6 rounded-md bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                                    <${IconPlay} className="w-3 h-3" />
                                  </span>
                                `}
                                <${IconChevronRight} className="w-4 h-4 text-zinc-400 group-hover:text-purple-500 transition-colors" />
                              </div>
                            </button>
                          `;
                        })}
                      </div>
                    `}
                  `}
          </section>

          <!-- Mini Standings Table (Sofascore Top 5) -->
          <section className="broadcast-card overflow-hidden">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-zinc-200/80 dark:border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-purple-500/15 border border-purple-500/25 flex items-center justify-center text-purple-600 dark:text-purple-400">
                  <${IconTable} className="w-4 h-4" />
                </div>
                <h3 className="font-display text-lg font-extrabold uppercase tracking-wider text-zinc-900 dark:text-white">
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
                        <tr className="border-b border-zinc-200/70 dark:border-white/[0.06] text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 bg-zinc-50/70 dark:bg-white/[0.02]">
                          <th className="py-2.5 pl-4 pr-2 w-9">#</th>
                          <th className="py-2.5 px-2">${lang === 'az' ? 'Komanda' : 'Team'}</th>
                          <th className="py-2.5 px-2 text-center w-10">${lang === 'az' ? 'O' : 'P'}</th>
                          <th className="py-2.5 px-2 text-center w-10 hidden sm:table-cell">${lang === 'az' ? 'Q' : 'W'}</th>
                          <th className="py-2.5 px-2 text-center w-20 hidden md:table-cell">${lang === 'az' ? 'Forma' : 'Form'}</th>
                          <th className="py-2.5 px-2 text-center w-12">${lang === 'az' ? 'TF' : 'GD'}</th>
                          <th className="py-2.5 pl-2 pr-4 text-right w-14">${lang === 'az' ? 'X' : 'PTS'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200/60 dark:divide-white/[0.05] text-xs sm:text-sm">
                        ${miniStandings.map((row, idx) => {
                          const isTopTwo = idx < 2;
                          return html`
                            <tr
                              key=${row.class}
                              onClick=${() => setActiveTab('standings')}
                              className="stagger-item hover:bg-zinc-50 dark:hover:bg-white/[0.03] cursor-pointer transition-colors"
                            >
                              <td className="py-3 pl-4 pr-2 relative">
                                ${isTopTwo && html`
                                  <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]"></span>
                                `}
                                <span
                                  className=${`font-display font-extrabold tabular-nums text-sm ${
                                    isTopTwo
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-zinc-500 dark:text-zinc-400'
                                  }`}
                                >
                                  ${idx + 1}
                                </span>
                              </td>
                              <td className="py-3 px-2 font-bold text-zinc-900 dark:text-white">
                                ${row.class}
                                ${row.group && html`
                                  <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400 uppercase">
                                    ${row.group}
                                  </span>
                                `}
                              </td>
                              <td className="py-3 px-2 text-center tabular-nums text-zinc-600 dark:text-zinc-400">
                                ${row.played}
                              </td>
                              <td className="py-3 px-2 text-center tabular-nums text-zinc-600 dark:text-zinc-400 hidden sm:table-cell">
                                ${row.won}
                              </td>
                              <td className="py-3 px-2 hidden md:table-cell">
                                <div className="flex items-center justify-center gap-1">
                                  ${(seasonRecap.formMap[row.class] || []).slice(0, 4).map(
                                    (res, fi) => html`
                                      <span
                                        key=${fi}
                                        title=${res === 'W' ? 'Qələbə' : res === 'D' ? 'Heç-heçə' : 'Məğlubiyyət'}
                                        className=${`w-4 h-4 rounded text-[9px] font-extrabold flex items-center justify-center ${
                                          res === 'W'
                                            ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                                            : res === 'D'
                                              ? 'bg-zinc-200 dark:bg-white/10 text-zinc-600 dark:text-zinc-300'
                                              : 'bg-rose-500/20 text-rose-600 dark:text-rose-400'
                                        }`}
                                      >
                                        ${res}
                                      </span>
                                    `
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-2 text-center tabular-nums font-semibold text-zinc-700 dark:text-zinc-300">
                                ${row.gd > 0 ? `+${row.gd}` : row.gd}
                              </td>
                              <td className="py-3 pl-2 pr-4 text-right font-display text-lg font-extrabold tabular-nums text-purple-600 dark:text-purple-400">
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

        <!-- RIGHT COLUMN (5 cols): Editorial News Bulletin + Sofascore Leaders -->
        <div className="lg:col-span-5 space-y-5">
          <!-- School Football News Bulletin -->
          <section className="broadcast-card overflow-hidden">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-zinc-200/80 dark:border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-purple-500/15 border border-purple-500/25 flex items-center justify-center text-purple-600 dark:text-purple-400">
                  <${IconNews} className="w-4 h-4" />
                </div>
                <h3 className="font-display text-lg font-extrabold uppercase tracking-wider text-zinc-900 dark:text-white">
                  ${lang === 'az' ? 'Xəbər Bülleteni' : 'News Bulletin'}
                </h3>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                TDV BTL
              </span>
            </div>

            <div className="p-3.5 sm:p-4 space-y-2.5">
              ${bulletinItems.map(
                (item, idx) => html`
                  <button
                    key=${item.id}
                    type="button"
                    onClick=${item.onClick}
                    className=${`stagger-item w-full text-left p-3.5 rounded-xl border border-l-[3px] cursor-pointer pressable group block transition-colors ${
                      idx === 0
                        ? 'bg-gradient-to-br from-orange-500/14 via-purple-500/8 to-transparent border-orange-500/30 border-l-orange-500 hover:border-orange-400/60'
                        : idx === 1
                          ? 'bg-gradient-to-br from-amber-500/10 via-transparent to-transparent border-zinc-200/80 dark:border-white/[0.08] border-l-amber-400 hover:border-amber-400/50'
                          : 'bg-zinc-50/70 dark:bg-white/[0.025] border-zinc-200/80 dark:border-white/[0.08] border-l-emerald-500 hover:border-emerald-400/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className=${`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                          idx === 0
                            ? 'bg-orange-500/20 text-orange-700 dark:text-orange-300'
                            : idx === 1
                              ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        ${item.tag}
                      </span>
                      <span className="text-[10px] font-semibold text-zinc-400 tabular-nums">${item.date}</span>
                    </div>
                    <h4 className="font-display text-lg font-extrabold text-zinc-900 dark:text-white group-hover:text-orange-500 dark:group-hover:text-orange-400 transition-colors leading-snug">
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
            <div className="px-4 sm:px-5 py-3.5 border-b border-zinc-200/80 dark:border-white/[0.07] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                    <${IconChart} className="w-4 h-4" />
                  </div>
                  <h3 className="font-display text-lg font-extrabold uppercase tracking-wider text-zinc-900 dark:text-white">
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
              <div className="grid grid-cols-3 gap-1 bg-zinc-100 dark:bg-[#0A0B0F] p-1 rounded-xl border border-zinc-200/70 dark:border-white/[0.07]">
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
                      className=${`py-1.5 rounded-lg font-display text-xs font-bold uppercase tracking-wider cursor-pointer pressable ${
                        leaderTab === tab.id
                          ? 'bg-gradient-to-r from-purple-600 to-purple-500 text-white shadow-sm'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      ${tab.label}
                    </button>
                  `
                )}
              </div>
            </div>

            <div key=${leaderTab} className="view-transition-enter divide-y divide-zinc-200/60 dark:divide-white/[0.05]">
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
                        className="stagger-item w-full text-left px-4 py-3 hover:bg-zinc-50 dark:hover:bg-white/[0.03] flex items-center justify-between gap-3 cursor-pointer pressable group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className=${`w-6 h-6 rounded-lg font-display text-xs font-extrabold tabular-nums flex items-center justify-center shrink-0 ${
                              idx === 0
                                ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/35'
                                : 'bg-zinc-100 dark:bg-white/[0.05] text-zinc-500 dark:text-zinc-400'
                            }`}
                          >
                            ${idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-zinc-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors truncate">
                              ${player.name}
                            </div>
                            <div className="flex items-center gap-2.5 text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                              <span className="font-semibold text-zinc-600 dark:text-zinc-300">${player.class}</span>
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
                                className=${`px-2.5 py-1 rounded-lg font-display text-base font-extrabold tabular-nums shrink-0 shadow-xs ${getRatingClass(
                                  metricValue
                                )}`}
                              >
                                ${metricValue}
                              </span>
                            `
                          : html`
                              <span className="px-2.5 py-1 rounded-lg bg-purple-600/15 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/30 font-display text-base font-extrabold tabular-nums shrink-0">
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

      <!-- Featured Editorial Match Article (1 Oyun — Tam Azərbaycanca Məqalə Bölməsi) -->
      <section className="broadcast-card overflow-hidden border-orange-500/25 dark:border-orange-500/20">
        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-5 relative min-h-[190px] bg-zinc-900 overflow-hidden">
            <img
              src=${FEATURED_MATCH_ARTICLE.thumbnail}
              alt=${FEATURED_MATCH_ARTICLE.matchTitle}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t md:bg-gradient-to-r from-black/80 via-black/35 to-transparent"></div>
            <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-gradient-to-r from-orange-500 to-amber-500 text-zinc-950 font-display text-xs font-extrabold uppercase tracking-wider shadow-md">
              ${FEATURED_MATCH_ARTICLE.tag}
            </span>
            <div className="absolute bottom-3 left-3.5 right-3.5">
              <div className="font-display text-2xl font-extrabold text-white tracking-wide">
                ${FEATURED_MATCH_ARTICLE.matchTitle}
              </div>
            </div>
          </div>

          <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-2">
                <span className="text-orange-600 dark:text-orange-400 uppercase tracking-wider">
                  ${FEATURED_MATCH_ARTICLE.author}
                </span>
                <span>•</span>
                <span>${FEATURED_MATCH_ARTICLE.date}</span>
                ${!FEATURED_MATCH_ARTICLE.isPublished && html`
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-300 text-[10px] uppercase tracking-wider">
                    Redaksiya Hazırlığı
                  </span>
                `}
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-white leading-tight">
                ${FEATURED_MATCH_ARTICLE.headline}
              </h3>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 mt-2 leading-relaxed">
                ${FEATURED_MATCH_ARTICLE.excerpt}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick=${() => setIsArticleOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-400 hover:to-rose-500 text-white font-display text-xs font-bold uppercase tracking-wider cursor-pointer pressable shadow-md shadow-orange-950/30"
              >
                <${IconNews} className="w-3.5 h-3.5" />
                <span>${lang === 'az' ? 'Tam Məqaləni Oxu' : 'Read Full Article'}</span>
              </button>
              <button
                type="button"
                onClick=${() => setActiveYoutubeVideo(YOUTUBE_RECAPS[0])}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-100 dark:bg-white/[0.06] hover:bg-zinc-200 dark:hover:bg-white/[0.12] text-zinc-800 dark:text-zinc-200 font-display text-xs font-bold uppercase tracking-wider cursor-pointer pressable border border-zinc-200 dark:border-white/[0.1]"
              >
                <${IconPlay} className="w-3.5 h-3.5 text-emerald-500" />
                <span>${lang === 'az' ? 'Oyunu İzlə' : 'Watch Match'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Official @TDV-BTLFootballCup YouTube Match Videos (Clean Real Data, Zero Fake Recap Text) -->
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5">
            <span className="w-1.5 h-5 rounded-full bg-gradient-to-b from-orange-500 via-amber-400 to-rose-500"></span>
            <div>
              <h3 className="font-display text-xl font-extrabold uppercase tracking-wider text-zinc-900 dark:text-white leading-none">
                ${lang === 'az' ? 'TDV BTL YouTube • Matç Videoları' : 'TDV BTL YouTube • Match Videos'}
              </h3>
              <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mt-0.5">
                ${TDV_YOUTUBE_CHANNEL.name} (${TDV_YOUTUBE_CHANNEL.handle})
              </p>
            </div>
          </div>
          <a
            href=${TDV_YOUTUBE_CHANNEL.videosUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/35 text-orange-600 dark:text-orange-300 font-display text-xs font-bold uppercase tracking-wider pressable"
          >
            <${IconPlay} className="w-3 h-3" />
            <span>${lang === 'az' ? 'Bütün Videolar' : 'All Videos'}</span>
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          ${YOUTUBE_RECAPS.map((vid) => html`
            <button
              key=${vid.id}
              type="button"
              onClick=${() => setActiveYoutubeVideo(vid)}
              className="stagger-item broadcast-card broadcast-card-interactive overflow-hidden text-left cursor-pointer group flex flex-col"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-zinc-900">
                <img
                  src=${vid.thumbnail}
                  alt=${vid.title}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent"></div>

                <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-sm text-white text-[10px] font-bold tabular-nums border border-white/15">
                  ${vid.duration}
                </span>

                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="w-11 h-11 rounded-full bg-gradient-to-br from-orange-500 to-rose-600 text-white flex items-center justify-center shadow-lg shadow-orange-950/60 border border-white/25 group-hover:scale-110 transition-transform">
                    <${IconPlay} className="w-4 h-4 ml-0.5" />
                  </span>
                </div>

                <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
                  <span className="font-display text-xl font-extrabold text-white tracking-wide drop-shadow truncate">
                    ${vid.title}
                  </span>
                  <span className="text-[10px] font-bold text-zinc-200 bg-black/65 px-2 py-0.5 rounded tabular-nums shrink-0">
                    ${vid.views} ${lang === 'az' ? 'baxış' : 'views'}
                  </span>
                </div>
              </div>
            </button>
          `)}
        </div>
      </section>

      <!-- Editorial Full Match Article Modal -->
      ${isArticleOpen && html`
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          onClick=${() => setIsArticleOpen(false)}
        >
          <article
            className="w-full max-w-2xl bg-white dark:bg-[#11131B] border border-zinc-200 dark:border-white/[0.12] rounded-2xl overflow-hidden shadow-2xl view-transition-enter my-auto"
            onClick=${(e) => e.stopPropagation()}
          >
            <div className="relative h-48 sm:h-56 bg-zinc-900">
              <img
                src=${FEATURED_MATCH_ARTICLE.thumbnail}
                alt=${FEATURED_MATCH_ARTICLE.matchTitle}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#11131B] via-black/40 to-transparent"></div>
              <button
                type="button"
                onClick=${() => setIsArticleOpen(false)}
                className="absolute top-3.5 right-3.5 w-9 h-9 rounded-xl bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer pressable"
                aria-label="Close"
              >
                <i className="fas fa-times text-sm"></i>
              </button>
              <div className="absolute bottom-4 left-5 right-5">
                <span className="inline-block px-2 py-0.5 rounded bg-orange-500 text-white font-display text-[11px] font-extrabold uppercase tracking-wider mb-1.5">
                  ${FEATURED_MATCH_ARTICLE.tag}
                </span>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                  ${FEATURED_MATCH_ARTICLE.headline}
                </h3>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-4 max-h-[55vh] overflow-y-auto">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                <span>${FEATURED_MATCH_ARTICLE.author}</span>
                <span>•</span>
                <span>${FEATURED_MATCH_ARTICLE.date}</span>
              </div>
              <div className="space-y-3 text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                ${FEATURED_MATCH_ARTICLE.paragraphs.map(
                  (p, i) => html`<p key=${i}>${p}</p>`
                )}
              </div>
            </div>
          </article>
        </div>
      `}

      <!-- Embedded YouTube Video Player Modal -->
      ${activeYoutubeVideo && html`
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
          onClick=${() => setActiveYoutubeVideo(null)}
        >
          <div
            className="w-full max-w-3xl bg-[#0E1017] border border-white/15 rounded-2xl overflow-hidden shadow-2xl view-transition-enter"
            onClick=${(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/10">
              <div className="min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-orange-400">
                  ${TDV_YOUTUBE_CHANNEL.name} • ${activeYoutubeVideo.duration} • ${activeYoutubeVideo.views} ${lang === 'az' ? 'baxış' : 'views'}
                </span>
                <h4 className="font-display text-xl sm:text-2xl font-extrabold text-white truncate">
                  ${activeYoutubeVideo.title}
                </h4>
              </div>
              <button
                type="button"
                onClick=${() => setActiveYoutubeVideo(null)}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer pressable shrink-0"
                aria-label="Close"
              >
                <i className="fas fa-times text-sm"></i>
              </button>
            </div>

            <div className="aspect-video w-full bg-black">
              <iframe
                src=${`https://www.youtube-nocookie.com/embed/${activeYoutubeVideo.id}?autoplay=1&rel=0`}
                title=${activeYoutubeVideo.title}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              ></iframe>
            </div>

            <div className="p-4 flex items-center justify-between gap-3 bg-[#12141C]">
              <span className="text-xs font-semibold text-zinc-400">
                ${TDV_YOUTUBE_CHANNEL.handle}
              </span>
              <a
                href=${activeYoutubeVideo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-rose-600 text-white font-display text-xs font-bold uppercase tracking-wider shrink-0 pressable"
              >
                <${IconPlay} className="w-3.5 h-3.5" />
                <span>YouTube-da Aç</span>
              </a>
            </div>
          </div>
        </div>
      `}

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
