/**
 * ============================================================================
 * FAYL ADI: components/PL2026LineupStage.js
 * MƏQSƏDİ: TDV BTL • PL 2026 Broadcast Lineup Studio Engine (4 Interactive Scenes)
 *   1. İNTRO       — PL 2026 Studio Matchup Intro + SmartScorebar
 *   2. KOMANDA A   — Beveled Roster Plate + 3D Perspective Glowing Pitch (Team A)
 *   3. KOMANDA B   — Beveled Roster Plate + 3D Perspective Glowing Pitch (Team B)
 *   4. 2D YAN-YANA — Head-to-Head 5v5 Tactical Pitch + Pinned SmartScorebar
 * ============================================================================
 */
import React, { useState, useEffect } from 'react';
import htm from 'htm';
import { getSofascoreBadgeStyle } from '../services/database.js';
import SmartScorebar from './SmartScorebar.js';

const html = htm.bind(React.createElement);

// 5v5 Vertical 3D Pitch coordinates for single-team broadcast showcase (GK bottom -> FWD top)
const SINGLE_TEAM_5V5_COORDS = [
  { x: 50, y: 86, role: 'GK' },
  { x: 50, y: 66, role: 'DEF' },
  { x: 24, y: 45, role: 'MID' },
  { x: 76, y: 45, role: 'MID' },
  { x: 50, y: 24, role: 'FWD' }
];

