/**
 * ============================================================================
 * FAYL ADI: components/SmartScorebar.js
 * MƏQSƏDİ: Smart-Mogrt-Free-Scoreboard 3D Broadcast Scorebar (Pixel-Matched)
 *   - Home & Away colored halves with zigzag ScoreContrast SVG seam
 *   - Giant 3D-extruded white score digits hugging the centered TDV crest
 *   - Hanging #38003C PL Purple clock/FT pill cleanly below the crest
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
  const baseH = 78;

  const digit3DShadow =
    '0 -1.5px 0 rgba(255,255,255,0.85), 0 1px 0 #18191f, 0 2px 0 #121318, 0 3px 0 #0b0b0f, 0 4px 0 #050508, 0 5px 1px rgba(0,0,0,0.95), 0 8px 14px rgba(0,0,0,0.75)';
  const code3DShadow =
    '0 -0.5px 0 rgba(255,255,255,0.55), 0 1px 0 #101014, 0 2px 0 #07070a, 0 4px 8px rgba(0,0,0,0.7)';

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
            top: 15,
            width: 360,
            height: 38,
            borderRadius: '9px 9px 7px 7px',
            overflow: 'hidden',
            display: 'flex',
            boxShadow: '0 8px 24px rgba(0,0,0,0.7)'
          }}
        >
          <div style=${{ width: 180, height: 38, background: homeColor }}></div>
          <div style=${{ width: 180, height: 38, background: awayColor }}></div>

          <!-- Exact Zigzag ScoreContrast SVG from Smart-Mogrt -->
          <svg
            viewBox="0 0 240 56"
            preserveAspectRatio="none"
            style=${{
              position: 'absolute',
              left: 102,
              top: 0,
              width: 156,
              height: 38,
              pointerEvents: 'none'
            }}
          >
            <defs>
              <linearGradient id=${`${uid}-home`}>
                <stop stopColor="#171218" stopOpacity="0.52" />
                <stop offset="0.65" stopColor="#171218" stopOpacity="0.52" />
                <stop offset="1" stopColor="#171218" stopOpacity="0" />
              </linearGradient>
              <linearGradient id=${`${uid}-away`}>
                <stop stopColor="#ffffff" stopOpacity="0" />
                <stop offset="0.35" stopColor="#ffffff" stopOpacity="0.42" />
                <stop offset="1" stopColor="#ffffff" stopOpacity="0.42" />
              </linearGradient>
            </defs>
            <path d="M0 0H120V56H30L0 28H26Z" fill=${`url(#${uid}-home)`} />
            <path d="M120 0H205L235 28H209L240 56H120Z" fill=${`url(#${uid}-away)`} />
          </svg>
        </div>

        <!-- Hanging PL Purple Clock / Status Pill (Cleanly below crest) -->
        <div
          style=${{
            fontFamily: "'Poppins', 'PremierLeague-Bold', sans-serif",
            fontWeight: 800,
            position: 'absolute',
            left: 140,
            top: 52,
            width: 80,
            height: 24,
            paddingTop: 2,
            background: '#38003C',
            borderRadius: '0 0 8px 8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            fontSize: 12,
            letterSpacing: '0.8px',
            boxShadow: '0 6px 14px rgba(0,0,0,0.7)',
            border: '1px solid rgba(255,255,255,0.14)',
            borderTop: 'none'
          }}
        >
          ${clockText}
        </div>

        <!-- Home Team Code + Mini Crest -->
        <div
          style=${{
            position: 'absolute',
            left: 8,
            top: 15,
            width: 102,
            height: 38,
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
                width: 21,
                height: 21,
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
            style=${{
              fontFamily: "'Poppins', 'PremierLeague-Bold', sans-serif",
              fontSize: codeA.length > 4 ? 17 : 22,
              lineHeight: 1,
              fontWeight: 900,
              letterSpacing: '-0.8px',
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
            top: 15,
            width: 102,
            height: 38,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff'
          }}
        >
          <span
            style=${{
              fontFamily: "'Poppins', 'PremierLeague-Bold', sans-serif",
              fontSize: codeB.length > 4 ? 17 : 22,
              lineHeight: 1,
              fontWeight: 900,
              letterSpacing: '-0.8px',
              textShadow: code3DShadow
            }}
          >
            ${codeB}
          </span>
        </div>

        <!-- Giant 3D Extruded Home Score (Hugging Center Crest) -->
        <div
          className="tabular-nums"
          style=${{
            fontFamily: "'Poppins', 'PremierLeague-Bold', sans-serif",
            position: 'absolute',
            left: 112,
            top: 1,
            width: 48,
            height: 58,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: Number(sA) > 9 ? 36 : 50,
            fontWeight: 900,
            lineHeight: 1,
            letterSpacing: '-2.5px',
            color: '#ffffff',
            textShadow: digit3DShadow
          }}
        >
          ${sA}
        </div>

        <!-- Giant 3D Extruded Away Score (Hugging Center Crest) -->
        <div
          className="tabular-nums"
          style=${{
            fontFamily: "'Poppins', 'PremierLeague-Bold', sans-serif",
            position: 'absolute',
            left: 200,
            top: 1,
            width: 48,
            height: 58,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: Number(sB) > 9 ? 36 : 50,
            fontWeight: 900,
            lineHeight: 1,
            letterSpacing: '-2.5px',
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
            left: 159,
            top: 8,
            width: 42,
            height: 42,
            borderRadius: '50%',
            background: '#ffffff',
            padding: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 14px rgba(0,0,0,0.78)'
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
