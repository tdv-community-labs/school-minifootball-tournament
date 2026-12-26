/**
 * TDV BTL Football — Matches (v2 FotMob / Sofascore Graphite Utility)
 * Compact fixture list grouped by Round/Stage with hairline dividers & search.
 */
import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import htm from 'htm';
import { db } from '../services/database.js';
import {
  t as fallbackT,
  getDivisionLabel as fallbackGetDivisionLabel,
  isMatchDivision
} from '../services/i18n.js';
import MatchAnalyticsModal from './MatchAnalyticsModal.js';
import { IconPlay, ClassCrest } from './icons.js';

const html = htm.bind(React.createElement);

const DESKTOP_QUERY = '(min-width: 1024px)';
const PANE_GAP = 12;

const useIsDesktop = () => {
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia(DESKTOP_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return isDesktop;
};

export default function Matches({
  activeDivision,
  activeYear,
  lang = 'en',
  t = (k) => fallbackT(k, lang),
  onOpenPlayerProfile,
  onSplitChange
}) {
  const [matches, setMatches] = useState([]);
  const [players, setPlayers] = useState([]);
  const [selectedStage, setSelectedStage] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [headerHeight, setHeaderHeight] = useState(104);
  const isDesktop = useIsDesktop();
  const isSplit = isDesktop && Boolean(selectedMatch);
  const listScrollRef = useRef(null);
  const lastRowRef = useRef(null);
  const wasSplitRef = useRef(false);

  // Let the app shell widen its container; reset when leaving the page
  useLayoutEffect(() => {
    onSplitChange?.(isSplit);
    return () => onSplitChange?.(false);
  }, [isSplit, onSplitChange]);

  // Both panes sit right below the sticky site header, whatever its height
  useEffect(() => {
    if (!isSplit) return;
    const siteHeader = document.querySelector('header');
    if (!siteHeader) return;
    const measure = () => setHeaderHeight(siteHeader.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(siteHeader);
    return () => ro.disconnect();
  }, [isSplit]);

  // Keep the chosen match in view when the list compresses and when it expands again
  useLayoutEffect(() => {
    if (isSplit) {
      const list = listScrollRef.current;
      const row = list?.querySelector('[aria-current="true"]');
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (row) {
        lastRowRef.current = row;
        const offset = row.getBoundingClientRect().top - list.getBoundingClientRect().top;
        list.scrollTop += offset - (list.clientHeight - row.offsetHeight) / 2;
      }
    } else if (wasSplitRef.current && !selectedMatch && lastRowRef.current?.isConnected) {
      lastRowRef.current.scrollIntoView({ block: 'center', behavior: 'instant' });
      lastRowRef.current.focus({ preventScroll: true });
    }
    wasSplitRef.current = isSplit;
  }, [isSplit]);

  const stageDefs = [
    { id: 'ALL', label: lang === 'az' ? 'Hamısı' : 'All' },
    { id: 'Qrup Mərhələsi', label: lang === 'az' ? 'Qrup' : 'Group' },
    { id: '16/1 Final', label: '16/1' },
    { id: '8/1 Final', label: '8/1' },
    { id: '4/1 Final', label: lang === 'az' ? '1/4' : 'QF' },
    { id: 'Yarımfinal', label: lang === 'az' ? 'Yarımfinal' : 'SF' },
    { id: '3-cü Yer', label: lang === 'az' ? '3-cü yer' : '3rd' },
    { id: 'Final', label: 'Final' }
  ];

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setSelectedStage('ALL');
    setSelectedMatch(null);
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
    return () => { isMounted = false; };
  }, [activeDivision, activeYear]);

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
          (m.teamA?.startsWith('10') || m.teamB?.startsWith('10') ||
           m.teamA?.startsWith('9') || m.teamB?.startsWith('9')));
      return isDivDirect || isTeamRelevant;
    });
  }, [matches, activeDivision]);

  const visibleStages = useMemo(() => {
    return stageDefs.filter((st) => st.id === 'ALL' || divisionMatches.some((m) => isStageMatch(m.stage, st.id)));
  }, [divisionMatches, lang]);

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return divisionMatches
      .filter((m) => isStageMatch(m.stage, selectedStage))
      .filter((m) => !q ||
        (m.teamA || '').toLowerCase().includes(q) ||
        (m.teamB || '').toLowerCase().includes(q) ||
        (m.stage || '').toLowerCase().includes(q))
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  }, [divisionMatches, selectedStage, searchQuery]);

  const groupDateToRound = useMemo(() => {
    const groupDates = Array.from(
      new Set(divisionMatches.filter((m) => isStageMatch(m.stage, 'Qrup Mərhələsi') && m.date).map((m) => m.date))
    ).sort((a, b) => a.localeCompare(b));
    const map = new Map();
    groupDates.forEach((dt, idx) => map.set(dt, idx + 1));
    return { map, total: groupDates.length };
  }, [divisionMatches]);

  const formatRoundDate = (isoDate) => {
    if (!isoDate) return '';
    const d = new Date(isoDate + 'T00:00:00');
    if (Number.isNaN(d.getTime())) return isoDate;
    const monthsAz = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'İyn', 'İyl', 'Avq', 'Sen', 'Okt', 'Noy', 'Dek'];
    const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const months = lang === 'az' ? monthsAz : monthsEn;
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  const groupedMatches = useMemo(() => {
    const groups = new Map();
    filteredMatches.forEach((m) => {
      const isGroup = isStageMatch(m.stage, 'Qrup Mərhələsi');
      let key;
      if (isGroup && m.date && groupDateToRound.total > 1) {
        const roundNum = groupDateToRound.map.get(m.date) || 1;
        key = `${lang === 'az' ? `Tur ${roundNum}` : `Round ${roundNum}`} · ${formatRoundDate(m.date)}`;
      } else if (isGroup && m.date) {
        key = `${lang === 'az' ? 'Qrup Mərhələsi' : 'Group Stage'} · ${formatRoundDate(m.date)}`;
      } else {
        key = m.stage || (lang === 'az' ? 'Qrup Mərhələsi' : 'Group Stage');
      }
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(m);
    });
    return Array.from(groups.entries());
  }, [filteredMatches, groupDateToRound, lang]);

  const paneStyle = {
    top: `${headerHeight + PANE_GAP}px`,
    // Fits the viewport; the small floor only keeps the panes from collapsing to nothing
    height: `max(200px, calc(100dvh - ${headerHeight + PANE_GAP * 2}px))`
  };

  return html`
    <div className=${isSplit ? 'grid grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[400px_minmax(0,1fr)] 2xl:grid-cols-[420px_minmax(0,1fr)] gap-4 items-stretch' : ''}>
    <div className="min-w-0">
    <div
      className=${isSplit ? 'sticky flex flex-col gap-3' : 'space-y-4'}
      style=${isSplit ? paneStyle : undefined}
    >
      <!-- Page Header + Search -->
      <div className=${`flex flex-col justify-between gap-3 pb-3 border-b border-[var(--border-hairline)] shrink-0 ${isSplit ? '' : 'sm:flex-row sm:items-end'}`}>
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            ${t('matchesTitle')} · <span className="text-[var(--accent)]">${fallbackGetDivisionLabel(activeDivision, lang)}</span>
          </h1>
          <p aria-live="polite" className="text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums">
            ${filteredMatches.length} ${lang === 'az' ? 'oyun · Matç analizi və video üçün istənilən sətirə klikləyin' : 'fixtures · Click any row for analytics and video'}
          </p>
        </div>

        <div className=${`relative w-full shrink-0 ${isSplit ? '' : 'sm:w-64'}`}>
          <i className="fas fa-search text-xs text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true"></i>
          <input
            type="text"
            value=${searchQuery}
            onChange=${(e) => setSearchQuery(e.target.value)}
            placeholder=${lang === 'az' ? 'Komanda axtar (məs: 11A)...' : 'Filter by team...'}
            aria-label=${lang === 'az' ? 'Komanda axtar' : 'Filter by team'}
            className="w-full h-9 pl-8 pr-3 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] focus:border-[var(--accent)] focus:outline-none text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)]"
          />
        </div>
      </div>

      <!-- Stage Filter Pills -->
      ${visibleStages.length > 1 && html`
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 shrink-0">
          ${visibleStages.map((st) => {
            const active = selectedStage === st.id;
            return html`
              <button
                key=${st.id}
                type="button"
                onClick=${() => setSelectedStage(st.id)}
                className=${`px-3 py-1.5 rounded-[7px] text-xs font-semibold whitespace-nowrap cursor-pointer pressable border ${
                  active
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-strong)]'
                    : 'bg-transparent text-[var(--text-muted)] border-transparent hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                ${st.label}
              </button>
            `;
          })}
        </div>
      `}

      <!-- Match Groups (scrolls on its own in split view) -->
      <div ref=${listScrollRef} className=${isSplit ? 'flex-1 min-h-0 overflow-y-auto' : ''}>
      ${isLoading ? html`
        <div className="tdv-surface divide-y divide-[var(--border-hairline)]">
          ${[1, 2, 3, 4, 5].map(i => html`<div key=${i} className="skeleton-pulse h-14"></div>`)}
        </div>
      ` : groupedMatches.length === 0 ? html`
        <div className="tdv-surface p-10 text-center text-xs text-[var(--text-muted)]">
          ${lang === 'az' ? 'Bu filtrə uyğun oyun tapılmadı.' : 'No fixtures match this filter.'}
        </div>
      ` : html`
        <div className="space-y-4">
          ${groupedMatches.map(([groupTitle, list]) => html`
            <section key=${groupTitle} className="tdv-surface">
              <div className="tdv-section-bar">
                <span className="truncate">${groupTitle}</span>
                <span className="tabular-nums text-[var(--text-muted)] shrink-0">${list.length}</span>
              </div>
              <div>
                ${list.map((m, idx) => {
                  const hasScore = m.scoreA !== null && m.scoreA !== undefined && m.scoreA !== '' &&
                                   m.scoreB !== null && m.scoreB !== undefined && m.scoreB !== '';
                  const aWon = hasScore && Number(m.scoreA) > Number(m.scoreB);
                  const bWon = hasScore && Number(m.scoreB) > Number(m.scoreA);
                  const isSelected = Boolean(selectedMatch) && (m.id ? m.id === selectedMatch.id : m === selectedMatch);
                  const hasVideo = Boolean(m.youtubeUrl || m.videoUrl);
                  return html`
                    <button
                      key=${m.id || idx}
                      type="button"
                      aria-current=${isSelected ? 'true' : undefined}
                      onClick=${(e) => { lastRowRef.current = e.currentTarget; setSelectedMatch(m); }}
                      className=${`w-full tdv-row tdv-row-interactive cursor-pointer text-left ${isSplit ? '!px-2.5 !gap-2' : ''}`}
                      style=${isSelected ? { background: 'var(--accent-soft)', boxShadow: 'inset 3px 0 0 var(--accent)' } : undefined}
                    >
                      <div className=${`${isSplit ? 'w-8' : 'w-11'} shrink-0 text-[11px] font-semibold tabular-nums text-[var(--text-muted)]`}>
                        ${hasScore ? 'FT' : (m.time || '—')}
                      </div>

                      <div className=${`flex-1 min-w-0 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 ${isSplit ? '' : 'sm:gap-3'}`}>
                        <div className="flex items-center justify-end gap-2 min-w-0">
                          <span className=${`text-[13px] truncate ${aWon ? 'font-bold text-[var(--text-primary)]' : 'font-medium text-[var(--text-secondary)]'}`}>
                            ${m.teamA || '—'}
                          </span>
                          <${ClassCrest} name=${m.teamA} size="sm" />
                        </div>

                        <div className=${`min-w-[54px] px-2.5 py-1 rounded-[6px] text-center font-display font-bold text-[13px] tabular-nums shrink-0 ${
                          hasScore ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]' : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                        }`}>
                          ${hasScore ? `${m.scoreA} – ${m.scoreB}` : 'vs'}
                        </div>

                        <div className="flex items-center justify-start gap-2 min-w-0">
                          <${ClassCrest} name=${m.teamB} size="sm" />
                          <span className=${`text-[13px] truncate ${bWon ? 'font-bold text-[var(--text-primary)]' : 'font-medium text-[var(--text-secondary)]'}`}>
                            ${m.teamB || '—'}
                          </span>
                        </div>
                      </div>

                      <div className="w-7 flex items-center justify-end shrink-0">
                        ${hasVideo && html`
                          <span className="w-6 h-6 rounded-[6px] bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center" title=${lang === 'az' ? 'Video icmal' : 'Video recap'}>
                            <${IconPlay} className="w-3 h-3" />
                          </span>
                        `}
                      </div>
                    </button>
                  `;
                })}
              </div>
            </section>
          `)}
        </div>
      `}

      </div>
    </div>
    </div>

      <!-- Desktop: panel in the right column. Below lg: full-screen modal. -->
      ${selectedMatch && html`
        <div className="min-w-0">
          <${MatchAnalyticsModal}
            match=${selectedMatch}
            allPlayers=${players}
            onClose=${() => setSelectedMatch(null)}
            onOpenPlayerProfile=${onOpenPlayerProfile}
            lang=${lang}
            embedded=${isSplit}
            panelStyle=${paneStyle}
          />
        </div>
      `}
    </div>
  `;
}
