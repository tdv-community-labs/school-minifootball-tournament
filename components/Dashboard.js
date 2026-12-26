/**
 * TDV BTL Football — Dashboard (v2 FotMob / Sofascore Graphite Utility)
 * Compact, high-contrast, hairline-divided layout. Zero card-itis, zero glow.
 */
import React, { useState, useEffect, useMemo, useRef } from 'react';
import htm from 'htm';
import { db } from '../services/database.js';
import { t as fallbackT } from '../services/i18n.js';
import MatchAnalyticsModal from './MatchAnalyticsModal.js';
import { YOUTUBE_RECAPS, TDV_YOUTUBE_CHANNEL } from '../data/youtubeRecaps.js';
import { FEATURED_MATCH_ARTICLE } from '../data/matchArticle.js';
import {
  IconChevronRight,
  IconPlay,
  ClassCrest,
  getClassPalette,
  cleanPlayerName
} from './icons.js';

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

function formatShortDate(raw) {
  if (!raw) return 'FT';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw).slice(0, 10);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}.${mm}`;
}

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
  const [allDivisionMatches, setAllDivisionMatches] = useState([]);
  const [topPlayers, setTopPlayers] = useState([]);
  const [topScorers, setTopScorers] = useState([]);
  const [topAssists, setTopAssists] = useState([]);
  const [allPlayersList, setAllPlayersList] = useState([]);
  const [recentMatches, setRecentMatches] = useState([]);
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [activeYoutubeVideo, setActiveYoutubeVideo] = useState(null);
  const [isArticleOpen, setIsArticleOpen] = useState(false);
  const [leaderTab, setLeaderTab] = useState('rating');
  const [isLoading, setIsLoading] = useState(true);
  const tickerRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setActiveYoutubeVideo(null);
        setIsArticleOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const scrollTicker = (dir) => {
    if (!tickerRef.current) return;
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    tickerRef.current.scrollBy({ left: dir * 320, behavior: reduce ? 'instant' : 'smooth' });
  };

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

      const finishedMatches = allMatches.filter((m) => {
        const sA = Number(m.scoreA);
        const sB = Number(m.scoreB);
        return (
          m.teamA && m.teamB && m.teamA !== '?' && m.teamB !== '?' &&
          Number.isFinite(sA) && Number.isFinite(sB)
        );
      });

      const totalGoals = finishedMatches.reduce((sum, m) => sum + Number(m.scoreA) + Number(m.scoreB), 0);

      // Balanced Elo Power Rankings across all seasons
      const chronological = [...finishedMatches].sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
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
            key, class: cls, year: yr || '',
            played: 0, won: 0, drawn: 0, lost: 0,
            gf: 0, ga: 0, gd: 0, points: 0, elo: 1500, form: [], isChampion: false
          });
        }
        return teamMap.get(key);
      };

      chronological.forEach((m) => {
        const a = ensureSquad(m.teamA, m.year);
        const b = ensureSquad(m.teamB, m.year);
        const sA = Number(m.scoreA);
        const sB = Number(m.scoreB);
        a.played += 1; b.played += 1;
        a.gf += sA; a.ga += sB;
        b.gf += sB; b.ga += sA;

        const expectedA = 1 / (1 + Math.pow(10, (b.elo - a.elo) / 400));
        const actualA = sA > sB ? 1 : sA < sB ? 0 : 0.5;
        const margin = Math.abs(sA - sB);
        const mult = margin <= 1 ? 1 : 1 + Math.min(0.5, (margin - 1) * 0.12);
        const delta = getStageK(m.stage) * mult * (actualA - expectedA);
        a.elo += delta; b.elo -= delta;

        if (sA > sB) { a.won += 1; a.points += 3; b.lost += 1; a.form.push('W'); b.form.push('L'); }
        else if (sB > sA) { b.won += 1; b.points += 3; a.lost += 1; b.form.push('W'); a.form.push('L'); }
        else { a.drawn += 1; b.drawn += 1; a.points += 1; b.points += 1; a.form.push('D'); b.form.push('D'); }

        const st = (m.stage || '').toLowerCase();
        if (st === 'final' || (st.includes('final') && !st.includes('yar') && !st.includes('/') && !st.includes('3'))) {
          if (sA > sB) { a.elo += 65; b.elo += 25; a.isChampion = true; }
          else if (sB > sA) { b.elo += 65; a.elo += 25; b.isChampion = true; }
        }
      });

      const allRanked = Array.from(teamMap.values())
        .filter((row) => row.played >= 3)
        .map((row) => ({
          ...row,
          gd: row.gf - row.ga,
          fifaRating: Math.round(row.elo),
          recentForm: row.form.slice(-4).reverse()
        }))
        .sort((a, b) => (b.fifaRating - a.fifaRating) || (b.won - a.won) || (b.gd - a.gd));

      const perYearCount = {};
      const balanced = [];
      for (const row of allRanked) {
        const yKey = row.year || 'unknown';
        if ((perYearCount[yKey] || 0) < 2) {
          perYearCount[yKey] = (perYearCount[yKey] || 0) + 1;
          balanced.push(row);
        }
        if (balanced.length >= 8) break;
      }
      const normalizedStandings = balanced.length > 0 ? balanced : allRanked.slice(0, 8);

      // Career player stats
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
            goals, assists, matchesPlayed: mp,
            ratingSum: rating > 0 ? rating * Math.max(1, mp) : 0,
            ratingWeight: rating > 0 ? Math.max(1, mp) : 0,
            overallRating: rating
          });
        } else {
          const cur = playerMap.get(key);
          cur.goals += goals; cur.assists += assists; cur.matchesPlayed += mp;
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
    return () => { isMounted = false; };
  }, []);

  const records = useMemo(() => {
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

    return { biggestWin, highestScoring, bestAttack };
  }, [allDivisionMatches, allStandings]);

  const activeLeaderList = leaderTab === 'goals' ? topScorers : leaderTab === 'assists' ? topAssists : topPlayers;
  const featuredVideo = YOUTUBE_RECAPS && YOUTUBE_RECAPS[0];

  if (isLoading) {
    return html`
      <div className="space-y-4 animate-fadeIn">
        <div className="skeleton-pulse h-16 rounded-[12px]"></div>
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-4">
          <div className="skeleton-pulse h-[380px] rounded-[12px]"></div>
          <div className="skeleton-pulse h-[380px] rounded-[12px]"></div>
        </div>
      </div>
    `;
  }

  return html`
    <div className="space-y-5">
      <!-- Top Page Header (Left-aligned utility, compact stat summary) -->
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            ${lang === 'az' ? 'Turnir Mərkəzi' : 'Tournament Center'}
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            ${lang === 'az'
              ? 'Bütün mövsümlər üzrə canlı arxiv, güc reytinqi və fərdi statistikalar'
              : 'All-time match archive, Elo power rankings, and player stats'}
          </p>
        </div>

        <div className="flex items-center gap-4 sm:gap-6 shrink-0 text-left tabular-nums">
          <div>
            <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--sky)]">${lang === 'az' ? 'Mövsüm' : 'Seasons'}</div>
            <div className="font-display text-lg font-bold text-[var(--text-primary)]">${stats.totalSeasons}</div>
          </div>
          <span className="h-7 w-px bg-[var(--border-hairline)]" aria-hidden="true"></span>
          <div>
            <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--gold)]">${lang === 'az' ? 'Oyun' : 'Matches'}</div>
            <div className="font-display text-lg font-bold text-[var(--text-primary)]">${stats.totalMatches}</div>
          </div>
          <span className="h-7 w-px bg-[var(--border-hairline)]" aria-hidden="true"></span>
          <div>
            <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--accent)]">${lang === 'az' ? 'Qol' : 'Goals'}</div>
            <div className="font-display text-lg font-bold text-[var(--accent)]">${stats.totalGoals}</div>
          </div>
        </div>
      </div>

      <!-- Horizontal Matchday Score Strip (with Prev/Next controls + team color bars) -->
      ${recentMatches.length > 0 && html`
        <section aria-label="Recent results" className="tdv-surface">
          <div className="tdv-section-bar">
            <span className="inline-flex items-center gap-2">
              <span className="live-dot"></span>
              <span>${lang === 'az' ? 'Son Oyunlar' : 'Latest Fixtures'}</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick=${() => scrollTicker(-1)}
                aria-label="Previous matches"
                className="hidden sm:inline-flex w-7 h-7 rounded-[6px] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-secondary)] items-center justify-center cursor-pointer pressable"
              >
                <i className="fas fa-chevron-left text-[10px]" aria-hidden="true"></i>
              </button>
              <button
                type="button"
                onClick=${() => scrollTicker(1)}
                aria-label="Next matches"
                className="hidden sm:inline-flex w-7 h-7 rounded-[6px] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-secondary)] items-center justify-center cursor-pointer pressable"
              >
                <i className="fas fa-chevron-right text-[10px]" aria-hidden="true"></i>
              </button>
            </div>
          </div>
          <div ref=${tickerRef} className="flex overflow-x-auto no-scrollbar divide-x divide-[var(--border-hairline)] snap-x">
            ${recentMatches.slice(0, 10).map((m, idx) => {
              const colA = getClassPalette(m.teamA)?.accent || '#22C55E';
              const colB = getClassPalette(m.teamB)?.accent || '#38BDF8';
              return html`
                <button
                  key=${m.id || idx}
                  type="button"
                  onClick=${() => setSelectedMatch(m)}
                  className="snap-start min-w-[176px] shrink-0 px-3.5 py-2.5 text-left tdv-row-interactive cursor-pointer pressable flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)] tabular-nums">
                    <span className="truncate font-medium">${m.year || activeYear}</span>
                    <span className="font-semibold text-[var(--text-secondary)]">FT</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <span className="w-1 h-3 rounded-full shrink-0" style=${{ backgroundColor: colA }}></span>
                      <span className="font-semibold text-[var(--text-primary)] truncate">${m.teamA}</span>
                    </span>
                    <span className=${`font-display font-bold tabular-nums shrink-0 ${Number(m.scoreA) > Number(m.scoreB) ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}>${m.scoreA}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <span className="w-1 h-3 rounded-full shrink-0" style=${{ backgroundColor: colB }}></span>
                      <span className="font-semibold text-[var(--text-primary)] truncate">${m.teamB}</span>
                    </span>
                    <span className=${`font-display font-bold tabular-nums shrink-0 ${Number(m.scoreB) > Number(m.scoreA) ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}>${m.scoreB}</span>
                  </div>
                </button>
              `;
            })}
          </div>
        </section>
      `}

      <!-- 65/35 Split Media Hero (Featured Match Video/Article + Top Video Headlines & MVP) -->
      ${(featuredVideo || FEATURED_MATCH_ARTICLE) && html`
        <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-4 items-stretch">
          <!-- Primary Visual Feature -->
          <button
            type="button"
            onClick=${() => featuredVideo ? setActiveYoutubeVideo(featuredVideo) : setIsArticleOpen(true)}
            className="group relative rounded-[12px] overflow-hidden border border-[var(--border-hairline)] bg-[#140018] text-left cursor-pointer pressable min-h-[220px] sm:min-h-[260px] flex flex-col justify-end"
          >
            <img
              src=${featuredVideo?.thumbnail || FEATURED_MATCH_ARTICLE?.thumbnail}
              alt=${featuredVideo?.title || FEATURED_MATCH_ARTICLE?.headline}
              className="absolute inset-0 w-full h-full object-cover opacity-75 transition-transform duration-300 group-hover:scale-[1.03]"
              loading="eager"
              fetchpriority="high"
              decoding="async"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#090D16] via-[#240028]/65 to-transparent"></div>
            <div className="relative z-10 p-4 sm:p-5 space-y-1.5">
              <div className="inline-flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-[5px] bg-[#38003C] border border-white/20 text-[10px] font-bold uppercase tracking-wider text-[#22C55E]">
                  ${lang === 'az' ? 'Seçilmiş Matç İcmalı' : 'Featured Match'}
                </span>
                ${featuredVideo?.duration && html`
                  <span className="text-[11px] font-semibold tabular-nums text-white/80">
                    ${featuredVideo.duration} · ${featuredVideo.views} ${lang === 'az' ? 'baxış' : 'views'}
                  </span>
                `}
              </div>
              <h2 className="font-display text-lg sm:text-2xl font-bold text-white leading-tight">
                ${featuredVideo?.title || FEATURED_MATCH_ARTICLE?.headline}
              </h2>
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#22C55E] pt-0.5">
                <span className="w-6 h-6 rounded-full bg-[#22C55E] text-[#052E16] flex items-center justify-center">
                  <${IconPlay} className="w-3 h-3" />
                </span>
                <span>${lang === 'az' ? 'Tam oyunu izlə' : 'Watch full recap'}</span>
              </div>
            </div>
          </button>

          <!-- Stacked Media Headlines + Season MVP -->
          <div className="tdv-surface flex flex-col justify-between divide-y divide-[var(--border-hairline)]">
            ${(YOUTUBE_RECAPS || []).slice(1, 3).map((vid, idx) => html`
              <button
                key=${vid.id || idx}
                type="button"
                onClick=${() => setActiveYoutubeVideo(vid)}
                className="flex items-center gap-3 p-3 text-left tdv-row-interactive cursor-pointer flex-1"
              >
                <div className="relative w-24 h-14 rounded-[7px] overflow-hidden bg-black shrink-0 border border-[var(--border-hairline)]">
                  <img src=${vid.thumbnail} alt=${vid.title} className="w-full h-full object-cover" loading="lazy" />
                  <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-[9px] font-bold tabular-nums text-white">${vid.duration}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--crimson)]">YouTube</div>
                  <div className="text-xs font-semibold text-[var(--text-primary)] line-clamp-2 leading-snug mt-0.5">${vid.title}</div>
                  <div className="text-[10px] text-[var(--text-muted)] tabular-nums mt-0.5">${vid.views} ${lang === 'az' ? 'baxış' : 'views'}</div>
                </div>
              </button>
            `)}
            ${topPlayers[0] && html`
              <button
                type="button"
                onClick=${() => onOpenPlayerProfile && onOpenPlayerProfile(topPlayers[0].name)}
                className="flex items-center justify-between gap-3 p-3 text-left tdv-row-interactive cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--gold)]">${lang === 'az' ? 'Bütün dövrlərin MVP-si' : 'All-Time MVP'}</div>
                  <div className="text-sm font-display font-bold text-[var(--text-primary)] truncate mt-0.5">${topPlayers[0].name}</div>
                  <div className="text-[11px] text-[var(--text-muted)] tabular-nums">${topPlayers[0].class} · ${topPlayers[0].goals}G / ${topPlayers[0].assists}A</div>
                </div>
                <span className="rating-pill shrink-0" style=${{ backgroundColor: ratingBgColor(topPlayers[0].overallRating) }}>
                  ${Number(topPlayers[0].overallRating || 0).toFixed(1)}
                </span>
              </button>
            `}
          </div>
        </section>
      `}

      <!-- Main 2-Column Data Grid (Asymmetric: Wide Primary + Focused Utility Rail) -->
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px] gap-4 items-start">

        <!-- Left Column: Recent Matches + Power Rankings Table -->
        <div className="space-y-4 min-w-0">

          <!-- Recent Results List (Hairline rows, NO nested cards) -->
          <section className="tdv-surface">
            <div className="tdv-section-bar">
              <span>${lang === 'az' ? 'Son Nəticələr' : 'Recent Results'}</span>
              <button
                type="button"
                onClick=${() => setActiveTab && setActiveTab('matches')}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer normal-case tracking-normal"
              >
                <span>${lang === 'az' ? 'Hamısı' : 'View all'}</span>
                <${IconChevronRight} className="w-3.5 h-3.5" />
              </button>
            </div>
            <div>
              ${recentMatches.length === 0 ? html`
                <div className="p-8 text-center text-xs text-[var(--text-muted)]">
                  ${lang === 'az' ? 'Hələ oyun qeydə alınmayıb.' : 'No matches recorded yet.'}
                </div>
              ` : recentMatches.slice(0, 6).map((m, idx) => {
                const aWon = Number(m.scoreA) > Number(m.scoreB);
                const bWon = Number(m.scoreB) > Number(m.scoreA);
                return html`
                  <button
                    key=${m.id || idx}
                    type="button"
                    onClick=${() => setSelectedMatch(m)}
                    className="w-full tdv-row tdv-row-interactive cursor-pointer text-left"
                  >
                    <div className="w-12 shrink-0 text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                      <div>FT</div>
                      <div className="text-[10px]">${formatShortDate(m.date)}</div>
                    </div>

                    <div className="flex-1 min-w-0 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3">
                      <div className="flex items-center justify-end gap-2 min-w-0">
                        <span className=${`text-[13px] truncate ${aWon ? 'font-bold text-[var(--text-primary)]' : 'font-medium text-[var(--text-secondary)]'}`}>
                          ${m.teamA}
                        </span>
                        <${ClassCrest} name=${m.teamA} size="sm" />
                      </div>

                      <div className="px-2.5 py-1 rounded-[6px] bg-[var(--bg-elevated)] font-display font-bold text-[13px] tabular-nums text-[var(--text-primary)] min-w-[54px] text-center shrink-0">
                        ${m.scoreA} – ${m.scoreB}
                      </div>

                      <div className="flex items-center justify-start gap-2 min-w-0">
                        <${ClassCrest} name=${m.teamB} size="sm" />
                        <span className=${`text-[13px] truncate ${bWon ? 'font-bold text-[var(--text-primary)]' : 'font-medium text-[var(--text-secondary)]'}`}>
                          ${m.teamB}
                        </span>
                      </div>
                    </div>

                    <span className="hidden sm:inline-block w-20 text-right text-[10px] font-medium text-[var(--text-muted)] truncate shrink-0">
                      ${m.stage || m.year || ''}
                    </span>
                  </button>
                `;
              })}
            </div>
          </section>

          <!-- All-Time Power Rankings Table -->
          <section className="tdv-surface">
            <div className="tdv-section-bar">
              <span>${lang === 'az' ? 'Güc Reytinqi (Elo)' : 'Power Rankings (Elo)'}</span>
              <button
                type="button"
                onClick=${() => setActiveTab && setActiveTab('standings')}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer normal-case tracking-normal"
              >
                <span>${lang === 'az' ? 'Tam cədvəl' : 'Full table'}</span>
                <${IconChevronRight} className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="overflow-x-auto no-scrollbar">
              <table className="w-full text-xs border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="py-2.5 pl-3.5 pr-2 text-left w-11 sticky-rank" style=${{ background: 'var(--bg-surface)' }}>#</th>
                    <th className="py-2.5 px-2 text-left sticky-col" style=${{ background: 'var(--bg-surface)' }}>${lang === 'az' ? 'Komanda' : 'Team'}</th>
                    <th className="py-2.5 px-2 text-right">${lang === 'az' ? 'O' : 'P'}</th>
                    <th className="py-2.5 px-2 text-right">${lang === 'az' ? 'Q-H-M' : 'W-D-L'}</th>
                    <th className="py-2.5 px-2 text-right">${lang === 'az' ? 'TF' : 'GD'}</th>
                    <th className="py-2.5 px-2 text-center hidden sm:table-cell">${lang === 'az' ? 'Forma' : 'Form'}</th>
                    <th className="py-2.5 pl-2 pr-3.5 text-right">Elo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  ${allStandings.map((row, idx) => html`
                    <tr
                      key=${row.key}
                      className="tdv-table-row tdv-row-interactive"
                    >
                      <td className="py-2.5 pl-3.5 pr-2 font-semibold text-[var(--text-muted)] sticky-rank w-11">
                        <span className=${idx === 0 ? 'rank-badge rank-1' : idx === 1 ? 'rank-badge rank-2' : idx === 2 ? 'rank-badge rank-3' : ''}>${idx + 1}</span>
                      </td>
                      <td className="py-2.5 px-2 sticky-col">
                        <button
                          type="button"
                          onClick=${() => onOpenTeamProfile && onOpenTeamProfile(row.class)}
                          className="flex items-center gap-2 min-w-0 w-full text-left cursor-pointer focus-visible:underline"
                        >
                          <${ClassCrest} name=${row.class} size="sm" />
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--text-primary)] truncate">${row.class}</div>
                            <div className="text-[10px] text-[var(--text-muted)]">${row.year}</div>
                          </div>
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-right text-[var(--text-secondary)]">${row.played}</td>
                      <td className="py-2.5 px-2 text-right text-[var(--text-secondary)] whitespace-nowrap">${row.won}-${row.drawn}-${row.lost}</td>
                      <td className=${`py-2.5 px-2 text-right font-semibold ${row.gd > 0 ? 'text-[var(--accent)]' : row.gd < 0 ? 'text-[var(--status-loss)]' : 'text-[var(--text-secondary)]'}`}>
                        ${row.gd > 0 ? `+${row.gd}` : row.gd}
                      </td>
                      <td className="py-2.5 px-2 hidden sm:table-cell">
                        <div className="flex items-center justify-center gap-1">
                          ${(row.recentForm || []).map((f, fi) => html`
                            <span key=${fi} className=${`form-chip ${f === 'W' ? 'form-chip-w' : f === 'D' ? 'form-chip-d' : 'form-chip-l'}`}>
                              ${lang === 'az' ? (f === 'W' ? 'Q' : f === 'D' ? 'H' : 'M') : f}
                            </span>
                          `)}
                        </div>
                      </td>
                      <td className="py-2.5 pl-2 pr-3.5 text-right font-display font-bold text-[var(--sky)]">
                        ${row.fifaRating}
                      </td>
                    </tr>
                  `)}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <!-- Right Utility Rail: Leaders + Season Records + Featured Recap -->
        <div className="space-y-4 min-w-0">

          <!-- Player Leaderboard (Tabbed) -->
          <section className="tdv-surface">
            <div className="tdv-section-bar">
              <span>${lang === 'az' ? 'Liderlər' : 'Leaders'}</span>
              <button
                type="button"
                onClick=${() => setActiveTab && setActiveTab('players')}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer normal-case tracking-normal"
              >
                <span>${lang === 'az' ? 'Hamısı' : 'All'}</span>
                <${IconChevronRight} className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-3 p-1.5 gap-1 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50">
              ${[
                { id: 'rating', label: lang === 'az' ? 'Reytinq' : 'Rating' },
                { id: 'goals', label: lang === 'az' ? 'Qol' : 'Goals' },
                { id: 'assists', label: lang === 'az' ? 'Assist' : 'Assists' }
              ].map((tab) => html`
                <button
                  key=${tab.id}
                  type="button"
                  onClick=${() => setLeaderTab(tab.id)}
                  className=${`py-1.5 rounded-[6px] text-[11px] font-semibold cursor-pointer pressable ${
                    leaderTab === tab.id
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  ${tab.label}
                </button>
              `)}
            </div>
            <div className="divide-y divide-[var(--border-hairline)]">
              ${activeLeaderList.length === 0 ? html`
                <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                  ${lang === 'az' ? 'Məlumat yoxdur.' : 'No data available.'}
                </div>
              ` : activeLeaderList.map((p, idx) => html`
                <button
                  key=${p.id || idx}
                  type="button"
                  onClick=${() => onOpenPlayerProfile && onOpenPlayerProfile(p.name)}
                  className="w-full px-3.5 py-2.5 flex items-center gap-3 tdv-row-interactive cursor-pointer text-left"
                >
                  <span className=${`shrink-0 ${idx === 0 ? 'rank-badge rank-1' : idx === 1 ? 'rank-badge rank-2' : idx === 2 ? 'rank-badge rank-3' : 'w-5 text-center text-xs font-semibold text-[var(--text-muted)] tabular-nums'}`}>${idx + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">${p.name}</div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">${p.class || '—'} · ${p.matchesPlayed} ${lang === 'az' ? 'oyun' : 'mp'}</div>
                  </div>
                  ${leaderTab === 'rating' ? html`
                    <span className="rating-pill shrink-0" style=${{ backgroundColor: ratingBgColor(p.overallRating) }}>
                      ${Number(p.overallRating || 0).toFixed(1)}
                    </span>
                  ` : html`
                    <span className="font-display font-bold text-sm tabular-nums text-[var(--text-primary)] shrink-0">
                      ${leaderTab === 'goals' ? p.goals : p.assists}
                    </span>
                  `}
                </button>
              `)}
            </div>
          </section>

          <!-- Compact Records -->
          <section className="tdv-surface">
            <div className="tdv-section-bar">
              <span>${lang === 'az' ? 'Tarixi Rekordlar' : 'All-Time Records'}</span>
            </div>
            <div className="divide-y divide-[var(--border-hairline)] text-xs">
              ${records.biggestWin && html`
                <button
                  type="button"
                  onClick=${() => setSelectedMatch(records.biggestWin.match)}
                  className="w-full px-3.5 py-3 flex items-center justify-between gap-2 tdv-row-interactive cursor-pointer text-left"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--gold)] font-semibold">${lang === 'az' ? 'Ən böyük qələbə' : 'Biggest win'}</div>
                    <div className="font-semibold text-[var(--text-primary)] truncate mt-0.5">${records.biggestWin.match.teamA} – ${records.biggestWin.match.teamB}</div>
                  </div>
                  <span className="font-display font-bold text-sm tabular-nums text-[var(--gold)] shrink-0">${records.biggestWin.score}</span>
                </button>
              `}
              ${records.highestScoring && html`
                <button
                  type="button"
                  onClick=${() => setSelectedMatch(records.highestScoring.match)}
                  className="w-full px-3.5 py-3 flex items-center justify-between gap-2 tdv-row-interactive cursor-pointer text-left"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--sky)] font-semibold">${lang === 'az' ? 'Ən məhsuldar oyun' : 'Highest scoring'}</div>
                    <div className="font-semibold text-[var(--text-primary)] truncate mt-0.5">${records.highestScoring.match.teamA} – ${records.highestScoring.match.teamB}</div>
                  </div>
                  <span className="font-display font-bold text-sm tabular-nums text-[var(--sky)] shrink-0">${records.highestScoring.score}</span>
                </button>
              `}
              ${records.bestAttack && html`
                <button
                  type="button"
                  onClick=${() => onOpenTeamProfile && onOpenTeamProfile(records.bestAttack.class)}
                  className="w-full px-3.5 py-3 flex items-center justify-between gap-2 tdv-row-interactive cursor-pointer text-left"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--accent)] font-semibold">${lang === 'az' ? 'Ən məhsuldar hücum' : 'Best attack'}</div>
                    <div className="font-semibold text-[var(--text-primary)] truncate mt-0.5">${records.bestAttack.class} (${records.bestAttack.year})</div>
                  </div>
                  <span className="font-display font-bold text-sm tabular-nums text-[var(--accent)] shrink-0">${records.bestAttack.gf} ${lang === 'az' ? 'qol' : 'gls'}</span>
                </button>
              `}
            </div>
          </section>

          <!-- More Video Recaps (deduplicated from Hero: starts at index 3) -->
          ${(YOUTUBE_RECAPS || []).length > 3 && html`
            <section className="tdv-surface">
              <div className="tdv-section-bar">
                <span>${lang === 'az' ? 'Digər Video İcmallar' : 'More Video Recaps'}</span>
                <a
                  href=${TDV_YOUTUBE_CHANNEL?.url || 'https://www.youtube.com/@TDV-BTLFootballCup'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold text-[var(--accent)] hover:underline normal-case tracking-normal"
                >
                  ${TDV_YOUTUBE_CHANNEL?.handle || 'YouTube'}
                </a>
              </div>
              <div className="divide-y divide-[var(--border-hairline)]">
                ${(YOUTUBE_RECAPS || []).slice(3, 7).map((vid, idx) => html`
                  <button
                    key=${vid.id || idx}
                    type="button"
                    onClick=${() => setActiveYoutubeVideo(vid)}
                    className="w-full px-3.5 py-2.5 flex items-center gap-3 tdv-row-interactive cursor-pointer text-left"
                  >
                    <div className="relative w-16 h-10 rounded-[6px] overflow-hidden bg-black shrink-0 border border-[var(--border-hairline)]">
                      <img src=${vid.thumbnail} alt=${vid.title} className="w-full h-full object-cover" loading="lazy" decoding="async" />
                      <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/80 text-[8px] font-bold tabular-nums text-white">${vid.duration}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[var(--text-primary)] truncate">${vid.title}</div>
                      <div className="text-[10px] text-[var(--text-muted)] tabular-nums">${vid.views} ${lang === 'az' ? 'baxış' : 'views'} · ${vid.duration}</div>
                    </div>
                  </button>
                `)}
                ${FEATURED_MATCH_ARTICLE?.isPublished && html`
                  <button
                    type="button"
                    onClick=${() => setIsArticleOpen(true)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 tdv-row-interactive cursor-pointer text-left"
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-[var(--gold)] font-semibold">${lang === 'az' ? 'Reportaj' : 'Match report'}</div>
                      <div className="text-xs font-semibold text-[var(--text-primary)] truncate mt-0.5">${FEATURED_MATCH_ARTICLE.headline || FEATURED_MATCH_ARTICLE.matchTitle}</div>
                    </div>
                    <${IconChevronRight} className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  </button>
                `}
              </div>
            </section>
          `}
        </div>
      </div>

      <!-- Match Analytics Modal -->
      ${selectedMatch && html`
        <${MatchAnalyticsModal}
          match=${selectedMatch}
          allPlayers=${allPlayersList}
          onClose=${() => setSelectedMatch(null)}
          onOpenPlayerProfile=${onOpenPlayerProfile}
          lang=${lang}
        />
      `}

      <!-- YouTube Player Modal (strict 11-char ID validation) -->
      ${activeYoutubeVideo && /^[a-zA-Z0-9_-]{11}$/.test(String(activeYoutubeVideo.youtubeId || activeYoutubeVideo.id || '')) && html`
        <div
          className="fixed inset-0 z-50 tdv-modal-backdrop flex items-center justify-center p-4 animate-fadeIn"
          onClick=${(e) => { if (e.target === e.currentTarget) setActiveYoutubeVideo(null); }}
        >
          <div role="dialog" aria-modal="true" className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-[12px] max-w-3xl w-full overflow-hidden animate-scaleIn">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-hairline)]">
              <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate pr-4">${activeYoutubeVideo.title}</h3>
              <button
                type="button"
                onClick=${() => setActiveYoutubeVideo(null)}
                aria-label="Bağla"
                className="w-8 h-8 rounded-[7px] bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] flex items-center justify-center cursor-pointer pressable shrink-0"
              >
                <i className="fas fa-times text-xs" aria-hidden="true"></i>
              </button>
            </div>
            <div className="aspect-video bg-black">
              <iframe
                src=${`https://www.youtube-nocookie.com/embed/${activeYoutubeVideo.youtubeId || activeYoutubeVideo.id}?autoplay=1`}
                title=${activeYoutubeVideo.title}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              ></iframe>
            </div>
          </div>
        </div>
      `}

      <!-- Featured Match Article Modal -->
      ${isArticleOpen && FEATURED_MATCH_ARTICLE?.isPublished && html`
        <div
          className="fixed inset-0 z-50 tdv-modal-backdrop flex items-center justify-center p-4 animate-fadeIn"
          onClick=${(e) => { if (e.target === e.currentTarget) setIsArticleOpen(false); }}
        >
          <div role="dialog" aria-modal="true" className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-[12px] max-w-2xl w-full max-h-[85dvh] flex flex-col overflow-hidden animate-scaleIn">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-hairline)]">
              <h3 className="font-display text-base font-bold text-[var(--text-primary)] truncate pr-4">${FEATURED_MATCH_ARTICLE.headline || FEATURED_MATCH_ARTICLE.matchTitle}</h3>
              <button
                type="button"
                onClick=${() => setIsArticleOpen(false)}
                aria-label="Bağla"
                className="w-8 h-8 rounded-[7px] bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] flex items-center justify-center cursor-pointer pressable shrink-0"
              >
                <i className="fas fa-times text-xs" aria-hidden="true"></i>
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-4 text-sm leading-relaxed text-[var(--text-secondary)] space-y-3">
              ${Array.isArray(FEATURED_MATCH_ARTICLE.paragraphs)
                ? FEATURED_MATCH_ARTICLE.paragraphs.map((para, i) => html`<p key=${i}>${para}</p>`)
                : html`<p>${FEATURED_MATCH_ARTICLE.summary || FEATURED_MATCH_ARTICLE.excerpt || ''}</p>`}
            </div>
          </div>
        </div>
      `}
    </div>
  `;
}
