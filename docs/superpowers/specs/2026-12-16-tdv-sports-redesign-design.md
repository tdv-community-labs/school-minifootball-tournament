# TDV Sports Minifutbol — Sofascore-Grade Redesign Spec

**Date:** 2026-12-16
**Project:** `school-minifootball-tournament` (TDV Bakı Türk Liseyi Minifutbol Portalı)
**Stack:** Static ES Modules (`React` + `htm` + Tailwind CSS), Firebase/Firestore, Vercel, Service Worker (`sw.js`)

---

## 1. Intent & Why

TDV BTL Minifutbol portalı məktəbin futbol turnirləri üçün **arxiv, nəticə izləmə və xəbər bülleteni** mərkəzidir. Hazırkı interfeysdə:
- Naviqasiya artıq/boş bölmələrlə dolub-daşmış, dil qarışıqlığı və AI slop mətnlər/emojilər yaranmışdı.
- `Dashboard.js` (Home) boş KPI kartları ilə yer tutur, halbuki real dəyər `Standings`, `Matches` və `Players` datasındadır.
- `sw.js` cache-first strategiyası yeni deploy-ları istifadəçilərə gecikdirir.
- Animasiyalar `transition: all` istifadə edir, touch cihazlarda hover ilişir, mobil ölçüdə sıxılma və daşma riskləri var.

Məqsəd: **Sofascore tipli sürətli, data-öncəlikli (data-first) turnir interfeysi + səliqəli xəbər bülleteni**, bənövşəyi + yaşıl məktəb palitrası və TDV BTL loqosu qorunmaqla, mobildə və desktopda qüsursuz işləyən dizayn yaratmaq.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **4 təmiz əsas bölmə:** `Home`, `Standings` (Cədvəl + Pley-off), `Matches`, `Players`. Admin icazəsi olanda yuxarı sağda kompakt ikon düymə.
- **Sofascore-tipli Home ekranı:** Açılan kimi real data görünsün — kompakt TDV BTL loqolu mövsüm/diviziya başlığı, dərhal altında 2 sütunlu (mobildə 1 sütun) grid:
  - **Sol / Əsas axın:** Son matçlar (canlı hesab kartları, klikləyəndə 5v5 Matç Analizi modalı açılır) + Mini Cədvəl (Top 5 komanda, tam cədvələ 1 klik keçid).
  - **Sağ / Yan axın:** **Xəbər Bülleteni** (real elanlar / turnir xəbərləri, boş olduqda saxta xəbər əvəzinə səliqəli "Yeni elan yoxdur" və ya cari mövsüm xülasəsi) + Mövsüm Liderləri (Top 3 Sofascore Reytinq & Top 3 Bombardir).
- **Güclü `Standings`:** Qrup cədvəlləri (sıralama, forma/xal vurğusu, mobil-dostu kompakt cədvəl) və Pley-off ağacı arasında ani, axıcı tab keçidi.
- **0 Emoji — Yalnız SVG ikonlar:** Bütün `⚽`, `👟`, `🏟️`, `🏆`, `🔥`, `📈` emojiləri təmiz, eyni stroke qalınlıqlı inline SVG ikonlarla əvəz olunur.
- **Seçilmiş Vizual Stil — Athletic Broadcast (Premier League / TV Yayım):**
  - **Tipografiya:** `Barlow Condensed` (600–800 — başlıqlar, hesablar, bölmə adları) + `Barlow` (400–600 — cədvəllər, xəbərlər, `tabular-nums`).
  - **Forma & Səthlər:** Yumru `rounded-2xl/3xl` "AI balon" kartları ləğv olunur — kəskin, memari `6–8px` künclü bloklar (`rounded-lg`), 1px dəqiq struktur xətləri, dərin tünd fon (`#0A0B0F` canvas, `#12141C` card, `#1A1D28` elevated), Light mode dəstəyi ilə.
  - **Bənövşəyi + Yaşıl Palitra & TDV Loqosu:**
    - Əsas brend aksenti: Royal Purple (`#7C3AED` / `#8B5CF6`)
    - Qələbə / Canlı / Yüksək reytinq aksenti: Emerald Green (`#10B981` / `#34D399`)
    - TDV BTL məktəb loqosu (`assets/tdv-logo.png`) həm header-də, həm də Home başlığında zərif şəkildə qorunur.
- **Bölmələr Arası UI/UX Transformasiyalar & Animasiyalar (Emil Kowalski / UI-UX Pro Max):**
  - **Bölmə keçidləri (`Home` ↔ `Standings` ↔ `Matches` ↔ `Players`):** Sürətli, kəsintisiz view transformasiyası (`opacity: 0 → 1`, `translateY(8px) → 0`, yüngül `blur(2px) → 0`, 220ms `cubic-bezier(0.23, 1, 0.32, 1)`).
  - **Sürüşən Aktiv Göstərici (Sliding Pill / Underline):** Desktop naviqasiyada, mobil alt barda və Standings (Cədvəl ↔ Pley-off) keçidində hamar `transform` keçidi.
  - **Stagger girişlər:** Matç kartları və cədvəl/lider sətirləri 35ms fasilə ilə kaskad şəkildə açılır (interaksiyanı bloklamadan).
  - **Fiziki klik hissi:** Bütün düymə və kliklənən kartlarda `:active { transform: scale(0.97); }` (140ms `ease-out`).
  - **GPU-only & Accessibility:** `transition: all` qadağandır; hover effektləri `@media (hover: hover) and (pointer: fine)` içindədir; `@media (prefers-reduced-motion: reduce)` tam dəstəklənir.
