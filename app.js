import { authService } from './services/authService.js';
import { SiteLogo } from './components/ui.js';
import UnifiedAuthBarrier from './components/UnifiedAuthBarrier.js';
import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import htm from 'htm';
import Dashboard from './components/Dashboard.js';
import Standings from './components/Standings.js';
import Matches from './components/Matches.js';
import Players from './components/Players.js';
import { IconHome, IconTable, IconBall, IconUsers, IconAdmin, IconCalendar, IconTrophy } from './components/icons.js';
import PlayerProfileModal from './components/PlayerProfileModal.js';
import TeamProfileModal from './components/TeamProfileModal.js';
import GlobalSearchModal from './components/GlobalSearchModal.js';
import { db } from './services/database.js';
import { t, getDivisionLabel, isMatchDivision, getDivisionsForYear } from './services/i18n.js';
import { verifyAdminPassword, isSessionValid, logoutAdmin } from './services/security.js';

const AdminDashboard = lazy(() => import('./components/AdminDashboard.js'));
const PublicAiChatbot = lazy(() => import('./components/PublicAiChatbot.js'));

const html = htm.bind(React.createElement);

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return html`
        <div className="tdv-surface p-8 text-center my-6 max-w-lg mx-auto">
          <div className="w-11 h-11 mx-auto mb-3 rounded-[10px] bg-rose-500/15 text-rose-500 flex items-center justify-center">
            <i className="fas fa-exclamation-triangle text-base" aria-hidden="true"></i>
          </div>
          <h3 className="text-base font-bold text-[var(--text-primary)] mb-1.5">Bölmə yüklənərkən xəta baş verdi</h3>
          <p className="text-xs text-[var(--status-loss)] font-mono bg-rose-500/10 p-3 rounded-[8px] border border-rose-500/20 break-words text-left mb-4">
            ${String(this.state.error?.message || this.state.error || 'Naməlum xəta')}
          </p>
          <div className="flex gap-2 justify-center flex-wrap">
            <button
              type="button"
              onClick=${() => this.setState({ hasError: false, error: null })}
              className="px-4 py-2 rounded-[8px] bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold cursor-pointer pressable"
            >
              Yenidən cəhd et
            </button>
            <button
              type="button"
              onClick=${() => {
                try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
                window.location.href = window.location.pathname + '?fresh=' + Date.now();
              }}
              className="px-4 py-2 rounded-[8px] bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)] text-xs font-semibold cursor-pointer pressable"
            >
              Keşi təmizlə
            </button>
          </div>
        </div>
      `;
    }
    return this.props.children;
  }
}

