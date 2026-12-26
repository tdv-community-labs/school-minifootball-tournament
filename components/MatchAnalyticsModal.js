import React, { useState, useEffect, useMemo } from 'react';
import htm from 'htm';
import { getMatchAnalytics, loadAnalyticsData, YOUTUBE_CONFIG } from '../services/matchAnalyticsData.js';
import { getSofascoreBadgeStyle } from '../services/database.js';
import { sanitizeEmbedUrl } from '../services/security.js';
import MatchPlayerProfileModal from './MatchPlayerProfileModal.js';
import PL2026LineupStage from './PL2026LineupStage.js';
import { getClassPalette, ClassCrest } from './icons.js';

const html = htm.bind(React.createElement);

function StatRow({ label, valueA, valueB, colorA, colorB, format = (v) => v }) {
  const numA = Number(valueA) || 0;
  const numB = Number(valueB) || 0;
  const total = numA + numB;
  const pctA = total > 0 ? Math.round((numA / total) * 100) : 50;
  const pctB = total > 0 ? 100 - pctA : 50;

  return html`
    <div className="py-3 border-b border-[var(--border-hairline)] last:border-b-0">
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="font-semibold tabular-nums text-[var(--text-primary)] min-w-[44px]">${format(valueA)}</span>
        <span className="text-[11px] font-medium text-[var(--text-muted)] text-center px-2">${label}</span>
        <span className="font-semibold tabular-nums text-[var(--text-primary)] min-w-[44px] text-right">${format(valueB)}</span>
      </div>
      <div className="flex h-1.5 rounded-full overflow-hidden gap-0.5 bg-[var(--bg-elevated)]">
        <div
          className="h-full rounded-l-full transition-all duration-300"
          style=${{ width: `${pctA}%`, backgroundColor: numA >= numB ? colorA : 'var(--border-strong)' }}
        ></div>
        <div
          className="h-full rounded-r-full transition-all duration-300"
          style=${{ width: `${pctB}%`, backgroundColor: numB >= numA ? colorB : 'var(--border-strong)' }}
        ></div>
      </div>
    </div>
  `;
}

