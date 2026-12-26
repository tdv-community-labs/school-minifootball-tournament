/**
 * ============================================================================
 * FAYL ADI: components/PL2026LineupStage.js
 * MƏQSƏDİ: 100% 1:1 Original TDV BTL • PL 2026 Broadcast Lineup Canvas Engine
 *   - Runs the exact bundled `engines/pl2026-lineup-engine.js` <canvas> renderer
 *   - Feeds real match teams, 5v5 players, subs & colors directly into `head_to_head`
 *   - Smooth 60fps entrance animation + Replay button
 * ============================================================================
 */
import React, { useEffect, useRef, useState, useMemo } from 'react';
import htm from 'htm';
import {
  renderBroadcastFrame,
  resetRenderTrailRuntime,
  cloneDefaultState,
  computeTacticalComparison
} from '../engines/pl2026-lineup-engine.js';

const html = htm.bind(React.createElement);

const POS_DEFAULTS = ['GK', 'DEF', 'MID', 'MID', 'FWD'];

// Same per-side accents the canvas uses for formation links
const ACCENT_A = '#38BDF8';
const ACCENT_B = '#34D399';

// Analytics data uses GK/DF/MF/FW, the engine expects GK/DEF/MID/FWD
function toEnginePos(raw) {
  const pos = String(raw).toUpperCase();
  if (/GK|QAP/.test(pos)) return 'GK';
  if (/DEF|DF|MÜD/.test(pos)) return 'DEF';
  if (/FWD|FW|HÜC/.test(pos)) return 'FWD';
  return 'MID';
}

// Match ratings (5.0–10) map linearly to the engine's 60–99 scale; values already on a 0–100 scale are only clamped.
// Returns undefined when there is no rating, so the engine falls back to its own estimate.
function toEngineRating(raw) {
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return undefined;
  const scaled = value > 20 ? value : 60 + (value - 5) * 7.8;
  return Math.round(Math.max(60, Math.min(99, scaled)));
}

// Cards have room for one word: "Murad Abdullayev" → "ABDULLAYEV", "10F Sol Qanad" → "SOL QANAD"
function toCardName(raw) {
  const words = String(raw).trim().split(/\s+/);
  let short = words.join(' ');
  if (words.length > 1) {
    const last = words[words.length - 1];
    if (/\d/.test(words[0])) short = words.slice(1).join(' ');
    else if (last.replace(/\./g, '').length > 2) short = last;
  }
  return short.toLocaleUpperCase('az');
}

function mapRosterToEngine(roster = [], fallbackPlayers = []) {
  const out = [];
  for (let i = 0; i < 5; i++) {
    const p = roster[i];
    const fb = fallbackPlayers[i] || { num: String(i + 1), name: `OYUNÇU ${i + 1}`, pos: POS_DEFAULTS[i] };
    out.push({
      num: String(p?.number || fb.num || i + 1),
      name: toCardName(p?.name || fb.name || `OYUNÇU ${i + 1}`),
      pos: toEnginePos(p?.pos || fb.pos || POS_DEFAULTS[i]),
      rating: toEngineRating(p?.rating),
      captain: Boolean(p?.isMvp || i === 1),
      photoZoom: 1,
      photoOffsetY: 0
    });
  }
  return out;
}

const RADAR_SIZE = 200;
const RADAR_RADIUS = 70;
const RADAR_MIN = 50; // center of the radar; the outer ring is 100

function radarPoint(index, count, radius) {
  const angle = -Math.PI / 2 + (index * Math.PI * 2) / count;
  return [RADAR_SIZE / 2 + Math.cos(angle) * radius, RADAR_SIZE / 2 + Math.sin(angle) * radius];
}

const toPointsAttr = (points) => points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

