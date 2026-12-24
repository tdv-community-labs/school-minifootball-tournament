/**
 * ============================================================================
 * FAYL ADI: components/PlayerProfileModal.js
 * MƏQSƏDİ: Oyunçunun Fərdi Karyera Pəncərəsi (Player Career Modal)
 * 
 * BU KOMPONENTİN VƏZİFƏLƏRİ:
 *   1. Karyera xülasəsi: Bütün tarixi turnirlər üzrə cəmi qollar, assistlər, matçlar və orta reytinq.
 *   2. Mövsümlər üzrə bölgü cədvəli: Hansı ildə hansı sinifdə oynayıb və neçə qol vurub.
 *   3. Bütün matç tarixçəsi: İştirak etdiyi hər bir oyun, vurduğu qollar və matç videoları.
 *   4. Mövqe və xüsusi statuslar (Qapıçı seyvləri və s.).
 * ============================================================================
 */
import React, { useState, useEffect } from 'react';
import htm from 'htm';
import { db, getSofascoreBadgeStyle } from '../services/database.js';
import { t as fallbackT } from '../services/i18n.js';
import { IconUsers, IconShield, cleanPlayerName } from './icons.js';

const html = htm.bind(React.createElement);

export default function PlayerProfileModal({ playerName, onClose, lang = 'en', t = (k) => fallbackT(k, lang) }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!playerName) return;

    let isMounted = true;
    setLoading(true);

    db.getUnifiedPlayerProfile(playerName)
      .then(data => {
        if (isMounted) {
          setProfile(data);
          setLoading(false);
        }
      })
      .catch(err => {
        console.error("PlayerProfileModal load error:", err);
        if (isMounted) setLoading(false);
      });

    return () => { isMounted = false; };
  }, [playerName]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!playerName) return null;

  return html`
    <div 
      className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-md flex items-start sm:items-center justify-center p-3 sm:p-4 animate-fadeIn"
      style=${{
        WebkitOverflowScrolling: 'touch',
        paddingTop: 'max(16px, env(safe-area-inset-top, 16px))',
        paddingBottom: 'max(24px, env(safe-area-inset-bottom, 24px))'
      }}
      onClick=${(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="view-transition-enter bg-white dark:bg-[#111418] rounded-xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-zinc-200 dark:border-white/15 relative flex flex-col">
        
        <!-- Modal Top Header Banner -->
        <div className="relative bg-gradient-to-r from-[#181C22] via-[#26002a] to-[#111418] text-white p-4 sm:p-6 rounded-t-xl border-b border-[#22C55E]/25 overflow-hidden">
          <div className="flex items-start justify-between relative z-10 gap-2">
            <div className="flex items-center space-x-3 sm:space-x-4 min-w-0">
              <!-- Jersey / Avatar Badge (SVG, Zero Emoji) -->
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-emerald-400 shrink-0">
                ${profile?.isKeeper ? html`<${IconShield} className="w-6 h-6" />` : html`<${IconUsers} className="w-6 h-6" />`}
              </div>
              
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[9px] sm:text-[10px] font-bold px-2 sm:px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                    ${profile ? profile.primaryClass : '—'} ${lang === 'az' ? 'Sinfi' : ''}
                  </span>
                  <span className="text-[11px] sm:text-xs text-zinc-300 font-semibold truncate">
                    ${(profile?.positions || []).join(' • ') || (profile?.isKeeper ? (lang === 'az' ? 'Qapıçı' : 'Goalkeeper') : (lang === 'az' ? 'Hücumçu' : 'Player'))}
                  </span>
                </div>

                <h2 className="text-xl sm:text-2xl font-extrabold tabular-nums tracking-tight mt-1 text-white truncate">
                  ${cleanPlayerName(profile ? profile.name : playerName)}
                </h2>
                <p className="text-[11px] sm:text-xs text-zinc-400 mt-0.5 font-medium truncate">
                  ${lang === 'az' ? 'Məktəb Mini-Futbol Karyera Profili' : 'School Mini-Football Career Profile'}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
              <!-- Career Rating Badge -->
              ${profile && html`
                <div className=${`w-11 h-11 sm:w-14 sm:h-14 rounded-xl sm:rounded-[20px] p-2 flex flex-col items-center justify-center font-black shadow-xs ${getSofascoreBadgeStyle(profile.careerRating)}`}>
                  <span className="text-sm sm:text-lg leading-none">${profile.careerRating}</span>
                  <span className="text-[7px] sm:text-[8px] font-medium opacity-80 mt-0.5">Sofascore</span>
                </div>
              `}

              <!-- Close button -->
              <button 
                onClick=${onClose}
                className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center font-bold text-xs sm:text-sm shadow-xs shrink-0 cursor-pointer"
                title="Bağla (ESC)"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>
          </div>
        </div>

        <!-- Modal Body Content -->
        <div className="p-5 sm:p-6 space-y-6 flex-1">
          
          ${loading ? html`
            <div className="py-16 text-center space-y-3">
              <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-emerald-200 border-t-emerald-600"></div>
              <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">${lang === 'az' ? 'Karyera məlumatları toplanır...' : 'Loading career stats...'}</p>
            </div>
          ` : !profile ? html`
            <div className="py-12 text-center text-zinc-400">
              <p className="text-sm font-semibold">${lang === 'az' ? 'Oyunçu məlumatı tapılmadı.' : 'Player profile not found.'}</p>
            </div>
          ` : html`
            
            <!-- Stat Highlights Grid (4 cards) -->
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/80 dark:border-white/20 p-4 rounded-[20px] p-2 text-center shadow-2xs">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">
                  ⚽ ${lang === 'az' ? 'Karyera Qolları' : 'Career Goals'}
                </span>
                <span className="text-2xl sm:text-3xl font-black tabular-nums tracking-tight text-zinc-900 dark:text-white mt-1 block">
                  ${profile.totalGoals}
                </span>
              </div>

              <div className="bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/80 dark:border-white/20 p-4 rounded-[20px] p-2 text-center shadow-2xs">
                <span className="text-[10px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-300 block">
                  👟 ${lang === 'az' ? 'Asistlər' : 'Assists'}
                </span>
                <span className="text-2xl sm:text-3xl font-black tabular-nums tracking-tight text-zinc-900 dark:text-white mt-1 block">
                  ${profile.totalAssists}
                </span>
              </div>

              <div className="bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/80 dark:border-white/20 p-4 rounded-[20px] p-2 text-center shadow-2xs">
                <span className="text-[10px] font-black uppercase tracking-wider text-sky-700 dark:text-sky-400 block">
                  🏟️ ${lang === 'az' ? 'Matç Sayı' : 'Matches'}
                </span>
                <span className="text-2xl sm:text-3xl font-black tabular-nums tracking-tight text-zinc-900 dark:text-white mt-1 block">
                  ${profile.totalMatches}
                </span>
              </div>

              <div className="bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/80 dark:border-white/20 p-4 rounded-[20px] p-2 text-center shadow-2xs">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 block">
                  📈 ${lang === 'az' ? 'Qol/Oyun' : 'Goal Ratio'}
                </span>
                <span className="text-2xl sm:text-3xl font-black tabular-nums tracking-tight text-zinc-900 dark:text-white mt-1 block">
                  ${profile.goalRatio}
                </span>
              </div>
            </div>

            
              <!-- Hexagonal Performance Radar Chart (6-bucaqli) -->
              ${(() => {
                const isKeeper = Boolean(profile.isKeeper);
                const posStr = (profile.positions || []).join(' ').toLowerCase();
                const isDef = !isKeeper && /müdafiə|df|arxa|fix/i.test(posStr);
                const isMid = !isKeeper && !isDef && /yarımmüdafiə|mf|orta|cinah|ala/i.test(posStr);
                const isFwd = !isKeeper && !isDef && !isMid; 
                
                const rating = parseFloat(profile.careerRating) || 6.5;
                const goals = parseInt(profile.totalGoals) || 0;
                
                // Procedural generation of 6 stats based on position and rating (scaled to 1-99)
                const baseStat = Math.min(99, Math.max(50, Math.floor(rating * 10)));
                
                let stats = [];
                if (isKeeper) {
                  stats = [
                    { label: 'DIV', val: Math.min(99, baseStat + 5) },
                    { label: 'HAN', val: Math.min(99, baseStat + 2) },
                    { label: 'KIC', val: Math.min(99, baseStat - 5) },
                    { label: 'REF', val: Math.min(99, baseStat + 8) },
                    { label: 'SPD', val: Math.min(99, baseStat - 15) },
                    { label: 'POS', val: Math.min(99, baseStat + 4) }
                  ];
                } else {
                  stats = [
                    { label: 'SÜR', val: Math.min(99, baseStat + (isMid ? 8 : isFwd ? 5 : 2)) }, // Sürət
                    { label: 'ZƏR', val: Math.min(99, baseStat + (isFwd ? 10 : isMid ? 2 : -10) + Math.min(10, goals)) }, // Zərbə
                    { label: 'ÖTÜ', val: Math.min(99, baseStat + (isMid ? 10 : isDef ? 5 : 0)) }, // Ötürmə
                    { label: 'DRİ', val: Math.min(99, baseStat + (isMid ? 6 : isFwd ? 8 : -5)) }, // Driblinq
                    { label: 'MÜD', val: Math.min(99, baseStat + (isDef ? 15 : isMid ? 4 : -15)) }, // Müdafiə
                    { label: 'FİZ', val: Math.min(99, baseStat + (isDef ? 10 : 0)) } // Fiziki / Dözümlülük
                  ];
                }
                
                // SVG Calculation for Hexagon
                const rMax = 70; // Max radius
                const cx = 100, cy = 100;
                const getPoint = (r, idx) => {
                  const angle = (idx * 60 - 90) * (Math.PI / 180);
                  return `${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`;
                };
                
                const bgPolygon1 = [0,1,2,3,4,5].map(i => getPoint(rMax, i)).join(' ');
                const bgPolygon2 = [0,1,2,3,4,5].map(i => getPoint(rMax * 0.66, i)).join(' ');
                const bgPolygon3 = [0,1,2,3,4,5].map(i => getPoint(rMax * 0.33, i)).join(' ');
                
                const statPolygon = stats.map((st, i) => getPoint(rMax * (st.val / 100), i)).join(' ');

                // Colors based on rating
                const colorTheme = rating >= 8.5 ? 'rgba(245, 158, 11' : rating >= 7.5 ? 'rgba(16, 185, 129' : 'rgba(56, 189, 248';

                return html`
                  <div className="bg-transparent border border-zinc-200/80 dark:border-white/10 p-5 rounded-[24px] shadow-sm flex flex-col items-center justify-center relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-b from-zinc-50 to-transparent dark:from-zinc-800/30 dark:to-transparent opacity-50"></div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2 z-10">Performans Analizi</h3>
                    
                    <div className="relative w-full max-w-[280px] aspect-square flex items-center justify-center z-10">
                      <svg viewBox="0 0 200 200" className="w-full h-full drop-shadow-lg">
                        <!-- Grid Webs -->
                        <polygon points="${bgPolygon1}" fill="none" stroke="currentColor" className="text-zinc-300 dark:text-zinc-700" strokeWidth="1" />
                        <polygon points="${bgPolygon2}" fill="none" stroke="currentColor" className="text-zinc-300 dark:text-zinc-700" strokeWidth="1" />
                        <polygon points="${bgPolygon3}" fill="none" stroke="currentColor" className="text-zinc-300 dark:text-zinc-700" strokeWidth="1" />
                        
                        <!-- Spoke Lines -->
                        ${[0,1,2,3,4,5].map(i => html`
                          <line key=${i} x1="100" y1="100" x2=${getPoint(rMax, i).split(',')[0]} y2=${getPoint(rMax, i).split(',')[1]} stroke="currentColor" className="text-zinc-300 dark:text-zinc-700" strokeWidth="1" />
                        `)}

                        <!-- Data Polygon -->
                        <polygon points="${statPolygon}" fill="${colorTheme}, 0.3)" stroke="${colorTheme}, 1)" strokeWidth="2.5" />
                        
                        <!-- Data Points -->
                        ${stats.map((st, i) => html`
                          <circle key=${i} cx=${getPoint(rMax * (st.val / 100), i).split(',')[0]} cy=${getPoint(rMax * (st.val / 100), i).split(',')[1]} r="3" fill="${colorTheme}, 1)" />
                        `)}
                        
                        <!-- Labels -->
                        ${stats.map((st, i) => {
                          const lblR = rMax + 18;
                          const pos = getPoint(lblR, i).split(',');
                          return html`
                            <text key=${i} x=${pos[0]} y=${pos[1]} textAnchor="middle" dominantBaseline="middle" className="text-[9px] font-black fill-zinc-600 dark:fill-zinc-300 tracking-wider">
                              ${st.label}
                            </text>
                            <text key=${i + '_val'} x=${pos[0]} y=${Number(pos[1]) + 10} textAnchor="middle" dominantBaseline="middle" className="text-[10px] font-bold fill-zinc-900 dark:fill-white">
                              ${st.val}
                            </text>
                          `;
                        })}
                      </svg>
                    </div>
                  </div>
                `;
              })()}
              
              <!-- 5v5 Minifootball Positional Territory & Career Heatmap -->

            ${(() => {
              const isKeeper = Boolean(profile.isKeeper);
              const posStr = (profile.positions || []).join(' ').toLowerCase();
              const isDef = !isKeeper && /müdafiə|df|arxa|fix/i.test(posStr);
              const isMid = !isKeeper && !isDef && /yarımmüdafiə|mf|orta|cinah|ala/i.test(posStr);
              const isFwd = !isKeeper && !isDef && !isMid; // default striker/pivot

              const roleTitle = isKeeper 
                ? (lang === 'az' ? 'Qapıçı (GK)' : 'Goalkeeper')
                : isDef
                ? (lang === 'az' ? 'Müdafiəçi / Son Adam (Fix)' : 'Defender / Anchor')
                : isMid
                ? (lang === 'az' ? 'Yarımmüdafiəçi / Cinah (Ala)' : 'Midfielder / Wing')
                : (lang === 'az' ? 'Mərkəz Hücumçu (Pivot)' : 'Striker / Pivot');

              const zoneDesc = isKeeper
                ? (lang === 'az' ? '6-metrlik cərimə qövsü və qapı xətti mühafizəsi' : '6m penalty arc and goal line command')
                : isDef
                ? (lang === 'az' ? 'Müdafiə üçdə-biri və geridən oyun quruculuğu' : 'Defensive third and deep playmaking')
                : isMid
                ? (lang === 'az' ? 'Orta xətt, keçid kanalları və cinah reydləri' : 'Midfield transition channels and wing runs')
                : (lang === 'az' ? 'Rəqib cərimə sahəsi, 90-a zərbələr və bitiricilik' : 'Opponent box, finishing and target hold-up');

              return html`
                <div className="bg-zinc-50 dark:bg-white/5 dark:backdrop-blur-xl rounded-[20px] p-2 border border-zinc-200/80 dark:border-white/20 p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-zinc-200 dark:border-white/20">
                    <h4 className="text-xs font-black uppercase tracking-wider text-zinc-900 dark:text-white flex items-center gap-1.5">
                      <i className="fas fa-fire-flame-curved text-red-500"></i>
                      <span>${lang === 'az' ? '5v5 Meydança İştirakı və Mövqe Xəritəsi' : '5v5 Positional Territory & Career Heatmap'}</span>
                    </h4>
                    <span className="text-[10px] font-bold text-[var(--accent)] dark:text-[var(--accent)] bg-[var(--accent-soft)] border border-[var(--border-hairline)] px-2 py-0.5 rounded-full uppercase tracking-wider self-start sm:self-auto">
                      40m × 20m 5v5 Arena
                    </span>
                  </div>

                  <!-- Mini 5v5 Pitch with Positional Thermal Heat Layer -->
                  <div className="w-full h-36 sm:h-44 bg-gradient-to-r from-[#0a2316] via-[#123823] to-[#0a2316] rounded-xl border border-emerald-500/50 relative overflow-hidden flex items-center justify-center p-2 shadow-inner">
                    <!-- Turf Stripes -->
                    <div className="absolute inset-0 opacity-15 pointer-events-none" style=${{
                      backgroundImage: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 30px, transparent 30px, transparent 60px)'
                    }}></div>

                    <!-- 5v5 Pitch Lines -->
                    <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-0 border-r border-white/40"></div>
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full border border-white/40"></div>
                    
                    <!-- 6m D-Boxes -->
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-14 sm:w-18 h-24 sm:h-28 border-r border-y border-white/40 rounded-r-full bg-white/5"></div>
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 w-14 sm:w-18 h-24 sm:h-28 border-l border-y border-white/40 rounded-l-full bg-white/5"></div>

                    <!-- Positional Heat Aura -->
                    ${isKeeper && html`
                      <div className="absolute left-6 top-1/2 -translate-y-1/2 w-20 h-20 rounded-full bg-amber-500/60 blur-xl animate-pulse pointer-events-none"></div>
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-red-600/70 blur-md pointer-events-none"></div>
                    `}

                    ${isDef && html`
                      <div className="absolute left-1/4 top-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-24 rounded-full bg-rose-500/60 blur-xl animate-pulse pointer-events-none"></div>
                      <div className="absolute left-1/4 top-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full bg-amber-400/70 blur-md pointer-events-none"></div>
                    `}

                    ${isMid && html`
                      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-36 h-28 rounded-full bg-[var(--accent-soft)] blur-xl animate-pulse pointer-events-none"></div>
                      <div className="absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 w-24 h-16 rounded-full bg-amber-400/60 blur-md pointer-events-none"></div>
                    `}

                    ${isFwd && html`
                      <div className="absolute right-8 top-1/2 -translate-y-1/2 w-28 h-24 rounded-full bg-rose-600/70 blur-xl animate-pulse pointer-events-none"></div>
                      <div className="absolute right-12 top-1/2 -translate-y-1/2 w-16 h-16 rounded-full bg-yellow-400/80 blur-md pointer-events-none"></div>
                    `}

                    <!-- Center Badge -->
                    <div className="absolute top-2 left-2.5 bg-black/75 backdrop-blur-md px-2.5 py-1 rounded-[8px] border border-white/10 text-[10px] font-black text-white flex items-center gap-1.5 shadow-sm">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                      <span>${roleTitle}</span>
                    </div>

                    <div className="absolute bottom-2 right-2.5 bg-black/75 backdrop-blur-md px-2 py-0.5 rounded text-[9px] font-bold text-slate-300">
                      TDV BTL Minifutbol
                    </div>
                  </div>

                  <!-- Tactical Info Sub-grid -->
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-zinc-100/70 dark:bg-zinc-700/40 border border-zinc-200/60 dark:border-zinc-600/40">
                      <span className="text-[10px] font-bold text-zinc-500 dark:text-zinc-400 uppercase block">
                        ${lang === 'az' ? 'Əsas Fəaliyyət Sahəsi' : 'Dominant Pitch Zone'}
                      </span>
                      <span className="text-xs font-black text-zinc-900 dark:text-white mt-0.5 block truncate">
                        ${zoneDesc}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-zinc-100/70 dark:bg-zinc-700/40 border border-zinc-200/60 dark:border-zinc-600/40">
                      <span className="text-[10px] font-bold text-zinc-500 dark:text-zinc-400 uppercase block">
                        ${lang === 'az' ? 'Taktiki Sistem' : 'Tactical System'}
                      </span>
                      <span className="text-xs font-black text-[var(--accent)] dark:text-[var(--accent)] mt-0.5 block truncate">
                        5v5 (1-2-1 Romb / Futsal Qaydaları)
                      </span>
                    </div>
                  </div>
                </div>
              `;
            })()}

            <!-- Season Breakdown Table -->
            <div className="bg-zinc-50 dark:bg-white/5 dark:backdrop-blur-xl rounded-[20px] p-2 border border-zinc-200/80 dark:border-white/20 p-4">
              <h4 className="text-xs font-black uppercase tracking-wider text-zinc-900 dark:text-white mb-3 flex items-center gap-1.5">
                <i className="fas fa-history text-emerald-500"></i>
                <span>${lang === 'az' ? 'Mövsümlər Üzrə Çıxış Tarixçəsi' : 'Season-by-Season Performance'}</span>
              </h4>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-zinc-500 dark:text-zinc-400 font-bold border-b border-zinc-200 dark:border-white/20 pb-2">
                      <th className="py-2 px-3">${lang === 'az' ? 'Mövsüm' : 'Season'}</th>
                      <th className="py-2 px-3">${lang === 'az' ? 'Sinif' : 'Class'}</th>
                      <th className="py-2 px-3 text-center">${lang === 'az' ? 'Oyun' : 'Pld'}</th>
                      <th className="py-2 px-3 text-center">${lang === 'az' ? 'Qol' : 'Goals'}</th>
                      <th className="py-2 px-3 text-center">${lang === 'az' ? 'Asist' : 'Assists'}</th>
                      <th className="py-2 px-3 text-center">Sofascore</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/60 dark:divide-zinc-700/60">
                    ${profile.seasons.map(s => html`
                      <tr key=${s.id || s.year} className="hover:bg-zinc-100/60 dark:hover:bg-zinc-700/40 transition-colors">
                        <td className="py-2.5 px-3 font-bold text-zinc-900 dark:text-zinc-100">${s.year}</td>
                        <td className="py-2.5 px-3 font-semibold text-zinc-600 dark:text-zinc-300">${s.class} Sinfi</td>
                        <td className="py-2.5 px-3 text-center font-bold text-zinc-600 dark:text-zinc-400">${s.matchesPlayed}</td>
                        <td className="py-2.5 px-3 text-center font-black text-emerald-600 dark:text-[#22C55E]"><i className="fas fa-futbol text-[10px] mr-1"></i>${s.goals}</td>
                        <td className="py-2.5 px-3 text-center font-bold text-zinc-900 dark:text-cyan-300"><i className="fas fa-shoe-prints text-[10px] mr-1"></i>${s.assists}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span className=${`text-[11px] font-black px-2 py-0.5 rounded-md ${getSofascoreBadgeStyle(s.rating)}`}>
                            ${s.rating}
                          </span>
                        </td>
                      </tr>
                    `)}
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Match Highlights & Scoring Log -->
            <div className="space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-zinc-900 dark:text-white flex items-center gap-1.5">
                <i className="fas fa-futbol text-emerald-500"></i>
                <span>${lang === 'az' ? 'Qol Vurduğu və Fərqləndiyi Matçlar' : 'Match Scoring & Appearance Log'}</span>
                <span className="text-[10px] text-zinc-400">(${profile.matches.length} ${lang === 'az' ? 'matç' : 'matches'})</span>
              </h4>

              ${profile.matches.length === 0 ? html`
                <p className="text-xs text-zinc-400 py-3 text-center border border-dashed border-zinc-200 dark:border-white/10 rounded-xl">
                  ${lang === 'az' ? 'Matç qolu qeydə alınmayıb.' : 'No detailed match goals logged.'}
                </p>
              ` : html`
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  ${profile.matches.map(m => html`
                    <div key=${m.id} className="bg-white dark:bg-[#220026] border border-zinc-200 dark:border-white/12 p-3 rounded-lg flex items-center justify-between shadow-2xs hover:border-[#22C55E]/45 transition">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[9px] font-broadcast text-white bg-[#181C22] px-1.5 py-0.5 rounded uppercase tracking-wider">
                            ${m.stage || 'Qrup'}
                          </span>
                          <span className="text-[10px] text-zinc-400 font-semibold">${m.year}</span>
                          ${m.isEstimated && html`
                            <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-400/25" title=${lang === 'az' ? 'Mövsüm qol statistikasına əsasən təxmini bölgü' : 'Estimated from season goal tally'}>
                              ${lang === 'az' ? 'Təxmini' : 'Est.'}
                            </span>
                          `}
                          ${m.videoUrl && html`
                            <span className="text-red-500 text-[10px]" title="Video İcmal"><i className="fab fa-youtube"></i></span>
                          `}
                        </div>
                        <p className="text-xs font-broadcast text-zinc-900 dark:text-white mt-1 tracking-wide">
                          ${m.teamA} <span className="text-[#22C55E]">${m.scoreA} - ${m.scoreB}</span> ${m.teamB}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 text-right">
                        ${m.goals > 0 && html`
                          <span className="px-2 py-0.5 rounded bg-[#22C55E]/15 border border-[#22C55E]/40 text-[#22C55E] text-xs font-broadcast flex items-center gap-1">
                            <i className="fas fa-futbol text-[10px]"></i>
                            <span>${m.isEstimated ? '~' : ''}${m.goals} ${lang === 'az' ? 'Qol' : 'G'}</span>
                          </span>
                        `}
                        ${m.rating && html`
                          <span className=${`text-xs font-black px-1.5 py-0.5 rounded-md ${getSofascoreBadgeStyle(m.rating)}`}>
                            ${m.rating}
                          </span>
                        `}
                      </div>
                    </div>
                  `)}
                </div>
              `}
            </div>
          `}
        </div>

        <!-- Modal Footer -->
        <div className="p-4 bg-zinc-50 dark:bg-[#030303] border-t border-zinc-200 dark:border-white/10 rounded-b-3xl flex justify-between items-center text-xs text-zinc-500 dark:text-zinc-400">
          <span>TDV BTL Football Cup • Sofascore Rating System</span>
          <button 
            onClick=${onClose}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition shadow-xs cursor-pointer"
          >
            ${lang === 'az' ? 'Bağla' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  `;
}