export default function App() {
  const [userSession, setUserSession] = useState(() => authService.getSession());
  const [isCheckingAuth, setIsCheckingAuth] = useState(() => !authService.getSession());

  useEffect(() => {
    const unsub = authService.subscribe((newSession) => {
      setUserSession(newSession);
      if (newSession) setIsCheckingAuth(false);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (isCheckingAuth) {
      const timer = setTimeout(() => setIsCheckingAuth(false), 400);
      return () => clearTimeout(timer);
    }
  }, [isCheckingAuth]);

  const [activeTab, setActiveTabState] = useState('dashboard');
  const [tabDirection, setTabDirection] = useState('none');
  const tabOrder = ['dashboard', 'standings', 'playoffs', 'matches', 'players', 'admin'];
  const [activeYear, setActiveYear] = useState('2022-2023');
  const [availableDivisions, setAvailableDivisions] = useState(() => getDivisionsForYear('2022-2023'));
  const [activeDivision, setActiveDivision] = useState(() => {
    const initDivs = getDivisionsForYear('2022-2023');
    return initDivs.includes('11') ? '11' : (initDivs[0] || '10-11');
  });
  const [years, setYears] = useState([]);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isAdminAuthorized, setIsAdminAuthorized] = useState(() => isSessionValid());
  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false);
  const [inputPassword, setInputPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [selectedPlayerProfile, setSelectedPlayerProfile] = useState(null);
  const [selectedTeamProfile, setSelectedTeamProfile] = useState(null);
  // True while Matches shows its desktop split view, which needs a wider workspace
  const [isMatchSplitOpen, setIsMatchSplitOpen] = useState(false);

  const [lang, setLang] = useState(() => localStorage.getItem('btl_language') || 'en');
  const [theme, setTheme] = useState(() => localStorage.getItem('btl_theme') || localStorage.getItem('tdv_theme') || 'dark');

  const handleTabChange = (tab) => {
    if (tab === activeTab) return;
    const prevIdx = tabOrder.indexOf(activeTab);
    const nextIdx = tabOrder.indexOf(tab);
    setTabDirection(nextIdx >= prevIdx ? 'right' : 'left');
    setActiveTabState(tab);
  };

  const handleLangChange = (newLang) => {
    setLang(newLang);
    localStorage.setItem('btl_language', newLang);
    document.documentElement.lang = newLang;
  };

  const applyTheme = (currentTheme) => {
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const shouldBeDark = currentTheme === 'dark' || (currentTheme === 'system' && prefersDark);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.content = shouldBeDark ? 'dark' : 'light';
    document.documentElement.classList.toggle('dark', shouldBeDark);
    document.documentElement.classList.toggle('light', !shouldBeDark);
    document.documentElement.style.colorScheme = shouldBeDark ? 'dark' : 'light';
  };

  const handleThemeChange = (newTheme) => {
    setTheme(newTheme);
    localStorage.setItem('btl_theme', newTheme);
    if (newTheme === 'dark' || newTheme === 'light') {
      localStorage.setItem('tdv_theme', newTheme);
    }
    applyTheme(newTheme);
  };

  const fetchYearsList = async () => {
    const allYears = await db.getYears();
    const sortedYears = [...(allYears || [])].sort((a, b) => String(b).localeCompare(String(a)));
    setYears(sortedYears);
    const targetYear = sortedYears.includes('2022-2023')
      ? '2022-2023'
      : (sortedYears[0] || '2022-2023');
    setActiveYear(targetYear);
    const divs = await db.getDivisions(targetYear);
    setAvailableDivisions(divs);
  };

  useEffect(() => {
    let isMounted = true;
    const syncDivisions = async () => {
      const divs = await db.getDivisions(activeYear);
      if (!isMounted) return;
      setAvailableDivisions(divs);
      if (!divs.includes(activeDivision)) {
        const compatible = divs.find(d => isMatchDivision(activeDivision, d));
        setActiveDivision(compatible || divs[0] || '11');
      }
    };
    syncDivisions();
    return () => { isMounted = false; };
  }, [activeYear]);

  useEffect(() => {
    applyTheme(theme);
    const mql = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    const listener = () => {
      const stored = localStorage.getItem('btl_theme') || 'system';
      if (stored === 'system') applyTheme('system');
    };
    if (mql && mql.addEventListener) {
      mql.addEventListener('change', listener);
      return () => mql.removeEventListener('change', listener);
    }
  }, [theme]);

  useEffect(() => {
    fetchYearsList();

    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash;
    const pathname = window.location.pathname;

    if (
      params.get('gate') === 'admin-secret-gate' ||
      params.get('admin') === 'true' ||
      hash === '#admin-secret-gate' ||
      hash === '#admin' ||
      pathname === '/admin-secret-gate' ||
      pathname.endsWith('/admin-secret-gate')
    ) {
      window.history.replaceState({}, document.title, '/');
      if (isSessionValid()) {
        handleTabChange('admin');
      } else {
        setAuthError('');
        setShowPasswordPrompt(true);
      }
    } else if (hash && hash.startsWith('#match/')) {
      handleTabChange('matches');
    }

    const handleHashChange = () => {
      if (window.location.hash && window.location.hash.startsWith('#match/')) {
        handleTabChange('matches');
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(prev => !prev);
      } else if (e.key === 'Escape') {
        setShowRulesModal(false);
        setShowContactModal(false);
        setShowPasswordPrompt(false);
        setIsProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    const result = await verifyAdminPassword(inputPassword);
    if (result.success) {
      setIsAdminAuthorized(true);
      setShowPasswordPrompt(false);
      setInputPassword('');
      handleTabChange('admin');
    } else {
      setAuthError(result.reason || 'Xəta: Yanlış şifrə!');
      if (result.isLocked) {
        setTimeout(() => {
          setShowPasswordPrompt(false);
          handleTabChange('dashboard');
        }, 3000);
      }
      setInputPassword('');
    }
  };

  const handleReloadYears = async () => { await fetchYearsList(); };

  const handleAdminLogout = () => {
    logoutAdmin();
    setIsAdminAuthorized(false);
    handleTabChange('dashboard');
  };

  const handleYearChange = async (newYear) => {
    setActiveYear(newYear);
    localStorage.setItem('btl_selected_year', newYear);
    const divs = await db.getDivisions(newYear);
    setAvailableDivisions(divs);
    if (!divs.includes(activeDivision)) {
      const compatible = divs.find(d => isMatchDivision(activeDivision, d));
      setActiveDivision(compatible || divs[0] || '11');
    }
  };

  const renderContent = () => {
    const curT = (k) => t(k, lang);
    switch (activeTab) {
      case 'dashboard':
        return html`<${Dashboard} setActiveTab=${handleTabChange} activeDivision=${activeDivision} activeYear=${activeYear} lang=${lang} t=${curT} onOpenPlayerProfile=${(name) => setSelectedPlayerProfile(name)} onOpenTeamProfile=${(cls) => setSelectedTeamProfile(cls)} />`;
      case 'standings':
        return html`<${Standings} initialViewMode="table" activeDivision=${activeDivision} activeYear=${activeYear} lang=${lang} t=${curT} onOpenPlayerProfile=${(name) => setSelectedPlayerProfile(name)} onOpenTeamProfile=${(cls) => setSelectedTeamProfile(cls)} />`;
      case 'playoffs':
        return html`<${Standings} initialViewMode="bracket" activeDivision=${activeDivision} activeYear=${activeYear} lang=${lang} t=${curT} onOpenPlayerProfile=${(name) => setSelectedPlayerProfile(name)} onOpenTeamProfile=${(cls) => setSelectedTeamProfile(cls)} />`;
      case 'matches':
        return html`<${Matches} onSplitChange=${setIsMatchSplitOpen} activeDivision=${activeDivision} activeYear=${activeYear} lang=${lang} t=${curT} onOpenPlayerProfile=${(name) => setSelectedPlayerProfile(name)} />`;
      case 'players':
        return html`<${Players} activeDivision=${activeDivision} activeYear=${activeYear} lang=${lang} t=${curT} onOpenPlayerProfile=${(name) => setSelectedPlayerProfile(name)} />`;
      case 'admin':
        return html`
          <${Suspense} fallback=${html`<div className="tdv-surface p-8 text-center text-xs text-[var(--text-muted)]">Admin panel yüklənir...</div>`}>
            <${AdminDashboard} activeDivision=${activeDivision} activeYear=${activeYear} lang=${lang} t=${curT} onYearsChanged=${handleReloadYears} onLogout=${handleAdminLogout} />
          <//>
        `;
      default:
        return html`<${Dashboard} setActiveTab=${handleTabChange} activeDivision=${activeDivision} activeYear=${activeYear} lang=${lang} t=${curT} onOpenPlayerProfile=${(name) => setSelectedPlayerProfile(name)} onOpenTeamProfile=${(cls) => setSelectedTeamProfile(cls)} />`;
    }
  };

  const navItems = [
    { id: 'dashboard', label: t('navHome', lang), Icon: IconHome },
    { id: 'standings', label: t('navStandings', lang), Icon: IconTable },
    { id: 'matches', label: t('navMatches', lang), Icon: IconBall },
    { id: 'players', label: t('navPlayers', lang), Icon: IconUsers }
  ];

  // Sliding underline indicator for desktop navigation
  const navRefs = useRef({});
  const [sliderStyle, setSliderStyle] = useState({ left: 0, width: 0, opacity: 0 });
  useEffect(() => {
    const updateSlider = () => {
      const visualTab = activeTab === 'playoffs' ? 'standings' : activeTab;
      const el = navRefs.current[visualTab];
      if (el) {
        setSliderStyle({ left: el.offsetLeft, width: el.offsetWidth, opacity: 1 });
      } else {
        setSliderStyle(prev => ({ ...prev, opacity: 0 }));
      }
    };
    updateSlider();
    window.addEventListener('resize', updateSlider);
    return () => window.removeEventListener('resize', updateSlider);
  }, [activeTab, lang]);

  const divisions = availableDivisions.map(divId => ({
    id: divId,
    label: getDivisionLabel(divId, lang)
  }));

  // Mandatory Auth Gate
  if (isCheckingAuth && !userSession) {
    return html`
      <div className="min-h-[100dvh] bg-[var(--bg-canvas)] flex flex-col items-center justify-center gap-3 text-[var(--text-primary)]">
        <${SiteLogo} className="w-10 h-10" />
        <p className="text-xs text-[var(--text-secondary)]">Vahid TDV girişi yoxlanılır...</p>
      </div>
    `;
  }

  if (!userSession) {
    return html`
      <${UnifiedAuthBarrier}
        lang=${lang}
        onLogin=${(session) => setUserSession(session)}
      />
    `;
  }

  return html`
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <!-- Top TDV Royal Purple Brand Header (Premier League style chrome over clean data canvas) -->
      <header className="sticky top-0 z-40 bg-[#28002C]/95 backdrop-blur-md border-b border-white/12 text-white no-print">
        <div className="max-w-[1200px] mx-auto px-3 sm:px-5">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center h-14 gap-2">

            <!-- Brand Mark -->
            <div className="flex items-center justify-self-start min-w-0">
              <button
                type="button"
                onClick=${() => handleTabChange('dashboard')}
                className="flex items-center gap-2.5 cursor-pointer pressable min-w-0"
              >
                <${SiteLogo} className="w-8 h-8" />
                <span className="font-display font-bold text-[15px] sm:text-base tracking-tight text-white whitespace-nowrap">
                  TDV <span className="text-[#22C55E]">Football</span>
                </span>
              </button>
            </div>

            <!-- Centered Desktop 4-Tab Nav with Sliding Accent Underline -->
            <nav className="hidden lg:flex items-center justify-self-center relative h-14 gap-1" aria-label="Primary navigation">
              ${navItems.map(item => {
                const isActive = activeTab === item.id || (item.id === 'standings' && activeTab === 'playoffs');
                const NavIcon = item.Icon;
                return html`
                  <button
                    key=${item.id}
                    type="button"
                    ref=${(el) => { navRefs.current[item.id] = el; }}
                    onClick=${() => handleTabChange(item.id)}
                    className=${`relative h-full px-3.5 text-[13px] font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                      isActive
                        ? 'text-white'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    <${NavIcon} className=${`w-4 h-4 ${isActive ? 'text-[#22C55E]' : 'opacity-75'}`} />
                    <span>${item.label}</span>
                  </button>
                `;
              })}
              <span
                aria-hidden="true"
                className="nav-slider-pill absolute bottom-0 left-0 h-[2.5px] rounded-full bg-[#22C55E] pointer-events-none"
                style=${{
                  transform: `translate3d(${sliderStyle.left}px, 0, 0)`,
                  width: `${sliderStyle.width}px`,
                  opacity: sliderStyle.opacity
                }}
              ></span>
            </nav>

            <!-- Right Utility Controls -->
            <div className="flex items-center justify-self-end gap-1.5 relative">
              <button
                type="button"
                onClick=${() => setIsSearchOpen(true)}
                aria-label=${lang === 'az' ? 'Axtarış' : 'Search'}
                title=${lang === 'az' ? 'Axtarış (Ctrl+K)' : 'Search (Ctrl+K)'}
                className="h-9 min-w-[36px] px-2.5 rounded-[8px] bg-white/10 hover:bg-white/15 text-white/90 hover:text-white border border-white/15 flex items-center gap-2 cursor-pointer pressable"
              >
                <i className="fas fa-magnifying-glass text-xs text-[#22C55E]" aria-hidden="true"></i>
                <span className="hidden sm:inline text-xs font-medium">${lang === 'az' ? 'Axtar' : 'Search'}</span>
                <kbd className="hidden md:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/30 text-white/70">Ctrl K</kbd>
              </button>

              <button
                type="button"
                onClick=${() => setIsProfileMenuOpen(prev => !prev)}
                aria-expanded=${isProfileMenuOpen}
                aria-label=${lang === 'az' ? 'Profil və ayarlar' : 'Profile and settings'}
                className=${`h-9 px-2 rounded-[8px] flex items-center gap-1.5 cursor-pointer pressable border ${
                  isProfileMenuOpen
                    ? 'bg-white/20 border-white/30 text-white'
                    : 'bg-white/10 border-white/15 text-white hover:bg-white/15'
                }`}
              >
                <span className="w-6 h-6 rounded-full bg-[#22C55E]/20 text-[#22C55E] flex items-center justify-center font-display font-bold text-[11px] uppercase">
                  ${userSession ? (userSession.fullName || userSession.username || 'T').slice(0, 1) : 'T'}
                </span>
                <i className=${`fas fa-chevron-${isProfileMenuOpen ? 'up' : 'down'} text-[9px] text-white/70`} aria-hidden="true"></i>
              </button>

              ${isProfileMenuOpen && html`
                <div className="fixed inset-0 z-40" onClick=${() => setIsProfileMenuOpen(false)}></div>
                <div className="absolute right-0 top-11 z-50 w-64 rounded-[12px] bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-2xl overflow-hidden animate-scaleIn" style=${{ transformOrigin: 'top right' }}>
                  <div className="px-3.5 py-3 border-b border-[var(--border-hairline)] flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center font-display font-bold text-xs shrink-0 uppercase">
                      ${userSession ? (userSession.fullName || userSession.username || 'T').slice(0, 1) : 'T'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        ${userSession ? (userSession.fullName || userSession.username) : 'TDV Qonaq'}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">
                        ${userSession?.schoolClass || (lang === 'az' ? 'Oyunçu profili' : 'Player profile')}
                      </div>
                    </div>
                  </div>

                  <div className="p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[var(--text-secondary)]">${lang === 'az' ? 'Dil' : 'Language'}</span>
                      <div className="flex items-center bg-[var(--bg-canvas)] border border-[var(--border-hairline)] rounded-[6px] p-0.5 gap-0.5">
                        <button type="button" onClick=${() => handleLangChange('az')} className=${`px-2.5 py-1 rounded-[4px] text-[11px] font-semibold cursor-pointer ${lang === 'az' ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}>AZ</button>
                        <button type="button" onClick=${() => handleLangChange('en')} className=${`px-2.5 py-1 rounded-[4px] text-[11px] font-semibold cursor-pointer ${lang === 'en' ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}>EN</button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[var(--text-secondary)]">${lang === 'az' ? 'Tema' : 'Theme'}</span>
                      <div className="flex items-center bg-[var(--bg-canvas)] border border-[var(--border-hairline)] rounded-[6px] p-0.5 gap-0.5">
                        <button type="button" onClick=${() => handleThemeChange('dark')} className=${`px-2.5 py-1 rounded-[4px] text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${theme === 'dark' || theme === 'system' ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}>
                          <i className="fas fa-moon text-[10px]" aria-hidden="true"></i>
                          <span>${lang === 'az' ? 'Tünd' : 'Dark'}</span>
                        </button>
                        <button type="button" onClick=${() => handleThemeChange('light')} className=${`px-2.5 py-1 rounded-[4px] text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${theme === 'light' ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}>
                          <i className="fas fa-sun text-[10px]" aria-hidden="true"></i>
                          <span>${lang === 'az' ? 'Açıq' : 'Light'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1">
                      ${isAdminAuthorized && html`
                        <button
                          type="button"
                          onClick=${() => { handleTabChange('admin'); setIsProfileMenuOpen(false); }}
                          className="w-full px-2.5 py-2 rounded-[8px] hover:bg-[var(--bg-subtle)] text-left text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2 cursor-pointer"
                        >
                          <${IconAdmin} className="w-3.5 h-3.5 text-[var(--accent)]" />
                          <span>${t('navAdmin', lang)}</span>
                        </button>
                      `}
                      ${userSession && html`
                        <button
                          type="button"
                          onClick=${() => { authService.logout(); setUserSession(null); setIsProfileMenuOpen(false); }}
                          className="w-full px-2.5 py-2 rounded-[8px] hover:bg-rose-500/15 text-left text-xs font-semibold text-[var(--status-loss)] flex items-center gap-2 cursor-pointer"
                        >
                          <i className="fas fa-sign-out-alt text-xs" aria-hidden="true"></i>
                          <span>${lang === 'az' ? 'Çıxış et' : 'Sign out'}</span>
                        </button>
                      `}
                    </div>
                  </div>
                </div>
              `}
            </div>
          </div>
        </div>

        <!-- Secondary Season & Division Filter Bar -->
        <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70">
          <div className="max-w-[1200px] mx-auto px-3 sm:px-5 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
            ${years.length > 0 && html`
              <div className="relative inline-flex items-center shrink-0">
                <div className="flex items-center gap-1.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] rounded-[7px] px-2.5 py-1.5 cursor-pointer pressable">
                  <${IconCalendar} className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span className="text-xs font-semibold tabular-nums text-[var(--text-primary)] whitespace-nowrap">${activeYear}</span>
                  <i className="fas fa-chevron-down text-[8px] text-[var(--text-muted)]" aria-hidden="true"></i>
                </div>
                <select
                  value=${activeYear}
                  onChange=${(e) => handleYearChange(e.target.value)}
                  aria-label=${lang === 'az' ? 'Mövsümü seçin' : 'Select season'}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                >
                  ${years.map(y => html`
                    <option key=${y} value=${y}>${y}</option>
                  `)}
                </select>
              </div>
            `}

            <span className="h-4 w-px bg-[var(--border-hairline)] shrink-0" aria-hidden="true"></span>

            <div className="flex items-center gap-1 shrink-0" role="tablist" aria-label="Division">
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] mr-1">
                <${IconTrophy} className="w-3.5 h-3.5" />
                <span>${lang === 'az' ? 'Liqa' : 'Division'}</span>
              </span>
              ${divisions.map(div => {
                const isSelected = activeDivision === div.id;
                return html`
                  <button
                    key=${div.id}
                    type="button"
                    role="tab"
                    aria-selected=${isSelected}
                    onClick=${() => setActiveDivision(div.id)}
                    className=${`px-3 py-1.5 rounded-[7px] text-xs font-semibold whitespace-nowrap cursor-pointer pressable border ${
                      isSelected
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-transparent'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    ${div.label}
                  </button>
                `;
              })}
            </div>
          </div>
        </div>
      </header>

      <!-- Main Workspace -->
      <!-- Inline max-width: the Tailwind CDN generates new classes late, which would skip the first transition -->
      <main
        className="flex-1 min-w-0 w-full mx-auto px-3 sm:px-5 py-4 sm:py-6 pb-24 lg:pb-10 transition-[max-width] duration-300 ease-out motion-reduce:transition-none"
        style=${{ maxWidth: isMatchSplitOpen ? '1680px' : '1200px' }}
      >
        <div
          key=${activeTab}
          className=${tabDirection === 'left' ? 'view-enter-left' : tabDirection === 'right' ? 'view-enter-right' : 'animate-fadeIn'}
        >
          <${ErrorBoundary}>
            ${renderContent()}
          <//>
        </div>
      </main>

      <!-- Minimal Footer -->
      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] py-5 text-xs text-[var(--text-muted)] pb-24 lg:pb-5 no-print">
        <div className="max-w-[1200px] mx-auto px-3 sm:px-5 flex flex-col sm:flex-row justify-between items-center gap-3 pr-3 lg:pr-20">
          <div className="flex items-center gap-2">
            <${SiteLogo} className="w-5 h-5" />
            <span>© 2026 TDV Bakı Türk Liseyi · ${t('allRightsReserved', lang)}</span>
          </div>
          <div className="flex items-center gap-4">
            <button type="button" onClick=${() => setShowRulesModal(true)} className="hover:text-[var(--text-primary)] transition-colors cursor-pointer font-medium">
              ${t('rulesBtn', lang)}
            </button>
            <button type="button" onClick=${() => setShowContactModal(true)} className="hover:text-[var(--text-primary)] transition-colors cursor-pointer font-medium">
              ${t('contactBtn', lang)}
            </button>
          </div>
        </div>
      </footer>

      <!-- Rules Modal -->
      ${showRulesModal && html`
        <div
          className="fixed inset-0 z-50 tdv-modal-backdrop flex items-center justify-center p-4 animate-fadeIn"
          onClick=${(e) => { if (e.target === e.currentTarget) setShowRulesModal(false); }}
        >
          <div role="dialog" aria-modal="true" className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-[12px] max-w-xl w-full max-h-[88dvh] flex flex-col overflow-hidden animate-scaleIn">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-hairline)]">
              <div>
                <h3 className="text-base font-display font-bold text-[var(--text-primary)]">${t('rulesModalTitle', lang)}</h3>
                <p className="text-xs text-[var(--text-muted)]">${t('rulesModalSubtitle', lang)}</p>
              </div>
              <button
                type="button"
                onClick=${() => setShowRulesModal(false)}
                aria-label="Bağla"
                className="w-8 h-8 rounded-[8px] bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] flex items-center justify-center cursor-pointer pressable"
              >
                <i className="fas fa-times text-xs" aria-hidden="true"></i>
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-4 divide-y divide-[var(--border-hairline)] text-xs leading-relaxed">
              <div className="pb-4">
                <h4 className="font-semibold text-sm text-[var(--text-primary)] mb-1">${lang === 'az' ? 'Turnir haqqında' : 'About the Championship'}</h4>
                <p className="text-[var(--text-secondary)]">
                  ${lang === 'az'
                    ? 'TDV Bakı Türk Liseyinin ənənəvi minifutbol çempionatı 2017-ci ildən keçirilir. Platformada bütün tarixi matçlar, cədvəllər, bombardirlər və Sofascore reytinqləri arxivləşdirilib.'
                    : 'The traditional mini-football championship of TDV Baku Turkish Lyceum has been held since 2017, tracking historical match records, standings, scorers, and Sofascore ratings.'}
                </p>
              </div>
              ${[1, 2, 3, 4, 5].map(n => html`
                <div key=${n} className="py-3.5">
                  <h4 className="font-semibold text-sm text-[var(--text-primary)] mb-1">${t(`rule${n}Title`, lang)}</h4>
                  <p className="text-[var(--text-secondary)]">${t(`rule${n}Desc`, lang)}</p>
                </div>
              `)}
            </div>
            <div className="px-5 py-3 border-t border-[var(--border-hairline)] flex justify-end">
              <button type="button" onClick=${() => setShowRulesModal(false)} className="px-4 py-2 rounded-[8px] bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold cursor-pointer pressable">
                ${t('closeBtn', lang)}
              </button>
            </div>
          </div>
        </div>
      `}

      <!-- Contact Modal -->
      ${showContactModal && html`
        <div
          className="fixed inset-0 z-50 tdv-modal-backdrop flex items-center justify-center p-4 animate-fadeIn"
          onClick=${(e) => { if (e.target === e.currentTarget) setShowContactModal(false); }}
        >
          <div role="dialog" aria-modal="true" className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-[12px] max-w-md w-full p-5 animate-scaleIn">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-display font-bold text-[var(--text-primary)]">${t('contactModalTitle', lang)}</h3>
                <p className="text-xs text-[var(--text-muted)]">${t('contactModalSubtitle', lang)}</p>
              </div>
              <button type="button" onClick=${() => setShowContactModal(false)} aria-label="Bağla" className="w-8 h-8 rounded-[8px] bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] flex items-center justify-center cursor-pointer pressable">
                <i className="fas fa-times text-xs" aria-hidden="true"></i>
              </button>
            </div>
            <div className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] mb-4">
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-xs text-[var(--text-muted)]">${t('contactEmailLabel', lang)}</span>
                <a href="mailto:orxannamazovld@gmail.com?subject=TDV%20BTL%20Futbol%20Turniri" className="text-xs font-semibold text-[var(--accent)] hover:underline break-all text-right">
                  orxannamazovld@gmail.com
                </a>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-xs text-[var(--text-muted)]">${lang === 'az' ? 'Məkan' : 'Location'}</span>
                <span className="text-xs font-semibold text-[var(--text-primary)] text-right">TDV Bakı Türk Liseyi</span>
              </div>
            </div>
            <div className="flex gap-2">
              <a href="mailto:orxannamazovld@gmail.com?subject=TDV%20BTL%20Futbol%20Turniri" className="flex-1 py-2.5 rounded-[8px] bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold text-center pressable">
                ${t('sendEmailBtn', lang)}
              </a>
              <button type="button" onClick=${() => setShowContactModal(false)} className="px-4 py-2.5 rounded-[8px] bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)] text-xs font-semibold cursor-pointer pressable">
                ${t('closeBtn', lang)}
              </button>
            </div>
          </div>
        </div>
      `}

      <!-- Admin Password Modal -->
      ${showPasswordPrompt && html`
        <div className="fixed inset-0 z-50 tdv-modal-backdrop flex items-center justify-center p-4 animate-fadeIn">
          <div role="dialog" aria-modal="true" className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-[12px] max-w-sm w-full p-5 animate-scaleIn">
            <h3 className="text-base font-display font-bold text-[var(--text-primary)] mb-1">Admin Girişi</h3>
            <p className="text-xs text-[var(--text-secondary)] mb-4">İdarəetmə panelinə daxil olmaq üçün şifrəni daxil edin.</p>
            <form onSubmit=${handlePasswordSubmit} className="space-y-3">
              <input
                type="password"
                required
                placeholder="Şifrə"
                value=${inputPassword}
                onChange=${(e) => setInputPassword(e.target.value)}
                className="w-full bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-sm rounded-[8px] px-3 py-2.5 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
              />
              ${authError && html`
                <div className="p-2.5 rounded-[8px] bg-rose-500/10 border border-rose-500/25 text-[var(--status-loss)] text-xs font-medium">
                  ${authError}
                </div>
              `}
              <div className="flex gap-2">
                <button type="submit" className="flex-1 py-2.5 rounded-[8px] bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold cursor-pointer pressable">
                  Daxil ol
                </button>
                <button
                  type="button"
                  onClick=${() => { setShowPasswordPrompt(false); setInputPassword(''); handleTabChange('dashboard'); }}
                  className="px-4 py-2.5 rounded-[8px] bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)] text-xs font-semibold cursor-pointer pressable"
                >
                  Ləğv et
                </button>
              </div>
            </form>
          </div>
        </div>
      `}

      <!-- Global Search Modal -->
      <${GlobalSearchModal}
        isOpen=${isSearchOpen}
        onClose=${() => setIsSearchOpen(false)}
        activeYear=${activeYear}
        onSelectPlayer=${(name) => { setIsSearchOpen(false); setSelectedPlayerProfile(name); }}
        onSelectClass=${(cName, yr) => {
          setIsSearchOpen(false);
          if (yr && yr !== activeYear) handleYearChange(yr);
          setSelectedTeamProfile(cName);
        }}
        onSelectMatch=${(m) => {
          setIsSearchOpen(false);
          if (m.year) handleYearChange(m.year);
          if (m.division) setActiveDivision(m.division);
          handleTabChange('matches');
        }}
        lang=${lang}
      />

      <!-- Team Profile Modal -->
      ${selectedTeamProfile && html`
        <${TeamProfileModal}
          teamName=${selectedTeamProfile}
          activeYear=${activeYear}
          onClose=${() => setSelectedTeamProfile(null)}
          onOpenPlayerProfile=${(name) => { setSelectedTeamProfile(null); setSelectedPlayerProfile(name); }}
        />
      `}

      <!-- Player Career Profile Modal -->
      <${PlayerProfileModal}
        playerName=${selectedPlayerProfile}
        onClose=${() => setSelectedPlayerProfile(null)}
        lang=${lang}
      />

      <!-- Public AI Chatbot (Lazy loaded) -->
      <${Suspense} fallback=${null}>
        <${PublicAiChatbot}
          activeYear=${activeYear}
          activeDivision=${activeDivision}
          lang=${lang}
        />
      <//>

      <!-- Mobile Bottom Navigation (4 tabs, >=52px tap targets, safe-area inset) -->
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-hairline)] px-1.5 pt-1 grid grid-cols-4 gap-0.5 no-print"
        style=${{ paddingBottom: 'max(8px, env(safe-area-inset-bottom, 8px))' }}
      >
        ${navItems.map(item => {
          const isActive = activeTab === item.id || (item.id === 'standings' && activeTab === 'playoffs');
          const NavIcon = item.Icon;
          return html`
            <button
              key=${item.id}
              type="button"
              onClick=${() => {
                handleTabChange(item.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className=${`relative flex flex-col items-center justify-center min-h-[52px] py-1 rounded-[8px] cursor-pointer pressable min-w-0 ${
                isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`}
            >
              ${isActive && html`
                <span aria-hidden="true" className="absolute top-0 left-1/3 right-1/3 h-[2px] rounded-full bg-[var(--accent)]"></span>
              `}
              <${NavIcon} className="w-[18px] h-[18px] mb-1" />
              <span className="text-[10px] font-semibold leading-none truncate w-full text-center px-0.5">${item.label}</span>
            </button>
          `;
        })}
      </nav>
    </div>
  `;
}
