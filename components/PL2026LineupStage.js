/**
 * ============================================================================
 * FAYL ADI: components/PL2026LineupStage.js
 * MƏQSƏDİ: TDV BTL • PL 2026 Broadcast Side-by-Side 5v5 Lineup Stage
 *   - Direct 2D Yan-Yana glowing broadcast pitch for both teams
 *   - Pinned Smart-Mogrt 3D Broadcast Scorebar at top-left
 *   - Clickable player tokens with jersey number, rating & goal count
 * ============================================================================
 */
import React from 'react';
import htm from 'htm';
import { getSofascoreBadgeStyle } from '../services/database.js';
import SmartScorebar from './SmartScorebar.js';

const html = htm.bind(React.createElement);

export default function PL2026LineupStage({
  match,
  analytics,
  colorA = '#5C0632',
  colorB = '#0057B8',
  onSelectPlayer,
  showAvgPositions = true
}) {
  const lineupA = analytics?.lineupA || [];
  const lineupB = analytics?.lineupB || [];

  return html`
    <div
      className="rounded-xl overflow-hidden border border-white/15 shadow-2xl relative"
      style=${{
        background:
          'radial-gradient(circle at 20% 20%, rgba(92, 6, 50, 0.45) 0%, transparent 55%), linear-gradient(135deg, #1b0426 0%, #0d0416 60%, #15031e 100%)'
      }}
    >
      <!-- Top Studio Header Strip -->
      <div className="px-3.5 py-2 bg-[#12031c]/90 border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <img src="assets/tdv-logo.png" alt="TDV" className="w-4 h-4 rounded-full bg-white p-0.5 object-contain" />
          <span className="font-broadcast text-xs uppercase tracking-widest text-white">
            TDV BTL • <span className="text-[#00FF85]">5V5 YAN-YANA TƏRKİBLƏR</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-black/50 border border-[#00FF85]/35 text-[10px] font-broadcast uppercase tracking-wider text-white/85">
          <span className="w-1.5 h-1.5 rounded-full bg-[#00FF85]"></span>
          <span>BTL ARENA</span>
        </div>
      </div>

      <!-- 2D YAN-YANA GLOWING BROADCAST PITCH + PINNED SMART-MOGRT SCOREBAR -->
      <div className="p-2.5 sm:p-4">
        <div
          className="w-full h-[370px] sm:h-[430px] rounded-xl relative overflow-hidden shadow-2xl p-3"
          style=${{
            background:
              'repeating-linear-gradient(90deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 44px, transparent 44px, transparent 88px), radial-gradient(circle at 50% 50%, #15452b 0%, #0a2416 72%, #06170e 100%)',
            border: '2px solid rgba(0, 255, 133, 0.5)',
            boxShadow: 'inset 0 0 36px rgba(0,0,0,0.5)'
          }}
        >
          <!-- Pinned Top-Left Smart-Mogrt 3D Broadcast Scorebar -->
          <div className="absolute top-2 left-2 z-30 hidden sm:block">
            <${SmartScorebar}
              homeCode=${match.teamA}
              awayCode=${match.teamB}
              homeScore=${match.scoreA}
              awayScore=${match.scoreB}
              homeColor=${colorA}
              awayColor=${colorB}
              clockText="FT"
              scale=${0.66}
            />
          </div>

          <!-- Pitch Lines -->
          <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-0 border-r-2 border-white/45"></div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border-2 border-white/45"></div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#00FF85] shadow-[0_0_10px_#00FF85]"></div>
          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-24 sm:w-32 h-40 sm:h-52 border-r-2 border-y-2 border-white/45 rounded-r-full bg-white/5 pointer-events-none"></div>
          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-24 sm:w-32 h-40 sm:h-52 border-l-2 border-y-2 border-white/45 rounded-l-full bg-white/5 pointer-events-none"></div>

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
                  className="w-10 h-10 sm:w-11 sm:h-11 rounded-full text-white font-broadcast text-xs sm:text-sm flex items-center justify-center border-2 border-white shadow-[0_6px_16px_rgba(0,0,0,0.65)] group-hover:scale-110 transition-transform"
                >
                  ${p.number}
                </div>
                <span className=${`absolute -bottom-1 -right-1 text-[9px] font-black px-1.5 py-0.5 rounded shadow-md ${getSofascoreBadgeStyle(p.rating)}`}>
                  ${p.rating}
                </span>
                ${p.goals > 0 && html`
                  <span className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-[#00FF85] text-[#100014] text-[9px] font-black flex items-center justify-center shadow">
                    ${p.goals}
                  </span>
                `}
              </div>
              ${showAvgPositions && p.avgVector && html`
                <div className="absolute top-full mt-1 w-5 h-0.5 opacity-80 flex items-center justify-end" style=${{ background: colorA }}>
                  <span className="w-1 h-1 border-t-2 border-r-2 rotate-45" style=${{ borderColor: colorA }}></span>
                </div>
              `}
              <span className="text-[10px] sm:text-[11px] font-broadcast uppercase text-white bg-[#100014]/85 border border-white/15 px-1.5 py-0.5 rounded mt-1 shadow text-center max-w-[92px] truncate">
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
                  className="w-10 h-10 sm:w-11 sm:h-11 rounded-full text-white font-broadcast text-xs sm:text-sm flex items-center justify-center border-2 border-white shadow-[0_6px_16px_rgba(0,0,0,0.65)] group-hover:scale-110 transition-transform"
                >
                  ${p.number}
                </div>
                <span className=${`absolute -bottom-1 -right-1 text-[9px] font-black px-1.5 py-0.5 rounded shadow-md ${getSofascoreBadgeStyle(p.rating)}`}>
                  ${p.rating}
                </span>
                ${p.goals > 0 && html`
                  <span className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-[#00FF85] text-[#100014] text-[9px] font-black flex items-center justify-center shadow">
                    ${p.goals}
                  </span>
                `}
              </div>
              ${showAvgPositions && p.avgVector && html`
                <div className="absolute top-full mt-1 w-5 h-0.5 opacity-80 flex items-center justify-end" style=${{ background: colorB }}>
                  <span className="w-1 h-1 border-t-2 border-r-2 rotate-45" style=${{ borderColor: colorB }}></span>
                </div>
              `}
              <span className="text-[10px] sm:text-[11px] font-broadcast uppercase text-white bg-[#100014]/85 border border-white/15 px-1.5 py-0.5 rounded mt-1 shadow text-center max-w-[92px] truncate">
                ${p.name}
              </span>
            </div>
          `)}
        </div>
      </div>
    </div>
  `;
}