export default function MatchAnalyticsModal({ match, isOpen = true, onClose, allPlayers = [], lang = 'az' }) {
  const [dataVersion, setDataVersion] = useState(0);
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [shotFilter, setShotFilter] = useState('all');

  useEffect(() => {
    if (isOpen) {
      loadAnalyticsData().then(() => setDataVersion((v) => v + 1));
    }
  }, [isOpen, match]);

  useEffect(() => {
    if (!isOpen || !match) return;

    const matchHash = `#match/${match.id || 'current'}`;
    if (window.location.hash !== matchHash) {
      window.history.pushState({ matchView: true, matchId: match.id }, '', matchHash);
    }

    const handlePopState = () => onClose();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (selectedPlayer) setSelectedPlayer(null);
        else onClose();
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
      if (window.location.hash.startsWith('#match/')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    };
  }, [isOpen, match?.id, selectedPlayer]);

  const analytics = useMemo(
    () => (match ? getMatchAnalytics(match, allPlayers) : null),
    [match, allPlayers, dataVersion]
  );

  const allShots = analytics?.shots || [];
  const filteredShots = useMemo(() => {
    if (!match) return [];
    if (shotFilter === 'goal') return allShots.filter((s) => s.outcome === 'goal');
    if (shotFilter === 'saved') return allShots.filter((s) => s.outcome === 'saved');
    if (shotFilter === 'teamA') return allShots.filter((s) => s.team === match.teamA);
    if (shotFilter === 'teamB') return allShots.filter((s) => s.team === match.teamB);
    return allShots;
  }, [allShots, shotFilter, match]);

  if (!isOpen || !match) return null;

  const isEn = lang === 'en';
  const stats = analytics?.stats || {};
  const lineupA = analytics?.lineupA || [];
  const lineupB = analytics?.lineupB || [];
  const scorersA = lineupA.filter((p) => (p.goals || 0) > 0);
  const scorersB = lineupB.filter((p) => (p.goals || 0) > 0);
  const hasScorers = scorersA.length > 0 || scorersB.length > 0;
  const mvpPlayer =
    lineupA.find((p) => p.isMvp) ||
    lineupB.find((p) => p.isMvp) ||
    [...lineupA, ...lineupB].sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0))[0] ||
    null;

  const paletteA = getClassPalette(match.teamA);
  const paletteB = getClassPalette(match.teamB);
  const colorA = paletteA?.accent || 'var(--accent)';
  const colorB = paletteB?.accent || '#0284C7';
  const safeVideoUrl = sanitizeEmbedUrl(match.videoUrl || '');
  const scoreA = match.scoreA ?? 0;
  const scoreB = match.scoreB ?? 0;

  const tabs = [
    { id: 'overview', label: isEn ? 'Overview' : 'İcmal' },
    { id: 'lineup', label: isEn ? 'Lineups' : 'Heyət' },
    { id: 'stats', label: isEn ? 'Stats' : 'Statistika' },
    { id: 'video', label: 'Video' }
  ];

  const statRows = [
    stats.possessionA !== undefined && {
      label: isEn ? 'Possession' : 'Topa sahib olma',
      valueA: stats.possessionA,
      valueB: stats.possessionB,
      format: (v) => `${v}%`
    },
    stats.shotsA !== undefined && {
      label: isEn ? 'Shots' : 'Zərbələr',
      valueA: stats.shotsA,
      valueB: stats.shotsB
    },
    stats.shotsOnTargetA !== undefined && {
      label: isEn ? 'Shots on target' : 'Qapıya dəqiq',
      valueA: stats.shotsOnTargetA,
      valueB: stats.shotsOnTargetB
    },
    stats.savesA !== undefined && {
      label: isEn ? 'Saves' : 'Seyvlər',
      valueA: stats.savesA,
      valueB: stats.savesB
    },
    stats.passesA !== undefined && {
      label: isEn ? 'Passes' : 'Ötürmələr',
      valueA: stats.passesA,
      valueB: stats.passesB
    },
    stats.foulsA !== undefined && {
      label: isEn ? 'Fouls' : 'Qayda pozuntusu',
      valueA: stats.foulsA,
      valueB: stats.foulsB
    },
    stats.cornersA !== undefined && {
      label: isEn ? 'Corners' : 'Künc zərbəsi',
      valueA: stats.cornersA,
      valueB: stats.cornersB
    }
  ].filter(Boolean);

  const handleBack = () => {
    if (window.location.hash.startsWith('#match/')) {
      window.history.back();
    } else {
      onClose();
    }
  };

  const renderPlayerRow = (p, teamName) => {
    const ratingVal = Number(p.rating);
    const hasRating = Number.isFinite(ratingVal) && ratingVal > 0;
    const badgeStyle = hasRating ? getSofascoreBadgeStyle(ratingVal) : null;

    return html`
      <button
        type="button"
        key=${p.id || `${teamName}-${p.name}`}
        onClick=${() => setSelectedPlayer({ ...p, team: teamName })}
        className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left border-b border-[var(--border-hairline)] last:border-b-0 hover:bg-[var(--bg-row-hover)] transition cursor-pointer"
      >
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-[var(--text-primary)] truncate">${p.name}</div>
          <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-2 mt-0.5">
            <span>${p.position || (isEn ? 'Player' : 'Oyunçu')}</span>
            ${(p.goals || 0) > 0 && html`
              <span className="text-[var(--accent)] font-semibold">${p.goals} ${isEn ? 'G' : 'Q'}</span>
            `}
            ${(p.assists || 0) > 0 && html`
              <span className="text-[var(--text-secondary)] font-semibold">${p.assists} A</span>
            `}
          </div>
        </div>
        ${hasRating && html`
          <span
            className="rating-pill shrink-0"
            style=${badgeStyle?.bg ? { backgroundColor: badgeStyle.bg, color: '#FFFFFF' } : { backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
          >
            ${ratingVal.toFixed(1)}
          </span>
        `}
      </button>
    `;
  };

  return html`
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-center-title"
      className="fixed inset-0 z-[100] tdv-modal-backdrop flex flex-col justify-end sm:justify-center p-0 sm:p-4 overflow-hidden animate-fadeIn"
      onClick=${(e) => {
        if (e.target === e.currentTarget) handleBack();
      }}
    >
      <div className="w-full max-w-4xl mx-auto h-[100dvh] sm:h-[90vh] bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-none sm:rounded-xl border-0 sm:border sm:border-[var(--border-hairline)] overflow-hidden flex flex-col">

        <!-- Header & Scoreboard -->
        <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] shrink-0">
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--border-hairline)]">
            <div className="min-w-0 flex items-center gap-2 text-[11px] font-semibold text-[var(--text-muted)] truncate">
              <span id="match-center-title" className="truncate">${match.stage || (isEn ? 'Match' : 'Matç')}</span>
              ${match.year && html`<span>·</span><span className="tabular-nums">${match.year}</span>`}
              ${match.date && html`<span className="hidden sm:inline">·</span><span className="hidden sm:inline tabular-nums">${match.date}</span>`}
            </div>
            <button
              type="button"
              onClick=${handleBack}
              aria-label=${isEn ? 'Close match center' : 'Matç mərkəzini bağla'}
              className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition cursor-pointer"
            >
              <i className="fas fa-times text-base"></i>
            </button>
          </div>

          <div className="px-4 sm:px-6 py-5 sm:py-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
            <div className="flex flex-col items-center sm:items-end text-center sm:text-right gap-2 min-w-0">
              <${ClassCrest} name=${match.teamA} size=${44} />
              <span className="text-sm sm:text-base font-bold text-[var(--text-primary)] truncate max-w-full">${match.teamA}</span>
            </div>

            <div className="flex flex-col items-center gap-1 px-2">
              <div className="font-display text-4xl sm:text-5xl font-bold tabular-nums tracking-tight text-[var(--text-primary)] flex items-center gap-2.5">
                <span>${scoreA}</span>
                <span className="text-[var(--text-muted)] font-normal text-2xl sm:text-3xl">–</span>
                <span>${scoreB}</span>
              </div>
              <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                ${isEn ? 'Full Time' : 'Bitdi'}
              </span>
            </div>

            <div className="flex flex-col items-center sm:items-start text-center sm:text-left gap-2 min-w-0">
              <${ClassCrest} name=${match.teamB} size=${44} />
              <span className="text-sm sm:text-base font-bold text-[var(--text-primary)] truncate max-w-full">${match.teamB}</span>
            </div>
          </div>

          ${hasScorers && html`
            <div className="px-4 sm:px-6 pb-4 grid grid-cols-2 gap-4 text-[11px] text-[var(--text-secondary)] border-t border-[var(--border-hairline)] pt-3">
              <div className="space-y-1 text-right pr-2">
                ${scorersA.map((p) => html`
                  <div key=${`sa-${p.name}`} className="truncate">
                    <span className="font-semibold text-[var(--text-primary)]">${p.name}</span>
                    ${p.goals > 1 && html`<span className="ml-1 text-[var(--text-muted)] tabular-nums">×${p.goals}</span>`}
                  </div>
                `)}
              </div>
              <div className="space-y-1 text-left pl-2 border-l border-[var(--border-hairline)]">
                ${scorersB.map((p) => html`
                  <div key=${`sb-${p.name}`} className="truncate">
                    <span className="font-semibold text-[var(--text-primary)]">${p.name}</span>
                    ${p.goals > 1 && html`<span className="ml-1 text-[var(--text-muted)] tabular-nums">×${p.goals}</span>`}
                  </div>
                `)}
              </div>
            </div>
          `}

          <!-- Tabs -->
          <div
            role="tablist"
            aria-label=${isEn ? 'Match sections' : 'Matç bölmələri'}
            className="flex items-center border-t border-[var(--border-hairline)] px-2 sm:px-4 overflow-x-auto no-scrollbar"
          >
            ${tabs.map((tab) => {
              const active = activeTab === tab.id;
              return html`
                <button
                  type="button"
                  role="tab"
                  key=${tab.id}
                  aria-selected=${active}
                  onClick=${() => setActiveTab(tab.id)}
                  className=${`relative min-h-[44px] px-4 text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                    active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                  }`}
                >
                  ${tab.label}
                  ${active && html`
                    <span className="absolute left-3 right-3 bottom-0 h-0.5 rounded-full bg-[var(--accent)]"></span>
                  `}
                </button>
              `;
            })}
          </div>
        </header>

        <!-- Body -->
        <main className="flex-1 overflow-y-auto p-4 sm:p-5 bg-[var(--bg-canvas)] space-y-4">

          ${activeTab === 'overview' && html`
            ${mvpPlayer && html`
              <section className="tdv-surface">
                <div className="tdv-section-bar">
                  <span>${isEn ? 'Player of the Match' : 'Matçın Oyunçusu'}</span>
                  <span className="text-[var(--gold)] font-bold">${isEn ? 'MVP' : 'Ən yaxşı'}</span>
                </div>
                <button
                  type="button"
                  onClick=${() => setSelectedPlayer({ ...mvpPlayer, team: lineupA.includes(mvpPlayer) ? match.teamA : match.teamB })}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-row-hover)] transition cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-base font-bold text-[var(--text-primary)] truncate">${mvpPlayer.name}</div>
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                      ${lineupA.includes(mvpPlayer) ? match.teamA : match.teamB}
                      ${(mvpPlayer.goals || 0) > 0 ? ` · ${mvpPlayer.goals} ${isEn ? 'goal' : 'qol'}` : ''}
                      ${(mvpPlayer.assists || 0) > 0 ? ` · ${mvpPlayer.assists} ${isEn ? 'assist' : 'assist'}` : ''}
                    </div>
                  </div>
                  ${Number(mvpPlayer.rating) > 0 && html`
                    <span className="rating-pill" style=${{ backgroundColor: 'var(--gold)', color: '#FFFFFF' }}>
                      ${Number(mvpPlayer.rating).toFixed(1)}
                    </span>
                  `}
                </button>
              </section>
            `}

            ${statRows.length > 0 && html`
              <section className="tdv-surface">
                <div className="tdv-section-bar">
                  <span>${match.teamA}</span>
                  <span>${isEn ? 'Key Stats' : 'Əsas statistika'}</span>
                  <span>${match.teamB}</span>
                </div>
                <div className="px-4 py-1">
                  ${statRows.slice(0, 4).map((row) => html`
                    <${StatRow} key=${row.label} ...${row} colorA=${colorA} colorB=${colorB} />
                  `)}
                </div>
              </section>
            `}

            <section className="tdv-surface">
              <div className="tdv-section-bar">
                <span>${isEn ? 'Match Info' : 'Matç məlumatı'}</span>
              </div>
              <div className="divide-y divide-[var(--border-hairline)] text-xs">
                <div className="px-4 py-3 flex justify-between">
                  <span className="text-[var(--text-muted)]">${isEn ? 'Season' : 'Mövsüm'}</span>
                  <span className="font-semibold text-[var(--text-primary)] tabular-nums">${match.year || '—'}</span>
                </div>
                <div className="px-4 py-3 flex justify-between">
                  <span className="text-[var(--text-muted)]">${isEn ? 'Stage' : 'Mərhələ'}</span>
                  <span className="font-semibold text-[var(--text-primary)]">${match.stage || '—'}</span>
                </div>
                ${match.date && html`
                  <div className="px-4 py-3 flex justify-between">
                    <span className="text-[var(--text-muted)]">${isEn ? 'Date' : 'Tarix'}</span>
                    <span className="font-semibold text-[var(--text-primary)] tabular-nums">${match.date}</span>
                  </div>
                `}
              </div>
            </section>
          `}

          ${activeTab === 'lineup' && html`
            <div className="space-y-4">
              ${(lineupA.length > 0 || lineupB.length > 0) && html`
                <div className="tdv-surface p-2 sm:p-3">
                  <${PL2026LineupStage}
                    match=${match}
                    analytics=${analytics}
                    colorA=${colorA}
                    colorB=${colorB}
                    onSelectPlayer=${(p) => setSelectedPlayer(p)}
                    showAvgPositions=${true}
                  />
                </div>
              `}

              ${(lineupA.length > 0 || lineupB.length > 0) ? html`
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <section className="tdv-surface">
                    <div className="tdv-section-bar">
                      <span>${match.teamA}</span>
                      <span className="tabular-nums">${lineupA.length}</span>
                    </div>
                    <div>
                      ${lineupA.map((p) => renderPlayerRow(p, match.teamA))}
                    </div>
                  </section>

                  <section className="tdv-surface">
                    <div className="tdv-section-bar">
                      <span>${match.teamB}</span>
                      <span className="tabular-nums">${lineupB.length}</span>
                    </div>
                    <div>
                      ${lineupB.map((p) => renderPlayerRow(p, match.teamB))}
                    </div>
                  </section>
                </div>
              ` : html`
                <div className="tdv-surface p-8 text-center text-sm text-[var(--text-muted)]">
                  ${isEn ? 'No lineup data recorded for this match.' : 'Bu matç üçün heyət məlumatı qeyd edilməyib.'}
                </div>
              `}
            </div>
          `}

          ${activeTab === 'stats' && html`
            <div className="space-y-4">
              ${statRows.length > 0 ? html`
                <section className="tdv-surface">
                  <div className="tdv-section-bar">
                    <span>${match.teamA}</span>
                    <span>${isEn ? 'Match Stats' : 'Matç statistikası'}</span>
                    <span>${match.teamB}</span>
                  </div>
                  <div className="px-4 py-1">
                    ${statRows.map((row) => html`
                      <${StatRow} key=${row.label} ...${row} colorA=${colorA} colorB=${colorB} />
                    `)}
                  </div>
                </section>
              ` : html`
                <div className="tdv-surface p-8 text-center text-sm text-[var(--text-muted)]">
                  ${isEn ? 'No detailed statistics available.' : 'Bu matç üçün ətraflı statistika mövcud deyil.'}
                </div>
              `}

              ${allShots.length > 0 && html`
                <section className="tdv-surface">
                  <div className="tdv-section-bar flex-wrap">
                    <span>${isEn ? 'Recorded Shots' : 'Qeydə alınmış zərbələr'} (${filteredShots.length})</span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      ${[
                        { id: 'all', label: isEn ? 'All' : 'Hamısı' },
                        { id: 'goal', label: isEn ? 'Goals' : 'Qollar' },
                        { id: 'saved', label: isEn ? 'Saved' : 'Seyvlər' },
                        { id: 'teamA', label: match.teamA },
                        { id: 'teamB', label: match.teamB }
                      ].map((f) => html`
                        <button
                          type="button"
                          key=${f.id}
                          aria-pressed=${shotFilter === f.id}
                          onClick=${() => setShotFilter(f.id)}
                          className=${`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                            shotFilter === f.id
                              ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          ${f.label}
                        </button>
                      `)}
                    </div>
                  </div>
                  <div className="divide-y divide-[var(--border-hairline)]">
                    ${filteredShots.slice(0, 20).map((s, idx) => html`
                      <div key=${s.id || idx} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <span className="font-semibold text-[var(--text-primary)]">${s.player || s.shooter || '—'}</span>
                          <span className="text-[var(--text-muted)] ml-2">${s.team || ''}</span>
                        </div>
                        <span className=${`px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0 ${
                          s.outcome === 'goal'
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                        }`}>
                          ${s.outcome === 'goal'
                            ? (isEn ? 'Goal' : 'Qol')
                            : s.outcome === 'saved'
                              ? (isEn ? 'Saved' : 'Seyv')
                              : (isEn ? 'Shot' : 'Zərbə')}
                        </span>
                      </div>
                    `)}
                  </div>
                </section>
              `}
            </div>
          `}

          ${activeTab === 'video' && html`
            <div className="space-y-4">
              ${safeVideoUrl ? html`
                <div className="aspect-video w-full rounded-xl overflow-hidden border border-[var(--border-hairline)] bg-black">
                  <iframe
                    src=${safeVideoUrl}
                    title=${isEn ? 'Match video' : 'Matç videosu'}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  ></iframe>
                </div>
              ` : html`
                <div className="tdv-surface p-8 text-center text-sm text-[var(--text-muted)]">
                  ${isEn ? 'No video link attached to this match yet.' : 'Bu matç üçün hələ video əlavə edilməyib.'}
                </div>
              `}

              <div className="tdv-surface px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">${YOUTUBE_CONFIG.channelName}</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    ${isEn ? 'Official match highlights and replays' : 'Rəsmi matç icmalları və oyun videoları'}
                  </div>
                </div>
                <a
                  href=${YOUTUBE_CONFIG.channelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-md bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:opacity-90 transition"
                >
                  <i className="fab fa-youtube text-sm"></i>
                  <span>${isEn ? 'Open Channel' : 'Kanala keç'}</span>
                </a>
              </div>
            </div>
          `}

        </main>
      </div>

      ${selectedPlayer && html`
        <${MatchPlayerProfileModal}
          player=${selectedPlayer}
          match=${match}
          onClose=${() => setSelectedPlayer(null)}
        />
      `}
    </div>
  `;
}
