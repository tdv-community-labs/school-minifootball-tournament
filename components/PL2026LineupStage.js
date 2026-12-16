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
  cloneDefaultState
} from '../engines/pl2026-lineup-engine.js';

const html = htm.bind(React.createElement);

const POS_DEFAULTS = ['GK', 'DEF', 'MID', 'MID', 'FWD'];

function mapRosterToEngine(roster = [], fallbackPlayers = []) {
  const out = [];
  for (let i = 0; i < 5; i++) {
    const p = roster[i];
    const fb = fallbackPlayers[i] || { num: String(i + 1), name: `OYUNÇU ${i + 1}`, pos: POS_DEFAULTS[i] };
    const rawPos = String(p?.pos || fb.pos || POS_DEFAULTS[i]).toUpperCase();
    const pos = rawPos.includes('GK') || rawPos.includes('QAP')
      ? 'GK'
      : rawPos.includes('DEF') || rawPos.includes('MÜD')
        ? 'DEF'
        : rawPos.includes('FWD') || rawPos.includes('HÜC')
          ? 'FWD'
          : 'MID';
    out.push({
      num: String(p?.number || fb.num || i + 1),
      name: String(p?.name || fb.name || `OYUNÇU ${i + 1}`).toUpperCase(),
      pos,
      captain: Boolean(p?.isMvp || i === 1),
      photoZoom: 1,
      photoOffsetY: 0
    });
  }
  return out;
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

  // Run the authentic 1920x1080 PL 2026 <canvas> head_to_head (Yan-Yana) broadcast engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    resetRenderTrailRuntime();

    const assets = {
      schoolLogo: logoImgRef.current || null,
      crestA: null,
      crestB: null,
      photosA: {},
      photosB: {}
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

      <!-- Exact 16:9 Native 1920x1080 PL 2026 Broadcast Canvas (Fits Viewport Height) -->
      <div className="relative w-full aspect-video max-h-[64vh] mx-auto bg-[#0b0712] flex items-center justify-center">
        <canvas
          ref=${canvasRef}
          width=${1920}
          height=${1080}
          className="w-full h-full object-contain block"
        ></canvas>
      </div>
    </div>
  `;
}