function TacticalRadar({ stats, codeA, codeB }) {
  const count = stats.length;
  const ring = (radius) => toPointsAttr(stats.map((_, i) => radarPoint(i, count, radius)));
  const shape = (key) => stats.map((s, i) => {
    const ratio = Math.max(0, Math.min(1, (s[key] - RADAR_MIN) / (100 - RADAR_MIN)));
    return radarPoint(i, count, ratio * RADAR_RADIUS);
  });
  const shapeA = shape('valueA');
  const shapeB = shape('valueB');
  const summary = stats.map((s) => `${s.label}: ${s.valueA} – ${s.valueB}`).join('; ');

  return html`
    <svg
      viewBox=${`0 0 ${RADAR_SIZE} ${RADAR_SIZE}`}
      className="w-full max-w-[200px] h-auto mx-auto block"
      role="img"
      aria-label=${`Bacarıq toru, ${codeA} – ${codeB}. ${summary}`}
    >
      ${[1 / 3, 2 / 3, 1].map((level) => html`
        <polygon
          key=${level}
          points=${ring(RADAR_RADIUS * level)}
          fill=${level === 1 ? 'rgba(255,255,255,0.03)' : 'none'}
          stroke=${level === 1 ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.12)'}
          strokeWidth="1"
        />
      `)}
      ${stats.map((s, i) => {
        const [x, y] = radarPoint(i, count, RADAR_RADIUS);
        const [labelX, labelY] = radarPoint(i, count, RADAR_RADIUS + 15);
        return html`
          <g key=${s.id}>
            <line x1=${RADAR_SIZE / 2} y1=${RADAR_SIZE / 2} x2=${x} y2=${y} stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
            <text x=${labelX} y=${labelY} textAnchor="middle" dominantBaseline="central" fill="#E2DAF0" fontSize="12" fontWeight="700">${s.shortLabel}</text>
          </g>
        `;
      })}
      <polygon points=${toPointsAttr(shapeA)} fill=${ACCENT_A} fillOpacity="0.2" stroke=${ACCENT_A} strokeWidth="2" strokeLinejoin="round" />
      <polygon points=${toPointsAttr(shapeB)} fill=${ACCENT_B} fillOpacity="0.14" stroke=${ACCENT_B} strokeWidth="2" strokeDasharray="5 3" strokeLinejoin="round" />
      ${stats.map((s, i) => html`
        <g key=${s.id}>
          <circle cx=${shapeA[i][0]} cy=${shapeA[i][1]} r="4" fill=${ACCENT_A} stroke="#14041f" strokeWidth="1.5">
            <title>${`${codeA} • ${s.label}: ${s.valueA}`}</title>
          </circle>
          <rect x=${shapeB[i][0] - 3.5} y=${shapeB[i][1] - 3.5} width="7" height="7" fill=${ACCENT_B} stroke="#14041f" strokeWidth="1.5">
            <title>${`${codeB} • ${s.label}: ${s.valueB}`}</title>
          </rect>
        </g>
      `)}
    </svg>
  `;
}

function ComparisonBar({ value, color, side, leading }) {
  return html`
    <div className=${`flex-1 h-2 rounded-full bg-white/10 overflow-hidden flex ${side === 'A' ? 'justify-end' : 'justify-start'}`}>
      <div className="h-full rounded-full" style=${{ width: `${value}%`, background: color, opacity: leading ? 1 : 0.55 }}></div>
    </div>
  `;
}

function TacticalComparisonPanel({ comparison, teamA, teamB }) {
  const { stats, styleTagA, styleTagB, tacticalImpressionAz } = comparison;

  return html`
    <section
      aria-label="Taktiki müqayisə"
      className="border-t border-[#04F5FF]/30 bg-gradient-to-br from-[#2C0034] via-[#1a0524] to-[#0E0013] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
        <h3 className="font-broadcast text-sm uppercase tracking-wider text-white">Taktiki müqayisə</h3>
        <span className="text-xs font-bold text-[#04F5FF]">${tacticalImpressionAz}</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0 pl-3 border-l-4" style=${{ borderColor: ACCENT_A }}>
          <div className="text-sm font-bold text-white break-words">${teamA.name}</div>
          <div className="text-xs text-slate-300">${teamA.formation} • ${styleTagA}</div>
        </div>
        <div className="min-w-0 pr-3 border-r-4 text-right" style=${{ borderColor: ACCENT_B }}>
          <div className="text-sm font-bold text-white break-words">${teamB.name}</div>
          <div className="text-xs text-slate-300">${teamB.formation} • ${styleTagB}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[200px_minmax(0,1fr)] gap-5 md:gap-8 items-center">
        <div className="flex flex-col items-center gap-2">
          <${TacticalRadar} stats=${stats} codeA=${teamA.code} codeB=${teamB.code} />
          <div className="flex items-center justify-center gap-4 text-xs font-bold text-slate-200">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style=${{ background: ACCENT_A }}></span>${teamA.code}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5" style=${{ background: ACCENT_B }}></span>${teamB.code}
            </span>
          </div>
          <span className="text-xs text-slate-400">Tor şkalası: ${RADAR_MIN}–100</span>
        </div>

        <div className="space-y-3.5 min-w-0">
          ${stats.map((s) => html`
            <div key=${s.id}>
              <div className="flex items-center justify-between gap-3 mb-1.5">
                <span className=${`w-8 text-sm font-bold tabular-nums ${s.advantage === 'B' ? 'text-slate-400' : 'text-white'}`}>${s.valueA}</span>
                <span className="flex-1 min-w-0 text-center text-xs sm:text-[13px] font-semibold text-slate-200">
                  ${s.label} <span className="text-slate-400 whitespace-nowrap">• ${s.shortImpression}</span>
                </span>
                <span className=${`w-8 text-right text-sm font-bold tabular-nums ${s.advantage === 'A' ? 'text-slate-400' : 'text-white'}`}>${s.valueB}</span>
              </div>
              <div className="flex items-center gap-1">
                <${ComparisonBar} value=${s.valueA} color=${ACCENT_A} side="A" leading=${s.advantage !== 'B'} />
                <${ComparisonBar} value=${s.valueB} color=${ACCENT_B} side="B" leading=${s.advantage !== 'A'} />
              </div>
            </div>
          `)}
        </div>
      </div>
    </section>
  `;
}

