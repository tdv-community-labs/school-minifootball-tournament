/**
 * ============================================================================
 * FAYL ADI: components/Dashboard.js
 * MƏQSƏDİ: UEFA Champions League × Sofascore Flagship Turnir Vitrini
 *   1. UEFA-style Horizontal Matchday Scoreboard Strip (scroll + prev/next)
 *   2. UEFA 65/35 Split Stadium Hero (Featured Video/Article + Stacked Headlines)
 *   3. Sofascore 2-Column Data Hub (Compact Fixtures + Top-5 Standings | MVP Race + Records)
 *   4. @TDV-BTLFootballCup YouTube Video Gallery + Embedded Player & Article Modals
 * ============================================================================
 */
import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  IconNews,
  IconChevronRight,
  IconPlay,
  IconTarget,
  IconAssist,
  IconPitch,
  IconChart,
  IconCalendar,
  ClassCrest,
  getClassPalette,
  cleanPlayerName
} from './icons.js';

const html = htm.bind(React.createElement);
const getRatingClass = (rating) => getSofascoreBadgeStyle(rating);

const MiniCrest = ({ name }) => html`<${ClassCrest} name=${name} size="sm" />`;

export default function Dashboard({
  setActiveTab,
  activeDivision,
  activeYear,
  lang = 'en',
  t = (k) => fallbackT(k, lang),
  onOpenPlayerProfile,
  onOpenTeamProfile
}) {
  const [stats, setStats] = useState({ totalSeasons: 0, totalPlayers: 0, totalMatches: 0, totalGoals: 0, leader: '-' });
  const [allStandings, setAllStandings] = useState([]);
  const [miniStandings, setMiniStandings] = useState([]);
  const [allDivisionMatches, setAllDivisionMatches] = useState([]);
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
  const tickerRef = useRef(null);

  useEffect(() => {
    let isMounted = true;
    const loadDashboardData = async () => {
      setIsLoading(true);
      const years = await db.getYears();
      const perSeason = await Promise.all(
        (years || []).map(async (yr) => {
          const [pList, mList] = await Promise.all([db.getPlayers(yr), db.getMatches(yr)]);
          return { yr, players: pList || [], matches: mList || [] };
        })
      );
      if (!isMounted) return;

      const allMatches = perSeason.flatMap((s) => s.matches);
      const rawPlayers = perSeason
        .flatMap((s) => s.players)
        .filter((p) => !p.isOwnGoal && !/avtoqol|özünə qol|ö\.q|ozune qol/i.test(p.name || ''));

      setAllPlayersList(rawPlayers);

      // Only finished matches with real numeric scores
      const finishedMatches = allMatches.filter((m) => {
        const sA = Number(m.scoreA);
        const sB = Number(m.scoreB);
        return (
          m.teamA &&
          m.teamB &&
          m.teamA !== '?' &&
          m.teamB !== '?' &&
          Number.isFinite(sA) &&
          Number.isFinite(sB)
        );
      });

      const totalGoals = finishedMatches.reduce((sum, m) => sum + Number(m.scoreA) + Number(m.scoreB), 0);

      // Compute FIFA-style Power Rankings (Elo + Stage Multiplier + Champion Bonus) per (class, year) squad
      const chronologicalFinished = [...finishedMatches].sort(
        (a, b) => new Date(a.date || 0) - new Date(b.date || 0)
      );
      const getStageK = (stage = '') => {
        const s = stage.toLowerCase();
        if (s.includes('final') && !s.includes('yar') && !s.includes('4/1') && !s.includes('8/1') && !s.includes('16/1') && !s.includes('1/')) return 60;
        if (s.includes('yar') || s.includes('semi') || s.includes('3-c')) return 45;
        if (s.includes('4/1') || s.includes('1/4') || s.includes('8/1') || s.includes('1/8') || s.includes('16/1')) return 35;
        return 25;
      };
      const teamMap = new Map();
      const ensureSquad = (cls, yr) => {
        const key = `${cls}|${yr || ''}`;
        if (!teamMap.has(key)) {
          teamMap.set(key, {
            key,
            class: cls,
            year: yr || '',
            played: 0,
            won: 0,
            drawn: 0,
            lost: 0,
            gf: 0,
            ga: 0,
            gd: 0,
            points: 0,
            elo: 1500,
            form: [],
            isChampion: false
          });
        }
        return teamMap.get(key);
      };

      chronologicalFinished.forEach((m) => {
        const a = ensureSquad(m.teamA, m.year);
        const b = ensureSquad(m.teamB, m.year);
        const sA = Number(m.scoreA);
        const sB = Number(m.scoreB);
        a.played += 1;
        b.played += 1;
        a.gf += sA;
        a.ga += sB;
        b.gf += sB;
        b.ga += sA;

        const expectedA = 1 / (1 + Math.pow(10, (b.elo - a.elo) / 400));
        const actualA = sA > sB ? 1 : sA < sB ? 0 : 0.5;
        const margin = Math.abs(sA - sB);
        const mult = margin <= 1 ? 1 : 1 + Math.min(0.5, (margin - 1) * 0.12);
        const delta = getStageK(m.stage) * mult * (actualA - expectedA);
        a.elo += delta;
        b.elo -= delta;

        if (sA > sB) {
          a.won += 1;
          a.points += 3;
          b.lost += 1;
          a.form.push('W');
          b.form.push('L');
        } else if (sB > sA) {
          b.won += 1;
          b.points += 3;
          a.lost += 1;
          b.form.push('W');
          a.form.push('L');
        } else {
          a.drawn += 1;
          b.drawn += 1;
          a.points += 1;
          b.points += 1;
          a.form.push('D');
          b.form.push('D');
        }

        const st = (m.stage || '').toLowerCase();
        if (st === 'final' || (st.includes('final') && !st.includes('yar') && !st.includes('/') && !st.includes('3'))) {
          if (sA > sB) {
            a.elo += 65;
            b.elo += 25;
            a.isChampion = true;
          } else if (sB > sA) {
            b.elo += 65;
            a.elo += 25;
            b.isChampion = true;
          }
        }
      });

      const normalizedStandings = Array.from(teamMap.values())
        .filter((row) => row.played >= 3)
        .map((row) => ({
          ...row,
          gd: row.gf - row.ga,
          fifaRating: Math.round(row.elo),
          recentForm: row.form.slice(-4).reverse()
        }))
        .sort((a, b) => (b.fifaRating - a.fifaRating) || (b.won - a.won) || (b.gd - a.gd));

      // Aggregate All-Time Player Career Stats by cleaned player name
      const playerMap = new Map();
      rawPlayers.forEach((p) => {
        const clean = cleanPlayerName(p.name || '').trim();
        if (!clean) return;
        const key = clean.toLowerCase();
        const goals = Number(p.goals || 0);
        const assists = Number(p.assists || 0);
        const mp = Number(p.matchesPlayed || 0);
        const rating = Number(p.overallRating || 0);
        if (!playerMap.has(key)) {
          playerMap.set(key, {
            id: p.id || key,
            name: clean,
            class: p.class || '',
            goals,
            assists,
            matchesPlayed: mp,
            ratingSum: rating > 0 ? rating * Math.max(1, mp) : 0,
            ratingWeight: rating > 0 ? Math.max(1, mp) : 0,
            overallRating: rating
          });
        } else {
          const cur = playerMap.get(key);
          cur.goals += goals;
          cur.assists += assists;
          cur.matchesPlayed += mp;
          if (rating > 0) {
            cur.ratingSum += rating * Math.max(1, mp);
            cur.ratingWeight += Math.max(1, mp);
            cur.overallRating = Number((cur.ratingSum / cur.ratingWeight).toFixed(1));
          }
          if (!cur.class && p.class) cur.class = p.class;
        }
      });
      const careerPlayers = Array.from(playerMap.values());

      setStats({
        totalSeasons: (years || []).length,
        totalPlayers: careerPlayers.length,
        totalMatches: finishedMatches.length,
        totalGoals,
        leader: normalizedStandings[0] ? normalizedStandings[0].class : '-'
      });
      setAllStandings(normalizedStandings);
      setMiniStandings(normalizedStandings.slice(0, 8));
      setAllDivisionMatches(finishedMatches);

      setTopPlayers(
        [...careerPlayers]
          .filter((p) => p.matchesPlayed > 0 || p.goals > 0 || p.assists > 0)
          .sort((a, b) => Number(b.overallRating || 0) - Number(a.overallRating || 0) || b.goals - a.goals)
          .slice(0, 6)
      );
      setTopScorers(
        [...careerPlayers]
          .filter((p) => Number(p.goals || 0) > 0)
          .sort((a, b) => b.goals - a.goals || b.overallRating - a.overallRating)
          .slice(0, 6)
      );
      setTopAssists(
        [...careerPlayers]
          .filter((p) => Number(p.assists || 0) > 0)
          .sort((a, b) => b.assists - a.assists || b.overallRating - a.overallRating)
          .slice(0, 6)
      );

      const sortedMatches = [...finishedMatches].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
      setRecentMatches(sortedMatches.slice(0, 10));
      setIsLoading(false);
    };

    loadDashboardData();
    return () => {
      isMounted = false;
    };
  }, []);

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

    const bestAttack =
      allStandings.length > 0
        ? [...allStandings].sort((a, b) => Number(b.gf || 0) - Number(a.gf || 0))[0]
        : null;

    const formMap = {};
    [...allDivisionMatches]
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
      .forEach((m) => {
        const sA = Number(m.scoreA);
        const sB = Number(m.scoreB);
        if (!Number.isFinite(sA) || !Number.isFinite(sB)) return;
        const pushForm = (team, res) => {
          if (!team) return;
          if (!formMap[team]) formMap[team] = [];
          if (formMap[team].length < 5) formMap[team].push(res);
        };
        if (sA > sB) {
          pushForm(m.teamA, 'W');
          pushForm(m.teamB, 'L');
        } else if (sB > sA) {
          pushForm(m.teamA, 'L');
          pushForm(m.teamB, 'W');
        } else {
          pushForm(m.teamA, 'D');
          pushForm(m.teamB, 'D');
        }
      });

    return { biggestWin, highestScoring, bestAttack, mvp: topPlayers[0] || null, formMap };
  }, [allDivisionMatches, allStandings, topPlayers]);

  // UEFA-style right-side Headlines stack (4 crisp visual items)
  const heroHeadlines = useMemo(() => {
    const list = [];
    if (YOUTUBE_RECAPS[1]) {
      list.push({
        id: 'yt-top',
        tag: lang === 'az' ? 'ƏN ÇOX İZLƏNƏN' : 'MOST WATCHED',
        tone: 'amber',
        title: `${YOUTUBE_RECAPS[1].title}`,
        meta: `${YOUTUBE_RECAPS[1].duration} • ${YOUTUBE_RECAPS[1].views} ${lang === 'az' ? 'baxış' : 'views'}`,
        thumb: YOUTUBE_RECAPS[1].thumbnail,
        onClick: () => setActiveYoutubeVideo(YOUTUBE_RECAPS[1])
      });
    }
    if (YOUTUBE_RECAPS[2]) {
      list.push({
        id: 'yt-second',
        tag: 'YOUTUBE',
        tone: 'ember',
        title: `${YOUTUBE_RECAPS[2].title}`,
        meta: `${YOUTUBE_RECAPS[2].duration} • ${YOUTUBE_RECAPS[2].views} ${lang === 'az' ? 'baxış' : 'views'}`,
        thumb: YOUTUBE_RECAPS[2].thumbnail,
        onClick: () => setActiveYoutubeVideo(YOUTUBE_RECAPS[2])
      });
    }
    if (seasonRecap.mvp) {
      list.push({
        id: 'headline-mvp',
        tag: lang === 'az' ? 'MÖVSÜMÜN MVP-Sİ' : 'SEASON MVP',
        tone: 'amber',
        title: `${cleanPlayerName(seasonRecap.mvp.name)} (${seasonRecap.mvp.class})`,
        meta: `${seasonRecap.mvp.overallRating} ${t('rating')} • ${seasonRecap.mvp.goals || 0}G / ${seasonRecap.mvp.assists || 0}A`,
        badge: String(seasonRecap.mvp.overallRating),
        onClick: () => onOpenPlayerProfile && onOpenPlayerProfile(seasonRecap.mvp.name)
      });
    }
    if (miniStandings[0]) {
      const top = miniStandings[0];
      list.push({
        id: 'headline-leader',
        tag: lang === 'az' ? 'FIFA REYTİNQ #1' : 'POWER RANKING #1',
        tone: 'emerald',
        title: `${top.class} (${top.year}) — ${top.fifaRating}`,
        meta: `${top.played} ${lang === 'az' ? 'oyun' : 'MP'} • ${top.won}W • ${top.gd > 0 ? '+' + top.gd : top.gd} GD`,
        badge: String(top.fifaRating),
        onClick: () => setActiveTab('standings')
      });
    }
    return list.slice(0, 4);
  }, [seasonRecap, miniStandings, lang]);

  const scrollTicker = (dir) => {
    if (!tickerRef.current) return;
    tickerRef.current.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  const activeLeaderList =
    leaderTab === 'rating' ? topPlayers : leaderTab === 'goals' ? topScorers : topAssists;

  return html`
    <div className="space-y-6">
      <!-- CHAMPIONS LEAGUE CONTINUOUS STADIUM NIGHT-SKY SHOWCASE (Matchday Strip + 65/35 Split Hero) -->
      <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden border border-purple-400/30 bg-gradient-to-br from-[#1B0B47] via-[#100D30] to-[#081A24] p-3 sm:p-5 shadow-2xl shadow-purple-950/50 space-y-3.5 sm:space-y-4">
        <!-- Champions League Style Luminous Geometric Stadium Arcs (SVG Vector Backdrop) -->
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 500"
          fill="none"
          className="pointer-events-none select-none absolute inset-0 w-full h-full opacity-45"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <linearGradient id="clArc1" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#A855F7" stopOpacity="0.65" />
              <stop offset="50%" stopColor="#34D399" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.1" />
            </linearGradient>
          </defs>
          <circle cx="980" cy="90" r="340" stroke="url(#clArc1)" strokeWidth="1.5" />
          <circle cx="980" cy="90" r="240" stroke="url(#clArc1)" strokeWidth="1" strokeDasharray="6 8" />
          <circle cx="140" cy="460" r="300" stroke="url(#clArc1)" strokeWidth="1.2" />
          <path d="M0 360 Q 420 180 1200 280" stroke="url(#clArc1)" strokeWidth="1.2" />
        </svg>

        <!-- 1. UEFA CHAMPIONS LEAGUE STYLE: TOP MATCHDAY SCOREBOARD CAROUSEL -->
        ${recentMatches.length > 0 && html`
          <section className="relative z-10">
            <div className="flex items-center justify-between mb-2.5 px-0.5">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.95)]"></span>
                <span className="font-display text-xs font-extrabold uppercase tracking-widest text-purple-100/90">
                  TDVBTLFOOTBALL • ${lang === 'az' ? 'SON OYUNLAR' : 'LATEST FIXTURES'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick=${() => scrollTicker(-1)}
                  aria-label="Previous matches"
                  className="hidden sm:flex w-7 h-7 rounded-full bg-white/10 hover:bg-cyan-400/20 border border-cyan-300/40 text-cyan-200 items-center justify-center cursor-pointer pressable"
                >
                  <i className="fas fa-chevron-left text-[10px]"></i>
                </button>
                <button
                  type="button"
                  onClick=${() => scrollTicker(1)}
                  aria-label="Next matches"
                  className="hidden sm:flex w-7 h-7 rounded-full bg-white/10 hover:bg-cyan-400/20 border border-cyan-300/40 text-cyan-200 items-center justify-center cursor-pointer pressable"
                >
                  <i className="fas fa-chevron-right text-[10px]"></i>
                </button>
                <button
                  type="button"
                  onClick=${() => setActiveTab('matches')}
                  className="px-3.5 py-1 rounded-full border border-cyan-300/60 text-cyan-200 hover:bg-cyan-400/15 font-display text-[11px] font-bold uppercase tracking-wider cursor-pointer pressable"
                >
                  ${lang === 'az' ? 'Bütün Matçlar' : 'All Matches'}
                </button>
              </div>
            </div>

            <div
              ref=${tickerRef}
              className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1 snap-x snap-mandatory"
            >
              ${recentMatches.map((m) => {
                const sA = Number(m.scoreA);
                const sB = Number(m.scoreB);
                const aWon = Number.isFinite(sA) && Number.isFinite(sB) && sA > sB;
                const bWon = Number.isFinite(sA) && Number.isFinite(sB) && sB > sA;
                const colA = getClassPalette(m.teamA)?.accent || '#5C0632';
                const colB = getClassPalette(m.teamB)?.accent || '#0057B8';

                return html`
                  <button
                    key=${m.id}
                    type="button"
                    onClick=${() => setSelectedMatch(m)}
                    className="pl-ticker-bug snap-start shrink-0 w-[166px] sm:w-[196px] text-left cursor-pointer pressable flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between gap-1 px-2.5 py-1.5 bg-[#38003C] border-b border-white/10 text-[10px] font-broadcast uppercase tracking-wider">
                      <span className="text-white/90 truncate">
                        ${m.stage || 'Qrup'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[#00FF85] text-[#19001B] text-[9px] font-black leading-none shrink-0">FT</span>
                    </div>

                    <div className="p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 relative pl-2.5">
                        <span className="absolute left-0 top-0.5 bottom-0.5 w-1 rounded-full" style=${{ background: colA }}></span>
                        <${MiniCrest} name=${m.teamA} />
                        <span className=${`font-broadcast text-base tabular-nums px-1.5 py-0.5 rounded bg-black/80 min-w-[26px] text-center ${aWon ? 'text-[#00FF85]' : 'text-white/70'}`}>
                          ${m.scoreA}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 relative pl-2.5">
                        <span className="absolute left-0 top-0.5 bottom-0.5 w-1 rounded-full" style=${{ background: colB }}></span>
                        <${MiniCrest} name=${m.teamB} />
                        <span className=${`font-broadcast text-base tabular-nums px-1.5 py-0.5 rounded bg-black/80 min-w-[26px] text-center ${bWon ? 'text-[#00FF85]' : 'text-white/70'}`}>
                          ${m.scoreB}
                        </span>
                      </div>
                    </div>
                  </button>
                `;
              })}
            </div>
          </section>
        `}

        <!-- 2. UEFA 65% / 35% SPLIT STADIUM HERO (Immersive Match Feature + Stacked Headlines) -->
        <section className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <!-- LEFT 8 COLS (65%): Full-Bleed Royal Purple + Emerald Stadium Feature Card -->
        <div className="lg:col-span-8 tdv-hero-surface relative overflow-hidden min-h-[245px] sm:min-h-[340px] flex flex-col justify-between group">
          <!-- Real YouTube Match Atmosphere Background -->
          <img
            src=${FEATURED_MATCH_ARTICLE.thumbnail}
            alt=${FEATURED_MATCH_ARTICLE.matchTitle}
            className="absolute inset-0 w-full h-full object-cover opacity-38 mix-blend-luminosity group-hover:scale-[1.03] transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-purple-950/90 via-purple-900/70 to-[#050507]/95"></div>
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 w-64 h-64 rounded-full bg-purple-500/25 blur-3xl"></div>
          <div aria-hidden="true" className="pointer-events-none absolute -left-10 -bottom-16 w-56 h-56 rounded-full bg-emerald-500/20 blur-3xl"></div>

          <!-- Embossed Circular TDV School Crest Watermark -->
          <img
            src="assets/tdv-logo.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none absolute top-5 right-5 w-28 h-28 sm:w-36 sm:h-36 rounded-full object-contain opacity-20"
          />

          <!-- Top Bar inside Hero -->
          <div className="relative z-10 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/20 p-1 backdrop-blur-md">
                <img src="assets/tdv-logo.png" alt="TDV BTL" className="w-full h-full object-contain" />
              </div>
              <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-300/40 text-amber-200 font-display text-[11px] font-extrabold uppercase tracking-widest backdrop-blur-md">
                ${FEATURED_MATCH_ARTICLE.tag}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
                <${IconPitch} className="w-3 h-3" />
                5v5 • TDV BTL
              </span>
            </div>
          </div>

          <!-- Bottom Editorial Copy + Actions -->
          <div className="relative z-10 p-4 sm:p-7 space-y-3">
            <div>
              <div className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-amber-300 mb-1">
                ${TDV_YOUTUBE_CHANNEL.name} • ${YOUTUBE_RECAPS[0]?.duration || '31:40'}
              </div>
              <h2 className="font-display text-2xl sm:text-4xl md:text-5xl font-extrabold uppercase tracking-wide text-white leading-[1.02] drop-shadow">
                ${FEATURED_MATCH_ARTICLE.headline}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-200/90 mt-1.5 max-w-xl leading-relaxed line-clamp-2">
                ${FEATURED_MATCH_ARTICLE.excerpt}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick=${() => YOUTUBE_RECAPS[0] && setActiveYoutubeVideo(YOUTUBE_RECAPS[0])}
                className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-zinc-950 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider shadow-lg shadow-emerald-950/50 cursor-pointer pressable"
              >
                <${IconPlay} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>${lang === 'az' ? 'Oyunu İzlə' : 'Watch Match'}</span>
              </button>
              <button
                type="button"
                onClick=${() => setIsArticleOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-white/12 hover:bg-white/20 text-white font-display text-xs sm:text-sm font-bold uppercase tracking-wider backdrop-blur-md border border-white/20 cursor-pointer pressable"
              >
                <${IconNews} className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300" />
                <span>${lang === 'az' ? 'Tam Məqalə' : 'Full Article'}</span>
              </button>
              <button
                type="button"
                onClick=${() => setActiveTab('standings')}
                className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-purple-600/85 hover:bg-purple-500 text-white font-display text-xs sm:text-sm font-bold uppercase tracking-wider backdrop-blur-md border border-purple-400/40 cursor-pointer pressable"
              >
                <${IconTable} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>${lang === 'az' ? 'Cədvəl' : 'Standings'}</span>
              </button>
            </div>
          </div>
        </div>

        <!-- RIGHT 4 COLS (35%): UEFA-Style Stacked "Headlines" Panel -->
        <aside className="lg:col-span-4 rounded-2xl bg-[#0D1029]/80 backdrop-blur-md border border-white/15 overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between bg-white/[0.03]">
            <h3 className="font-display text-base font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
              <span className="w-1.5 h-4 rounded-full bg-gradient-to-b from-cyan-400 to-purple-400"></span>
              ${lang === 'az' ? 'Başlıqlar & Liderlər' : 'Headlines & Leaders'}
            </h3>
            <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-300 tabular-nums">
              ${stats.totalMatches} ${lang === 'az' ? 'OYUN' : 'MP'} • ${stats.totalGoals} ${lang === 'az' ? 'QOL' : 'G'}
            </span>
          </div>

          <div className="divide-y divide-white/[0.08] flex-1 flex flex-col justify-between">
            ${heroHeadlines.map(
              (item) => html`
                <button
                  key=${item.id}
                  type="button"
                  onClick=${item.onClick}
                  className="w-full text-left p-3 hover:bg-white/[0.06] flex items-center gap-3 cursor-pointer pressable group flex-1"
                >
                  ${item.thumb
                    ? html`
                        <div className="relative w-20 h-12 rounded-lg overflow-hidden bg-zinc-900 shrink-0 border border-white/10">
                          <img src=${item.thumb} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                          <span className="absolute inset-0 bg-black/30 flex items-center justify-center">
                            <${IconPlay} className="w-3.5 h-3.5 text-white drop-shadow" />
                          </span>
                        </div>
                      `
                    : html`
                        <div className=${`w-20 h-12 rounded-lg shrink-0 flex items-center justify-center font-display text-xl font-extrabold border ${
                          item.tone === 'amber'
                            ? 'bg-amber-500/15 text-amber-500 dark:text-amber-300 border-amber-400/30'
                            : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-400/30'
                        }`}>
                          ${item.badge}
                        </div>
                      `}

                  <div className="min-w-0 flex-1">
                    <span className=${`text-[9px] font-extrabold uppercase tracking-widest ${
                      item.tone === 'ember'
                        ? 'text-orange-500'
                        : item.tone === 'amber'
                          ? 'text-amber-500 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                    }`}>
                      ${item.tag}
                    </span>
                    <div className="font-display text-base font-extrabold text-white group-hover:text-cyan-300 transition-colors leading-tight truncate">
                      ${item.title}
                    </div>
                    <div className="text-[11px] font-semibold text-purple-200/70 tabular-nums truncate mt-0.5">
                      ${item.meta}
                    </div>
                  </div>
                </button>
              `
            )}
          </div>
        </aside>
      </section>
      </div>

      <!-- 2B. ALL-TIME ARCHIVE OVERVIEW STRIP (Ümumi İcmal across all seasons) -->
      ${!isLoading && html`
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="broadcast-card px-4 py-3 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-purple-200/65">${lang === 'az' ? 'Ümumi Mövsüm' : 'Seasons'}</div>
              <div className="font-display text-2xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5">${stats.totalSeasons}</div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-purple-500/15 border border-purple-400/25 flex items-center justify-center text-purple-500 dark:text-purple-300">
              <${IconCalendar} className="w-4 h-4" />
            </div>
          </div>
          <div className="broadcast-card px-4 py-3 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-purple-200/65">${lang === 'az' ? 'Oynanılan Matç' : 'Total Matches'}</div>
              <div className="font-display text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">${stats.totalMatches}</div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center text-emerald-500 dark:text-emerald-300">
              <${IconBall} className="w-4 h-4" />
            </div>
          </div>
          <div className="broadcast-card px-4 py-3 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-purple-200/65">${lang === 'az' ? 'Ümumi Qollar' : 'All-Time Goals'}</div>
              <div className="font-display text-2xl font-extrabold text-amber-500 dark:text-amber-300 tabular-nums mt-0.5">${stats.totalGoals}</div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center text-amber-500 dark:text-amber-300">
              <${IconTarget} className="w-4 h-4" />
            </div>
          </div>
          <div className="broadcast-card px-4 py-3 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-purple-200/65">${lang === 'az' ? 'Arxiv Oyunçuları' : 'Players Tracked'}</div>
              <div className="font-display text-2xl font-extrabold text-sky-500 dark:text-sky-300 tabular-nums mt-0.5">${stats.totalPlayers}</div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/25 flex items-center justify-center text-sky-500 dark:text-sky-300">
              <${IconTrophy} className="w-4 h-4" />
            </div>
          </div>
        </section>
      `}

      <!-- 3. SOFASCORE 2-COLUMN LIVE DATA HUB (All-Time Standings | All-Time Leaders & Records) -->
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- LEFT 7 COLS: Sofascore Standings Top-6 + Compact Scoreboard -->
        <div className="lg:col-span-7 space-y-5">
          <!-- Standings Table with W/D/L Form -->
          <div className="broadcast-card overflow-hidden">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-zinc-200/80 dark:border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-purple-500/15 border border-purple-500/25 flex items-center justify-center text-purple-600 dark:text-purple-400">
                  <${IconTable} className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-extrabold uppercase tracking-wider text-zinc-900 dark:text-white leading-tight">
                    ${lang === 'az' ? 'TDV FIFA Reytinqi' : 'TDV Power Rankings'}
                  </h3>
                  <p className="text-[10px] font-semibold text-zinc-500 dark:text-purple-200/60">
                    ${lang === 'az' ? 'Bütün mövsümlər üzrə ən güclü sinif heyətləri (Elo)' : 'Top historic class squads across all seasons (Elo)'}
                  </p>
                </div>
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
                    ${lang === 'az' ? 'Bu diviziya üçün cədvəl məlumatı hələ yoxdur.' : 'No standings data yet.'}
                  </div>
                `
              : html`
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-zinc-200/70 dark:border-white/[0.06] text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 bg-zinc-50/70 dark:bg-white/[0.02]">
                          <th className="py-2.5 pl-4 pr-2 w-9">#</th>
                          <th className="py-2.5 px-2">${lang === 'az' ? 'Sinif & Mövsüm' : 'Squad & Season'}</th>
                          <th className="py-2.5 px-2 text-center w-10">${lang === 'az' ? 'O' : 'P'}</th>
                          <th className="py-2.5 px-2 text-center w-24 hidden sm:table-cell">${lang === 'az' ? 'Forma' : 'Form'}</th>
                          <th className="py-2.5 px-2 text-center w-12">${lang === 'az' ? 'TF' : 'GD'}</th>
                          <th className="py-2.5 pl-2 pr-4 text-right w-16">${lang === 'az' ? 'REYTİNQ' : 'RATING'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200/60 dark:divide-white/[0.05] text-xs sm:text-sm">
                        ${miniStandings.map((row, idx) => {
                          const isTopTwo = idx < 2;
                          const shortYear = (row.year || '').replace(/^20(\d\d)-20(\d\d)$/, '20$1-$2');
                          return html`
                            <tr
                              key=${row.key || row.class}
                              onClick=${() => (onOpenTeamProfile ? onOpenTeamProfile(row.class) : setActiveTab('standings'))}
                              className="hover:bg-zinc-50 dark:hover:bg-white/[0.03] cursor-pointer transition-colors"
                            >
                              <td className="py-2.5 pl-4 pr-2 relative">
                                ${isTopTwo && html`
                                  <span className=${`absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r ${idx === 0 ? 'bg-amber-400' : 'bg-emerald-500'}`}></span>
                                `}
                                <span className=${`font-display font-extrabold tabular-nums text-sm ${idx === 0 ? 'text-amber-500 dark:text-amber-400' : isTopTwo ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500'}`}>
                                  ${idx + 1}
                                </span>
                              </td>
                              <td className="py-2.5 px-2 font-bold text-zinc-900 dark:text-white">
                                <div className="flex items-center gap-2">
                                  <${ClassCrest} name=${row.class} size="md" rank=${idx + 1} />
                                  ${shortYear && html`
                                    <span className="text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded bg-purple-500/12 dark:bg-purple-400/15 border border-purple-400/20 text-purple-700 dark:text-purple-200">
                                      ${shortYear}
                                    </span>
                                  `}
                                  ${row.isChampion && html`
                                    <i className="fas fa-trophy text-[10px] text-amber-400" title=${lang === 'az' ? 'Çempion' : 'Champion'}></i>
                                  `}
                                </div>
                              </td>
                              <td className="py-2.5 px-2 text-center tabular-nums text-zinc-600 dark:text-zinc-400">
                                ${row.played}
                              </td>
                              <td className="py-2.5 px-2 hidden sm:table-cell">
                                <div className="flex items-center justify-center gap-1">
                                  ${(row.recentForm || []).slice(0, 4).map(
                                    (res, fi) => html`
                                      <span
                                        key=${fi}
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
                              <td className="py-2.5 px-2 text-center tabular-nums font-bold">
                                <span className=${row.gd > 0 ? 'text-emerald-600 dark:text-emerald-400' : row.gd < 0 ? 'text-rose-500' : 'text-zinc-500'}>
                                  ${row.gd > 0 ? `+${row.gd}` : row.gd}
                                </span>
                              </td>
                              <td className="py-2.5 pl-2 pr-4 text-right font-display text-base sm:text-lg font-extrabold tabular-nums text-purple-600 dark:text-purple-300">
                                ${row.fifaRating}
                              </td>
                            </tr>
                          `;
                        })}
                      </tbody>
                    </table>
                  </div>
                `}
          </div>

          <!-- Season Records 2x2 Refined Grid (No loud neon orange) -->
          ${(seasonRecap.biggestWin || seasonRecap.highestScoring) && html`
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              ${seasonRecap.biggestWin && html`
                <button
                  type="button"
                  onClick=${() => setSelectedMatch(seasonRecap.biggestWin.match)}
                  className="broadcast-card broadcast-card-interactive p-4 text-left cursor-pointer group relative overflow-hidden"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-500 dark:text-amber-300">
                      ${lang === 'az' ? 'Ən Böyük Qələbə' : 'Biggest Win'}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-600 dark:text-amber-300 font-display text-sm font-extrabold tabular-nums">
                      ${seasonRecap.biggestWin.score}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <${ClassCrest} name=${seasonRecap.biggestWin.match.teamA} size="md" rank=${1} />
                    <span className="text-xs font-bold text-zinc-500 uppercase">vs</span>
                    <${ClassCrest} name=${seasonRecap.biggestWin.match.teamB} size="md" />
                  </div>
                </button>
              `}

              ${seasonRecap.highestScoring && html`
                <button
                  type="button"
                  onClick=${() => setSelectedMatch(seasonRecap.highestScoring.match)}
                  className="broadcast-card broadcast-card-interactive p-4 text-left cursor-pointer group relative overflow-hidden"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-rose-500 dark:text-rose-300">
                      ${lang === 'az' ? 'Ən Qollu Matç' : 'Goal Fest'}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-400/30 text-rose-600 dark:text-rose-300 font-display text-sm font-extrabold tabular-nums">
                      ${seasonRecap.highestScoring.total} ${lang === 'az' ? 'QOL' : 'GLS'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <${ClassCrest} name=${seasonRecap.highestScoring.match.teamA} size="md" />
                    <span className="font-display text-base font-extrabold text-zinc-900 dark:text-white tabular-nums">
                      ${seasonRecap.highestScoring.score}
                    </span>
                    <${ClassCrest} name=${seasonRecap.highestScoring.match.teamB} size="md" />
                  </div>
                </button>
              `}
            </div>
          `}
        </div>

        <!-- RIGHT 5 COLS: Sofascore Player of the Season Race -->
        <div className="lg:col-span-5 broadcast-card overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-zinc-200/80 dark:border-white/[0.07] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/25 flex items-center justify-center text-amber-500">
                  <${IconTrophy} className="w-4 h-4" />
                </div>
                <h3 className="font-display text-lg font-extrabold uppercase tracking-wider text-zinc-900 dark:text-white">
                  ${lang === 'az' ? 'Bütün Zamanların Liderləri' : 'All-Time Leaders'}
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
                      className="w-full text-left px-4 py-2.5 hover:bg-zinc-50 dark:hover:bg-white/[0.03] flex items-center justify-between gap-3 cursor-pointer pressable group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className=${`w-6 h-6 rounded-md font-display text-xs font-extrabold tabular-nums flex items-center justify-center shrink-0 ${
                            idx === 0
                              ? 'bg-amber-400 text-zinc-950'
                              : idx === 1
                                ? 'bg-purple-500/20 text-purple-600 dark:text-purple-300'
                                : 'bg-zinc-100 dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          ${idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-zinc-900 dark:text-white group-hover:text-purple-500 truncate">
                            ${cleanPlayerName(player.name)}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                            <span className=${`text-[10px] font-extrabold px-1.5 py-0.2 rounded border ${getClassPalette(player.class).pill}`}>
                              ${player.class}
                            </span>
                            <span className="inline-flex items-center gap-0.5 tabular-nums">
                              <${IconTarget} className="w-3 h-3 text-emerald-500" />
                              ${player.goals || 0}
                            </span>
                            <span className="inline-flex items-center gap-0.5 tabular-nums">
                              <${IconAssist} className="w-3 h-3 text-sky-400" />
                              ${player.assists || 0}
                            </span>
                          </div>
                        </div>
                      </div>

                      ${leaderTab === 'rating'
                        ? html`
                            <span className=${`w-11 h-11 rounded-full flex items-center justify-center font-display text-base font-extrabold tabular-nums shrink-0 shadow-sm ${getRatingClass(metricValue)}`}>
                              ${metricValue}
                            </span>
                          `
                        : html`
                            <span className="w-11 h-11 rounded-full bg-purple-600/20 text-purple-700 dark:text-purple-300 border border-purple-500/35 flex items-center justify-center font-display text-base font-extrabold tabular-nums shrink-0">
                              ${metricValue}
                            </span>
                          `}
                    </button>
                  `;
                })}
          </div>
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
              <img src=${FEATURED_MATCH_ARTICLE.thumbnail} alt=${FEATURED_MATCH_ARTICLE.matchTitle} className="w-full h-full object-cover" />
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
                ${FEATURED_MATCH_ARTICLE.paragraphs.map((p, i) => html`<p key=${i}>${p}</p>`)}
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
              <span className="text-xs font-semibold text-zinc-400">${TDV_YOUTUBE_CHANNEL.handle}</span>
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
