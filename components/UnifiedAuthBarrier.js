/**
 * TDV Community Labs — Unified Auth Gate Barrier (v2 Graphite Sports)
 * Full Dark & Light token support, WCAG 2.1 AA contrast, zero emojis.
 */

import React, { useState } from 'react';
import htm from 'htm';
import { authService } from '../services/authService.js?v=20260912_0125';

const html = htm.bind(React.createElement);

export default function UnifiedAuthBarrier({ onLogin, lang = 'az' }) {
  const [tab, setTab] = useState('login');

  const [loginUsername, setLoginUsername] = useState('');
  const [loginTeamClass, setLoginTeamClass] = useState('10A');
  const [loginPin, setLoginPin] = useState('');

  const [regFullName, setRegFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regTeamClass, setRegTeamClass] = useState('10A');
  const [regAvatar, setRegAvatar] = useState('FW');
  const [regPin, setRegPin] = useState('');
  const [regConfirmPin, setRegConfirmPin] = useState('');

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const playerTags = ['FW', 'MF', 'DF', 'GK', 'C', '10', '9', '7'];
  const teamList = ['11A', '11B', '11C', '11D', '10A', '10B', '10C', '9A', '9B', '8A', '8B', '7A', '6A', 'Məşqçi'];

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!loginUsername.trim()) {
      setError(lang === 'az' ? 'Zəhmət olmasa adınızı və ya oyunçu kodunuzu daxil edin.' : 'Please enter your name or player code.');
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      try {
        const session = authService.login(loginUsername, loginTeamClass, loginPin, loginTeamClass === 'Məşqçi' ? 'coach' : 'player');
        if (onLogin) onLogin(session);
      } catch (err) {
        setError(err.message || 'Giriş xətası');
      } finally {
        setIsLoading(false);
      }
    }, 350);
  };

  const handleRegisterSubmit = (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!regFullName.trim()) {
      setError(lang === 'az' ? 'Zəhmət olmasa ad və soyadınızı daxil edin.' : 'Please enter your full name.');
      return;
    }
    if (!regUsername.trim()) {
      setError(lang === 'az' ? 'Zəhmət olmasa istifadəçi adı təyin edin.' : 'Please enter a username.');
      return;
    }
    if (regPin && regConfirmPin && regPin !== regConfirmPin) {
      setError(lang === 'az' ? 'Daxil edilən şifrələr bir-birinə uyğun gəlmir.' : 'Passwords do not match.');
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      try {
        const session = authService.register({
          fullName: regFullName,
          username: regUsername,
          teamClass: regTeamClass,
          avatar: regAvatar,
          pin: regPin,
          role: regTeamClass === 'Məşqçi' ? 'coach' : 'player'
        });
        setSuccessMsg(lang === 'az' ? 'Oyunçu profili yaradıldı! Turnirə daxil olunur...' : 'Player profile created! Entering tournament...');
        setTimeout(() => {
          if (onLogin) onLogin(session);
        }, 500);
      } catch (err) {
        setError(err.message || 'Qeydiyyat zamanı xəta baş verdi.');
      } finally {
        setIsLoading(false);
      }
    }, 450);
  };

  const handleQuickLogin = (type) => {
    setIsLoading(true);
    setTimeout(() => {
      try {
        const session = authService.loginWithDemo(type);
        if (onLogin) onLogin(session);
      } catch (err) {
        setError(err.message || 'Sürətli giriş xətası');
      } finally {
        setIsLoading(false);
      }
    }, 300);
  };

  const inputClass =
    'w-full h-11 rounded-[8px] bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-base sm:text-xs font-medium text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors';

  return html`
    <div lang=${lang} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-y-auto overflow-x-hidden font-sans">

      <div className="relative z-10 w-full max-w-md p-6 sm:p-7 rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-5 my-auto">

        <!-- Header & Emblem -->
        <div className="text-center space-y-2.5">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-white border border-[var(--border-hairline)] p-1">
            <img
              src="assets/tdv-logo.png"
              alt="TDV BTL"
              className="w-full h-full object-contain"
            />
          </div>

          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-bold uppercase tracking-wider mb-1.5">
              <span className="live-dot"></span>
              ${lang === 'az' ? 'Vahid Ekosistem Profili · 1 Hesab' : 'Unified Ecosystem Profile · 1 Account'}
            </div>
            <h1 className="font-display text-2xl font-bold text-[var(--text-primary)] tracking-tight">TDV SPORTS</h1>
            <p className="text-xs text-[var(--text-secondary)] max-w-sm mx-auto leading-relaxed mt-1">
              ${lang === 'az'
                ? 'Tək profil Futbol Turniri, E-School, Games və Mafia portallarının hamısında keçərlidir.'
                : 'One profile works across Football, E-School, Games, and Mafia portals.'}
            </p>
          </div>
        </div>

        <!-- Sign In / Register Segmented Tabs -->
        <div className="flex p-1 rounded-[10px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)]" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected=${tab === 'login'}
            onClick=${() => { setTab('login'); setError(''); setSuccessMsg(''); }}
            className=${`flex-1 min-h-[40px] py-2 rounded-[7px] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer pressable ${
              tab === 'login'
                ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <i className="fas fa-arrow-right-to-bracket text-xs" aria-hidden="true"></i>
            <span>${lang === 'az' ? 'Vahid Giriş' : 'Sign In'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected=${tab === 'register'}
            onClick=${() => { setTab('register'); setError(''); setSuccessMsg(''); }}
            className=${`flex-1 min-h-[40px] py-2 rounded-[7px] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer pressable ${
              tab === 'register'
                ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <i className="fas fa-user-plus text-xs" aria-hidden="true"></i>
            <span>${lang === 'az' ? 'Profil Yarat' : 'Create Profile'}</span>
          </button>
        </div>

        <!-- Status Alerts -->
        ${error && html`
          <div role="alert" className="p-3 rounded-[8px] bg-rose-500/10 border border-rose-500/25 text-[var(--status-loss)] text-xs font-medium flex flex-col gap-1.5 animate-fadeIn">
            <div className="flex items-start gap-2">
              <i className="fas fa-triangle-exclamation mt-0.5 shrink-0" aria-hidden="true"></i>
              <span className="leading-snug">${error}</span>
            </div>
            ${(error.includes('qeydiyyat tapılmadı') || error.includes('qeydiyyatdan keçməyib')) && html`
              <button
                type="button"
                onClick=${() => { setTab('register'); setRegUsername(loginUsername); setRegFullName(loginUsername); setError(''); }}
                className="self-start text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                ${lang === 'az' ? 'İndi qeydiyyatdan keçin →' : 'Create a profile now →'}
              </button>
            `}
          </div>
        `}
        ${successMsg && html`
          <div role="status" className="p-3 rounded-[8px] bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold flex items-center gap-2 animate-fadeIn">
            <i className="fas fa-circle-check shrink-0" aria-hidden="true"></i>
            <span>${successMsg}</span>
          </div>
        `}

        <!-- TAB 1: SIGN IN -->
        ${tab === 'login' && html`
          <form onSubmit=${handleLoginSubmit} className="space-y-3.5">
            <div className="space-y-1">
              <label htmlFor="tdv-login-user" className="block text-xs font-semibold text-[var(--text-secondary)]">
                ${lang === 'az' ? 'Ad, Soyad və ya Oyunçu Kodu' : 'Name or Player ID'}
              </label>
              <div className="relative">
                <i className="fas fa-user absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] text-xs pointer-events-none" aria-hidden="true"></i>
                <input
                  id="tdv-login-user"
                  type="text"
                  value=${loginUsername}
                  onChange=${(e) => setLoginUsername(e.target.value)}
                  placeholder=${lang === 'az' ? 'Məs: Orxan Əliyev' : 'e.g. Alex Green'}
                  required
                  className=${`${inputClass} pl-9 pr-3`}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="tdv-login-class" className="block text-xs font-semibold text-[var(--text-secondary)]">
                ${lang === 'az' ? 'Sinif / Komanda' : 'Class / Team'}
              </label>
              <div className="relative">
                <i className="fas fa-shield-halved absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] text-xs pointer-events-none" aria-hidden="true"></i>
                <select
                  id="tdv-login-class"
                  value=${loginTeamClass}
                  onChange=${(e) => setLoginTeamClass(e.target.value)}
                  className=${`${inputClass} pl-9 pr-8 appearance-none cursor-pointer`}
                >
                  ${teamList.map(cls => html`
                    <option key=${cls} value=${cls}>${cls === 'Məşqçi' ? (lang === 'az' ? 'Məşqçi / Müəllim' : 'Coach / Teacher') : `${cls} Komandası`}</option>
                  `)}
                </select>
                <i className="fas fa-chevron-down absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] text-[10px] pointer-events-none" aria-hidden="true"></i>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="tdv-login-pin" className="block text-xs font-semibold text-[var(--text-secondary)]">
                ${lang === 'az' ? 'Giriş Şifrəsi və ya PİN' : 'PIN / Password'}
              </label>
              <div className="relative">
                <i className="fas fa-lock absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] text-xs pointer-events-none" aria-hidden="true"></i>
                <input
                  id="tdv-login-pin"
                  type="password"
                  value=${loginPin}
                  onChange=${(e) => setLoginPin(e.target.value)}
                  placeholder="••••••••"
                  className=${`${inputClass} pl-9 pr-3`}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled=${isLoading}
              className="w-full min-h-[44px] py-2.5 rounded-[8px] bg-[var(--accent)] hover:opacity-95 text-[var(--accent-ink)] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer pressable mt-1"
            >
              ${isLoading ? html`<i className="fas fa-circle-notch fa-spin text-xs" aria-hidden="true"></i>` : html`<i className="fas fa-arrow-right-to-bracket text-xs" aria-hidden="true"></i>`}
              <span>${isLoading ? (lang === 'az' ? 'Yoxlanılır...' : 'Verifying...') : (lang === 'az' ? 'Turnirə daxil ol' : 'Enter Tournament')}</span>
            </button>
          </form>
        `}

        <!-- TAB 2: REGISTER -->
        ${tab === 'register' && html`
          <form onSubmit=${handleRegisterSubmit} className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="tdv-reg-name" className="block text-xs font-semibold text-[var(--text-secondary)]">
                ${lang === 'az' ? 'Ad və Soyad' : 'Full Name'}
              </label>
              <input
                id="tdv-reg-name"
                type="text"
                value=${regFullName}
                onChange=${(e) => setRegFullName(e.target.value)}
                placeholder=${lang === 'az' ? 'Məs: Elmir Qasımov' : 'e.g. John Doe'}
                required
                className=${`${inputClass} px-3`}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="tdv-reg-user" className="block text-xs font-semibold text-[var(--text-secondary)]">
                ${lang === 'az' ? 'İstifadəçi Adı (Oyunçu Kodu)' : 'Username / Player ID'}
              </label>
              <input
                id="tdv-reg-user"
                type="text"
                value=${regUsername}
                onChange=${(e) => setRegUsername(e.target.value)}
                placeholder=${lang === 'az' ? 'Məs: elmir_forvard' : 'e.g. striker99'}
                required
                className=${`${inputClass} px-3`}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="tdv-reg-class" className="block text-xs font-semibold text-[var(--text-secondary)]">
                ${lang === 'az' ? 'Komanda / Sinif' : 'Team / Class'}
              </label>
              <select
                id="tdv-reg-class"
                value=${regTeamClass}
                onChange=${(e) => setRegTeamClass(e.target.value)}
                className=${`${inputClass} px-3 cursor-pointer`}
              >
                ${teamList.map(cls => html`
                  <option key=${cls} value=${cls}>${cls === 'Məşqçi' ? (lang === 'az' ? 'Məşqçi / Müəllim' : 'Coach / Teacher') : `${cls} Komandası`}</option>
                `)}
              </select>
            </div>

            <div className="space-y-1">
              <span className="block text-xs font-semibold text-[var(--text-secondary)]">
                ${lang === 'az' ? 'Mövqe / Nömrə Nişanı' : 'Position / Shirt Tag'}
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                ${playerTags.map(tag => html`
                  <button
                    key=${tag}
                    type="button"
                    onClick=${() => setRegAvatar(tag)}
                    className=${`min-w-[36px] h-9 px-2 rounded-[7px] font-display text-xs font-bold cursor-pointer pressable border ${
                      regAvatar === tag
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-transparent'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    ${tag}
                  </button>
                `)}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label htmlFor="tdv-reg-pin" className="block text-xs font-semibold text-[var(--text-secondary)]">
                  ${lang === 'az' ? 'Şifrə / PİN' : 'PIN'}
                </label>
                <input
                  id="tdv-reg-pin"
                  type="password"
                  value=${regPin}
                  onChange=${(e) => setRegPin(e.target.value)}
                  placeholder="••••••••"
                  className=${`${inputClass} px-3`}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="tdv-reg-confirm" className="block text-xs font-semibold text-[var(--text-secondary)]">
                  ${lang === 'az' ? 'Təkrarı' : 'Confirm'}
                </label>
                <input
                  id="tdv-reg-confirm"
                  type="password"
                  value=${regConfirmPin}
                  onChange=${(e) => setRegConfirmPin(e.target.value)}
                  placeholder="••••••••"
                  className=${`${inputClass} px-3`}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled=${isLoading}
              className="w-full min-h-[44px] py-2.5 rounded-[8px] bg-[var(--accent)] hover:opacity-95 text-[var(--accent-ink)] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer pressable mt-1"
            >
              ${isLoading ? html`<i className="fas fa-circle-notch fa-spin text-xs" aria-hidden="true"></i>` : html`<i className="fas fa-user-check text-xs" aria-hidden="true"></i>`}
              <span>${isLoading ? (lang === 'az' ? 'Yaradılır...' : 'Creating...') : (lang === 'az' ? 'Profil yarat və daxil ol' : 'Create Profile & Enter')}</span>
            </button>
          </form>
        `}

        <!-- Quick 1-Click Access -->
        <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
          <div className="text-[11px] font-semibold text-[var(--text-muted)] text-center uppercase tracking-wider">
            ${lang === 'az' ? 'Sürətli oyunçu girişi' : 'Quick player access'}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick=${() => handleQuickLogin('player-10a')}
              className="min-h-[44px] px-2 py-2 rounded-[8px] bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-center cursor-pointer pressable flex flex-col items-center justify-center gap-1"
            >
              <i className="fas fa-futbol text-xs text-[var(--accent)]" aria-hidden="true"></i>
              <span className="text-[11px] font-semibold text-[var(--text-primary)] truncate w-full">10A Oyunçusu</span>
            </button>
            <button
              type="button"
              onClick=${() => handleQuickLogin('player-11b')}
              className="min-h-[44px] px-2 py-2 rounded-[8px] bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-center cursor-pointer pressable flex flex-col items-center justify-center gap-1"
            >
              <i className="fas fa-trophy text-xs text-[var(--accent)]" aria-hidden="true"></i>
              <span className="text-[11px] font-semibold text-[var(--text-primary)] truncate w-full">11B Oyunçusu</span>
            </button>
            <button
              type="button"
              onClick=${() => handleQuickLogin('coach')}
              className="min-h-[44px] px-2 py-2 rounded-[8px] bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-center cursor-pointer pressable flex flex-col items-center justify-center gap-1"
            >
              <i className="fas fa-clipboard-list text-xs text-[var(--accent)]" aria-hidden="true"></i>
              <span className="text-[11px] font-semibold text-[var(--text-primary)] truncate w-full">Məşqçi</span>
            </button>
          </div>
        </div>

        <!-- Back to Hub -->
        <div className="text-center pt-0.5">
          <a
            href="https://tdv-community-labs.github.io/tdv-hub/"
            className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors inline-flex items-center gap-1.5"
          >
            <i className="fas fa-arrow-left text-[10px]" aria-hidden="true"></i>
            <span>${lang === 'az' ? 'TDV Mərkəzi Qovşağına qayıt' : 'Back to Central Hub'}</span>
          </a>
        </div>

      </div>
    </div>
  `;
}
