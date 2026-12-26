/**
 * ============================================================================
 * FAYL ADI: components/PublicAiChatbot.js
 * MƏQSƏDİ: Sayt Ziyarətçiləri Üçün Üzən Süni İntellekt Çatbotu
 * 
 * BU KOMPONENTİN VƏZİFƏLƏRİ:
 *   1. Saytın sağ aşağı küncündə həmişə əlçatan interaktiv düymə və çat pəncərəsi.
 *   2. Ziyarətçilərin istənilən dildə (AZ, EN, RU, TR) suallarına Google Gemini AI ilə cavab.
 *   3. Cari mövsüm və kateqoriya kontekstini dərhal nəzərə alma.
 *   4. Hazır sürətli sual düymələri ("Bombardir kimdir?", "Lider kimdir?").
 * ============================================================================
 */
import React, { useState, useEffect, useRef } from 'react';
import htm from 'htm';
import { db } from '../services/database.js';
import { askPublicChatbot } from '../services/geminiAssistant.js';

const html = htm.bind(React.createElement);

export default function PublicAiChatbot({ activeYear = '2022-2023', activeDivision = '10-11', lang = 'az' }) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'model',
      text: lang === 'en' 
        ? 'Hello! I am TDV BTL Tournament AI Assistant. Ask me anything about standings, top scorers, or match schedules!' 
        : 'Salam! Mən TDV BTL Mini-Futbol Turnirinin AI köməkçisiyəm. Qrup cədvəli, bombardirlər və ya oyunlar barədə istənilən sualı verə bilərsiniz! ⚽'
    }
  ]);

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleSendMessage = async (e, directText = null) => {
    if (e) e.preventDefault();
    const textToSend = (directText || query).trim();
    if (!textToSend || isLoading) return;

    setQuery('');
    const newMsgs = [...messages, { role: 'user', text: textToSend }];
    setMessages(newMsgs);
    setIsLoading(true);

    try {
      // Gather real-time context from database
      const [allPlayers, allMatches, allClasses] = await Promise.all([
        db.getPlayers(activeYear),
        db.getMatches(activeYear),
        db.getClasses(activeYear)
      ]);

      // Calculate top 5 scorers
      const topScorers = [...allPlayers]
        .sort((a, b) => (b.goals || 0) - (a.goals || 0))
        .slice(0, 8)
        .map(p => ({ name: p.name, class: p.class, goals: p.goals || 0, assists: p.assists || 0 }));

      // Recent matches
      const recentMatches = [...allMatches]
        .slice(0, 6)
        .map(m => ({ teamA: m.teamA, teamB: m.teamB, scoreA: m.scoreA, scoreB: m.scoreB, stage: m.stage }));

      const contextData = {
        activeYear,
        activeDivision,
        totalPlayers: allPlayers.length,
        totalClasses: allClasses.length,
        totalMatches: allMatches.length,
        topScorers,
        recentMatches
      };

      const reply = await askPublicChatbot(textToSend, contextData);
      setMessages([...newMsgs, { role: 'model', text: reply }]);
    } catch (err) {
      console.error('Chatbot error:', err);
      setMessages([
        ...newMsgs,
        {
          role: 'model',
          text: lang === 'en' 
            ? 'Sorry, AI service is busy. Please try again in a moment.' 
            : 'Bağışlayın, hazırda AI xidməti məşğuldur. Zəhmət olmasa bir az sonra yenidən cəhd edin.'
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return html`
    <div 
      className="fixed bottom-20 right-3.5 lg:bottom-6 lg:right-6 z-40 font-sans pointer-events-none transition-colors duration-200"
      style=${{ marginBottom: 'max(0px, env(safe-area-inset-bottom, 0px))' }}
    >
      <!-- Floating Action Button (Compact 46x46 circle on mobile, pill on desktop) -->
      ${!isOpen && html`
        <button
          type="button"
          onClick=${() => setIsOpen(true)}
          className="pointer-events-auto group flex items-center justify-center gap-2 bg-gradient-to-r from-purple-700 via-purple-600 to-indigo-700 hover:from-purple-600 hover:to-indigo-600 text-white w-12 h-12 sm:w-auto sm:h-auto sm:px-4 sm:py-3 rounded-full shadow-2xl border border-[var(--border-hairline)] cursor-pointer pressable"
          title="Turnir AI Köməkçisi"
          aria-label="Turnir AI Köməkçisi"
        >
          <div className="relative">
            <span className="w-2 h-2 bg-emerald-400 rounded-full inline-block absolute -top-1 -right-1"></span>
            <i className="fas fa-robot text-base text-white"></i>
          </div>
          <span className="hidden sm:inline text-xs font-extrabold tracking-wide pr-0.5">Turnir AI</span>
        </button>
      `}

      <!-- Chat Window Modal -->
      ${isOpen && html`
        <div className="view-transition-enter pointer-events-auto w-[calc(100vw-1.5rem)] sm:w-[370px] max-w-[370px] h-[460px] sm:h-[510px] max-h-[72vh] bg-white dark:bg-[#121624] rounded-2xl shadow-2xl border border-zinc-200 dark:border-white/[0.1] flex flex-col overflow-hidden">
          
          <!-- Header -->
          <div className="bg-gradient-to-r from-[#1E1145] via-[#15192B] to-[#0E1E24] text-white p-4 flex items-center justify-between border-b border-white/[0.08]">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] flex items-center justify-center text-[var(--accent)] border border-[var(--border-hairline)]">
                <i className="fas fa-robot text-base"></i>
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="text-xs font-extrabold text-white tracking-wide">TDVBTLFOOTBALL AI</h4>
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                </div>
                <p className="text-[10px] text-purple-200/80">Canlı Turnir Köməkçisi (${activeYear})</p>
              </div>
            </div>
            
            <button
              type="button"
              onClick=${() => setIsOpen(false)}
              className="text-purple-200 hover:text-white w-8 h-8 rounded-xl flex items-center justify-center hover:bg-white/10 cursor-pointer pressable"
              aria-label="Close"
            >
              <i className="fas fa-times text-xs"></i>
            </button>
          </div>

          <!-- Quick Suggestion Pills (Zero Emoji) -->
          <div className="bg-zinc-50 dark:bg-[#0D101B] border-b border-zinc-200 dark:border-white/[0.07] px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px]">
            <button
              type="button"
              onClick=${(e) => handleSendMessage(e, 'Bu il kimlər liderdir və cədvəldə vəziyyət necədir?')}
              className="bg-white dark:bg-[#1A2033] hover:border-[var(--border-hairline)] text-zinc-800 dark:text-zinc-200 font-semibold px-2.5 py-1 rounded-lg whitespace-nowrap border border-zinc-200 dark:border-white/[0.09] cursor-pointer pressable"
            >
              Liderlər
            </button>
            <button
              type="button"
              onClick=${(e) => handleSendMessage(e, 'Bombardirlər kimdir və ən çox qolu kim vurub?')}
              className="bg-white dark:bg-[#1A2033] hover:border-emerald-400/50 text-zinc-800 dark:text-zinc-200 font-semibold px-2.5 py-1 rounded-lg whitespace-nowrap border border-zinc-200 dark:border-white/[0.09] cursor-pointer pressable"
            >
              Bombardirlər
            </button>
            <button
              type="button"
              onClick=${(e) => handleSendMessage(e, 'Son keçirilən oyunların nəticələri necə olub?')}
              className="bg-white dark:bg-[#1A2033] hover:border-[var(--border-hairline)] text-zinc-800 dark:text-zinc-200 font-semibold px-2.5 py-1 rounded-lg whitespace-nowrap border border-zinc-200 dark:border-white/[0.09] cursor-pointer pressable"
            >
              Son Matçlar
            </button>
          </div>

          <!-- Messages Scroll View -->
          <div role="log" aria-live="polite" className="flex-1 overflow-y-auto p-4 space-y-3 text-xs bg-zinc-50/50 dark:bg-[#0B0E17]/60">
            ${messages.map((m, idx) => html`
              <div key=${idx} className=${`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className=${`max-w-[85%] p-3 rounded-2xl text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-medium rounded-br-sm'
                    : 'bg-white dark:bg-[#1A2033] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 rounded-bl-sm whitespace-pre-line'
                }`}>
                  ${m.role === 'model' && html`
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-1">
                      TDV AI
                    </div>
                  `}
                  ${m.text}
                </div>
              </div>
            `)}

            ${isLoading && html`
              <div className="flex justify-start">
                <div className="bg-white dark:bg-[#1A2033] border border-zinc-200 dark:border-white/[0.08] rounded-2xl p-3 text-xs rounded-bl-sm flex items-center gap-2 text-zinc-700 dark:text-zinc-300 font-semibold">
                  <i className="fas fa-spinner fa-spin text-[var(--accent)]"></i>
                  <span>Analiz edilir...</span>
                </div>
              </div>
            `}
            <div ref=${messagesEndRef} />
          </div>

          <!-- Chat Input -->
          <form onSubmit=${handleSendMessage} className="p-3 bg-white dark:bg-[#121624] border-t border-zinc-200 dark:border-white/[0.08] flex items-center gap-2">
            <input
              type="text"
              value=${query}
              onChange=${(e) => setQuery(e.target.value)}
              placeholder=${lang === 'en' ? 'Ask a question...' : 'Turnir barədə sual yazın...'}
              className="flex-1 bg-zinc-100 dark:bg-[#1A2033] border border-zinc-300 dark:border-white/[0.1] text-zinc-900 dark:text-zinc-100 text-xs rounded-xl px-3 py-2.5 font-medium focus:outline-none focus:border-[var(--border-hairline)] placeholder-zinc-400"
              disabled=${isLoading}
            />
            <button
              type="submit"
              aria-label=${lang === 'en' ? 'Send message' : 'Mesajı göndər'}
              disabled=${isLoading || !query.trim()}
              className="w-10 h-10 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-ink)] flex items-center justify-center text-xs disabled:opacity-40 cursor-pointer pressable shrink-0"
            >
              <i className="fas fa-paper-plane"></i>
            </button>
          </form>

        </div>
      `}
    </div>
  `;
}