export default function PL2026LineupStage({
  match,
  analytics,
  colorA = '#7A183A',
  colorB = '#00A8FF'
}) {
  const canvasRef = useRef(null);
  const logoImgRef = useRef(null);
  const [replayNonce, setReplayNonce] = useState(0);
  const [logoLoaded, setLogoLoaded] = useState(false);

  // Load real TDV school logo for the canvas renderer
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      logoImgRef.current = img;
      setLogoLoaded(true);
    };
    img.src = 'assets/tdv-logo.png';
  }, []);

  // Build exact BroadcastState for the original PL 2026 canvas engine
  const broadcastState = useMemo(() => {
    const st = cloneDefaultState();
    st.matchFormat = '5v5';
    st.league = 'TDV BAKI TÜRK LİSEYİ • LİQA';
    st.stage = String(match?.stage || '5V5 MATÇ').toUpperCase();
    st.venue = `${String(analytics?.stadium || 'BTL ARENA').toUpperCase()} • 5v5`;
    st.bgMode = 'pl2026';
    st.avatarStyle = 'silhouette';
    st.showHud = false; // the comparison is rendered as HTML below the canvas

    const codeA = String(match?.teamA || '10F').replace(/\s+/g, '').slice(0, 5).toUpperCase();
    const codeB = String(match?.teamB || '10H').replace(/\s+/g, '').slice(0, 5).toUpperCase();

    st.teamA = {
      ...st.teamA,
      name: `${codeA} SİNFİ`,
      code: codeA,
      formation: '1-2-1',
      coach: `${codeA} HEYƏTİ`,
      primary: colorA,
      secondary: '#FFFFFF',
      subs: (analytics?.benchA || []).map((b, i) => `${b.number || i + 12} ${b.name}`).join(', ') || 'Ehtiyat heyət',
      players: mapRosterToEngine(analytics?.lineupA, st.teamA.players)
    };

    st.teamB = {
      ...st.teamB,
      name: `${codeB} SİNFİ`,
      code: codeB,
      formation: '1-2-1',
      coach: `${codeB} HEYƏTİ`,
      primary: colorB,
      secondary: '#00FF85',
      subs: (analytics?.benchB || []).map((b, i) => `${b.number || i + 12} ${b.name}`).join(', ') || 'Ehtiyat heyət',
      players: mapRosterToEngine(analytics?.lineupB, st.teamB.players)
    };
    return st;
  }, [match?.id, match?.teamA, match?.teamB, match?.stage, analytics, colorA, colorB]);

  const comparison = useMemo(
    () => computeTacticalComparison(broadcastState.teamA, broadcastState.teamB),
    [broadcastState]
  );

  // Run the authentic 1920x1080 PL 2026 <canvas> head_to_head (Yan-Yana) broadcast engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    resetRenderTrailRuntime();

    const assets = {
      schoolLogo: logoImgRef.current || null,
      teamLogos: { A: null, B: null },
      playerPhotos: { A: [null, null, null, null, null], B: [null, null, null, null, null] }
    };

    let rafId = 0;
    const startTs = performance.now();
    // Settle cleanly at 5.2s inside head_to_head (10.5s total) where both teams & pitch are fully revealed
    const SETTLE_SEC = 5.2;

    const tick = (now) => {
      const elapsed = Math.min(SETTLE_SEC, (now - startTs) / 1000);
      try {
        renderBroadcastFrame(ctx, 1920, 1080, elapsed, 'head_to_head', broadcastState, assets);
      } catch (err) {
        console.error('PL2026 canvas render error:', err);
        return;
      }
      if (elapsed < SETTLE_SEC) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [broadcastState, logoLoaded, replayNonce]);

  return html`
    <div className="rounded-xl overflow-hidden border border-white/15 bg-[#0b0712] shadow-2xl relative">
      <div className="px-3.5 py-2 bg-[#14041f] border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <img src="assets/tdv-logo.png" alt="TDV" className="w-4 h-4 rounded-full bg-white p-0.5 object-contain" />
          <span className="font-broadcast text-xs uppercase tracking-widest text-white">
            PL 2026 STUDİO • <span className="text-[#00FF85]">5V5 YAN-YANA CANLI SXEM</span>
          </span>
        </div>
        <button
          type="button"
          onClick=${() => setReplayNonce((n) => n + 1)}
          className="px-2.5 py-1 rounded bg-[#38003C] hover:bg-[#5C0632] border border-[#00FF85]/50 text-[#00FF85] font-broadcast text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition"
        >
          <i className="fas fa-rotate-right text-[9px]"></i>
          <span>Yenidən Oynat</span>
        </button>
      </div>

      <!-- Exact 16:9 Native 1920x1080 PL 2026 Broadcast Canvas -->
      <div className="relative w-full aspect-video bg-[#0b0712]">
        <canvas
          ref=${canvasRef}
          width=${1920}
          height=${1080}
          className="w-full h-full block"
        ></canvas>
      </div>

      <${TacticalComparisonPanel}
        comparison=${comparison}
        teamA=${broadcastState.teamA}
        teamB=${broadcastState.teamB}
      />
    </div>
  `;
}
