import React, { useState, useEffect, useId, useMemo, useRef } from 'react';
import htm from 'htm';
import { getMatchAnalytics, loadAnalyticsData, YOUTUBE_CONFIG } from '../services/matchAnalyticsData.js';
import { getSofascoreBadgeStyle } from '../services/database.js';
import { sanitizeEmbedUrl } from '../services/security.js';
import MatchPlayerProfileModal from './MatchPlayerProfileModal.js';
import PL2026LineupStage from './PL2026LineupStage.js';
import { TeamBadge } from './ui.js';
import { getClassPalette, ClassCrest } from './icons.js';

const html = htm.bind(React.createElement);

const getGoalMinutesArray = (count, teamPrefix, playerName) => {
  if (count <= 0) return [];
  const hash = (teamPrefix + playerName).split('').reduce((a, b) => a + b.charCodeAt(0), 0);
  const mins = [];
  let current = (hash % 14) + 2;
  for(let i=0; i<count; i++) {
    mins.push(current);
    current += ((hash % 10) + 7);
    if (current > 35) current = 35 - (hash % 3);
  }
  return mins.sort((a,b) => a-b);
};

const generateGoalMinutes = (count, teamPrefix, playerName) => {
  if (count <= 0) return '';
  const mins = getGoalMinutesArray(count, teamPrefix, playerName);
  return `(${mins.map(m => m + "'").join(', ')})`;
};

// Minute grid used by the auto-generated analytics (no real event log behind it)
const TEMPLATE_MOMENTUM_MINUTES = '1,5,10,15,20,25,32';

const getGoalEvents = (analytics, match, isTemplate) => {
  const logged = (analytics?.commentary || [])
    .filter(c => c.type === 'goal' && (c.team === match.teamA || c.team === match.teamB))
    .map(c => ({ min: Number(c.min), team: c.team === match.teamA ? 'A' : 'B', player: c.player }));
  const loggedA = logged.filter(g => g.team === 'A').length;
  const isComplete = loggedA === Number(match.scoreA) && logged.length - loggedA === Number(match.scoreB);
  if (!isTemplate && isComplete) return { goals: logged, isEstimated: false };

  const fromLineup = (lineup, teamName, team) => (lineup || []).flatMap(p =>
    getGoalMinutesArray(p.goals || 0, teamName, p.name).map(min => ({ min, team, player: p.name }))
  );
  return {
    goals: [
      ...fromLineup(analytics?.lineupA, match.teamA, 'A'),
      ...fromLineup(analytics?.lineupB, match.teamB, 'B')
    ],
    isEstimated: true
  };
};

// Monotone cubic interpolation (Fritsch–Carlson): smooth, but never overshoots the data
const getMonotoneSlopes = (pts) => {
  const d = pts.slice(1).map((p, i) => (p.v - pts[i].v) / (p.min - pts[i].min));
  return pts.map((_, i) => {
    if (i === 0) return d[0];
    if (i === pts.length - 1) return d[d.length - 1];
    if (d[i - 1] * d[i] <= 0) return 0;
    const h0 = pts[i].min - pts[i - 1].min;
    const h1 = pts[i + 1].min - pts[i].min;
    return (3 * (h0 + h1)) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]);
  });
};

const buildMomentumModel = (analytics, match) => {
  const byMinute = new Map();
  (analytics?.momentum || []).forEach(s => {
    const min = Number(s.min);
    if (Number.isFinite(min) && min >= 0) {
      byMinute.set(min, { min, a: Number(s.valA) || 0, b: Number(s.valB) || 0 });
    }
  });
  const samples = Array.from(byMinute.values()).sort((p, q) => p.min - q.min);
  if (samples.length < 2) return null;

  const isTemplate = samples.map(s => s.min).join(',') === TEMPLATE_MOMENTUM_MINUTES;
  const { goals, isEstimated } = getGoalEvents(analytics, match, isTemplate);
  const whistles = (analytics?.commentary || []).filter(c => c.type === 'whistle').map(c => Number(c.min) || 0);
  const last = samples[samples.length - 1];
  const fullTime = Math.max(last.min, ...whistles, ...goals.map(g => g.min));

  if (samples[0].min > 0) samples.unshift({ min: 0, a: 50, b: 50 });
  if (last.min < fullTime) samples.push({ ...last, min: fullTime });

  const pts = samples.map(s => ({ min: s.min, v: s.a - s.b }));
  const slopes = getMonotoneSlopes(pts);

  // Pressure share: area under each team's pressure over the whole match
  let areaA = 0;
  let areaB = 0;
  for (let i = 1; i < samples.length; i++) {
    const dt = samples[i].min - samples[i - 1].min;
    areaA += ((samples[i].a + samples[i - 1].a) / 2) * dt;
    areaB += ((samples[i].b + samples[i - 1].b) / 2) * dt;
  }
  const shareA = areaA + areaB > 0 ? Math.round((areaA / (areaA + areaB)) * 100) : 50;

  // Samples the same cubic the chart draws, so the tooltip always agrees with the line
  const at = (minute) => {
    const next = samples.findIndex(s => s.min >= minute);
    if (next <= 0) return samples[0];
    const p = samples[next - 1];
    const q = samples[next];
    const dt = q.min - p.min;
    const r = (minute - p.min) / dt;
    const u = 1 - r;
    const v0 = pts[next - 1].v;
    const v1 = pts[next].v;
    const c0 = v0 + (slopes[next - 1] * dt) / 3;
    const c1 = v1 - (slopes[next] * dt) / 3;
    const v = u ** 3 * v0 + 3 * u * u * r * c0 + 3 * u * r * r * c1 + r ** 3 * v1;
    const total = (p.a + p.b) * u + (q.a + q.b) * r;
    const a = Math.max(0, Math.min(total, (total + v) / 2));
    return { min: minute, a, b: total - a };
  };

  const pinMap = new Map();
  goals.forEach(g => {
    const key = `${g.team}-${g.min}`;
    if (!pinMap.has(key)) pinMap.set(key, { key, min: g.min, team: g.team, players: [] });
    pinMap.get(key).players.push(g.player || 'Qol');
  });
  const pins = Array.from(pinMap.values()).sort((p, q) => p.min - q.min);

  return { pts, slopes, fullTime, shareA, shareB: 100 - shareA, at, pins, isEstimated: isTemplate || isEstimated };
};

const hexToRgb = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const mixWithWhite = (hex, w) =>
  `#${hexToRgb(hex).map(c => Math.round(c + (255 - c) * w).toString(16).padStart(2, '0')).join('')}`;
