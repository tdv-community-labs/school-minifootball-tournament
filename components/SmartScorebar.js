/**
 * ============================================================================
 * FAYL ADI: components/SmartScorebar.js
 * MƏQSƏDİ: Smart-Mogrt-Free-Scoreboard — 100% 1:1 Native 560x125 Port
 *   - Exact coordinates from Scorebar.tsx + ScoreContrast.tsx + Scoreboard.tsx
 *   - Local Pack Poppins ExtraBold TTF (0px ratio drift)
 *   - Scaled cleanly via CSS transform: scale(...)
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
  scale = 0.56,
  showCrest = true,
  className = ''
}) {
  const uid = useId().replace(/:/g, '');
  const codeA = String(homeCode || 'BTL').replace(/\s+/g, '').slice(0, 5).toUpperCase();
  const codeB = String(awayCode || 'RƏQ').replace(/\s+/g, '').slice(0, 5).toUpperCase();
  const sA = Number(homeScore ?? 0);
  const sB = Number(awayScore ?? 0);

  const NATIVE_W = 560;
  const NATIVE_H = 128;
  const packFont = '"Pack Poppins", "Poppins", sans-serif';

  const codeShadow =
    '0 -1px 0 rgba(255, 255, 255, 0.6), 0 1px 0 #101014, 0 2px 0 #0a0a0d, 0 3px 0 #050508, 0 4px 1px rgba(0, 0, 0, 0.9), 0 6px 8px rgba(0, 0, 0, 0.6), 0 10px 16px rgba(0, 0, 0, 0.4)';
  const scoreShadow =
    '0 -1.5px 0 rgba(255, 255, 255, 0.8), 0 1px 0 #18191f, 0 2px 0 #121318, 0 3px 0 #0d0d12, 0 4px 0 #08080c, 0 5px 0 #040406, 0 6px 1px rgba(0, 0, 0, 0.95), 0 8px 8px rgba(0, 0, 0, 0.75), 0 14px 20px rgba(0, 0, 0, 0.55), 0 20px 32px rgba(0, 0, 0, 0.35)';
  const clockShadow =
    '0 -1px 0 rgba(255, 255, 255, 0.5), 0 1px 0 #120014, 0 2px 0 #09000a, 0 3px 1px rgba(0, 0, 0, 0.9), 0 4px 6px rgba(0, 0, 0, 0.7), 0 8px 14px rgba(0, 0, 0, 0.45)';

  return html`
    <div
      className=${`inline-block select-none ${className}`}
      style=${{
        width: `${Math.round(NATIVE_W * scale)}px`,
        height: `${Math.round(NATIVE_H * scale)}px`,
        fontFamily: packFont
      }}
    >
      <div
        style=${{
          position: 'relative',
          width: `${NATIVE_W}px`,
          height: `${NATIVE_H}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          filter: 'drop-shadow(0 8px 20px rgba(0, 0, 0, 0.5)) drop-shadow(0 2px 5px rgba(0, 0, 0, 0.35))'
        }}
      >
        <!-- Exact 560x56 Colored Split Bar + Zigzag ScoreContrast SVG -->
        <div
          style=${{
            position: 'absolute',
            left: 0,
            top: 25,
            width: 560,
            height: 56,
            overflow: 'hidden',
            borderRadius: '12px 12px 0 0',
            display: 'flex'
          }}
        >
          <div style=${{ width: 280, height: 56, background: homeColor }}></div>
          <div style=${{ width: 280, height: 56, background: awayColor }}></div>
          <svg
            viewBox="0 0 240 56"
            preserveAspectRatio="none"
            style=${{ position: 'absolute', left: 160, top: 0, width: 240, height: 56 }}
          >
            <defs>
              <linearGradient id=${`${uid}-home`}>
                <stop stopColor="#171218" stopOpacity="0.5" />
                <stop offset="0.65" stopColor="#171218" stopOpacity="0.5" />
                <stop offset="1" stopColor="#171218" stopOpacity="0" />
              </linearGradient>
              <linearGradient id=${`${uid}-away`}>
                <stop stopColor="#ffffff" stopOpacity="0" />
                <stop offset="0.35" stopColor="#ffffff" stopOpacity="0.5" />
                <stop offset="1" stopColor="#ffffff" stopOpacity="0.5" />
              </linearGradient>
            </defs>
            <path d="M0 0H120V56H30L0 28H26Z" fill=${`url(#${uid}-home)`} />
            <path d="M120 0H205L235 28H209L240 56H120Z" fill=${`url(#${uid}-away)`} />
          </svg>
        </div>

        <!-- Exact Home Team Slot (left: 0, width: 186) -->
        <div
          style=${{
            position: 'absolute',
            left: 0,
            top: 25,
            width: 186,
            height: 56,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            color: '#ffffff',
            overflow: 'hidden'
          }}
        >
          ${showCrest && html`
            <img
              src="assets/tdv-logo.png"
              alt="TDV"
              style=${{
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: '#ffffff',
                padding: 2,
                objectFit: 'contain',
                filter: 'drop-shadow(0 2px 4px rgba(0, 0, 0, 0.65)) drop-shadow(0 4px 8px rgba(0, 0, 0, 0.4))'
              }}
            />
          `}
          <span
            style=${{
              fontSize: codeA.length > 3 ? 38 : showCrest ? 44 : 50,
              lineHeight: 1,
              letterSpacing: -1.5,
              fontWeight: 900,
              textShadow: codeShadow
            }}
          >
            ${codeA}
          </span>
        </div>

        <!-- Exact Away Team Slot (left: 374, width: 186) -->
        <div
          style=${{
            position: 'absolute',
            left: 374,
            top: 25,
            width: 186,
            height: 56,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            color: '#ffffff',
            overflow: 'hidden'
          }}
        >
          <span
            style=${{
              fontSize: codeB.length > 3 ? 38 : 46,
              lineHeight: 1,
              letterSpacing: -1.5,
              fontWeight: 900,
              textShadow: codeShadow
            }}
          >
            ${codeB}
          </span>
        </div>

        <!-- Exact Hanging Clock Pill (left: 202, top: 81, width: 156, height: 44) -->
        <div
          style=${{
            position: 'absolute',
            left: 202,
            top: 81,
            width: 156,
            height: 44,
            background: 'linear-gradient(180deg, #38003C 0%, #1c0020 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            borderRadius: '0 0 6px 6px',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.3), inset 0 -1px 0 rgba(0, 0, 0, 0.6)'
          }}
        >
          <span
            style=${{
              fontSize: 34,
              fontWeight: 900,
              letterSpacing: -0.8,
              fontVariantNumeric: 'tabular-nums',
              lineHeight: 1,
              textShadow: clockShadow
            }}
          >
            ${clockText}
          </span>
        </div>

        <!-- Exact Giant 3D Home Score (left: 162, top: 0, width: 76, height: 87) -->
        <div
          style=${{
            position: 'absolute',
            left: 162,
            top: 0,
            width: 76,
            height: 87,
            boxSizing: 'border-box',
            paddingRight: 4,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: sA > 9 ? 66 : 86,
            fontWeight: 900,
            letterSpacing: -4,
            lineHeight: 1,
            color: '#ffffff',
            fontVariantNumeric: 'tabular-nums',
            textShadow: scoreShadow
          }}
        >
          ${sA}
        </div>

        <!-- Exact Giant 3D Away Score (left: 322, top: 0, width: 76, height: 87) -->
        <div
          style=${{
            position: 'absolute',
            left: 322,
            top: 0,
            width: 76,
            height: 87,
            boxSizing: 'border-box',
            paddingRight: 4,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: sB > 9 ? 66 : 86,
            fontWeight: 900,
            letterSpacing: -4,
            lineHeight: 1,
            color: '#ffffff',
            fontVariantNumeric: 'tabular-nums',
            textShadow: scoreShadow
          }}
        >
          ${sB}
        </div>

        <!-- Exact Center TDV Crest (left: 242, top: 5, width: 76, height: 76) -->
        <div
          style=${{
            position: 'absolute',
            left: 242,
            top: 5,
            width: 76,
            height: 76,
            borderRadius: '50%',
            background: '#ffffff',
            padding: 3,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            filter: 'drop-shadow(0 2px 3px rgba(0, 0, 0, 0.75)) drop-shadow(0 6px 12px rgba(0, 0, 0, 0.55)) drop-shadow(0 12px 24px rgba(0, 0, 0, 0.4))'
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