- **Mobil-First Qüsursuzluq:**
  - 375px enində sıfır horizontal scroll (`overflow-x: clip`).
  - Aşağıda 4 düyməlik sabit mobile bottom-bar (min 44×44px touch hədəfləri, `env(safe-area-inset-bottom)`).
  - Mobil header-də diviziya və il seçiciləri tək sətirdə rahat sürüşdürülən (horizontal snap pills) formada.
- **Service Worker (`sw.js`) düzəlişi:** HTML/JS/CSS faylları üçün **Network-First (cache fallback)** və versiya yenilənməsi (`tdv-tournament-v2`).

### Non-Goals
- "Şərəf Zalı / Records" bölməsi (gələcəkdə detallı analiz və tarixi rekordlar yığılanda ayrıca əlavə olunacaq).
- "Bazar & Liderlər", "Fanzona", "İntizam", "H2H", "Xəyalındakı 5-lik" kimi artıq bölmələrin naviqasiyaya qaytarılması.
- Build sisteminə (Vite/Webpack) miqrasiya — mövcud sürətli statik ES module arxitekturası qalır.

### Anti-Goals (Uğursuzluq əlamətləri)
- Saxta AI slop xəbər lentləri, saxta "CANLI" marquee-lər, emoji yığını.
- Mobildə kəsilən düymələr, 2-3 sətirə qırılan tablar və ya yatay scroll.
- Qara üstündə neon bənövşəyi border-lərlə ağırlaşmış, oxunması çətin kartlar.

---

## 3. Approaches Considered

1. **Broadcast Matchday Hub (Böyük Hero + Bento)** — Güclü vizual giriş verir, amma dataya çatmaq üçün scroll tələb edir.
2. **Editorial Sports Magazine (Xəbər yönümlü)** — Yeni xəbər əlavə olunmayanda ana səhifə boş/köhnəlmiş görünə bilər.
3. **Sofascore Data-First + Xəbər Bülleteni (SEÇİLƏN)** — Açılan kimi real matçlar, mini cədvəl və oyunçu reytinqləri görünür; yanında ayrıca səliqəli Xəbər Bülleteni durur. Həm arxiv/nəticə izləmə, həm də məktəb elanları üçün ən praktik balansdır.

---

## 4. Architecture & Scope of Changes

| File | Responsibility in Redesign |
|---|---|
| `styles.css` | Yeni rəng tokenləri (bənövşəyi + yaşıl + dərin səthlər), `tabular-nums`, GPU-only animasiya utilitiləri, `:active scale(0.97)`, `@media (hover: hover)`, `prefers-reduced-motion`, clean scrollbar. |
| `index.html` | Fontların optimallaşdırılması (`Plus Jakarta Sans` / `Inter` + `tabular-nums`), üst ekosistem barının daha incə və mobildə səliqəli olması, `sw.js` yenilənmə yoxlaması. |
| `app.js` | 4 bölməli təmiz naviqasiya (`Home`, `Standings`, `Matches`, `Players`), kompakt header + TDV loqosu + diviziya/il seçiciləri, SVG ikonlar, 4 düyməli mobil bottom-bar, təmiz tab keçidi. |
| `components/icons.js` *(yeni)* | Bütün sayt üçün vahid, kəskin inline SVG ikon dəsti (futbol topu, cədvəl, oyunçu, kubok, xəbər, təqvim, ox, analiz, admin və s.) — 0 emoji. |
| `components/Dashboard.js` | Sıfırdan **Sofascore Data-First + Xəbər Bülleteni** Home ekranı: kompakt TDV loqolu mövsüm zolağı, 2 sütunlu grid (Son Matçlar + Top-5 Mini Cədvəl | Xəbər Bülleteni + Top Reytinq/Bombardirlər). |
| `components/Standings.js` | Vizual cilalanma: yeni bənövşəyi+yaşıl tokenlər, emojilərin SVG ilə əvəzlənməsi, mobil cədvəl oxunaqlılığı, Cədvəl ↔ Pley-off tab keçidinin axıcılaşdırılması. |
| `components/Matches.js` & `components/Players.js` | Yeni dizayn dilinə uyğunlaşdırma (eyni kart səthləri, SVG ikonlar, `tabular-nums`, mobil uyğunluq). |
| `sw.js` | `tdv-tournament-v2` + Network-First strategiyası (HTML/JS/CSS) ki, yenilənmələr dərhal əks olunsun. |

---

## 5. What's Left to the Builder (Implementation Decisions)
- Xəbər Bülleteni mənbəyi: mövcud Firestore/local data strukturunu yoxlayıb əgər hazır `news`/`announcements` kolleksiyası varsa ona bağlamaq; yoxdursa real mövsüm/matç hadisələrindən yaranan avtomatik xülasə + admin tərəfdən əlavə edilə bilən elan strukturunu qurmaq.
- `Matches.js` və `Players.js`-in daxili filtr/modal məntiqinə toxunmadan yalnız vizual qatını (kartlar, ikonlar, spacing, mobil adaptasiya) yeniləmək.
- Sonda `chrome-devtools` / brauzer yoxlaması ilə həm desktop (`1440px`), həm də mobil (`375px`) görünüşü real olaraq test etmək.