const getLuminance = (hex) => {
  const [r, g, b] = hexToRgb(hex).map(c => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
// Lift dark team colors until they reach 3:1 against the near-black chart surface
const liftForDark = (hex, start = 0) => {
  let w = start;
  while (w < 0.8 && (getLuminance(mixWithWhite(hex, w)) + 0.05) / 0.055 < 3.2) w += 0.1;
  return mixWithWhite(hex, w);
};
// Team colors are hashed from the class name, so two teams can share (nearly) the same hue
const getChartColors = (colorA, colorB) => {
  const a = hexToRgb(colorA);
  const b = hexToRgb(colorB);
  const isClose = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 100;
  return [liftForDark(colorA), liftForDark(colorB, isClose ? 0.55 : 0)];
};

const MOMENTUM_GEO = { height: 270, left: 14, right: 18, top: 46, mid: 126, bottom: 206, tickY: 262 };

function MomentumChart({ match, analytics, colorA, colorB }) {
  const wrapRef = useRef(null);
  const uid = useId().replace(/:/g, '');
  const [width, setWidth] = useState(640);
  const [activeMin, setActiveMin] = useState(null);
  const model = useMemo(() => buildMomentumModel(analytics, match), [analytics, match]);
  const hasModel = Boolean(model);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => { if (el.clientWidth > 0) setWidth(el.clientWidth); };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hasModel]);

  if (!model) {
    return html`
      <div className="border border-white/12 rounded-2xl p-8 text-center text-xs text-slate-400">
        Bu oyun üçün momentum məlumatı yoxdur.
      </div>
    `;
  }

  const { pts, slopes, fullTime, shareA, shareB, pins } = model;
  const [inkA, inkB] = getChartColors(colorA, colorB);
  const geo = MOMENTUM_GEO;
  const plotW = Math.max(60, width - geo.left - geo.right);
  const peak = Math.max(60, ...pts.map(p => Math.abs(p.v)));
  const x = (min) => geo.left + (min / fullTime) * plotW;
  const y = (v) => geo.mid - (v / peak) * (geo.mid - geo.top);
  const point = (min, v) => `${x(min).toFixed(1)},${y(v).toFixed(1)}`;

  const linePath = pts.slice(1).reduce((path, p, i) => {
    const prev = pts[i];
    const h = (p.min - prev.min) / 3;
    return `${path} C${point(prev.min + h, prev.v + slopes[i] * h)} ${point(p.min - h, p.v - slopes[i + 1] * h)} ${point(p.min, p.v)}`;
  }, `M${point(pts[0].min, pts[0].v)}`);
  const areaPath = `${linePath} L${point(fullTime, 0)} L${point(0, 0)} Z`;

  const ticks = [0, 10, 20, 30].filter(m => m === 0 || x(fullTime) - x(m) > 18);

  // Neighbouring pins of the same team step onto a second lane instead of overlapping
  const lastPin = { A: null, B: null };
  const placedPins = pins.map(pin => {
    const prev = lastPin[pin.team];
    const lane = prev && prev.lane === 0 && x(pin.min) - prev.cx < 20 ? 1 : 0;
    const placed = { ...pin, lane, cx: x(pin.min), cy: pin.team === 'A' ? 32 - lane * 19 : 220 + lane * 19 };
    lastPin[pin.team] = placed;
    return placed;
  });

  const readMinute = (minute) => {
    const s = model.at(minute);
    const total = s.a + s.b;
    const pctA = total > 0 ? Math.round((s.a / total) * 100) : 50;
    const isEven = Math.abs(pctA - 50) < 3;
    return {
      isUpperHalf: s.a >= s.b,
      pctA,
      leader: isEven ? 'Bərabər oyun' : `${pctA > 50 ? match.teamA : match.teamB} üstündür`,
      ink: isEven ? '#94a3b8' : pctA > 50 ? inkA : inkB,
      goals: pins.filter(p => p.min === minute)
    };
  };

  const active = activeMin === null ? null : readMinute(activeMin);
  const current = active || readMinute(0);
  const formatMinute = (m) => (m === fullTime ? `FT (${m}')` : `${m}'`);
  const valueText = [
    `${formatMinute(activeMin ?? 0)}: ${current.leader}`,
    `${match.teamA} ${current.pctA}%`,
    `${match.teamB} ${100 - current.pctA}%`,
    ...current.goals.map(g => `qol: ${g.players.join(', ')}`)
  ].join(', ');

  const selectMinute = (m) => setActiveMin(Math.max(0, Math.min(fullTime, m)));
  const handlePointer = (e) => {
    const rect = wrapRef.current.getBoundingClientRect();
    selectMinute(Math.round(((e.clientX - rect.left - geo.left) / plotW) * fullTime));
  };
  const handleKeys = (e) => {
    const now = activeMin ?? 0;
    const target = {
      ArrowRight: now + 1,
      ArrowUp: now + 1,
      ArrowLeft: now - 1,
      ArrowDown: now - 1,
      PageUp: now + 5,
      PageDown: now - 5,
      Home: 0,
      End: fullTime
    }[e.key];
    if (target === undefined) return;
    e.preventDefault();
    selectMinute(target);
  };

  return html`
    <div className="bg-[#0b0713] border border-white/12 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
            <i className="fas fa-chart-line text-emerald-400" aria-hidden="true"></i> Matç Momentumu
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            ${fullTime} dəqiqə ərzində hücum təzyiqi${model.isEstimated ? ' • təxmini model' : ''}
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-bold text-slate-200">
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style=${{ background: inkA }}></span>${match.teamA}</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style=${{ background: inkB }}></span>${match.teamB}</span>
        </div>
      </div>

      <!-- Pressure share summary -->
      <div>
        <div className="flex items-baseline justify-between gap-2 mb-1.5 text-slate-100">
          <span className="text-base font-black tabular-nums">${shareA}%</span>
          <span className="text-[11px] font-bold text-slate-400">Təzyiq payı</span>
          <span className="text-base font-black tabular-nums">${shareB}%</span>
        </div>
        <div
          className="flex gap-[2px] h-2 rounded-full overflow-hidden"
          role="img"
          aria-label=${`Təzyiq payı: ${match.teamA} ${shareA}%, ${match.teamB} ${shareB}%`}
        >
          <div style=${{ width: `${shareA}%`, background: inkA }}></div>
          <div className="flex-1" style=${{ background: inkB }}></div>
        </div>
      </div>

      <!-- Momentum wave: team A above the midline, team B below -->
      <div
        ref=${wrapRef}
        role="slider"
        tabIndex=${0}
        aria-label="Matç momentumu, dəqiqə seçimi"
        aria-valuemin=${0}
        aria-valuemax=${fullTime}
        aria-valuenow=${activeMin ?? 0}
        aria-valuetext=${valueText}
        className="relative w-full select-none cursor-crosshair rounded-lg"
        style=${{ height: `${geo.height}px`, touchAction: 'pan-y' }}
        onPointerMove=${handlePointer}
        onPointerDown=${handlePointer}
        onPointerLeave=${(e) => { if (e.pointerType === 'mouse') setActiveMin(null); }}
        onFocus=${() => setActiveMin(m => m ?? 0)}
        onBlur=${() => setActiveMin(null)}
        onKeyDown=${handleKeys}
      >
        <svg width=${width} height=${geo.height} className="absolute inset-0 block" aria-hidden="true">
          <defs>
            <linearGradient id=${`${uid}-fillA`} gradientUnits="userSpaceOnUse" x1="0" y1=${geo.top} x2="0" y2=${geo.mid}>
              <stop offset="0%" stopColor=${inkA} stopOpacity="0.8" />
              <stop offset="100%" stopColor=${inkA} stopOpacity="0.2" />
            </linearGradient>
            <linearGradient id=${`${uid}-fillB`} gradientUnits="userSpaceOnUse" x1="0" y1=${geo.mid} x2="0" y2=${geo.bottom}>
              <stop offset="0%" stopColor=${inkB} stopOpacity="0.2" />
              <stop offset="100%" stopColor=${inkB} stopOpacity="0.8" />
            </linearGradient>
            <clipPath id=${`${uid}-clipA`}>
              <rect x="0" y="0" width=${width} height=${geo.mid} />
            </clipPath>
            <clipPath id=${`${uid}-clipB`}>
              <rect x="0" y=${geo.mid} width=${width} height=${geo.height - geo.mid} />
            </clipPath>
          </defs>

          ${[...ticks, fullTime].map(m => html`
            <g key=${`tick-${m}`}>
              <line x1=${x(m)} x2=${x(m)} y1=${geo.top} y2=${geo.bottom} stroke="#ffffff" strokeOpacity="0.07" />
              <text x=${x(m)} y=${geo.tickY} textAnchor="middle" fontSize="11" fontWeight="600" fill="#94a3b8">
                ${m === fullTime ? 'FT' : `${m}'`}
              </text>
            </g>
          `)}

          <g clipPath=${`url(#${uid}-clipA)`}>
            <path d=${areaPath} fill=${`url(#${uid}-fillA)`} />
            <path d=${linePath} fill="none" stroke=${inkA} strokeWidth="2" strokeLinejoin="round" />
          </g>
          <g clipPath=${`url(#${uid}-clipB)`}>
            <path d=${areaPath} fill=${`url(#${uid}-fillB)`} />
            <path d=${linePath} fill="none" stroke=${inkB} strokeWidth="2" strokeLinejoin="round" />
          </g>

          <line x1=${geo.left} x2=${x(fullTime)} y1=${geo.mid} y2=${geo.mid} stroke="#ffffff" strokeOpacity="0.4" />

          ${placedPins.map(pin => html`
            <g key=${pin.key}>
              <line x1=${pin.cx} x2=${pin.cx} y1=${pin.cy} y2=${geo.mid} stroke="#ffffff" strokeOpacity="0.45" />
              <circle cx=${pin.cx} cy=${pin.cy} r="8" fill="#ffffff" stroke=${pin.team === 'A' ? inkA : inkB} strokeWidth="2.5" />
              ${pin.players.length > 1 ? html`
                <text x=${pin.cx} y=${pin.cy + 3.5} textAnchor="middle" fontSize="10" fontWeight="800" fill="#111418">${pin.players.length}</text>
              ` : html`
                <path d="M0,-3.6 L3.4,-1.1 L2.1,2.9 L-2.1,2.9 L-3.4,-1.1 Z" transform=${`translate(${pin.cx} ${pin.cy})`} fill="#111418" />
              `}
            </g>
          `)}

          ${active ? html`
            <g>
              <line x1=${x(activeMin)} x2=${x(activeMin)} y1=${geo.top} y2=${geo.bottom} stroke="#ffffff" strokeOpacity="0.7" strokeDasharray="3 3" />
              <circle cx=${x(activeMin)} cy=${geo.mid} r="4" fill=${active.ink} stroke="#0b0713" strokeWidth="2" />
            </g>
          ` : null}
        </svg>

        <!-- Tooltip sits on the quieter half so the wave being read stays visible -->
        ${active ? html`
          <div
            className="absolute z-10 w-44 px-2.5 py-2 rounded-lg bg-[#1F242C] border border-white/20 shadow-xl pointer-events-none text-[11px] text-slate-200"
            style=${{
              left: `${Math.max(88, Math.min(width - 88, x(activeMin)))}px`,
              top: `${active.isUpperHalf ? geo.mid + 12 : geo.top - 6}px`,
              transform: 'translateX(-50%)'
            }}
          >
            <div className="flex items-center gap-1.5 font-bold text-white">
              <span className="tabular-nums shrink-0">${formatMinute(activeMin)}</span>
              <span className="w-2 h-2 rounded-full shrink-0" style=${{ background: active.ink }}></span>
              <span className="truncate">${active.leader}</span>
            </div>
            <div className="flex justify-between gap-2 mt-1 tabular-nums">
              <span className="truncate">${match.teamA} ${active.pctA}%</span>
              <span className="truncate">${match.teamB} ${100 - active.pctA}%</span>
            </div>
            ${active.goals.map(g => html`
              <div key=${g.key} className="mt-1 flex items-center gap-1.5 text-white">
                <i className="fas fa-futbol text-[10px]" aria-hidden="true"></i>
                <span className="truncate">${g.players.join(', ')}</span>
              </div>
            `)}
          </div>
        ` : null}
      </div>
    </div>
  `;
}

const OUTCOME_BADGES = {
  goal: { text: 'Qol', icon: 'fa-futbol', bg: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40' },
  saved: { text: 'Seyv', icon: 'fa-mitten', bg: 'bg-sky-500/15 text-sky-300 border border-sky-500/40' },
  blocked: { text: 'Blok', icon: 'fa-shield-halved', bg: 'bg-slate-500/20 text-slate-200 border border-slate-500/50' },
  missed: { text: 'Kənar', icon: 'fa-xmark', bg: 'bg-rose-500/15 text-rose-300 border border-rose-500/40' }
};

const getOutcomeBadge = (outcome) => OUTCOME_BADGES[outcome] || OUTCOME_BADGES.missed;

/**
 * Fixed modal by default. With `embedded`, renders as an in-page sticky panel sized by
 * `panelStyle`: no backdrop, scroll lock or focus trap.
 */
export default function MatchAnalyticsModal({ match, isOpen = true, onClose, allPlayers = [], lang = 'az', embedded = false, panelStyle }) {
  const [dataVersion, setDataVersion] = useState(0);

  useEffect(() => {
    if (isOpen) {
      loadAnalyticsData().then(() => setDataVersion(v => v + 1));
    }
  }, [isOpen, match]);

  const analytics = useMemo(() => (match ? getMatchAnalytics(match, allPlayers) : null), [match, allPlayers, dataVersion]);
  const [activeTab, setActiveTabState] = useState('lineup');
  
  const handleTabChange = (tabId) => {
    if (tabId === 'video' && activeTab !== 'video') {
      triggerStinger();
    }
    if (!document.startViewTransition) {
      setActiveTabState(tabId);
      return;
    }
    document.startViewTransition(() => setActiveTabState(tabId));
  }; // 'lineup' | 'momentum' | 'commentary' | 'stats' | 'shotmap' | 'heatmap' | 'video' | 'info'
  const [selectedShotIndex, setSelectedShotIndex] = useState(0);
  const [shotFilter, setShotFilter] = useState('all');
  const [heatmapFilter, setHeatmapFilter] = useState('all');
  const [selectedHeatmapPlayer, setSelectedHeatmapPlayer] = useState('');
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [showSubstitutions, setShowSubstitutions] = useState(true);
  const [showAvgPositions, setShowAvgPositions] = useState(true);
  const [commentaryFilter, setCommentaryFilter] = useState('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [stingerActive, setStingerActive] = useState(false);
  const [showBroadcastIntro, setShowBroadcastIntro] = useState(false);

  const dialogRef = useRef(null);
  const scrollRef = useRef(null);
  const hasHistoryEntryRef = useRef(false);
  const ownsHistoryEntryRef = useRef(false); // false when opened from a direct #match/ link
  const selectedPlayerRef = useRef(null);
  selectedPlayerRef.current = selectedPlayer;
  const stingerTimersRef = useRef([]);

  const clearStingerTimers = () => {
    stingerTimersRef.current.forEach(id => clearTimeout(id));
    stingerTimersRef.current = [];
  };

  const triggerStinger = () => {
    clearStingerTimers();
    setStingerActive(false);
    stingerTimersRef.current = [
      setTimeout(() => setStingerActive(true), 20),
      setTimeout(() => setStingerActive(false), 1150)
    ];
  };

  useEffect(() => clearStingerTimers, []);

  // The embedded panel stays mounted while the user steps through matches
  useEffect(() => {
    setSelectedShotIndex(0);
    setSelectedHeatmapPlayer(analytics?.lineupA?.[0]?.name || analytics?.lineupB?.[0]?.name || '');
    setSelectedPlayer(null);
    setDrawerOpen(false);
    setIsFavorite(false);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [match?.id]);

  // Runs again when the real lineups replace the generated ones; a still valid choice is kept
  useEffect(() => {
    const names = [...(analytics?.lineupA || []), ...(analytics?.lineupB || [])].map(p => p.name);
    setSelectedHeatmapPlayer(name => (names.includes(name) ? name : names[0] || ''));
  }, [analytics]);

  const allShots = analytics?.shots || [];
  const goalCount = allShots.filter(s => s.outcome === 'goal').length;
  const saveCount = allShots.filter(s => s.outcome === 'saved').length;
  const shotsACount = match ? allShots.filter(s => s.team === match.teamA).length : 0;
  const shotsBCount = match ? allShots.filter(s => s.team === match.teamB).length : 0;
  const filteredShots = useMemo(() => {
    if (!match) return [];
    if (shotFilter === 'goal') return allShots.filter(s => s.outcome === 'goal');
    if (shotFilter === 'saved') return allShots.filter(s => s.outcome === 'saved');
    if (shotFilter === 'teamA') return allShots.filter(s => s.team === match.teamA);
    if (shotFilter === 'teamB') return allShots.filter(s => s.team === match.teamB);
    return allShots;
  }, [allShots, shotFilter, match]);
  const safeShotIndex = filteredShots.length ? Math.min(selectedShotIndex, filteredShots.length - 1) : 0;
  const currentShot = filteredShots[safeShotIndex];

  const stepShot = (delta) => {
    const total = filteredShots.length;
    if (!total) return;
    setSelectedShotIndex(i => (Math.min(i, total - 1) + delta + total) % total);
  };
  const handlePrevShot = () => stepShot(-1);
  const handleNextShot = () => stepShot(1);

  // Every close control goes through here: step back over our own history entry (popstate then
  // calls onClose) so no duplicate entry is left behind for the browser's Back button
  const handleBack = () => {
    if (ownsHistoryEntryRef.current && window.location.hash.startsWith('#match/')) {
      ownsHistoryEntryRef.current = false;
      window.history.back();
    } else {
      onClose();
    }
  };

  useEffect(() => {
    if (!isOpen || !match) {
      hasHistoryEntryRef.current = false;
      ownsHistoryEntryRef.current = false;
      return;
    }

    const matchHash = `#match/${match.id || 'current'}`;
    if (window.location.hash !== matchHash) {
      // One history entry per open: switching match (or layout) reuses it
      const method = hasHistoryEntryRef.current ? 'replaceState' : 'pushState';
      if (method === 'pushState') ownsHistoryEntryRef.current = true;
      window.history[method]({ matchView: ownsHistoryEntryRef.current, matchId: match.id }, '', matchHash);
    } else if (!hasHistoryEntryRef.current) {
      // Page reload keeps the state of an entry we pushed earlier
      ownsHistoryEntryRef.current = Boolean(window.history.state?.matchView);
    }
    hasHistoryEntryRef.current = true;

    const handlePopState = () => onClose();
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (embedded) {
        // The page around the panel stays usable, so Escape goes to whatever is on top first
        if (selectedPlayerRef.current) {
          setSelectedPlayer(null);
          return;
        }
        if (e.target.closest?.('input, select, textarea') || document.querySelector('[aria-modal="true"]')) return;
      }
      handleBack();
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);
    if (!embedded) document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
      if (!embedded) document.body.style.overflow = '';
      if (window.location.hash.startsWith('#match/')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    };
  }, [isOpen, match?.id, embedded]);

  // Dialog focus: move in on open, trap Tab while open, restore on close
  const isDialogVisible = Boolean(isOpen && match && !embedded);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isDialogVisible || !dialog) return;

    const previouslyFocused = document.activeElement;
    dialog.focus({ preventScroll: true });

    const handleTabKey = (e) => {
      if (e.key !== 'Tab') return;
      const focusable = Array.from(dialog.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])'
      )).filter(el => el.getClientRects().length > 0);
      if (!focusable.length) {
        e.preventDefault();
        dialog.focus({ preventScroll: true });
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      const isOutside = !dialog.contains(active);
      if (e.shiftKey && (active === first || active === dialog || isOutside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || isOutside)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleTabKey);
    return () => {
      document.removeEventListener('keydown', handleTabKey);
      if (previouslyFocused?.isConnected) previouslyFocused.focus?.({ preventScroll: true });
    };
  }, [isDialogVisible]);

  if (!isOpen || !match) return null;

  const stats = analytics?.stats || {};
  const commentaryList = analytics?.commentary || [];
  const teamRatings = analytics?.teamRatings || { teamA: 8.0, teamB: 7.2 };

  const filteredCommentary = commentaryFilter === 'key' 
    ? commentaryList.filter(c => c.isKey) 
    : commentaryList;

  const mvpPlayer = analytics?.lineupA?.find(p => p.isMvp) || analytics?.lineupB?.find(p => p.isMvp) || analytics?.lineupA?.[4] || analytics?.lineupA?.[0];
  const paletteA = getClassPalette(match.teamA);
  const paletteB = getClassPalette(match.teamB);
  const colorA = paletteA?.accent || '#1F242C';
  const colorB = paletteB?.accent || '#0057B8';
  const scorersA = (analytics?.lineupA || []).filter(p => p.goals > 0);
  const scorersB = (analytics?.lineupB || []).filter(p => p.goals > 0);
  const hasScorers = scorersA.length > 0 || scorersB.length > 0;
  const matchHashtag = `#${String(match.teamA || 'HOME').replace(/\s+/g, '')}v${String(match.teamB || 'AWAY').replace(/\s+/g, '')}`;

  const playerModal = selectedPlayer ? html`
    <${MatchPlayerProfileModal}
      player=${selectedPlayer}
      match=${match}
      onClose=${() => setSelectedPlayer(null)}
    />
  ` : null;
  // Breakpoints follow the viewport, but the embedded panel is narrower: show icons only
  const labelSm = embedded ? 'hidden' : 'hidden sm:inline';
  const labelMd = embedded ? 'hidden' : 'hidden md:inline';

  return html`
    <${React.Fragment}>
    <div
      ref=${dialogRef}
      tabIndex=${-1}
      style=${embedded ? { outline: 'none', ...panelStyle } : { outline: 'none' }}
      role=${embedded ? 'region' : 'dialog'}
      aria-modal=${embedded ? undefined : 'true'}
      aria-label=${`Matç mərkəzi: ${match.teamA} – ${match.teamB}`}
      className=${embedded
        ? 'sticky w-full h-full rounded-[12px] overflow-hidden animate-fadeIn'
        : 'fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex flex-col justify-end sm:justify-center p-0 sm:p-4 overflow-hidden animate-fadeIn'}
    >

        <!--  FULL-SCREEN REPLAY STINGER WIPE (outside the scroll container so it always covers the viewport)  -->
        ${stingerActive ? html`
          <div className="pl-stinger-fullscreen" style=${embedded ? { position: 'absolute' } : undefined} aria-hidden="true">
            <div className="pl-stinger-blade pl-blade-volt"></div>
            <div className="pl-stinger-blade pl-blade-cyan"></div>
            <div className="pl-stinger-blade pl-blade-plate"></div>
            <div className="pl-stinger-center-asset">
              <img
                src="assets/tdv-logo.png"
                alt="TDV BTL"
                className="w-28 h-28 sm:w-36 sm:h-36 rounded-full bg-white p-1.5 object-contain shadow-xl"
              />
              <div className="mt-3 font-broadcast text-xl sm:text-3xl tracking-[0.22em] text-white uppercase text-center">
                TDV BTL BROADCAST
              </div>
            </div>
          </div>
        ` : null}

      <!--  MAIN CONTAINER (TDV PREMIER LEAGUE BROADCAST MATCH CENTER)  -->
      <div
        ref=${scrollRef}
        className=${`w-full bg-[#12041a] text-slate-100 overflow-y-auto no-scrollbar relative ${embedded
          ? 'h-full rounded-[12px] border border-white/15'
          : 'max-w-6xl mx-auto h-[100dvh] sm:h-[94vh] rounded-none sm:rounded-2xl border-0 sm:border sm:border-white/15 shadow-2xl'}`}
      >

        <!--  PREMIER LEAGUE × TDV TOP BROADCAST HEADER (COMPACT, SCROLLS AWAY CLEANLY)  -->
        <header className="bg-gradient-to-b from-[#24002b] via-[#111418] to-[#12041a] border-b border-white/15 px-3 sm:px-5 pt-2.5 pb-2 relative">
          
          <div className="flex items-center justify-between gap-2 mb-2 text-xs font-bold text-slate-300">
            <div className="flex items-center gap-2 min-w-0">
              <button
                onClick=${handleBack}
                aria-label="Geri"
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <i className="fas fa-arrow-left text-xs"></i>
                <span className=${labelSm}>Geri</span>
              </button>
              <div className="flex items-center gap-2 text-slate-300 text-[11px] truncate">
                <span className="text-[#22C55E] font-broadcast uppercase tracking-wider flex items-center gap-1.5 shrink-0">
                  <img src="assets/tdv-logo.png" alt="TDV" className="w-4 h-4 rounded-full bg-white object-contain" />
                  TDV BTL LIQA
                </span>
                <span className="text-white/30">•</span>
                <span className="truncate">${match.divisionLabel || '5v5 Minifutbol'}</span>
                <span className="hidden md:inline text-white/30">•</span>
                <span className="hidden md:inline text-cyan-300 font-semibold">${analytics?.stadium || 'TDV Arena'}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick=${() => setShowBroadcastIntro(!showBroadcastIntro)}
                title="Matchday Broadcast Intro"
                className=${`px-2.5 py-1.5 rounded-lg font-broadcast text-[11px] uppercase tracking-wider transition flex items-center gap-1.5 border cursor-pointer ${
                  showBroadcastIntro
                    ? 'bg-[#00FFFF]/20 border-[#00FFFF] text-[#00FFFF]'
                    : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/15'
                }`}
              >
                <i className="fas fa-tv text-[11px]"></i>
                <span className=${labelMd}>Intro</span>
              </button>

              <button
                onClick=${triggerStinger}
                title="Replay Stinger Keçidi"
                className="px-2.5 py-1.5 rounded-lg bg-[#1F242C] hover:bg-[#750a41] border border-[#22C55E]/60 text-[#22C55E] font-broadcast text-[11px] uppercase tracking-wider transition flex items-center gap-1.5 cursor-pointer"
              >
                <i className="fas fa-bolt text-[11px]"></i>
                <span className=${labelSm}>Replay</span>
              </button>

              <a
                href=${YOUTUBE_CONFIG.channelUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="TDV TV"
                className="px-2.5 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/35 border border-red-500/40 text-red-400 font-bold text-xs transition flex items-center gap-1.5"
              >
                <i className="fab fa-youtube text-red-500 text-sm"></i>
                <span className=${labelSm}>TDV TV</span>
              </a>

              <button
                onClick=${() => setIsFavorite(!isFavorite)}
                aria-label=${isFavorite ? 'Seçilmişlərdən çıxar' : 'Seçilmişlərə əlavə et'}
                aria-pressed=${isFavorite}
                className=${`p-2 sm:px-2.5 sm:py-1.5 rounded-lg font-bold text-xs transition flex items-center gap-1.5 border cursor-pointer ${
                  isFavorite 
                    ? 'bg-amber-400/20 border-amber-400/50 text-amber-300' 
                    : 'bg-white/5 border-white/15 text-slate-300 hover:text-white'
                }`}
              >
                <i className=${`fa-star ${isFavorite ? 'fa-solid text-amber-400' : 'fa-regular'}`}></i>
              </button>

              <button
                onClick=${handleBack}
                aria-label="Matç analitikasını bağla"
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition cursor-pointer"
              >
                <i className="fas fa-times text-sm"></i>
              </button>
            </div>
          </div>

          <!--  SUNPIETRO PL MATCHDAY INTRO SPLASH (TOGGLEABLE)  -->
          ${showBroadcastIntro ? html`
            <div className="pl-intro-stage mb-3">
              <div className="pl-intro-cyan-slab left"></div>
              <div className="pl-intro-cyan-slab right"></div>
              <div className="relative z-10 flex flex-col gap-1.5">
                <div className="inline-flex items-center gap-2 bg-[#181C22]/90 text-[#00FFFF] text-[10px] font-broadcast uppercase tracking-widest px-3 py-1 self-start border-l-2 border-[#22C55E]">
                  <span>LIVE FROM ${analytics?.stadium || 'TDV BTL ARENA'}</span>
                  <span>•</span>
                  <span>${match.date || 'TDV BTL CUP'}</span>
                </div>
                <div className="pl-intro-team-plate">
                  <div className="pl-intro-team-name" style=${{ borderLeft: `6px solid ${colorA}` }}>${match.teamA}</div>
                  <div className="bg-white px-2.5 flex items-center justify-center">
                    <${ClassCrest} name=${match.teamA} size="md" />
                  </div>
                </div>
                <div className="pl-intro-team-plate away">
                  <div className="pl-intro-team-name" style=${{ borderLeft: `6px solid ${colorB}` }}>${match.teamB}</div>
                  <div className="bg-white px-2.5 flex items-center justify-center">
                    <${ClassCrest} name=${match.teamB} size="md" />
                  </div>
                </div>
                <div className="pl-intro-hashtag">${matchHashtag}</div>
              </div>
              <div className="relative z-10 hidden sm:flex flex-col items-center gap-2 pr-4">
                <img src="assets/tdv-logo.png" alt="TDV BTL" className="w-20 h-20 rounded-full bg-white p-1.5 shadow-lg object-contain" />
                <span className="font-broadcast text-xs tracking-[0.2em] text-[#22C55E] uppercase">TDV BTL LEAGUE</span>
              </div>
            </div>
          ` : null}

          <!--  OFFICIAL PL LOWER-THIRD SCOREBOARD PLATE  -->
          <div className="pl-lower-third">
            <div className="pl-lt-status-pill">
              <span className="w-1.5 h-1.5 rounded-full bg-[#111418]"></span>
              <span>BİTDİ • FT ${match.stage ? `• ${match.stage}` : ''}</span>
            </div>

            <div className="pl-lt-main-plate" style=${{ minHeight: '54px', padding: '6px 18px' }}>
              <div className="pl-lt-edge-bar left" style=${{ background: colorA }}></div>
              <div className="pl-lt-edge-bar right" style=${{ background: colorB }}></div>

              <!-- Home Team -->
              <div className="flex items-center gap-2.5 flex-1 justify-end min-w-0">
                <span className="font-broadcast text-base sm:text-xl text-white text-right uppercase truncate">${match.teamA}</span>
              </div>

              <!-- Center Black Score Hub with TDV Crest -->
              <div className="pl-lt-center-hub" style=${{ padding: '4px 16px' }}>
                <span className="pl-lt-score-num" style=${{ fontSize: '26px' }}>${match.scoreA}</span>
                <img
                  src="assets/tdv-logo.png"
                  alt="TDV"
                  className="w-6 h-6 rounded-full bg-white/95 p-0.5 object-contain shrink-0"
                />
                <span className="pl-lt-score-num" style=${{ fontSize: '26px' }}>${match.scoreB}</span>
              </div>

              <!-- Away Team -->
              <div className="flex items-center gap-2.5 flex-1 justify-start min-w-0">
                <span className="font-broadcast text-base sm:text-xl text-white text-left uppercase truncate">${match.teamB}</span>
              </div>
            </div>

            <!--  SLIDING GOALSCORERS DRAWER  -->
            ${hasScorers ? html`
              <div className=${`pl-lt-goal-drawer ${drawerOpen ? 'open' : ''}`}>
                <div className="flex justify-between gap-4 text-[11px] sm:text-xs font-broadcast-reg">
                  <div className="flex-1 text-right space-y-1">
                    ${scorersA.map(p => html`
                      <div key=${p.id} className="flex items-center justify-end gap-1.5">
                        <span className="text-slate-400 text-[10px] font-mono">
                          ${p.goals > 1 ? `${p.goals}× ` : ''}${generateGoalMinutes(p.goals, match.teamA, p.name)}
                        </span>
                        <span className="font-bold text-white">${p.name}</span>
                        <i className="fas fa-futbol text-[#22C55E] text-[10px]"></i>
                      </div>
                    `)}
                  </div>
                  <div className="w-px bg-white/15 shrink-0"></div>
                  <div className="flex-1 text-left space-y-1">
                    ${scorersB.map(p => html`
                      <div key=${p.id} className="flex items-center justify-start gap-1.5">
                        <i className="fas fa-futbol text-[#22C55E] text-[10px]"></i>
                        <span className="font-bold text-white">${p.name}</span>
                        <span className="text-slate-400 text-[10px] font-mono">
                          ${p.goals > 1 ? `${p.goals}× ` : ''}${generateGoalMinutes(p.goals, match.teamB, p.name)}
                        </span>
                      </div>
                    `)}
                  </div>
                </div>
              </div>
              <button
                onClick=${() => setDrawerOpen(!drawerOpen)}
                className="mt-1 px-3 py-0.5 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-[10px] font-broadcast uppercase tracking-widest text-slate-300 hover:text-[#22C55E] transition flex items-center gap-1.5 cursor-pointer"
              >
                <span>${drawerOpen ? 'Qolçuları Gizlət' : 'Qolçular Siyahısı'}</span>
                <i className=${`fas fa-chevron-${drawerOpen ? 'up' : 'down'} text-[9px]`}></i>
              </button>
            ` : null}
          </div>
        </header>

        <!--  BROADCAST SUB-NAVIGATION TABS (STICKY ON SCROLL)  -->
        <nav className="sticky top-0 z-30 bg-[#111418]/95 backdrop-blur-md border-b border-white/12 px-4 flex items-center gap-1 overflow-x-auto no-scrollbar">
          ${[
            { id: 'lineup', label: 'Tərkiblər', icon: 'fa-users' },
            { id: 'momentum', label: 'Momentum', icon: 'fa-chart-line' },
            { id: 'commentary', label: 'Canlı Şərh', icon: 'fa-list-ul', badge: commentaryList.length },
            { id: 'stats', label: 'Statistika', icon: 'fa-chart-bar' },
            { id: 'shotmap', label: 'Zərbələr (2D & 3D)', icon: 'fa-crosshairs' },
            { id: 'heatmap', label: 'İstilik Xəritəsi', icon: 'fa-fire-flame-curved' },
            { id: 'video', label: 'Video & YouTube', icon: 'fa-play' },
            { id: 'info', label: 'Matç Haqqında', icon: 'fa-info-circle' }
          ].map(tab => html`
            <button
              key=${tab.id}
              onClick=${() => handleTabChange(tab.id)}
              className=${`px-3.5 py-2.5 text-xs font-broadcast uppercase tracking-wider whitespace-nowrap transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
                activeTab === tab.id ? 'border-[#22C55E] text-[#22C55E] bg-white/5' : 'border-transparent text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <i className=${`fas ${tab.icon} text-[11px]`}></i>
              <span>${tab.label}</span>
              ${tab.badge ? html`<span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] font-bold text-slate-200">${tab.badge}</span>` : null}
            </button>
          `)}
        </nav>

        <!--  MAIN CONTENT BODY  -->
        <main className="p-3 sm:p-5 space-y-4">

          <!--  TAB 1: PL BROADCAST LINEUPS & TACTICAL PITCH VIEW  -->
          ${activeTab === 'lineup' && html`
            <div className="space-y-4">
              
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#111418]/90 border border-white/12 px-3.5 py-2 rounded-lg">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="px-2.5 py-1 rounded bg-[#181C22] border border-[#22C55E]/40 text-[#22C55E] text-[11px] font-broadcast uppercase tracking-wider">
                    1-2-1 Romb • 5v5
                  </span>
                  <div className="flex items-center gap-2 text-xs font-broadcast">
                    <span className="inline-flex items-center gap-1.5 text-white">
                      <span className="w-2.5 h-2.5 rounded-sm inline-block" style=${{ background: colorA }}></span>
                      ${match.teamA} <span className="text-[#22C55E]">(${teamRatings.teamA})</span>
                    </span>
                    <span className="text-white/30">vs</span>
                    <span className="inline-flex items-center gap-1.5 text-white">
                      <span className="w-2.5 h-2.5 rounded-sm inline-block" style=${{ background: colorB }}></span>
                      ${match.teamB} <span className="text-cyan-300">(${teamRatings.teamB})</span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs font-bold text-slate-300">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked=${showAvgPositions}
                      onChange=${(e) => setShowAvgPositions(e.target.checked)}
                      className="rounded bg-slate-800 border-slate-700 accent-[#22C55E] focus:ring-0"
                    />
                    <span>Orta Mövqelər</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked=${showSubstitutions}
                      onChange=${(e) => setShowSubstitutions(e.target.checked)}
                      className="rounded bg-slate-800 border-slate-700 accent-[#22C55E] focus:ring-0"
                    />
                    <span>Heyət Siyahısı</span>
                  </label>
                </div>
              </div>

              <!--  TDV BTL • PL 2026 BROADCAST LINEUP STUDIO ENGINE (4 INTERACTIVE SCENES)  -->
              <${PL2026LineupStage}
                match=${match}
                analytics=${analytics}
                colorA=${colorA}
                colorB=${colorB}
                onSelectPlayer=${(p) => setSelectedPlayer(p)}
                showAvgPositions=${showAvgPositions}
              />

              <!--  BROADCAST STARTING LINEUP ROSTER PLATES  -->
              ${showSubstitutions ? html`
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <!-- Home Starting 5 -->
                  <div className="bg-[#111418]/95 border border-white/12 rounded-xl overflow-hidden">
                    <div className="px-4 py-2.5 bg-gradient-to-r from-[#181C22] to-[#111418] border-b border-white/10 flex items-center justify-between" style=${{ borderLeft: `5px solid ${colorA}` }}>
                      <div className="flex items-center gap-2">
                        <${ClassCrest} name=${match.teamA} size="sm" />
                        <span className="font-broadcast text-sm uppercase tracking-wider text-white">${match.teamA} • Əsas Heyət</span>
                      </div>
                      <span className="text-[11px] font-broadcast text-[#22C55E]">AVG ${teamRatings.teamA}</span>
                    </div>
                    <div className="divide-y divide-white/5">
                      ${(analytics?.lineupA || []).map(p => html`
                        <button
                          key=${p.id}
                          onClick=${() => setSelectedPlayer(p)}
                          className="w-full px-4 py-2 flex items-center justify-between hover:bg-white/5 transition text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-6 h-6 rounded font-broadcast text-xs text-white flex items-center justify-center shrink-0" style=${{ background: colorA }}>
                              ${p.number}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">${p.name}</div>
                              <div className="text-[10px] text-slate-400 uppercase tracking-wider">${p.pos || 'Oyunçu'}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            ${p.goals > 0 ? html`<span className="text-[11px] font-bold text-[#22C55E] flex items-center gap-1"><i className="fas fa-futbol text-[10px]"></i>${p.goals}</span>` : null}
                            ${p.assists > 0 ? html`<span className="text-[11px] font-bold text-cyan-300 flex items-center gap-1"><i className="fas fa-shoe-prints text-[10px]"></i>${p.assists}</span>` : null}
                            <span className=${`text-[11px] font-black px-2 py-0.5 rounded ${getSofascoreBadgeStyle(p.rating)}`}>${p.rating}</span>
                          </div>
                        </button>
                      `)}
                      ${(analytics?.benchA || []).map(b => html`
                        <div key=${b.id} className="px-4 py-2 flex items-center justify-between bg-white/[0.02] text-xs">
                          <div className="flex items-center gap-2">
                            <i className="fas fa-arrow-right-arrow-left text-[#22C55E] text-[10px]"></i>
                            <span className="text-slate-400 font-mono text-[10px]">${b.subMin}</span>
                            <span className="text-slate-200 font-semibold">${b.name}</span>
                          </div>
                          <span className=${`text-[10px] font-black px-1.5 py-0.5 rounded ${getSofascoreBadgeStyle(b.rating)}`}>${b.rating}</span>
                        </div>
                      `)}
                    </div>
                  </div>

                  <!-- Away Starting 5 -->
                  <div className="bg-[#111418]/95 border border-white/12 rounded-xl overflow-hidden">
                    <div className="px-4 py-2.5 bg-gradient-to-r from-[#181C22] to-[#111418] border-b border-white/10 flex items-center justify-between" style=${{ borderLeft: `5px solid ${colorB}` }}>
                      <div className="flex items-center gap-2">
                        <${ClassCrest} name=${match.teamB} size="sm" />
                        <span className="font-broadcast text-sm uppercase tracking-wider text-white">${match.teamB} • Əsas Heyət</span>
                      </div>
                      <span className="text-[11px] font-broadcast text-cyan-300">AVG ${teamRatings.teamB}</span>
                    </div>
                    <div className="divide-y divide-white/5">
                      ${(analytics?.lineupB || []).map(p => html`
                        <button
                          key=${p.id}
                          onClick=${() => setSelectedPlayer(p)}
                          className="w-full px-4 py-2 flex items-center justify-between hover:bg-white/5 transition text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-6 h-6 rounded font-broadcast text-xs text-white flex items-center justify-center shrink-0" style=${{ background: colorB }}>
                              ${p.number}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">${p.name}</div>
                              <div className="text-[10px] text-slate-400 uppercase tracking-wider">${p.pos || 'Oyunçu'}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            ${p.goals > 0 ? html`<span className="text-[11px] font-bold text-[#22C55E] flex items-center gap-1"><i className="fas fa-futbol text-[10px]"></i>${p.goals}</span>` : null}
                            ${p.assists > 0 ? html`<span className="text-[11px] font-bold text-cyan-300 flex items-center gap-1"><i className="fas fa-shoe-prints text-[10px]"></i>${p.assists}</span>` : null}
                            <span className=${`text-[11px] font-black px-2 py-0.5 rounded ${getSofascoreBadgeStyle(p.rating)}`}>${p.rating}</span>
                          </div>
                        </button>
                      `)}
                      ${(analytics?.benchB || []).map(b => html`
                        <div key=${b.id} className="px-4 py-2 flex items-center justify-between bg-white/[0.02] text-xs">
                          <div className="flex items-center gap-2">
                            <i className="fas fa-arrow-right-arrow-left text-cyan-400 text-[10px]"></i>
                            <span className="text-slate-400 font-mono text-[10px]">${b.subMin}</span>
                            <span className="text-slate-200 font-semibold">${b.name}</span>
                          </div>
                          <span className=${`text-[10px] font-black px-1.5 py-0.5 rounded ${getSofascoreBadgeStyle(b.rating)}`}>${b.rating}</span>
                        </div>
                      `)}
                    </div>
                  </div>
                </div>
              ` : null}
            </div>
          `}

          <!--  TAB 2: MATCH MOMENTUM GRAPH  -->
          ${activeTab === 'momentum' && html`
            <${MomentumChart}
              key=${match.id || 'momentum'}
              match=${match}
              analytics=${analytics}
              colorA=${colorA}
              colorB=${colorB}
            />
          `}

          <!--  TAB 3: COMMENTARY TIMELINE  -->
          ${activeTab === 'commentary' && html`
            <div className="space-y-4">
              <div className="flex items-center gap-2 bg-transparent border border-slate-800 p-1.5 rounded-xl w-max">
                <button
                  onClick=${() => setCommentaryFilter('all')}
                  className=${`px-4 py-1.5 text-xs font-bold rounded-lg transition ${commentaryFilter === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                  Bütün Hadisələr (${commentaryList.length})
                </button>
                <button
                  onClick=${() => setCommentaryFilter('key')}
                  className=${`px-4 py-1.5 text-xs font-bold rounded-lg transition ${commentaryFilter === 'key' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                  Vacib Anlar
                </button>
              </div>

              <div className="space-y-3">
                ${filteredCommentary.map((c, idx) => html`
                  <div key=${idx} className="bg-transparent/90 border border-slate-800 rounded-2xl p-4 flex items-start gap-4 hover:border-slate-700 transition">
                    <div className="w-10 h-10 rounded-xl bg-slate-800 text-amber-400 font-mono font-black text-sm flex items-center justify-center shrink-0 border border-slate-700">
                      ${c.min}'
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className=${`text-xs font-black px-2 py-0.5 rounded ${c.team === match.teamA ? 'bg-red-900/40 text-red-400 border border-red-800' : 'bg-sky-900/40 text-sky-400 border border-sky-800'}`}>
                          ${c.team}
                        </span>
                        ${c.player ? html`<span className="text-xs font-bold text-white">${c.player}</span>` : null}
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed font-medium">${c.desc}</p>
                    </div>
                  </div>
                `)}
              </div>
            </div>
          `}

          <!--  TAB 4: STATISTICS  -->
          ${activeTab === 'stats' && html`
            <div className="bg-transparent/90 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <span className="font-black text-sm text-red-400">${match.teamA}</span>
                <span className="text-xs font-black uppercase text-slate-400">Rəsmi Statistika</span>
                <span className="font-black text-sm text-sky-400">${match.teamB}</span>
              </div>

              <div className="flex flex-col space-y-4">
                  ${[
                    { label: 'Expected Goals (xG)', a: stats.xgA || 0, b: stats.xgB || 0 },
                    { label: 'Ümumi Zərbələr', a: stats.totalShotsA || 0, b: stats.totalShotsB || 0 },
                    { label: 'Qapıya Dəqiq Zərbələr', a: stats.shotsOnTargetA || 0, b: stats.shotsOnTargetB || 0 },
                    { label: 'Topa Sahib Olma', a: stats.possessionA || 50, b: stats.possessionB || 50, isPct: true },
                    { label: 'Ötürmələr', a: stats.passesA || 215, b: stats.passesB || 168 },
                    { label: 'Künc Zərbələri', a: stats.cornersA || 5, b: stats.cornersB || 4 }
                  ].map(item => {
                    const valA = item.isPct ? parseInt(item.a) : item.a;
                    const valB = item.isPct ? parseInt(item.b) : item.b;
                    const total = (valA + valB) || 1;
                    const pctA = item.isPct ? valA : Math.round((valA / total) * 100);
                    const pctB = item.isPct ? valB : 100 - pctA;
                    
                    return html`
                      <div key=${item.label} className="bg-transparent/90 border border-slate-800 rounded-xl p-3 flex flex-col gap-2 relative overflow-hidden group hover:border-slate-700 transition-colors">
                        <div className="absolute inset-0 bg-gradient-to-r from-red-500/5 via-transparent to-sky-500/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                        <div className="flex items-center justify-between z-10">
                          <span className="font-black text-lg text-red-400 w-12 text-center">${item.isPct ? item.a + '%' : item.a}</span>
                          <span className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-slate-300 drop-shadow-sm">${item.label}</span>
                          <span className="font-black text-lg text-sky-400 w-12 text-center">${item.isPct ? item.b + '%' : item.b}</span>
                        </div>
                        <div className="flex h-2.5 rounded-full overflow-hidden bg-slate-800/80 gap-[2px] mx-1">
                          <div className="h-full bg-gradient-to-r from-red-600 to-rose-400 rounded-l-full transition-all duration-1000" style=${{ width: `${pctA}%` }}></div>
                          <div className="h-full bg-gradient-to-l from-sky-600 to-blue-400 rounded-r-full transition-all duration-1000" style=${{ width: `${pctB}%` }}></div>
                        </div>
                      </div>
                    `;
                  })}
                </div>
            </div>
          `}

          
            <!--  TAB: SHOTMAP (PROMAX FEATURE)  -->
            ${activeTab === 'shotmap' && html`
              <div className="bg-transparent/90 border border-white/10 rounded-2xl p-5 space-y-6 overflow-hidden relative">
                <div className="flex items-center justify-between z-10 relative">
                  <div>
                    <h3 className="text-sm font-black uppercase tracking-wider text-[var(--accent)] flex items-center gap-2">
                      <i className="fas fa-crosshairs text-sky-400"></i> Zərbə Xəritəsi
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">Komandaların qapıya vurduğu zərbələrin (qol, seyv, xaric) 2D vizualizasiyası</p>
                  </div>
                  <div className="flex items-center gap-3 text-[10px] font-bold bg-[#0b0e14]/50 p-2 rounded-xl border border-white/5 backdrop-blur-md">
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Qol</span>
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-sky-500"></span> Seyv / Dəqiq</span>
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span> Xaric</span>
                  </div>
                </div>

                <!-- MERGED 3D POV COMPONENT -->
                <!-- ================================================================= -->

            <div className="space-y-4 sm:space-y-5">
              
              <!-- STADION BAŞLIĞI VƏ SÜRƏTLİ FİLTRLƏR -->
              <div className="bg-slate-900/90 border border-slate-800 rounded-[20px] p-2 p-3 sm:p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-md">
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-[var(--accent)] flex items-center gap-2">
                    <i className="fas fa-bullseye text-emerald-400"></i> Stadion & 3D Qapı POV
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Meydançadan vurulan zərbə və birbaşa qapı xəttindəki 3D Qapı Önü (POV) trayektoriyası
                  </p>
                </div>

                <!-- Filter Pills -->
                <div className="flex items-center gap-1.5 flex-wrap">
                  ${[
                    { id: 'all', label: `Hamısı (${allShots.length})`, color: 'bg-slate-700 text-white' },
                    { id: 'goal', icon: 'fa-futbol', label: `Qollar (${goalCount})`, color: 'bg-emerald-700 text-white' },
                    { id: 'saved', icon: 'fa-mitten', label: `Seyvlər (${saveCount})`, color: 'bg-sky-700 text-white' },
                    { id: 'teamA', dot: 'bg-red-400', label: `${match.teamA} (${shotsACount})`, color: 'bg-red-700 text-white' },
                    { id: 'teamB', dot: 'bg-sky-400', label: `${match.teamB} (${shotsBCount})`, color: 'bg-sky-700 text-white' }
                  ].map(f => html`
                    <button
                      type="button"
                      key=${f.id}
                      aria-pressed=${shotFilter === f.id}
                      onClick=${() => { setShotFilter(f.id); setSelectedShotIndex(0); }}
                      className=${`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] text-[11px] font-black transition cursor-pointer ${
                        shotFilter === f.id
                          ? `${f.color} shadow-md ring-2 ring-emerald-400/50`
                          : 'bg-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      ${f.icon ? html`<i className=${`fas ${f.icon} text-[10px]`} aria-hidden="true"></i>` : null}
                      ${f.dot ? html`<span className=${`w-2 h-2 rounded-full ${f.dot}`} aria-hidden="true"></span>` : null}
                      <span>${f.label}</span>
                    </button>
                  `)}
                </div>
              </div>

              <!-- ============================================================= -->
              <!-- VAHİD STADİON VƏ BİRLƏŞDİRİLMİŞ 3D QAPI POV-U -->
              <!-- ============================================================= -->
              <div className="bg-slate-950 border-2 border-emerald-600/60 rounded-[12px] overflow-hidden shadow-sm border border-zinc-200 dark:border-white/10 relative">
                
                <!-- Stadium Header Bar -->
                <div className="bg-slate-900/90 px-3.5 py-2 border-b border-slate-800 flex items-center justify-between text-[11px] font-bold text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                    <span>TDV BTL Minifutbol Stadionu</span>
                  </span>
                  <span className="text-emerald-400 font-extrabold truncate max-w-[160px] sm:max-w-none">
                    ${currentShot ? `${currentShot.player} (${currentShot.minute}')` : ''}
                  </span>
                </div>

                <!-- PITCH & INTEGRATED 3D GOAL CONTAINER (Touch pan-y safe) -->
                <div 
                  className="relative w-full h-[460px] sm:h-[520px] bg-[#0c2918] overflow-hidden select-none"
                  style=${{ touchAction: 'pan-y' }}
                >
                  
                  <!-- Ot zolaqları (Realistic Grass Stripes) -->
                  <div 
                    className="absolute inset-0 pointer-events-none opacity-40"
                    style=${{
                      backgroundImage: 'repeating-linear-gradient(180deg, #103b22 0px, #103b22 36px, #0b2e1b 36px, #0b2e1b 72px)'
                    }}
                  ></div>

                  <!-- Stadium Spotlight Ambient Glow -->
                  <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-96 h-44 bg-emerald-400/5 blur-xl pointer-events-none"></div>

                  <!-- ========================================================= -->
                  <!-- 3D QAPININ ÖNÜ POV-U (STADİONUN QAPI XƏTTİ ÜZƏRİNDƏ) -->
                  <!-- ========================================================= -->
                  <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 w-[260px] sm:w-[340px]">
                    
                    <!-- Qapı Etiketi -->
                    <div className="text-center mb-1">
                      <span className="text-[9px] font-black uppercase tracking-widest text-emerald-300 bg-emerald-950/90 border border-emerald-500/40 px-2.5 py-0.5 rounded-full shadow-sm inline-flex items-center gap-1">
                        <i className="fas fa-eye text-[8px]"></i> Qapı Önü POV
                      </span>
                    </div>

                    <!-- 3D Goalmouth Box Frame -->
                    <div className="relative w-full h-24 sm:h-28 rounded-t-lg bg-gradient-to-b from-black/85 via-slate-950/95 to-emerald-950/70 border-t-4 border-x-4 border-slate-100 shadow-sm border border-zinc-200 dark:border-white/10 overflow-visible">
                      
                      <!-- 3D Metallic Crossbar (Üst Tir) -->
                      <div className="absolute -top-1.5 -left-1.5 -right-1.5 h-3 bg-gradient-to-r from-slate-300 via-white to-slate-300 rounded shadow-md border-b border-slate-400 flex items-center justify-center">
                        <span className="text-[8px] font-black text-slate-800 tracking-widest uppercase opacity-60">Crossbar</span>
                      </div>

                      <!-- 3D Left & Right Posts (Yan Dirəklər) -->
                      <div className="absolute -top-1.5 -left-1.5 w-3 bottom-0 bg-gradient-to-b from-white via-slate-200 to-slate-400 shadow-lg"></div>
                      <div className="absolute -top-1.5 -right-1.5 w-3 bottom-0 bg-gradient-to-b from-white via-slate-200 to-slate-400 shadow-lg"></div>

                      <!-- 3D Perspective Net Grid (Torun Dərinliyi) -->
                      <div 
                        className="absolute inset-0 opacity-25 pointer-events-none"
                        style=${{
                          backgroundImage: 'linear-gradient(to right, rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.4) 1px, transparent 1px)',
                          backgroundSize: '16px 14px'
                        }}
                      ></div>

                      <!-- Goal Zones Indicators (90-lar, künclər) -->
                      <div className="absolute top-1 left-1.5 text-[8px] text-emerald-400/70 font-mono font-bold">Sol 90</div>
                      <div className="absolute top-1 right-1.5 text-[8px] text-emerald-400/70 font-mono font-bold">Sağ 90</div>
                      <div className="absolute bottom-1 left-1.5 text-[8px] text-slate-400/70 font-mono font-bold">Aşağı Sol</div>
                      <div className="absolute bottom-1 right-1.5 text-[8px] text-slate-400/70 font-mono font-bold">Aşağı Sağ</div>

                      <!-- Goalkeeper Silhouette / Reach -->
                      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-14 h-12 opacity-25 pointer-events-none flex flex-col items-center justify-end">
                        <div className="w-4 h-4 rounded-full bg-sky-400 mb-0.5"></div>
                        <div className="w-10 h-7 bg-sky-400 rounded-t-xl"></div>
                      </div>

                      <!-- CURRENT SHOT TARGET MARKER IN 3D GOAL (Topun Dəqiq Getdiyi Nöqtə) -->
                      ${currentShot && html`
                        <div
                          style=${{
                            left: `${Math.max(4, Math.min(96, currentShot.goalX))}%`,
                            top: `${Math.max(6, Math.min(92, currentShot.goalY))}%`
                          }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-500 z-30 pointer-events-none"
                        >
                          <!-- Ping Glow -->
                          <span className=${`absolute -inset-2 rounded-full animate-ping opacity-75 ${
                            currentShot.outcome === 'goal' ? 'bg-emerald-400' : currentShot.outcome === 'saved' ? 'bg-sky-400' : 'bg-rose-400'
                          }`}></span>

                          <!-- Main Ball Marker -->
                          <div className=${`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-sm shadow-sm border border-zinc-200 dark:border-white/10 border-2 border-white relative font-black ${
                            currentShot.outcome === 'goal'
                              ? 'bg-emerald-500 text-slate-950 shadow-emerald-400/90'
                              : currentShot.outcome === 'saved'
                              ? 'bg-sky-500 text-white shadow-sky-400/90'
                              : 'bg-rose-500 text-white shadow-rose-400/90'
                          }`}>
                            <i className=${`fas ${getOutcomeBadge(currentShot.outcome).icon}`} aria-hidden="true"></i>
                          </div>

                          <!-- Target Goal Zone Label -->
                          <div className="absolute top-9 left-1/2 -translate-x-1/2 whitespace-nowrap bg-black/90 border border-emerald-500/60 text-emerald-300 text-[9px] font-black px-2 py-0.5 rounded-md shadow-lg">
                            ${currentShot.goalZone}
                          </div>
                        </div>
                      `}
                    </div>

                    <!-- Goal Line (Qapı Xətti - otun üzərində davam edir) -->
                    <div className="w-full h-1 bg-white/90 shadow-md"></div>
                  </div>

                  <!-- ========================================================= -->
                  <!-- PITCH MARKINGS (Cərimə Meydançası, Qapı Meydançası, Nöqtələr) -->
                  <!-- ========================================================= -->
                  
                  <!-- 6-yard Goal Area (Qapı Meydançası) -->
                  <div className="absolute top-32 sm:top-36 left-1/2 -translate-x-1/2 w-44 sm:w-56 h-12 border-b-2 border-x-2 border-white/60 bg-white/5 pointer-events-none"></div>

                  <!-- 18-yard Penalty Area (Cərimə Meydançası) -->
                  <div className="absolute top-32 sm:top-36 left-1/2 -translate-x-1/2 w-72 sm:w-96 h-36 border-b-2 border-x-2 border-white/70 bg-white/5 pointer-events-none"></div>

                  <!-- Penalty Spot (Penalti Nöqtəsi) -->
                  <div className="absolute top-60 sm:top-64 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white shadow-md pointer-events-none"></div>

                  <!-- Penalty Arc (Cərimə Meydançası Qövsü) -->
                  <div className="absolute top-68 sm:top-72 left-1/2 -translate-x-1/2 w-28 h-12 border-b-2 border-white/60 rounded-b-full pointer-events-none"></div>

                  <!-- Midfield Line (Orta Xətt) -->
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/70 pointer-events-none"></div>
                  
                  <!-- Center Circle Arc (Mərkəz Dairəsi Qövsü) -->
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-36 h-18 border-t-2 border-white/60 rounded-t-full pointer-events-none"></div>

                  <!-- ========================================================= -->
                  <!-- SVG DYNAMIC LASER TRAJECTORY (Meydançadan Qapıya Lazer Şüası) -->
                  <!-- ========================================================= -->
                  <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
                    <defs>
                      <linearGradient id="laserBeamGoal" x1="0%" y1="100%" x2="0%" y2="0%">
                        <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#34d399" stopOpacity="1" />
                      </linearGradient>
                      <linearGradient id="laserBeamSaved" x1="0%" y1="100%" x2="0%" y2="0%">
                        <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#38bdf8" stopOpacity="1" />
                      </linearGradient>
                      <linearGradient id="laserBeamMissed" x1="0%" y1="100%" x2="0%" y2="0%">
                        <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.3" />
                        <stop offset="100%" stopColor="#fb7185" stopOpacity="0.9" />
                      </linearGradient>
                    </defs>

                    ${currentShot && html`
                      <g>
                        <!-- Trajectory Beam Shadow / Glow -->
                        <line
                          x1=${`${currentShot.pitchX}%`}
                          y1=${`${currentShot.pitchY}%`}
                          x2="50%"
                          y2="20%"
                          stroke=${currentShot.outcome === 'goal' ? '#10b981' : currentShot.outcome === 'saved' ? '#38bdf8' : '#f43f5e'}
                          strokeWidth="6"
                          strokeOpacity="0.25"
                        />
                        <!-- Main Laser Beam -->
                        <line
                          x1=${`${currentShot.pitchX}%`}
                          y1=${`${currentShot.pitchY}%`}
                          x2="50%"
                          y2="20%"
                          stroke=${`url(#${currentShot.outcome === 'goal' ? 'laserBeamGoal' : currentShot.outcome === 'saved' ? 'laserBeamSaved' : 'laserBeamMissed'})`}
                          strokeWidth="3"
                          strokeDasharray="6 3"
                        />
                        <!-- Strike Origin Ping Circle -->
                        <circle
                          cx=${`${currentShot.pitchX}%`}
                          cy=${`${currentShot.pitchY}%`}
                          r="10"
                          fill="none"
                          stroke=${currentShot.outcome === 'goal' ? '#10b981' : '#38bdf8'}
                          strokeWidth="2"
                          opacity="0.8"
                        />
                      </g>
                    `}
                  </svg>

                  <!-- ========================================================= -->
                  <!-- ALL SHOTS PLOTTED ON PITCH (Meydançadakı Bütün Zərbələr) -->
                  <!-- ========================================================= -->
                  ${filteredShots.map((shot, idx) => {
                    const isSelected = currentShot?.id === shot.id;
                    const isGoal = shot.outcome === 'goal';
                    const isSaved = shot.outcome === 'saved';
                    const isBlocked = shot.outcome === 'blocked';

                    let dotBg = 'bg-rose-500 border-white text-white';
                    if (isGoal) dotBg = 'bg-emerald-500 border-white text-slate-950 font-black';
                    else if (isSaved) dotBg = 'bg-sky-500 border-white text-white';
                    else if (isBlocked) dotBg = 'bg-slate-400 border-white text-slate-900';

                    return html`
                      <div
                        key=${shot.id}
                        onClick=${() => setSelectedShotIndex(idx)}
                        style=${{ left: `${shot.pitchX}%`, top: `${shot.pitchY}%` }}
                        className=${`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-all z-20 ${
                          isSelected 
                            ? 'scale-150 z-30 ring-4 ring-emerald-400 ring-offset-2 ring-offset-slate-950 animate-bounce' 
                            : 'hover:scale-130 opacity-85 hover:opacity-100'
                        }`}
                        title=${`${shot.player} (${shot.minute}') | Vəziyyət: ${shot.situation} | xG: ${shot.xg} | xGOT: ${shot.xgot || '0.00'}`}
                      >
                        <div className=${`w-6 h-6 rounded-full flex items-center justify-center border-2 text-[9px] shadow-xl ${dotBg}`}>
                          ${isGoal ? html`<i className="fas fa-futbol" aria-hidden="true"></i>` : (idx + 1)}
                        </div>
                      </div>
                    `;
                  })}

                  <!-- Bottom Legend Badge -->
                  <div className="absolute bottom-2 left-3 flex items-center gap-2 bg-black/80 backdrop-blur-md px-3 py-1 rounded-[8px] text-[10px] font-bold text-slate-300 border border-slate-800">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> Qol</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-500"></span> Seyv</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-slate-400"></span> Blok</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500"></span> Kənar</span>
                  </div>

                </div>
              </div>

              <!-- ============================================================= -->
              <!-- SOFASCORE SHOT NAVIGATOR & EPISODE BREAKDOWN CARD -->
              <!-- ============================================================= -->
              ${currentShot && html`
                <div className="bg-slate-900/95 border border-slate-800 rounded-[12px] p-4 sm:p-5 shadow-sm border border-zinc-200 dark:border-white/10 space-y-4">
                  
                  <!-- Navigator Header: < Player Name Minute > -->
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <button
                      onClick=${handlePrevShot}
                      className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-[20px] p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white transition font-black text-xs cursor-pointer active:scale-95 min-h-[44px]"
                      title="Əvvəlki Zərbə"
                    >
                      <i className="fas fa-chevron-left text-sm"></i>
                      <span className="hidden sm:inline">Əvvəlki</span>
                    </button>

                    <div className="flex items-center gap-2.5 sm:gap-3 text-center">
                      <div className=${`w-10 h-10 rounded-[20px] p-2 flex items-center justify-center text-sm font-black border-2 shadow-lg ${
                        currentShot.team === match.teamA ? 'bg-red-600/30 border-red-500 text-red-300' : 'bg-sky-600/30 border-sky-500 text-sky-300'
                      }`}>
                        ${currentShot.number || html`<i className="fas fa-futbol" aria-hidden="true"></i>`}
                      </div>
                      <div>
                        <h4 className="text-sm sm:text-base font-black text-white flex items-center gap-1.5 justify-center">
                          <span className="truncate max-w-[140px] sm:max-w-none">${currentShot.player}</span>
                          <span className=${`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            currentShot.team === match.teamA ? 'bg-red-950 text-red-400 border border-red-800' : 'bg-sky-950 text-sky-400 border border-sky-800'
                          }`}>
                            ${currentShot.team}
                          </span>
                        </h4>
                        <div className="text-[11px] text-emerald-400 font-extrabold flex items-center justify-center gap-1.5 mt-0.5">
                          <i className="far fa-clock text-[10px]"></i>
                          <span>Dəqiqə: ${currentShot.minute}</span>
                          <span className="text-slate-500">•</span>
                          <span className="text-slate-400 font-mono font-bold">${safeShotIndex + 1} / ${filteredShots.length}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick=${handleNextShot}
                      className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-[20px] p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white transition font-black text-xs cursor-pointer active:scale-95 min-h-[44px]"
                      title="Növbəti Zərbə"
                    >
                      <span className="hidden sm:inline">Növbəti</span>
                      <i className="fas fa-chevron-right text-sm"></i>
                    </button>
                  </div>

                  <!-- Deep Shot Metrics Grid -->
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 text-xs">
                    
                    <div className="bg-slate-800/60 p-3 rounded-[20px] p-2 border border-slate-700/60">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">xG (Gözlənilən Qol)</span>
                      <span className="text-lg font-black text-amber-400 font-mono">${currentShot.xg}</span>
                    </div>

                    <div className="bg-slate-800/60 p-3 rounded-[20px] p-2 border border-slate-700/60">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">xGOT (Dəqiqlik)</span>
                      <span className="text-lg font-black text-emerald-400 font-mono">${currentShot.xgot || '0.00'}</span>
                    </div>

                    <div className="bg-slate-800/60 p-3 rounded-[20px] p-2 border border-slate-700/60">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Zərbə Nəticəsi</span>
                      <span className=${`inline-flex items-center gap-1 text-[11px] font-black px-2 py-0.5 rounded-md mt-0.5 ${getOutcomeBadge(currentShot.outcome).bg}`}>
                        <i className=${`fas ${getOutcomeBadge(currentShot.outcome).icon} text-[9px]`}></i>
                        ${getOutcomeBadge(currentShot.outcome).text}
                      </span>
                    </div>

                    <div className="bg-slate-800/60 p-3 rounded-[20px] p-2 border border-slate-700/60">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Qol Zonası</span>
                      <span className="text-xs font-black text-emerald-300 truncate block mt-0.5">${currentShot.goalZone}</span>
                    </div>

                    <div className="bg-slate-800/60 p-3 rounded-[20px] p-2 border border-slate-700/60">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Zərbə Növü</span>
                      <span className="text-xs font-black text-slate-200 block mt-0.5">${currentShot.shotType}</span>
                    </div>

                    <div className="bg-slate-800/60 p-3 rounded-[20px] p-2 border border-slate-700/60">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Oyun Vəziyyəti</span>
                      <span className="text-xs font-black text-slate-200 block mt-0.5">${currentShot.situation}</span>
                    </div>

                    <div className="col-span-2 bg-slate-800/60 p-3 rounded-[20px] p-2 border border-slate-700/60">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Epizod Təsviri</span>
                      <span className="text-xs font-semibold text-slate-300 block mt-0.5" title=${currentShot.desc}>
                        ${currentShot.desc}
                      </span>
                    </div>

                  </div>

                </div>
              `}

            </div>
              </div>
          `}


          <!-- TAB 3: İSTİLİK XƏRİTƏSİ (HEATMAP) -->
          <!-- ================================================================= -->
          ${activeTab === 'heatmap' && html`
            <div className="space-y-5">
              <!-- Top Header & Heatmap Filters -->
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] border border-[var(--border-hairline)] text-[var(--accent)] text-[10px] font-black uppercase tracking-wider mb-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping"></span>
                    Termal Sensor • 40m × 20m 5v5 Arena
                  </div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-[var(--accent)] flex items-center gap-2">
                    <i className="fas fa-fire-flame-curved text-red-500"></i> Meydança İstilik Xəritəsi & Taktiki Zonalar
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">Komandaların təzyiq sıxlığı, cinah hücumları və fərdi oyunçu hərəkət radiusu</p>
                </div>

                <!-- Filter Selector Tabs -->
                <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 p-1 rounded-[20px] p-2 flex-wrap">
                  <button
                    onClick=${() => setHeatmapFilter('all')}
                    className=${`px-3 py-1.5 text-xs font-black rounded-[8px] transition cursor-pointer flex items-center gap-1.5 ${
                      heatmapFilter === 'all' ? 'bg-[var(--bg-elevated)] text-white shadow-md shadow-purple-900/30' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <span>Ümumi</span>
                  </button>
                  <button
                    onClick=${() => setHeatmapFilter('teamA')}
                    className=${`px-3 py-1.5 text-xs font-black rounded-[8px] transition cursor-pointer flex items-center gap-1.5 ${
                      heatmapFilter === 'teamA' ? 'bg-red-600 text-white shadow-md shadow-red-600/30' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-white"></span>
                    <span>${match.teamA}</span>
                  </button>
                  <button
                    onClick=${() => setHeatmapFilter('teamB')}
                    className=${`px-3 py-1.5 text-xs font-black rounded-[8px] transition cursor-pointer flex items-center gap-1.5 ${
                      heatmapFilter === 'teamB' ? 'bg-sky-600 text-white shadow-md shadow-sky-600/30' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-white"></span>
                    <span>${match.teamB}</span>
                  </button>
                  <button
                    onClick=${() => setHeatmapFilter('player')}
                    className=${`px-3 py-1.5 text-xs font-black rounded-[8px] transition cursor-pointer flex items-center gap-1.5 ${
                      heatmapFilter === 'player' ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/30' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <i className="fas fa-user text-[11px]"></i>
                    <span>Oyunçu</span>
                  </button>
                </div>
              </div>

              <!-- Individual Player Selector (When 'player' filter is active) -->
              ${heatmapFilter === 'player' && html`
                <div className="bg-slate-900/95 border border-slate-800 rounded-[20px] p-2 p-3 sm:p-4 space-y-3 animate-fadeIn">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-slate-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <i className="fas fa-hand-pointer text-amber-400"></i> Fərdi Taktiki İstilik Xəritəsi Üçün Oyunçu Seçin:
                    </span>
                    <span className="text-[10px] text-[var(--accent)] font-bold">5v5 Heyətlər</span>
                  </div>

                  <!-- Player Chips: Team A & Team B starting 5 -->
                  <div className="flex flex-wrap gap-1.5 sm:gap-2">
                    ${[...analytics.lineupA, ...analytics.lineupB].map(p => {
                      const isA = analytics.lineupA.some(a => a.id === p.id);
                      const isSelected = selectedHeatmapPlayer === p.name;
                      return html`
                        <button
                          key=${p.id}
                          onClick=${() => setSelectedHeatmapPlayer(p.name)}
                          className=${`px-2.5 py-1.5 rounded-[8px] text-xs font-black transition flex items-center gap-1.5 cursor-pointer border ${
                            isSelected
                              ? 'bg-[var(--accent)] text-white border-[var(--border-hairline)] shadow-md scale-105 ring-2 ring-purple-400/40'
                              : isA
                              ? 'bg-red-950/40 text-red-200 border-red-800/60 hover:bg-red-900/40'
                              : 'bg-sky-950/40 text-sky-200 border-sky-800/60 hover:bg-sky-900/40'
                          }`}
                        >
                          <span className=${`w-4 h-4 rounded-full text-[9px] flex items-center justify-center font-bold ${
                            isA ? 'bg-red-500 text-white' : 'bg-sky-500 text-white'
                          }`}>
                            ${p.number}
                          </span>
                          <span className="truncate max-w-[110px] sm:max-w-none">${p.name}</span>
                          <span className="text-[9px] opacity-75 font-normal">(${p.pos})</span>
                        </button>
                      `;
                    })}
                  </div>

                  <!-- Selected Player Performance & Movement Metrics -->
                  ${(() => {
                    const heatData = analytics.heatmapData?.playerHeatmaps?.[selectedHeatmapPlayer];
                    if (!heatData) return null;
                    return html`
                      <div className="mt-2 pt-3 border-t border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                        <div className="bg-slate-800/50 p-2.5 rounded-[8px] border border-slate-700/50">
                          <span className="text-[10px] font-bold text-slate-400 block uppercase">Taktiki Mövqe</span>
                          <span className="text-xs font-black text-amber-300 mt-0.5 block truncate">${heatData.role}</span>
                        </div>
                        <div className="bg-slate-800/50 p-2.5 rounded-[8px] border border-slate-700/50">
                          <span className="text-[10px] font-bold text-slate-400 block uppercase">Topla Təmas</span>
                          <span className="text-xs font-black text-emerald-400 mt-0.5 block">${heatData.touches} Təmas</span>
                        </div>
                        <div className="bg-slate-800/50 p-2.5 rounded-[8px] border border-slate-700/50">
                          <span className="text-[10px] font-bold text-slate-400 block uppercase">Döyüşlərdə Qələbə</span>
                          <span className="text-xs font-black text-sky-300 mt-0.5 block">${heatData.duelsWon}</span>
                        </div>
                        <div className="bg-slate-800/50 p-2.5 rounded-[8px] border border-slate-700/50">
                          <span className="text-[10px] font-bold text-slate-400 block uppercase">Maks. Sürət</span>
                          <span className="text-xs font-black text-[var(--accent)] mt-0.5 block">${heatData.maxSpeed}</span>
                        </div>
                      </div>
                    `;
                  })()}
                </div>
              `}

              <!-- Authentic 5v5 Minifootball Pitch (40m x 20m) with HD Thermal Heatmap -->
              <div 
                className="w-full h-84 sm:h-[420px] bg-gradient-to-r from-[#071d12] via-[#0d2a1b] to-[#071d12] rounded-[12px] border-2 border-emerald-500/60 relative overflow-hidden shadow-sm border border-zinc-200 dark:border-white/10 flex items-center justify-center p-4"
                style=${{ touchAction: 'pan-y' }}
              >
                <!-- Alternating Mower Turf Stripes -->
                <div className="absolute inset-0 opacity-15 pointer-events-none" style=${{
                  backgroundImage: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 40px, transparent 40px, transparent 80px)'
                }}></div>

                <!-- Standard 5v5 Pitch Markings -->
                <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-0 border-r-2 border-white/50"></div>
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full border-2 border-white/50"></div>
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white shadow-xs"></div>

                <!-- 6m Curved D-Box Penalty Areas -->
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-28 sm:w-36 h-48 sm:h-56 border-r-2 border-y-2 border-white/50 rounded-r-full bg-white/5 pointer-events-none"></div>
                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-28 sm:w-36 h-48 sm:h-56 border-l-2 border-y-2 border-white/50 rounded-l-full bg-white/5 pointer-events-none"></div>

                <!-- 6m & 10m Penalty Spots -->
                <div className="absolute top-1/2 left-[15%] -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white/80 pointer-events-none"></div>
                <div className="absolute top-1/2 right-[15%] -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white/80 pointer-events-none"></div>

                <!-- DYNAMIC MULTI-TIER THERMAL HEATMAP LAYERS -->
                ${(() => {
                  let points = [];
                  if (heatmapFilter === 'all') {
                    points = [
                      ...(analytics.heatmapData?.teamA || []).map(p => ({ ...p, color: 'red' })),
                      ...(analytics.heatmapData?.teamB || []).map(p => ({ ...p, color: 'blue' }))
                    ];
                  } else if (heatmapFilter === 'teamA') {
                    points = (analytics.heatmapData?.teamA || []).map(p => ({ ...p, color: 'red' }));
                  } else if (heatmapFilter === 'teamB') {
                    points = (analytics.heatmapData?.teamB || []).map(p => ({ ...p, color: 'blue' }));
                  } else if (heatmapFilter === 'player') {
                    const pHeat = analytics.heatmapData?.playerHeatmaps?.[selectedHeatmapPlayer];
                    points = (pHeat?.points || []).map(p => ({ ...p, color: pHeat.team === match.teamA ? 'red' : 'blue' }));
                  }

                  return html`
                    <div className="absolute inset-0 pointer-events-none overflow-hidden">
                      ${points.map((pt, i) => {
                        const isRed = pt.color === 'red';
                        const size = pt.radius * 2;
                        return html`
                          <div
                            key=${`heat_${i}`}
                            style=${{
                              left: `${pt.x}%`,
                              top: `${pt.y}%`,
                              width: `${size}px`,
                              height: `${size}px`,
                              transform: 'translate(-50%, -50%)',
                            }}
                            className="absolute rounded-full"
                          >
                            <!-- Core Hot Spot -->
                            <div className=${`w-full h-full rounded-full blur-2xl opacity-80 ${
                              isRed 
                                ? 'bg-gradient-to-tr from-rose-600 via-amber-500 to-yellow-300' 
                                : 'bg-gradient-to-tr from-blue-600 via-cyan-400 to-emerald-300'
                            }`}></div>
                            <!-- Concentrated Pulse Center -->
                            <div className=${`absolute inset-1/4 rounded-full blur-xl opacity-90 animate-pulse ${
                              isRed ? 'bg-red-500' : 'bg-cyan-400'
                            }`}></div>
                          </div>
                        `;
                      })}
                    </div>
                  `;
                })()}

                <!-- Player Active Territory Center Tag (In Player Mode) -->
                ${heatmapFilter === 'player' && html`
                  <div className="absolute top-4 left-4 bg-slate-950/85 backdrop-blur-md border border-[var(--border-hairline)] px-3 py-1.5 rounded-[8px] shadow-lg flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse"></span>
                    <span className="text-xs font-black text-white">${selectedHeatmapPlayer}</span>
                    <span className="text-[10px] text-[var(--accent)] font-bold">
                      ${analytics.heatmapData?.playerHeatmaps?.[selectedHeatmapPlayer]?.dominantZone || 'Meydança Mərkəzi'}
                    </span>
                  </div>
                `}

                <div className="absolute bottom-3 right-4 bg-black/80 backdrop-blur-md px-3.5 py-1.5 rounded-[8px] text-[10px] font-bold text-slate-300 border border-slate-800 shadow-md">
                  Minifutbol Meydançası (40m × 20m) • 5v5
                </div>

                <!-- Heat Intensity Color Legend -->
                <div className="absolute bottom-3 left-4 bg-black/80 backdrop-blur-md px-3 py-1.5 rounded-[8px] border border-slate-800 shadow-md flex items-center gap-2 text-[10px] font-bold text-slate-300">
                  <span className="text-[9px] uppercase tracking-wider text-slate-400">İntensivlik:</span>
                  <div className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500" title="Zəif"></span>
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" title="Orta"></span>
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400" title="Yüksək"></span>
                    <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse" title="Maksimal Təzyiq"></span>
                  </div>
                </div>
              </div>

              <!-- TACTICAL ATTACK CHANNELS & THIRD TERRITORY BARS -->
              ${(() => {
                const zones = analytics.heatmapData?.tacticalZones || {
                  flanksA: { left: 34, center: 48, right: 18 },
                  flanksB: { left: 45, center: 36, right: 19 },
                  thirdsA: { def: 20, mid: 42, att: 38 },
                  thirdsB: { def: 42, mid: 36, att: 22 }
                };

                return html`
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <!-- Flank Attack Distribution -->
                    <div className="bg-slate-900/90 border border-slate-800 rounded-[20px] p-2 p-4 space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                        <h4 className="text-xs font-black uppercase tracking-wider text-[var(--accent)] flex items-center gap-1.5">
                          <i className="fas fa-arrows-split-up-and-left text-emerald-400"></i> Cinah Hücum Kanalları
                        </h4>
                        <span className="text-[10px] text-slate-400 font-bold">${match.teamA} vs ${match.teamB}</span>
                      </div>

                      <div className="space-y-2.5 text-xs">
                        <!-- Left Flank -->
                        <div>
                          <div className="flex justify-between items-center font-bold mb-1 text-[11px]">
                            <span className="text-red-400 font-black">${zones.flanksA.left}%</span>
                            <span className="text-slate-300">Sol Cinah</span>
                            <span className="text-sky-400 font-black">${zones.flanksB.left}%</span>
                          </div>
                          <div className="w-full bg-slate-800 h-2 rounded-full flex overflow-hidden">
                            <div className="bg-red-500 h-full" style=${{ width: `${zones.flanksA.left}%` }}></div>
                            <div className="bg-sky-500 h-full" style=${{ width: `${zones.flanksB.left}%` }}></div>
                          </div>
                        </div>

                        <!-- Center -->
                        <div>
                          <div className="flex justify-between items-center font-bold mb-1 text-[11px]">
                            <span className="text-red-400 font-black">${zones.flanksA.center}%</span>
                            <span className="text-slate-300 font-black text-amber-300">Mərkəz</span>
                            <span className="text-sky-400 font-black">${zones.flanksB.center}%</span>
                          </div>
                          <div className="w-full bg-slate-800 h-2 rounded-full flex overflow-hidden">
                            <div className="bg-red-500 h-full" style=${{ width: `${zones.flanksA.center}%` }}></div>
                            <div className="bg-sky-500 h-full" style=${{ width: `${zones.flanksB.center}%` }}></div>
                          </div>
                        </div>

                        <!-- Right Flank -->
                        <div>
                          <div className="flex justify-between items-center font-bold mb-1 text-[11px]">
                            <span className="text-red-400 font-black">${zones.flanksA.right}%</span>
                            <span className="text-slate-300">Sağ Cinah</span>
                            <span className="text-sky-400 font-black">${zones.flanksB.right}%</span>
                          </div>
                          <div className="w-full bg-slate-800 h-2 rounded-full flex overflow-hidden">
                            <div className="bg-red-500 h-full" style=${{ width: `${zones.flanksA.right}%` }}></div>
                            <div className="bg-sky-500 h-full" style=${{ width: `${zones.flanksB.right}%` }}></div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <!-- Pitch Thirds Control -->
                    <div className="bg-slate-900/90 border border-slate-800 rounded-[20px] p-2 p-4 space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                        <h4 className="text-xs font-black uppercase tracking-wider text-[var(--accent)] flex items-center gap-1.5">
                          <i className="fas fa-layer-group text-sky-400"></i> Meydança Zonaları Nəzarəti
                        </h4>
                        <span className="text-[10px] text-slate-400 font-bold">Sahə Təzyiqi</span>
                      </div>

                      <div className="space-y-2.5 text-xs">
                        <div>
                          <div className="flex justify-between items-center font-bold mb-1 text-[11px]">
                            <span className="text-red-400 font-black">${zones.thirdsA.def}%</span>
                            <span className="text-slate-300">Müdafiə Zonası</span>
                            <span className="text-sky-400 font-black">${zones.thirdsB.def}%</span>
                          </div>
                          <div className="w-full bg-slate-800 h-2 rounded-full flex overflow-hidden">
                            <div className="bg-red-500 h-full" style=${{ width: `${zones.thirdsA.def}%` }}></div>
                            <div className="bg-sky-500 h-full" style=${{ width: `${zones.thirdsB.def}%` }}></div>
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between items-center font-bold mb-1 text-[11px]">
                            <span className="text-red-400 font-black">${zones.thirdsA.mid}%</span>
                            <span className="text-slate-300">Mərkəz Keçid</span>
                            <span className="text-sky-400 font-black">${zones.thirdsB.mid}%</span>
                          </div>
                          <div className="w-full bg-slate-800 h-2 rounded-full flex overflow-hidden">
                            <div className="bg-red-500 h-full" style=${{ width: `${zones.thirdsA.mid}%` }}></div>
                            <div className="bg-sky-500 h-full" style=${{ width: `${zones.thirdsB.mid}%` }}></div>
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between items-center font-bold mb-1 text-[11px]">
                            <span className="text-red-400 font-black">${zones.thirdsA.att}%</span>
                            <span className="text-slate-300">Hücum & Qapı Önü</span>
                            <span className="text-sky-400 font-black">${zones.thirdsB.att}%</span>
                          </div>
                          <div className="w-full bg-slate-800 h-2 rounded-full flex overflow-hidden">
                            <div className="bg-red-500 h-full" style=${{ width: `${zones.thirdsA.att}%` }}></div>
                            <div className="bg-sky-500 h-full" style=${{ width: `${zones.thirdsB.att}%` }}></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                `;
              })()}

              <!-- 5v5 Minifootball Tactical Guide Banner -->
              <div className="p-4 rounded-[20px] p-2 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-start gap-3 text-xs text-purple-200">
                <i className="fas fa-info-circle text-[var(--accent)] text-base shrink-0 mt-0.5"></i>
                <div className="space-y-1">
                  <span className="font-black uppercase tracking-wider text-[var(--accent)] block">
                    5v5 Minifutbol Taktiki İcmalı:
                  </span>
                  <p className="leading-relaxed font-medium">
                    TDV BTL turnirində oyunlar rəsmi 40m × 20m meydançada 5v5 formatında keçirilir. Komandalar 1-2-1 Romb (Futsal) sistemi ilə oynayaraq yüksək temp, sürətli cinah hücumları və cərimə qövsü önündə sıx presinq tətbiq edirlər. Yuxarıdakı istilik xəritəsi zərbə və topla təmas koordinatlarının dəqiq termal paylanmasını əks etdirir.
                  </p>
                </div>
              </div>
            </div>
          `}

          <!-- ================================================================= -->

          <!--  TAB 5: VIDEO & YOUTUBE INTEGRATION  -->
          ${activeTab === 'video' && (() => {
            const safeVideoUrl = sanitizeEmbedUrl(match.videoUrl || '');
            return html`
            <div className="space-y-4">
              <div className="aspect-video w-full rounded-[12px] overflow-hidden border border-[var(--border-hairline)] bg-black">
                ${safeVideoUrl ? html`
                  <iframe
                    src=${safeVideoUrl}
                    title="Matç Video Yayımı"
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  ></iframe>
                ` : html`
                  <div className="w-full h-full flex items-center justify-center text-xs text-[var(--text-muted)] p-6 text-center">
                    Bu oyun üçün etibarlı YouTube video linki əlavə edilməyib.
                  </div>
                `}
              </div>

              <div className="bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-4 rounded-[12px] flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-red-600 flex items-center justify-center text-white text-2xl shadow-lg shrink-0">
                    <i className="fab fa-youtube"></i>
                  </div>
                  <div>
                    <h4 className="font-black text-sm text-white">${YOUTUBE_CONFIG.channelName}</h4>
                    <p className="text-xs text-slate-400">Rəsmi Matç İcmalları və Oyun Videoları</p>
                  </div>
                </div>

                <a
                  href=${YOUTUBE_CONFIG.channelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs transition shadow-lg flex items-center gap-2 cursor-pointer"
                >
                  <i className="fab fa-youtube text-base"></i>
                  <span>Kanala Abunə Ol</span>
                </a>
              </div>
            </div>
            `;
          })()}

          <!--  TAB 6: MATCH INFO & REFEREE  -->
          ${activeTab === 'info' && html`
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-transparent/90 border border-slate-800 rounded-2xl p-5 space-y-3">
                <h4 className="font-black uppercase text-indigo-400 tracking-wider flex items-center gap-2">
                  <i className="fas fa-user-tie text-amber-400"></i> Hakim Məlumatı
                </h4>
                <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/50 space-y-2">
                  <div className="font-black text-white text-base">${analytics?.referee?.name || 'N/A'}</div>
                  <div className="text-slate-400 text-xs">${analytics?.referee?.country || 'N/A'}</div>
                  <div className="pt-2 border-t border-slate-700/50 flex items-center gap-4">
                    <span className="text-amber-400 font-bold inline-flex items-center gap-1.5"><span className="w-2 h-3 rounded-[2px] bg-amber-400" aria-hidden="true"></span>Ort. Sarı: ${analytics?.referee?.avgYellow || '3.60'}</span>
                    <span className="text-red-400 font-bold inline-flex items-center gap-1.5"><span className="w-2 h-3 rounded-[2px] bg-red-500" aria-hidden="true"></span>Ort. Qırmızı: ${analytics?.referee?.avgRed || '0.14'}</span>
                  </div>
                </div>
              </div>

              <div className="bg-transparent/90 border border-slate-800 rounded-2xl p-5 space-y-3">
                <h4 className="font-black uppercase text-emerald-400 tracking-wider flex items-center gap-2">
                  <i className="fas fa-map-marker-alt"></i> Stadion və Məkan
                </h4>
                <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/50 space-y-2">
                  <div className="text-slate-300 font-bold">Stadion: <span className="text-white">${analytics?.stadium || 'TDV BTL Arena'}</span></div>
                  <div className="text-slate-300 font-bold">Məkan: <span className="text-white">${analytics?.location || 'Bakı, Azərbaycan'}</span></div>
                  <div className="text-slate-300 font-bold">Format: <span className="text-emerald-400">Rəsmi 5v5 Minifutbol (40m x 20m)</span></div>
                </div>
              </div>

              <div className="col-span-1 md:col-span-2 bg-gradient-to-r from-amber-950/60 via-slate-900 to-slate-900 border border-amber-500/40 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-amber-500 text-slate-950 font-black text-2xl flex items-center justify-center shadow-lg shrink-0">
                    <i className="fas fa-crown text-xl" aria-hidden="true"></i>
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider block">Matçın Ən Yaxşı Oyunçusu (MVP)</span>
                    <h4 className="text-lg font-black text-white">${mvpPlayer?.name} (${mvpPlayer?.pos})</h4>
                    <p className="text-xs text-slate-400">Sofascore Reytinqi: <span className="text-amber-400 font-black">${mvpPlayer?.rating}</span></p>
                  </div>
                </div>

                <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700 text-center min-w-[140px]">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Azarkeş Səsverməsi</span>
                  <div className="text-xs font-black text-white mt-1">${mvpPlayer?.name} (%82)</div>
                </div>
              </div>
            </div>
          `}

        </main>

      </div>
    
        ${embedded ? null : playerModal}
      </div>
      <!-- Embedded: rendered outside the sticky panel, whose stacking context would trap it under the site header -->
      ${embedded ? playerModal : null}
    <//>
  `;
}
