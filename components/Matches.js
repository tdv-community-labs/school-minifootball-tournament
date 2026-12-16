/**
 * ============================================================================
 * FAYL ADI: components/Matches.js
 * MƏQSƏDİ: Təmiz Sofascore Matç Siyahısı, Mərhələ Süzgəci və 5v5 Analiz
 * ============================================================================
 */
import React, { useState, useEffect, useMemo } from 'react';
import htm from 'htm';
import { db } from '../services/database.js?v=20260912_0120';
import {
  t as fallbackT,
  getDivisionLabel as fallbackGetDivisionLabel,
  isMatchDivision
} from '../services/i18n.js?v=20260912_0120';
import { normalizeStage } from '../services/matchUtils.js?v=20260912_0120';
import MatchAnalyticsModal from './MatchAnalyticsModal.js?v=20260912_0120';
import { IconBall, IconPlay, IconChevronRight, IconSearch, ClassCrest } from './icons.js';

const html = htm.bind(React.createElement);

export default function Matches({
  activeDivision,
  activeYear,
  lang = 'en',
  t = (k) => fallbackT(k, lang),
  onOpenPlayerProfile
}) {
  const [matches, setMatches] = useState([]);
  const [players, setPlayers] = useState([]);
  const [selectedStage, setSelectedStage] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const stageDefs = [
    { id: 'ALL', label: lang === 'az' ? 'Hamısı' : 'All' },
    { id: 'Qrup Mərhələsi', label: lang === 'az' ? 'Qrup' : 'Group' },
    { id: '16/1 Final', label: '16/1' },
    { id: '8/1 Final', label: '8/1' },
    { id: '4/1 Final', label: lang === 'az' ? '1/4 Final' : 'QF' },
    { id: 'Yarımfinal', label: lang === 'az' ? 'Yarımfinal' : 'SF' },
    { id: '3-cü Yer', label: lang === 'az' ? '3-cü Yer' : '3rd' },
    { id: 'Final', label: 'Final' }
  ];

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setSelectedStage('ALL');
    const loadMatchesData = async () => {
      try {
        const [allMatches, allPlayers] = await Promise.all([
          db.getMatches(activeYear),
          db.getPlayers(activeYear)
        ]);
        if (isMounted) {
          setMatches(allMatches || []);
          setPlayers(allPlayers || []);
          setIsLoading(false);
        }
      } catch (err) {
        console.error('Matches load error:', err);
        if (isMounted) setIsLoading(false);
      }
    };
    loadMatchesData();
    return () => {
      isMounted = false;
    };
  }, [activeDivision, activeYear]);

  // Handle direct URL #match/:id
  useEffect(() => {
    const handleHashCheck = () => {
      const hash = window.location.hash;
      if (hash && hash.startsWith('#match/')) {
        const targetId = hash.replace('#match/', '');
        const found = matches.find((m) => m.id === targetId);
        if (found) setSelectedMatch(found);
      }
    };
    if (matches.length > 0) handleHashCheck();
    window.addEventListener('hashchange', handleHashCheck);
    return () => window.removeEventListener('hashchange', handleHashCheck);
  }, [matches]);

  const isStageMatch = (matchStage, targetStage) => {
    if (targetStage === 'ALL') return true;
    if (!matchStage || !targetStage) return false;
    if (matchStage === targetStage) return true;
    const s1 = matchStage.toLowerCase().replace(/ə/g, 'e').replace(/ı/g, 'i').replace(/\s+/g, '');
    const s2 = targetStage.toLowerCase().replace(/ə/g, 'e').replace(/ı/g, 'i').replace(/\s+/g, '');
    if (s1 === s2) return true;
    if (s2.includes('qrup') && (s1.includes('qrup') || s1.includes('tur'))) return true;
    if ((s2.includes('16/1') || s2.includes('1/16')) && (s1.includes('16/1') || s1.includes('1/16'))) return true;
    if ((s2.includes('8/1') || s2.includes('1/8')) && (s1.includes('8/1') || s1.includes('1/8'))) return true;
    if ((s2.includes('4/1') || s2.includes('1/4')) && (s1.includes('4/1') || s1.includes('1/4'))) return true;
    if ((s2.includes('yarim') || s2.includes('semi')) && (s1.includes('yarim') || s1.includes('semi'))) return true;
    if (s2.includes('3') && s1.includes('3')) return true;
    if (s2 === 'final') return s1 === 'final' || s1 === 'finaloyunu';
    return false;
  };

  const divisionMatches = useMemo(() => {
    return matches.filter((m) => {
      const isDivDirect = isMatchDivision(m.division, activeDivision);
      const isTeamRelevant =
        (activeDivision === '11' && (m.teamA?.startsWith('11') || m.teamB?.startsWith('11'))) ||
        (activeDivision === '9-10' &&
          (m.teamA?.startsWith('10') ||
            m.teamB?.startsWith('10') ||
            m.teamA?.startsWith('9') ||
            m.teamB?.startsWith('9')));
      return isDivDirect || isTeamRelevant;
    });
  }, [matches, activeDivision]);

  // Only show stage pills that actually have matches (plus ALL)
  const visibleStages = useMemo(() => {
    return stageDefs.filter((st) => {
      if (st.id === 'ALL') return true;
      return divisionMatches.some((m) => isStageMatch(m.stage, st.id));
    });
  }, [divisionMatches, lang]);

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return divisionMatches
      .filter((m) => isStageMatch(m.stage, selectedStage))
      .filter((m) => {
        if (!q) return true;
        return (
          (m.teamA || '').toLowerCase().includes(q) ||
          (m.teamB || '').toLowerCase().includes(q) ||
          (m.stage || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  }, [divisionMatches, selectedStage, searchQuery]);

  // Build chronological Matchday / Tur map from all group-stage dates in this division
  const groupDateToRound = useMemo(() => {
    const groupDates = Array.from(
      new Set(
        divisionMatches
          .filter((m) => isStageMatch(m.stage, 'Qrup Mərhələsi') && m.date)
          .map((m) => m.date)
      )
    ).sort((a, b) => a.localeCompare(b));
    const map = new Map();
    groupDates.forEach((dt, idx) => map.set(dt, idx + 1));
    return { map, total: groupDates.length };
  }, [divisionMatches]);

  const formatRoundDate = (isoDate) => {
    if (!isoDate) return '';
    const d = new Date(isoDate + 'T00:00:00');
    if (isNaN(d.getTime())) return isoDate;
    const monthsAz = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'İyn', 'İyl', 'Avq', 'Sen', 'Okt', 'Noy', 'Dek'];
    const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const months = lang === 'az' ? monthsAz : monthsEn;
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  // Group filtered matches: Playoff stages first, then Group Stage split chronologically by date into Turlar (Matchdays)
  const groupedMatches = useMemo(() => {
    const groups = new Map();
    filteredMatches.forEach((m) => {
      const isGroup = isStageMatch(m.stage, 'Qrup Mərhələsi');
      let key;
      if (isGroup && m.date && groupDateToRound.total > 1) {
        const roundNum = groupDateToRound.map.get(m.date) || 1;
        const label = lang === 'az' ? `Tur ${roundNum}` : `Round ${roundNum}`;
        key = `${label} • ${formatRoundDate(m.date)}`;
      } else if (isGroup && m.date) {
        const label = lang === 'az' ? 'Qrup Mərhələsi' : 'Group Stage';
        key = `${label} • ${formatRoundDate(m.date)}`;
      } else {
        key = m.stage || (lang === 'az' ? 'Qrup Mərhələsi' : 'Group Stage');
      }
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(m);
    });
    return Array.from(groups.entries());
  }, [filteredMatches, groupDateToRound, lang]);

  return html`
    <div className="space-y-5">
      <!-- Clean Header & Inline Search -->
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-zinc-900 dark:text-white leading-tight">
            ${t('matchesTitle')} — <span className="text-purple-600 dark:text-purple-400">${fallbackGetDivisionLabel(activeDivision, lang)}</span>
          </h2>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            ${lang === 'az'
              ? `${filteredMatches.length} oyun • 5v5 matç analizi və video icmallar üçün istənilən oyuna klikləyin`
              : `${filteredMatches.length} fixtures • Click any match for 5v5 analytics and video highlights`}
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-zinc-400">
            <i className="fas fa-search text-xs"></i>
          </span>
          <input
            type="text"
            value=${searchQuery}
            onChange=${(e) => setSearchQuery(e.target.value)}
            placeholder=${lang === 'az' ? 'Komanda axtar (məs: 11A)...' : 'Filter by team...'}
            className="w-full bg-white dark:bg-[#12141C] border border-zinc-200 dark:border-white/[0.1] text-zinc-900 dark:text-white placeholder-zinc-400 text-xs rounded-xl focus:outline-none focus:ring-1 focus:ring-purple-500 pl-9 pr-3 py-2.5"
          />
        </div>
      </div>

      <!-- Stage Filter Pills (Only relevant stages shown) -->
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        ${visibleStages.map(
          (st) => html`
            <button
              key=${st.id}
              type="button"
              onClick=${() => setSelectedStage(st.id)}
              className=${`px-3.5 py-1.5 rounded-xl font-display text-xs font-bold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer pressable border ${
                selectedStage === st.id
                  ? 'bg-purple-600 text-white border-purple-500 shadow-xs'
                  : 'bg-white dark:bg-[#121624] text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/[0.08] hover:border-purple-500/40 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              ${st.label}
            </button>
          `
        )}
      </div>

      <!-- Real Matchday Summary Strip (Fixes empty feel with real division stats) -->
      ${!isLoading && filteredMatches.length > 0 && (() => {
        const totalGoals = filteredMatches.reduce((s, m) => s + (Number(m.scoreA) || 0) + (Number(m.scoreB) || 0), 0);
        const avgGoals = (totalGoals / filteredMatches.length).toFixed(1);
        const videoCount = filteredMatches.filter((m) => m.videoUrl || m.youtubeUrl).length;
        return html`
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="broadcast-card px-4 py-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">${lang === 'az' ? 'Matç Sayı' : 'Fixtures'}</div>
              <div className="font-display text-2xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5">${filteredMatches.length}</div>
            </div>
            <div className="broadcast-card px-4 py-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">${lang === 'az' ? 'Ümumi Qol' : 'Total Goals'}</div>
              <div className="font-display text-2xl font-extrabold text-emerald-500 tabular-nums mt-0.5">${totalGoals}</div>
            </div>
            <div className="broadcast-card px-4 py-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">${lang === 'az' ? 'Oyun Başına Qol' : 'Goals / Match'}</div>
              <div className="font-display text-2xl font-extrabold text-purple-400 tabular-nums mt-0.5">${avgGoals}</div>
            </div>
            <div className="broadcast-card px-4 py-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">${lang === 'az' ? 'Video İcmallar' : 'Video Replays'}</div>
              <div className="font-display text-2xl font-extrabold text-amber-400 tabular-nums mt-0.5">${videoCount}</div>
            </div>
          </div>
        `;
      })()}

      <!-- Clean Sofascore Grouped Fixture List -->
      <div key=${selectedStage + '_' + searchQuery} className="view-transition-enter space-y-4">
        ${isLoading
          ? html`
              <div className="broadcast-card p-5 space-y-3">
                ${Array.from({ length: 5 }).map(
                  (_, i) => html`<div key=${i} className="h-12 rounded-xl skeleton-pulse"></div>`
                )}
              </div>
            `
          : groupedMatches.length === 0
            ? html`
                <div className="broadcast-card py-12 px-4 text-center">
                  <${IconBall} className="w-8 h-8 text-zinc-400 dark:text-zinc-600 mx-auto mb-2" />
                  <p className="text-sm font-bold text-zinc-700 dark:text-zinc-300">${t('noMatchesFound')}</p>
                </div>
              `
            : groupedMatches.map(
                ([stageName, stageMatches]) => html`
                  <section key=${stageName} className="broadcast-card overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-2.5 bg-zinc-50/80 dark:bg-white/[0.02] border-b border-zinc-200/70 dark:border-white/[0.06]">
                      <div className="flex items-center gap-2">
                        <span className=${`w-2 h-2 rounded-full ${normalizeStage(stageName) === 'final' ? 'bg-amber-400' : 'bg-purple-500'}`}></span>
                        <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
                          ${stageName}
                        </h3>
                      </div>
                      <span className="text-[11px] font-bold text-zinc-400 tabular-nums">
                        ${stageMatches.length} ${lang === 'az' ? 'matç' : 'matches'}
                      </span>
                    </div>

                    <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.05]">
                      ${stageMatches.map((match) => {
                        const sA = Number(match.scoreA);
                        const sB = Number(match.scoreB);
                        const hasScore = Number.isFinite(sA) && Number.isFinite(sB);
                        const aWon = hasScore && sA > sB;
                        const bWon = hasScore && sB > sA;
                        const hasPen =
                          match.penaltyScoreA !== null &&
                          match.penaltyScoreA !== undefined &&
                          match.penaltyScoreA !== '' &&
                          match.penaltyScoreB !== null &&
                          match.penaltyScoreB !== undefined &&
                          match.penaltyScoreB !== '';
                        const hasVideo = Boolean(match.videoUrl || match.youtubeUrl);

                        return html`
                          <button
                            key=${match.id}
                            type="button"
                            onClick=${() => setSelectedMatch(match)}
                            className="stagger-item w-full text-left px-3.5 sm:px-5 py-3 hover:bg-zinc-50 dark:hover:bg-white/[0.03] flex items-center justify-between gap-2 sm:gap-4 cursor-pointer pressable group"
                          >
                            <!-- Date / FT -->
                            <div className="hidden sm:flex flex-col w-20 shrink-0">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                                FT
                              </span>
                              <span className="text-[11px] text-zinc-500 tabular-nums">
                                ${match.date || activeYear}
                              </span>
                            </div>

                            <!-- Scoreboard Center (No duplicate class labels) -->
                            <div className="flex items-center justify-center flex-1 min-w-0 gap-2.5 sm:gap-4">
                              <div className="flex items-center justify-end flex-1 min-w-0">
                                <${ClassCrest} name=${match.teamA} size="lg" rank=${aWon ? 2 : null} />
                              </div>

                              <div className="flex flex-col items-center shrink-0">
                                <div className="px-3.5 py-1 rounded-xl bg-zinc-100 dark:bg-[#0B0E17] border border-zinc-200/80 dark:border-white/[0.12] font-display text-lg font-extrabold tabular-nums flex items-center gap-1.5">
                                  <span className=${aWon ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-900 dark:text-zinc-100'}>
                                    ${match.scoreA}
                                  </span>
                                  <span className="text-zinc-400 text-xs">-</span>
                                  <span className=${bWon ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-900 dark:text-zinc-100'}>
                                    ${match.scoreB}
                                  </span>
                                </div>
                                ${hasPen && html`
                                  <span className="text-[9px] font-bold text-purple-500 dark:text-purple-400 tabular-nums mt-0.5">
                                    (${match.penaltyScoreA}–${match.penaltyScoreB} pen)
                                  </span>
                                `}
                              </div>

                              <div className="flex items-center justify-start flex-1 min-w-0">
                                <${ClassCrest} name=${match.teamB} size="lg" rank=${bWon ? 2 : null} />
                              </div>
                            </div>

                            <!-- Video & Open Action -->
                            <div className="flex items-center gap-1.5 shrink-0">
                              ${hasVideo && html`
                                <span
                                  title=${lang === 'az' ? 'Video icmal' : 'Video highlight'}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold uppercase"
                                >
                                  <${IconPlay} className="w-3 h-3" />
                                  <span className="hidden md:inline">Video</span>
                                </span>
                              `}
                              <span className="w-7 h-7 rounded-lg bg-zinc-100 dark:bg-white/[0.04] text-zinc-400 group-hover:text-purple-500 group-hover:bg-purple-500/10 flex items-center justify-center transition-colors">
                                <${IconChevronRight} className="w-4 h-4" />
                              </span>
                            </div>
                          </button>
                        `;
                      })}
                    </div>
                  </section>
                `
              )}
      </div>

      ${selectedMatch && html`
        <${MatchAnalyticsModal}
          match=${selectedMatch}
          allPlayers=${players}
          lang=${lang}
          onClose=${() => setSelectedMatch(null)}
          onOpenPlayerProfile=${onOpenPlayerProfile}
        />
      `}
    </div>
  `;
}
