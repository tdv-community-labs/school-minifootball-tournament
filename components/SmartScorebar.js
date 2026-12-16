/**
 * ============================================================================
 * FAYL ADI: components/SmartScorebar.js
 * MƏQSƏDİ: Smart-Mogrt-Free-Scoreboard 3D Broadcast Scorebar (Exact Port)
 *   - Home & Away colored halves with zigzag ScoreContrast SVG seam
 *   - Giant 3D-extruded white score digits popping above & below the bar
 *   - Centered TDV circular crest + hanging #38003C PL Purple clock/FT pill
 * ============================================================================
 */
import React, { useId } from 'react';
import htm from 'htm';

const html = htm.bind(React.createElement);

export default function SmartScorebar({
  homeCode = 'BTL',
  awayCode = 'RƏQ',
  homeScore = 0,
  awayScore = 0,
  homeColor = '#5C0632',
  awayColor = '#0057B8',
  clockText = 'FT',
  scale = 1,
  showCrest = true,
  className = ''
}) {
  const uid = useId().replace(/:/g, '');
  const codeA = String(homeCode || 'HOM').replace(/\s+/g, '').slice(0, 5).toUpperCase();
  const codeB = String(awayCode || 'AWY').replace(/\s+/g, '').slice(0, 5).toUpperCase();
  const sA = homeScore ?? 0;
  const sB = awayScore ?? 0;

  const baseW = 360;
  const baseH = 74;

  const digit3DShadow =
    '0 -1px 0 rgba(255,255,255,0.85), 0 1px 0 #18191f, 0 2px 0 #121318, 0 3px 0 #0a0a0e, 0 4px 1px rgba(0,0,0,0.92), 0 7px 12px rgba(0,0,0,0.7)';
  const code3DShadow =
    '0 -0.5px 0 rgba(255,255,255,0.55), 0 1px 0 #101014, 0 2px 0 #07070a, 0 4px 8px rgba(0,0,0,0.65)';

  return html`
    <div
      className=${`inline-block select-none ${className}`}
      style=${{
        width: `${Math.round(baseW * scale)}px`,
        height: `${Math.round(baseH * scale)}px`
      }}
    >
      <div
        style=${{
          width: `${baseW}px`,
          height: `${baseH}px`,
          position: 'relative',
          transform: `scale(${scale})`,
          transformOrigin: 'top left'
        }}
      >
        <!-- Main Split Colored Bar + Zigzag ScoreContrast Seam -->
        <div
          style=${{
            position: 'absolute',
            left: 0,
            top: 14,
            width: 360,
            height: 36,
            borderRadius: '8px 8px 6px 6px',
            overflow: 'hidden',
            display: 'flex',
            boxShadow: '0 8px 22px rgba(0,0,0,0.65)'
          }}
        >
          <div style=${{ width: 180, height: 36, background: homeColor }}></div>
          <div style=${{ width: 180, height: 36, background: awayColor }}></div>

          <!-- Exact Zigzag ScoreContrast SVG from Smart-Mogrt -->
          <svg
            viewBox="0 0 240 56"
            preserveAspectRatio="none"
            style=${{
              position: 'absolute',
              left: 102,
              top: 0,
              width: 156,
              height: 36,
              pointerEvents: 'none'
            }}
          >
            <defs>
              <linearGradient id=${`${uid}-home`}>
                <stop stopColor="#171218" stopOpacity="0.55" />
                <stop offset="0.65" stopColor="#171218" stopOpacity="0.55" />
                <stop offset="1" stopColor="#171218" stopOpacity="0" />
              </linearGradient>
              <linearGradient id=${`${uid}-away`}>
                <stop stopColor="#ffffff" stopOpacity="0" />
                <stop offset="0.35" stopColor="#ffffff" stopOpacity="0.35" />
                <stop offset="1" stopColor="#ffffff" stopOpacity="0.35" />
              </linearGradient>
            </defs>
            <path d="M0 0H120V56H30L0 28H26Z" fill=${`url(#${uid}-home)`} />
            <path d="M120 0H205L235 28H209L240 56H120Z" fill=${`url(#${uid}-away)`} />
          </svg>
        </div>

        <!-- Home Team Code + Mini Crest -->
        <div
          style=${{
            position: 'absolute',
            left: 6,
            top: 14,
            width: 104,
            height: 36,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            color: '#ffffff'
          }}
        >
          ${showCrest && html`
            <img
              src="assets/tdv-logo.png"
              alt="TDV"
              style=${{
                width: 20,
                height: 20,
                borderRadius: '50%',
                background: '#fff',
                objectFit: 'contain',
                padding: 1,
                flexShrink: 0,
                boxShadow: '0 2px 5px rgba(0,0,0,0.55)'
              }}
            />
          `}
          <span
            className="font-broadcast"
            style=${{
              fontSize: codeA.length > 4 ? 17 : 21,
              lineHeight: 1,
              fontWeight: 900,
              letterSpacing: '-0.5px',
              textShadow: code3DShadow
            }}
          >
            ${codeA}
          </span>
        </div>

        <!-- Away Team Code -->
        <div
          style=${{
            position: 'absolute',
            left: 250,
            top: 14,
            width: 104,
            height: 36,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff'
          }}
        >
          <span
            className="font-broadcast"
            style=${{
              fontSize: codeB.length > 4 ? 17 : 21,
              lineHeight: 1,
              fontWeight: 900,
              letterSpacing: '-0.5px',
              textShadow: code3DShadow
            }}
          >
            ${codeB}
          </span>
        </div>

        <!-- Hanging PL Purple Clock / Status Pill -->
        <div
          className="font-broadcast"
          style=${{
            position: 'absolute',
            left: 142,
            top: 49,
            width: 76,
            height: 22,
            background: '#38003C',
            borderRadius: '0 0 7px 7px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            fontSize: 12,
            letterSpacing: '0.8px',
            boxShadow: '0 6px 14px rgba(0,0,0,0.65)',
            border: '1px solid rgba(255,255,255,0.14)',
            borderTop: 'none'
          }}
        >
          ${clockText}
        </div>

        <!-- Giant 3D Extruded Home Score -->
        <div
          className="font-broadcast tabular-nums"
          style=${{
            position: 'absolute',
            left: 106,
            top: 0,
            width: 50,
            height: 56,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: Number(sA) > 9 ? 36 : 48,
            fontWeight: 900,
            lineHeight: 1,
            letterSpacing: '-2px',
            color: '#ffffff',
            textShadow: digit3DShadow
          }}
        >
          ${sA}
        </div>

        <!-- Giant 3D Extruded Away Score -->
        <div
          className="font-broadcast tabular-nums"
          style=${{
            position: 'absolute',
            left: 204,
            top: 0,
            width: 50,
            height: 56,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: Number(sB) > 9 ? 36 : 48,
            fontWeight: 900,
            lineHeight: 1,
            letterSpacing: '-2px',
            color: '#ffffff',
            textShadow: digit3DShadow
          }}
        >
          ${sB}
        </div>

        <!-- Centered TDV League Crest Between Giant 3D Digits -->
        <div
          style=${{
            position: 'absolute',
            left: 158,
            top: 8,
            width: 44,
            height: 44,
            borderRadius: '50%',
            background: '#ffffff',
            padding: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 14px rgba(0,0,0,0.75)'
          }}
        >
          <img
            src="assets/tdv-logo.png"
            alt="TDV BTL"
            style=${{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '50%' }}
          />
        </div>
      </div>
    </div>
  `;
}