export default function PL2026LineupStage({
  match,
  analytics,
  colorA = '#5C0632',
  colorB = '#0057B8',
  onSelectPlayer,
  showAvgPositions = true
}) {
  const [scene, setScene] = useState('2d'); // 'intro' | 'teamA' | 'teamB' | '2d'
  const [isPlaying, setIsPlaying] = useState(false);

  const lineupA = analytics?.lineupA || [];
  const lineupB = analytics?.lineupB || [];
  const benchA = analytics?.benchA || [];
  const benchB = analytics?.benchB || [];
  const teamRatings = analytics?.teamRatings || { teamA: 7.6, teamB: 7.2 };

  // Auto-cycle broadcast scenes when Play is pressed
  useEffect(() => {
    if (!isPlaying) return;
    const order = ['intro', 'teamA', 'teamB', '2d'];
    const timer = setInterval(() => {
      setScene((prev) => {
        const nextIdx = (order.indexOf(prev) + 1) % order.length;
        if (nextIdx === 0) {
          setIsPlaying(false);
          return '2d';
        }
        return order[nextIdx];
      });
    }, 3200);
    return () => clearInterval(timer);
  }, [isPlaying]);

  const handlePlayTour = () => {
    setScene('intro');
    setIsPlaying(true);
  };

  const renderSingleTeamBroadcast = (teamName, teamColor, roster, bench, ratingVal, isAway = false) => {
    const accentGlow = isAway ? '#00FFFF' : '#00FF85';
    return html`
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch p-3 sm:p-5 relative z-10">
        <!-- LEFT 5 COLS: PL 2026 Beveled Broadcast Roster Plate -->
        <div
          className="lg:col-span-5 rounded-xl overflow-hidden flex flex-col justify-between"
          style=${{
            background: 'linear-gradient(180deg, rgba(22, 6, 36, 0.96) 0%, rgba(12, 3, 22, 0.98) 100%)',
            border: `1.5px solid ${accentGlow}66`,
            boxShadow: `0 0 28px ${accentGlow}1a`
          }}
        >
          <div>
            <!-- Top Strip -->
            <div
              className="px-3.5 py-2 text-[9px] font-broadcast uppercase tracking-[0.16em] text-white/90 border-b border-white/10"
              style=${{ background: `linear-gradient(90deg, ${teamColor} 0%, #240028 100%)` }}
            >
              TDV BAKI TÜRK LİSEYİ • LİQA • ${match.stage || '5V5'}
            </div>

            <!-- Team Identity Row -->
            <div className="px-4 py-3 flex items-center gap-3 border-b border-white/10">
              <div
                className="w-12 h-12 rounded-lg flex items-center justify-center font-broadcast text-base text-white shrink-0 shadow-lg"
                style=${{
                  background: `linear-gradient(135deg, ${teamColor} 0%, #19001B 100%)`,
                  border: `2px solid ${accentGlow}`,
                  clipPath: 'polygon(50% 0%, 100% 18%, 100% 72%, 50% 100%, 0% 72%, 0% 18%)'
                }}
              >
                ${String(teamName || '').slice(0, 4)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-broadcast text-xl sm:text-2xl text-white uppercase tracking-wide leading-none truncate">
                  ${teamName} SİNFİ
                </div>
                <div className="flex items-center gap-2 mt-1.5">
                  <span
                    className="px-2 py-0.5 rounded text-[10px] font-broadcast text-[#100014] uppercase"
                    style=${{ background: accentGlow }}
                  >
                    1-2-1 ROMB
                  </span>
                  <span className="text-[10px] font-broadcast text-white/65 uppercase">
                    ORTA REYTİNQ: ${ratingVal}
                  </span>
                </div>
              </div>
            </div>

            <!-- Start 5-lik Heyət -->
            <div className="px-3.5 pt-2.5 pb-3 space-y-1.5">
              <div className="text-[10px] font-broadcast uppercase tracking-widest mb-2" style=${{ color: accentGlow }}>
                START 5-LİK HEYƏT
              </div>
              ${roster.slice(0, 5).map((p, idx) => {
                const slot = SINGLE_TEAM_5V5_COORDS[idx] || { role: 'MID' };
                const isCaptain = idx === 1 || p.isMvp;
                return html`
                  <button
                    key=${p.id || idx}
                    type="button"
                    onClick=${() => onSelectPlayer && onSelectPlayer(p)}
                    className="w-full flex items-center justify-between gap-2 bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] rounded-md pr-2.5 overflow-hidden transition cursor-pointer group text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 flex items-center justify-center font-broadcast text-sm text-white shrink-0"
                        style=${{ background: teamColor }}
                      >
                        ${p.number || idx + 1}
                      </span>
                      <span className="font-broadcast text-xs sm:text-sm text-white uppercase tracking-wide truncate group-hover:text-[#00FF85] transition">
                        ${p.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      ${isCaptain && html`
                        <span className="w-4 h-4 rounded-sm bg-[#00FF85] text-[#100014] font-black text-[9px] flex items-center justify-center">
                          C
                        </span>
                      `}
                      ${p.goals > 0 && html`
                        <span className="text-[10px] font-broadcast text-[#00FF85] flex items-center gap-0.5">
                          <i className="fas fa-futbol text-[9px]"></i>${p.goals}
                        </span>
                      `}
                      <span className="text-[10px] font-broadcast uppercase text-white/55 w-7 text-right">
                        ${p.pos || slot.role}
                      </span>
                    </div>
                  </button>
                `;
              })}
            </div>
          </div>

          <!-- Subs Bar -->
          <div className="px-3.5 py-2.5 bg-black/35 border-t border-white/10">
            <div className="flex items-center gap-2 text-[10px] font-broadcast uppercase tracking-wider text-amber-400">
              <span className="px-1.5 py-0.5 rounded bg-amber-400/15 border border-amber-400/30">SUBS</span>
              <span className="text-white/60 truncate">
                ${bench.length > 0 ? bench.map((b) => b.name).join(' • ') : 'Ehtiyat oyunçular hazırdır'}
              </span>
            </div>
          </div>
        </div>

        <!-- RIGHT 7 COLS: 3D Perspective Glowing Broadcast Pitch (PL 2026 Studio) -->
        <div
          className="lg:col-span-7 relative flex items-center justify-center min-h-[340px] sm:min-h-[410px] overflow-hidden rounded-xl"
          style=${{ perspective: '860px' }}
        >
          <div
            className="w-[92%] h-[330px] sm:h-[385px] relative rounded-md overflow-hidden"
            style=${{
              transform: 'rotateX(22deg)',
              transformOrigin: 'center 62%',
              background:
                'repeating-linear-gradient(180deg, rgba(255,255,255,0.035) 0px, rgba(255,255,255,0.035) 36px, transparent 36px, transparent 72px), radial-gradient(circle at 50% 45%, #14432a 0%, #0a2617 70%, #06180f 100%)',
              border: `2px solid ${accentGlow}`,
              boxShadow: `0 0 36px ${accentGlow}33, inset 0 0 40px rgba(0,0,0,0.55)`
            }}
          >
            <!-- Top Luminous Goalframe -->
            <div
              className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-2.5 border-x-2 border-b-2 rounded-b"
              style=${{ borderColor: '#ffffff', boxShadow: `0 0 14px ${accentGlow}` }}
            ></div>
            <!-- Top Penalty Box -->
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-16 border-x border-b border-white/35"></div>
            <!-- Halfway Line & Center Circle -->
            <div className="absolute top-1/2 left-0 right-0 h-px bg-white/35"></div>
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border border-white/35"></div>
            <div
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full"
              style=${{ background: accentGlow, boxShadow: `0 0 10px ${accentGlow}` }}
            ></div>
            <!-- Bottom Penalty Box & Goalframe -->
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-48 h-16 border-x border-t border-white/35"></div>
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-24 h-2.5 border-x-2 border-t-2 border-white/80 rounded-t"></div>

            <!-- Starting-5 Broadcast Player Nodes -->
            ${roster.slice(0, 5).map((p, idx) => {
              const slot = SINGLE_TEAM_5V5_COORDS[idx] || { x: 50, y: 50 };
              return html`
                <button
                  key=${p.id || idx}
                  type="button"
                  onClick=${() => onSelectPlayer && onSelectPlayer(p)}
                  style=${{ left: `${slot.x}%`, top: `${slot.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer group z-20"
                >
                  <div className="relative">
                    <div
                      className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg flex flex-col items-center justify-center text-white font-broadcast shadow-xl group-hover:scale-110 transition-transform"
                      style=${{
                        background: `linear-gradient(180deg, ${teamColor} 0%, #150018 100%)`,
                        border: `2px solid ${accentGlow}`
                      }}
                    >
                      <span className="text-sm sm:text-base leading-none">${p.number || idx + 1}</span>
                      <span className="text-[8px] opacity-80 leading-none mt-0.5">${p.pos || slot.role}</span>
                    </div>
                    <span className=${`absolute -bottom-1.5 -right-2 text-[9px] font-black px-1.5 py-0.5 rounded shadow ${getSofascoreBadgeStyle(p.rating)}`}>
                      ${p.rating}
                    </span>
                  </div>
                  <span className="mt-2 px-2 py-0.5 rounded bg-[#100014]/90 border border-white/15 font-broadcast text-[10px] sm:text-[11px] text-white uppercase tracking-wide whitespace-nowrap max-w-[105px] truncate">
                    ${p.name}
                  </span>
                </button>
              `;
            })}
          </div>
        </div>
      </div>
    `;
  };

  return html`
    <div
      className="rounded-2xl overflow-hidden border border-white/15 shadow-2xl relative"
      style=${{
        background:
          'radial-gradient(circle at 20% 20%, rgba(92, 6, 50, 0.55) 0%, transparent 55%), radial-gradient(circle at 85% 80%, rgba(0, 255, 133, 0.14) 0%, transparent 50%), linear-gradient(135deg, #1b0426 0%, #0d0416 58%, #15031e 100%)'
      }}
    >
      <!-- Top Studio Header Strip -->
      <div className="px-4 py-2.5 bg-[#12031c]/90 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 relative z-20">
        <div className="flex items-center gap-2">
          <img src="assets/tdv-logo.png" alt="TDV" className="w-5 h-5 rounded-full bg-white p-0.5 object-contain" />
          <span className="font-broadcast text-xs sm:text-sm uppercase tracking-widest text-white">
            TDV BTL • <span className="text-[#00FF85]">PL 2026 LINEUP STUDİO</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-black/50 border border-[#00FF85]/35 text-[10px] font-broadcast uppercase tracking-wider text-white/90">
          <span className="w-1.5 h-1.5 rounded-full bg-[#00FF85]"></span>
          <span>BTL ARENA • 5V5</span>
        </div>
      </div>

      <!-- SCENE 1: BROADCAST INTRO -->
      ${scene === 'intro' && html`
        <div className="p-6 sm:p-10 min-h-[380px] flex flex-col items-center justify-center gap-6 relative overflow-hidden">
          <div className="pl-intro-cyan-slab left opacity-60"></div>
          <div className="pl-intro-cyan-slab right opacity-60"></div>

          <div className="relative z-10 text-center space-y-2">
            <span className="inline-block px-3 py-1 rounded bg-[#00FF85] text-[#100014] font-broadcast text-[11px] uppercase tracking-[0.2em]">
              TDV BTL LİQA • ${match.stage || 'MATÇ GÜNÜ'}
            </span>
            <h3 className="font-broadcast text-3xl sm:text-5xl text-white uppercase tracking-wider">
              ${match.teamA} <span className="text-[#00FF85]">VS</span> ${match.teamB}
            </h3>
            <p className="text-xs font-broadcast uppercase tracking-widest text-cyan-300">
              ${analytics?.stadium || 'TDV BTL ARENA'} • 5V5 MİNİFUTBOL
            </p>
          </div>

          <div className="relative z-10">
            <${SmartScorebar}
              homeCode=${match.teamA}
              awayCode=${match.teamB}
              homeScore=${match.scoreA}
              awayScore=${match.scoreB}
              homeColor=${colorA}
              awayColor=${colorB}
              clockText="FT"
              scale=${1}
            />
          </div>
        </div>
      `}

      <!-- SCENE 2: KOMANDA A 3D LINEUP -->
      ${scene === 'teamA' && renderSingleTeamBroadcast(match.teamA, colorA, lineupA, benchA, teamRatings.teamA, false)}

      <!-- SCENE 3: KOMANDA B 3D LINEUP -->
      ${scene === 'teamB' && renderSingleTeamBroadcast(match.teamB, colorB, lineupB, benchB, teamRatings.teamB, true)}

      <!-- SCENE 4: 2D YAN-YANA TACTICAL PITCH + PINNED SMART-MOGRT SCOREBAR -->
      ${scene === '2d' && html`
        <div className="p-3 sm:p-5">
          <div
            className="w-full h-[400px] sm:h-[465px] rounded-xl relative overflow-hidden shadow-2xl p-4"
            style=${{
              background:
                'repeating-linear-gradient(90deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 44px, transparent 44px, transparent 88px), radial-gradient(circle at 50% 50%, #15452b 0%, #0a2416 72%, #06170e 100%)',
              border: '2px solid rgba(0, 255, 133, 0.55)',
              boxShadow: 'inset 0 0 40px rgba(0,0,0,0.5)'
            }}
          >
            <!-- Pinned Top-Left Smart-Mogrt 3D Broadcast Scorebar -->
            <div className="absolute top-2.5 left-2.5 z-30 hidden sm:block">
              <${SmartScorebar}
                homeCode=${match.teamA}
                awayCode=${match.teamB}
                homeScore=${match.scoreA}
                awayScore=${match.scoreB}
                homeColor=${colorA}
                awayColor=${colorB}
                clockText="FT"
                scale=${0.72}
              />
            </div>

            <!-- Pitch Lines -->
            <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-0 border-r-2 border-white/45"></div>
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full border-2 border-white/45"></div>
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#00FF85] shadow-[0_0_10px_#00FF85]"></div>
            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-24 sm:w-36 h-44 sm:h-56 border-r-2 border-y-2 border-white/45 rounded-r-full bg-white/5 pointer-events-none"></div>
            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-24 sm:w-36 h-44 sm:h-56 border-l-2 border-y-2 border-white/45 rounded-l-full bg-white/5 pointer-events-none"></div>

            <!-- Team A Players -->
            ${lineupA.map((p) => html`
              <div
                key=${p.id}
                onClick=${() => onSelectPlayer && onSelectPlayer(p)}
                style=${{ left: `${p.x}%`, top: `${p.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer group z-20"
              >
                <div className="relative">
                  <div
                    style=${{ background: colorA }}
                    className="w-10 h-10 sm:w-12 sm:h-12 rounded-full text-white font-broadcast text-xs sm:text-sm flex items-center justify-center border-2 border-white shadow-[0_6px_18px_rgba(0,0,0,0.65)] group-hover:scale-110 transition-transform"
                  >
                    ${p.number}
                  </div>
                  <span className=${`absolute -bottom-1 -right-1 text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded shadow-md ${getSofascoreBadgeStyle(p.rating)}`}>
                    ${p.rating}
                  </span>
                  ${p.goals > 0 && html`
                    <span className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-[#00FF85] text-[#100014] text-[9px] font-black flex items-center justify-center shadow">
                      ${p.goals}
                    </span>
                  `}
                </div>
                ${showAvgPositions && p.avgVector && html`
                  <div className="absolute top-full mt-1 w-6 h-0.5 opacity-80 flex items-center justify-end" style=${{ background: colorA }}>
                    <span className="w-1 h-1 border-t-2 border-r-2 rotate-45" style=${{ borderColor: colorA }}></span>
                  </div>
                `}
                <span className="text-[10px] sm:text-xs font-broadcast uppercase text-white bg-[#100014]/85 border border-white/15 px-1.5 py-0.5 rounded mt-1 shadow text-center max-w-[96px] truncate">
                  ${p.name}
                </span>
              </div>
            `)}

            <!-- Team B Players -->
            ${lineupB.map((p) => html`
              <div
                key=${p.id}
                onClick=${() => onSelectPlayer && onSelectPlayer(p)}
                style=${{ left: `${p.x}%`, top: `${p.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer group z-20"
              >
                <div className="relative">
                  <div
                    style=${{ background: colorB }}
                    className="w-10 h-10 sm:w-12 sm:h-12 rounded-full text-white font-broadcast text-xs sm:text-sm flex items-center justify-center border-2 border-white shadow-[0_6px_18px_rgba(0,0,0,0.65)] group-hover:scale-110 transition-transform"
                  >
                    ${p.number}
                  </div>
                  <span className=${`absolute -bottom-1 -right-1 text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded shadow-md ${getSofascoreBadgeStyle(p.rating)}`}>
                    ${p.rating}
                  </span>
                  ${p.goals > 0 && html`
                    <span className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-[#00FF85] text-[#100014] text-[9px] font-black flex items-center justify-center shadow">
                      ${p.goals}
                    </span>
                  `}
                </div>
                ${showAvgPositions && p.avgVector && html`
                  <div className="absolute top-full mt-1 w-6 h-0.5 opacity-80 flex items-center justify-end" style=${{ background: colorB }}>
                    <span className="w-1 h-1 border-t-2 border-r-2 rotate-45" style=${{ borderColor: colorB }}></span>
                  </div>
                `}
                <span className="text-[10px] sm:text-xs font-broadcast uppercase text-white bg-[#100014]/85 border border-white/15 px-1.5 py-0.5 rounded mt-1 shadow text-center max-w-[96px] truncate">
                  ${p.name}
                </span>
              </div>
            `)}
          </div>
        </div>
      `}

      <!-- BOTTOM PL 2026 STUDIO TIMELINE / SCENE SWITCHER BAR -->
      <div className="px-3 sm:px-4 py-2.5 bg-[#0e0316] border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick=${() => (isPlaying ? setIsPlaying(false) : handlePlayTour())}
            className="w-8 h-8 rounded-lg bg-[#00FF85] hover:bg-[#33ff9d] text-[#100014] flex items-center justify-center shadow cursor-pointer pressable"
            title=${isPlaying ? 'Dayandır' : 'Broadcast Heyət Turunu Oynat'}
          >
            <i className=${`fas ${isPlaying ? 'fa-pause' : 'fa-play'} text-xs`}></i>
          </button>
          <span className="text-[11px] font-broadcast uppercase tracking-wider text-white/65 hidden sm:inline">
            ${isPlaying ? 'CANLI HEYƏT TƏQDİMATI...' : 'SƏHNƏ SEÇİN'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          ${[
            { id: 'intro', label: '1. İNTRO' },
            { id: 'teamA', label: `2. ${match.teamA}` },
            { id: 'teamB', label: `3. ${match.teamB}` },
            { id: '2d', label: '4. 2D YAN-YANA' }
          ].map((item) => html`
            <button
              key=${item.id}
              type="button"
              onClick=${() => {
                setIsPlaying(false);
                setScene(item.id);
              }}
              className=${`px-3 py-1.5 rounded-md font-broadcast text-[11px] uppercase tracking-wider whitespace-nowrap transition cursor-pointer ${
                scene === item.id
                  ? 'bg-[#00FFFF]/15 border border-[#00FFFF] text-[#00FFFF] shadow-[0_0_12px_rgba(0,255,255,0.2)]'
                  : 'bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10'
              }`}
            >
              ${item.label}
            </button>
          `)}
        </div>
      </div>
    </div>
  `;
}
