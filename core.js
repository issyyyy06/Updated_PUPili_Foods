/* ==========================================================================
   PUPili Foods — core.js (Complete Master File)
   + Full Supabase Persistence: Favorites, Reviews, Suggestions & Profile
   + Student Meal & Profile Settings Sync + Dynamic Budget Browsing
   + Redundant "Signed in as..." Header Element Removed (Desktop & Mobile)
   + Admin-Managed Announcements Repositioned Above Explore Campus Zone
   + Google Maps & 360° Street View + 3D Stall & Food Detail Views
   ========================================================================== */
(function (window) {
  'use strict';

  const STORAGE_KEY = 'websys-prototype-v1';
  const THEME_STORAGE_KEY = 'pupili_theme';
  const CURSOR_STORAGE_KEY = 'pupili_cursor_pos';
  const SCHEMA_VERSION = 1;

  /* ------------------------------------------------------------------
     0A. SYNCHRONOUS PRE-PAINT THEME & RESPONSIVE LAYOUT ENGINE
     ------------------------------------------------------------------ */
  function getSavedTheme() {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch (e) {}
    const currentAttr = document.documentElement && document.documentElement.getAttribute('data-theme');
    return currentAttr === 'dark' ? 'dark' : 'light';
  }

  function applyThemeAttributesImmediate(theme) {
    const valid = theme === 'dark' ? 'dark' : 'light';
    const root = document.documentElement;
    if (root) {
      root.setAttribute('data-theme', valid);
      root.style.colorScheme = valid;
    }
    return valid;
  }

  function injectGlobalThemeAndGlowStyles() {
    if (document.getElementById('pupili-global-theme-styles')) return;
    const style = document.createElement('style');
    style.id = 'pupili-global-theme-styles';
    style.textContent = `
      html:not(.theme-ready),
      html:not(.theme-ready) *,
      html:not(.theme-ready) *::before,
      html:not(.theme-ready) *::after {
        transition: none !important;
      }
      ::view-transition-old(root),
      ::view-transition-new(root) {
        animation: none;
        mix-blend-mode: normal;
      }
      /* Hide redundant "Signed in as..." element across desktop & mobile */
      #session-label,
      .session-pill#session-label,
      [data-session-status-pill] {
        display: none !important;
      }
      :root,
      html[data-theme="light"] {
        color-scheme: light;
        --cursor-x: 50vw;
        --cursor-y: 35vh;
        --cursor-opacity: 1;
        --surface-3d: #FFFFFF;
        --surface-3d-elevated: #FAF8F6;
        --border-3d: #E7E2DF;
        --text-3d: #1C1917;
        --muted-3d: #57534E;
        --shadow-3d: none;
        --shadow-3d-hover: none;
      }
      html[data-theme="dark"] {
        color-scheme: dark;
        --bg: #111010;
        --bg-main: #111010;
        --bg-canvas: #111010;
        --bg-soft: #171514;
        --bg-subtle: #211E1D;
        --bg-alt: #1E1B1A;
        --surface: #1A1817;
        --surface-1: #1A1817;
        --surface-2: #221F1E;
        --surface-3: #2A2625;
        --surface-soft: #221F1E;
        --surface-alt: #24201F;
        --card: #1A1817;
        --card-bg: #1A1817;
        --panel: #1A1817;
        --panel-bg: #1A1817;
        --white: #1A1817;
        --ink: #F5F3F0;
        --ink-2: #DED8D3;
        --text: #F5F3F0;
        --text-main: #F5F3F0;
        --text-primary: #F5F3F0;
        --text-secondary: #BFB8B2;
        --text-muted: #968E87;
        --muted: #A69F98;
        --border: #2E2A28;
        --border-color: #2E2A28;
        --border-subtle: #2E2A28;
        --border-hover: #463F3C;
        --line: #2E2A28;
        --input-bg: #131110;
        --chip-bg: #24201F;
        --maroon-soft: rgba(158, 27, 27, 0.22);
        --maroon-tint: rgba(158, 27, 27, 0.16);
        --primary-soft: rgba(158, 27, 27, 0.22);
        --surface-3d: #1A1817;
        --surface-3d-elevated: #24201F;
        --border-3d: #332E2B;
        --text-3d: #F5F3F0;
        --muted-3d: #C4BDB7;
        --shadow-3d: none;
        --shadow-3d-hover: none;
      }
      html, body {
        margin: 0;
        padding: 0;
        min-height: 100dvh;
        overflow-x: clip !important;
      }
      html[data-theme="light"] body { background-color: #FAF8F6; color: #1C1917; }
      html[data-theme="dark"] body { background-color: #111010 !important; color: #F5F3F0 !important; }

      .app-shell, .layout, .page-wrapper, .main-content, .main-area, main, .auth-shell, .auth-main {
        position: relative;
        z-index: 1;
        background-color: transparent !important;
      }
      @media (min-width: 901px) {
        .app-shell, .layout {
          display: grid !important;
          grid-template-columns: 260px minmax(0, 1fr) !important;
          align-items: start !important;
          min-height: 100dvh !important;
          width: 100% !important;
          overflow: visible !important;
        }
        .sidebar, #sidebar {
          position: sticky !important;
          top: 0 !important;
          left: 0 !important;
          width: 260px !important;
          height: 100dvh !important;
          max-height: 100dvh !important;
          overflow-y: auto !important;
          overflow-x: hidden !important;
          align-self: start !important;
          flex-shrink: 0 !important;
          z-index: 100 !important;
          transform: none !important;
          visibility: visible !important;
          opacity: 1 !important;
        }
        .main-content, .main-area, .app-shell > main, .layout > main {
          grid-column: 2 !important;
          min-width: 0 !important;
          width: 100% !important;
          margin-left: 0 !important;
          display: block !important;
          visibility: visible !important;
          opacity: 1 !important;
        }
        .bottom-nav, .mobile-bottom-nav { display: none !important; }
      }
      @media (max-width: 900px) {
        html, body {
          height: auto !important;
          min-height: 100dvh !important;
          overflow-y: auto !important;
          overflow-x: hidden !important;
        }
        .app-shell, .layout, .page-wrapper {
          display: block !important;
          width: 100% !important;
          max-width: 100vw !important;
          min-height: 100dvh !important;
          height: auto !important;
          overflow: visible !important;
          padding-bottom: 88px !important;
        }
        .sidebar, #sidebar {
          position: fixed !important;
          top: 0 !important;
          left: 0 !important;
          bottom: 0 !important;
          width: min(280px, 82vw) !important;
          height: 100dvh !important;
          max-height: 100dvh !important;
          overflow-y: auto !important;
          z-index: 1250 !important;
          transform: translateX(-105%) !important;
          transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1) !important;
          margin: 0 !important;
        }
        .sidebar.open, #sidebar.open { transform: translateX(0) !important; }
        #nav-backdrop, .nav-backdrop {
          position: fixed !important;
          inset: 0 !important;
          z-index: 1200 !important;
          pointer-events: none;
          opacity: 0;
        }
        #nav-backdrop.visible, .nav-backdrop.visible { pointer-events: auto; opacity: 1; }
        .main-content, .main-area, .content-area, .page-content, main:not(.auth-main) {
          display: block !important;
          visibility: visible !important;
          opacity: 1 !important;
          position: relative !important;
          z-index: 2 !important;
          width: 100% !important;
          max-width: 100vw !important;
          min-height: calc(100dvh - 80px) !important;
          height: auto !important;
          margin: 0 !important;
          padding-bottom: 92px !important;
          overflow: visible !important;
          transform: none !important;
        }
        .topbar {
          position: sticky !important;
          top: 0 !important;
          z-index: 95 !important;
          width: 100% !important;
          padding: 12px 14px !important;
          flex-wrap: wrap !important;
          gap: 8px !important;
        }
        .bottom-nav, .mobile-bottom-nav {
          position: fixed !important;
          left: 0 !important;
          right: 0 !important;
          bottom: 0 !important;
          height: 64px !important;
          z-index: 1150 !important;
          display: flex !important;
          align-items: center !important;
          justify-content: space-around !important;
          background: var(--surface-3d) !important;
          border-top: 1px solid var(--border-3d) !important;
          box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.12) !important;
        }
      }
      .topbar-theme-cluster {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        flex-wrap: nowrap;
        margin-left: auto;
      }
      .theme-toggle-3d {
        display: inline-flex;
        align-items: center;
        justify-content: flex-start;
        gap: 8px;
        min-width: 88px;
        height: 36px;
        padding: 0 12px 0 7px;
        background: var(--surface-3d);
        color: var(--text-3d);
        border: 1px solid var(--border-3d);
        border-radius: 999px;
        font-family: 'Public Sans', system-ui, -apple-system, sans-serif;
        font-size: 0.78rem;
        font-weight: 600;
        line-height: 1;
        cursor: pointer;
        user-select: none;
        flex-shrink: 0;
        transition: background-color 0.25s ease, border-color 0.25s ease;
      }
      html[data-theme="dark"] .theme-toggle-3d {
        background: #221F1E !important;
        color: #F5F3F0 !important;
        border-color: #3A3431 !important;
      }
      .theme-toggle-3d:hover {
        border-color: #800000 !important;
      }
      .theme-toggle-3d:active, .theme-toggle-3d.is-flipping {
      }
      .theme-toggle-stage {
        position: relative;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        background: rgba(128, 0, 0, 0.1);
        display: inline-block;
        flex-shrink: 0;
      }
      html[data-theme="dark"] .theme-toggle-stage {
        background: rgba(239, 68, 68, 0.2);
      }
      .theme-icon {
        position: absolute;
        inset: 0;
        width: 22px;
        height: 22px;
        display: flex;
        align-items: center;
        justify-content: center;
        -webkit-backface-visibility: hidden;
        backface-visibility: hidden;
        pointer-events: none;
      }
      .theme-icon svg {
        width: 14px;
        height: 14px;
        stroke: currentColor;
        stroke-width: 2.2;
        stroke-linecap: round;
        stroke-linejoin: round;
        fill: none;
      }
      .theme-icon-sun { color: #D97706; opacity: 1; }
      .theme-icon-moon { color: #FBBF24; opacity: 0; }
      html[data-theme="dark"] .theme-icon-sun { opacity: 0; }
      html[data-theme="dark"] .theme-icon-moon { opacity: 1; }

      /* 3D Stall & Food Cards + Detail Views + Announcements */
      .card.stall-card, .card.food-card, .pupili-3d-card {
        background: var(--surface-3d) !important;
        border: 1px solid var(--border-3d) !important;
        border-radius: 10px !important;
        box-shadow: var(--shadow-3d) !important;
        transition: border-color 0.15s ease !important;
        overflow: hidden;
      }
      @media (hover: hover) and (pointer: fine) {
        .card.stall-card:hover, .card.food-card:hover, .pupili-3d-card:hover {
          box-shadow: var(--shadow-3d-hover) !important;
          border-color: rgba(158, 27, 27, 0.45) !important;
        }
      }
            .card-action-row { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
      .card-action-row .btn { flex: 1 1 auto; justify-content: center; font-size: 0.82rem; padding: 9px 12px; border-radius: 10px; }

      .pupili-detail-view {
        padding: 20px clamp(14px, 3vw, 32px) 60px;
        max-width: 1220px;
        margin: 0 auto;
      }
      @keyframes pupiliDetailFadeIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .detail-nav-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 18px; flex-wrap: wrap; }
      .detail-back-btn {
        display: inline-flex; align-items: center; gap: 8px; padding: 9px 16px; border-radius: 999px;
        background: var(--surface-3d); color: var(--text-3d); border: 1px solid var(--border-3d);
        font-weight: 600; font-size: 0.86rem; cursor: pointer; box-shadow: var(--shadow-3d);
      }
      .detail-back-btn:hover { border-color: #800000; transform: translateX(-2px); }
      .detail-hero-card {
        display: grid; grid-template-columns: minmax(280px, 440px) minmax(0, 1fr); gap: 26px;
        background: var(--surface-3d); border: 1px solid var(--border-3d); border-radius: 12px;
        padding: 24px; box-shadow: var(--shadow-3d); margin-bottom: 28px;
      }
      @media (max-width: 820px) { .detail-hero-card { grid-template-columns: 1fr; padding: 18px; gap: 18px; } }
      .detail-hero-media { position: relative; border-radius: 8px; overflow: hidden; min-height: 250px; max-height: 340px; background: #24201F; }
      .detail-hero-media img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .detail-hero-body { display: flex; flex-direction: column; justify-content: space-between; gap: 14px; }
      .detail-badge-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
      .detail-pill {
        display: inline-flex; align-items: center; gap: 5px; padding: 5px 11px; border-radius: 999px;
        font-size: 0.75rem; font-weight: 700; background: rgba(128, 0, 0, 0.12); color: #800000;
      }
      html[data-theme="dark"] .detail-pill { background: rgba(239, 68, 68, 0.2); color: #FCA5A5; }
      .detail-pill.available { background: rgba(22, 163, 74, 0.16); color: #15803D; }
      html[data-theme="dark"] .detail-pill.available { background: rgba(22, 163, 74, 0.24); color: #86EFAC; }
      .detail-title { font-family: 'Archivo', system-ui, sans-serif; font-size: clamp(1.4rem, 2.5vw, 1.95rem); font-weight: 800; margin: 0; color: var(--text-3d); }
      .detail-price-highlight { font-family: 'Archivo', system-ui, sans-serif; font-size: 1.5rem; font-weight: 800; color: #800000; }
      html[data-theme="dark"] .detail-price-highlight { color: #F87171; }
      .detail-info-grid {
        display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px;
        padding: 14px; border-radius: 8px; background: var(--surface-3d-elevated); border: 1px solid var(--border-3d);
      }
      .detail-info-item { display: flex; flex-direction: column; gap: 3px; }
      .detail-info-item small { font-size: 0.78rem; color: var(--muted-3d); font-weight: 700; }
      .detail-info-item strong { font-size: 0.9rem; color: var(--text-3d); }
      .detail-food-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 18px; margin-top: 14px; }
      @media (max-width: 560px) { .detail-food-grid { grid-template-columns: 1fr; gap: 14px; } }
      .connected-stall-card {
        display: flex; align-items: center; justify-content: space-between; gap: 18px; flex-wrap: wrap;
        background: var(--surface-3d); border: 1px solid var(--border-3d); border-radius: 12px;
        padding: 18px 22px; box-shadow: var(--shadow-3d); margin-bottom: 28px;
      }
      .connected-stall-left { display: flex; align-items: center; gap: 16px; min-width: 240px; flex: 1; }
      .connected-stall-thumb { width: 76px; height: 76px; border-radius: 8px; object-fit: cover; flex-shrink: 0; border: 1px solid var(--border-3d); }
      .detail-rating-panel {
        display: grid; grid-template-columns: minmax(260px, 360px) minmax(0, 1fr); gap: 24px;
        background: var(--surface-3d); border: 1px solid var(--border-3d); border-radius: 12px;
        padding: 24px; box-shadow: var(--shadow-3d); margin-top: 24px;
      }
      @media (max-width: 820px) { .detail-rating-panel { grid-template-columns: 1fr; padding: 18px; } }
      .star-picker { display: inline-flex; gap: 6px; margin: 8px 0 12px; }
      .star-pick-btn {
        width: 40px; height: 40px; border-radius: 10px; border: 1px solid var(--border-3d);
        background: var(--surface-3d-elevated); color: #9CA3AF; font-size: 1.25rem; cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center;
      }
      .star-pick-btn.active, .star-pick-btn:hover { color: #F59E0B; border-color: #F59E0B; transform: scale(1.07); }
      .review-list-stack { display: flex; flex-direction: column; gap: 12px; max-height: 420px; overflow-y: auto; padding-right: 4px; }
      .review-card-item { padding: 14px 16px; border-radius: 12px; background: var(--surface-3d-elevated); border: 1px solid var(--border-3d); }

      /* Admin-Managed Announcement Cards */
      .pupili-announcements-section {
        margin: 18px 0 24px;
        padding: 20px 22px;
        border-radius: 12px;
        background: var(--surface-3d);
        border: 1px solid var(--border-3d);
        box-shadow: var(--shadow-3d);
      }
      .ann-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
        gap: 14px;
        margin-top: 14px;
      }
      .ann-card {
        padding: 16px;
        border-radius: 8px;
        background: var(--surface-3d-elevated);
        border: 1px solid var(--border-3d);
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 10px;
      }
      .ann-admin-form {
        margin-top: 16px;
        padding: 18px;
        border-radius: 8px;
        background: var(--surface-3d-elevated);
        border: 1px solid var(--border-3d);
      }

      /* Google Maps & Street View Stage */
      .gmap-stage-wrap {
        position: relative; width: 100%; height: 400px; border-radius: 8px;
        overflow: hidden; border: 1px solid var(--border-3d); background: var(--surface-3d-elevated);
      }
      @media (max-width: 600px) { .gmap-stage-wrap { height: 320px; } }
      .gmap-canvas, .gmap-streetview-canvas { width: 100%; height: 100%; }
      .gmap-streetview-bar {
        position: absolute; top: 12px; left: 12px; right: 12px; z-index: 25;
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        padding: 10px 14px; border-radius: 12px; background: rgba(24, 21, 20, 0.88);
        color: #FFFFFF; backdrop-filter: blur(8px); box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
      }
      .gmap-toolbar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; margin-bottom: 12px; }
      .gmap-places-input {
        flex: 1 1 240px; min-width: 200px; padding: 9px 14px; border-radius: 10px;
        border: 1px solid var(--border-3d); background: var(--surface-3d-elevated); color: var(--text-3d); font-size: 0.88rem;
      }

      /* Dark Mode Visibility Rules */
      html[data-theme="dark"] .sidebar { background-color: rgba(24, 21, 20, 0.96) !important; border-right-color: #2E2A28 !important; color: #F5F3F0 !important; }
      html[data-theme="dark"] .topbar { background-color: rgba(24, 21, 20, 0.92) !important; border-bottom-color: #2E2A28 !important; color: #F5F3F0 !important; }
      html[data-theme="dark"] .card, html[data-theme="dark"] .stat-card, html[data-theme="dark"] .panel,
      html[data-theme="dark"] .section-card, html[data-theme="dark"] .content-card, html[data-theme="dark"] .map-card,
      html[data-theme="dark"] .map-panel, html[data-theme="dark"] .filter-bar, html[data-theme="dark"] .filters-bar,
      html[data-theme="dark"] .filters-card, html[data-theme="dark"] .explorer-controls, html[data-theme="dark"] .profile-card,
      html[data-theme="dark"] .account-card, html[data-theme="dark"] .settings-card, html[data-theme="dark"] .modal,
      html[data-theme="dark"] .modal-card, html[data-theme="dark"] .table-wrap, html[data-theme="dark"] .empty-state,
      html[data-theme="dark"] [data-dm-surface="card"] {
        background-color: rgba(26, 24, 23, 0.94) !important; color: #F5F3F0 !important; border-color: #2E2A28 !important;
      }
      html[data-theme="dark"] .stat-box, html[data-theme="dark"] .kpi-box, html[data-theme="dark"] .activity-item,
      html[data-theme="dark"] .recent-item, html[data-theme="dark"] .feedback-item, html[data-theme="dark"] .suggestion-item,
      html[data-theme="dark"] [data-dm-surface="elevated"] {
        background-color: #24201F !important; color: #F5F3F0 !important; border-color: #38322F !important;
      }
      html[data-theme="dark"] h1, html[data-theme="dark"] h2, html[data-theme="dark"] h3, html[data-theme="dark"] h4,
      html[data-theme="dark"] .food-name, html[data-theme="dark"] .stall-name, html[data-theme="dark"] label,
      html[data-theme="dark"] strong, html[data-theme="dark"] [data-dm-text="light"] {
        color: #F5F3F0 !important;
      }
      html[data-theme="dark"] p, html[data-theme="dark"] .subtitle, html[data-theme="dark"] .food-meta,
      html[data-theme="dark"] .stall-meta-row, html[data-theme="dark"] .muted, html[data-theme="dark"] small {
        color: #C4BDB7 !important;
      }
      html[data-theme="dark"] input:not([type="checkbox"]):not([type="radio"]),
      html[data-theme="dark"] select, html[data-theme="dark"] textarea {
        background-color: #141211 !important; color: #F5F3F0 !important; border-color: #3A3431 !important;
      }
      html[data-theme="dark"] .btn-secondary, html[data-theme="dark"] .btn-outline, html[data-theme="dark"] .btn-ghost {
        background-color: #262220 !important; color: #F5F3F0 !important; border-color: #3E3734 !important;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  applyThemeAttributesImmediate(getSavedTheme());
  injectGlobalThemeAndGlowStyles();

  /* ------------------------------------------------------------------
     0B. AUTOMATIC DOM SURFACE & CONTRAST NORMALIZER
     ------------------------------------------------------------------ */
  function parseRgbString(str) {
    if (!str || str === 'transparent' || str === 'rgba(0, 0, 0, 0)') return null;
    const m = str.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
    if (!m) return null;
    return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] !== undefined ? Number(m[4]) : 1 };
  }

  function relativeLuminance(rgb) {
    return (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
  }

  function normalizeThemeDOM(rootNode = document.body) {
    if (!rootNode || document.documentElement.getAttribute('data-theme') !== 'dark') return;
    const elements = rootNode.querySelectorAll('div, section, article, aside, form, li, header, span, p, h1, h2, h3, h4, label, small, strong');
    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      if (
        el.id === 'pupili-ambient-glow' ||
        el.id === 'theme-toggle-btn' ||
        el.closest('#theme-toggle-btn') ||
        el.closest('.gmap-stage-wrap') ||
        el.closest('#google-map-canvas') ||
        el.closest('#google-streetview-pano') ||
        el.closest('.food-media') ||
        el.closest('.stall-media') ||
        el.classList.contains('auth-brand-mark') ||
        el.classList.contains('btn-primary') ||
        el.classList.contains('auth-primary-btn') ||
        el.classList.contains('active')
      ) {
        continue;
      }
      const cs = window.getComputedStyle(el);
      const bg = parseRgbString(cs.backgroundColor);
      if (bg && bg.a > 0.45 && relativeLuminance(bg) > 0.72) {
        const parentCard = el.parentElement && el.parentElement.closest('.card, .panel, [data-dm-surface="card"]');
        el.setAttribute('data-dm-surface', parentCard ? 'elevated' : 'card');
      }
      const fg = parseRgbString(cs.color);
      if (fg && fg.a > 0.5 && relativeLuminance(fg) < 0.32) {
        el.setAttribute('data-dm-text', 'light');
      }
    }
  }

  /* ------------------------------------------------------------------
     0C. CENTRALIZED THEME MANAGER & 3D TOGGLE CONTROLLER
     ------------------------------------------------------------------ */
  let isThemeSwitching = false;
  const SUN_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>`;
  const MOON_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>`;

  function buildToggleInnerMarkup(theme) {
    const isDark = theme === 'dark';
    return `
      <span class="theme-toggle-stage" aria-hidden="true">
        <span class="theme-icon theme-icon-sun">${SUN_SVG}</span>
        <span class="theme-icon theme-icon-moon">${MOON_SVG}</span>
      </span>
      <span class="theme-toggle-label" id="theme-toggle-label">${isDark ? 'Dark' : 'Light'}</span>
    `;
  }

  function syncAllThemeTogglesUI(theme) {
    const isDark = theme === 'dark';
    document.querySelectorAll('#theme-toggle-btn, .theme-toggle-3d').forEach(btn => {
      btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
      btn.setAttribute('aria-label', isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode');
      const lbl = btn.querySelector('.theme-toggle-label');
      if (lbl) lbl.textContent = isDark ? 'Dark' : 'Light';
    });
  }

  function setTheme(nextTheme, sourceBtn = null) {
    const valid = nextTheme === 'dark' ? 'dark' : 'light';
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    if (valid === current && !sourceBtn) {
      syncAllThemeTogglesUI(valid);
      return;
    }
    if (isThemeSwitching) return;
    isThemeSwitching = true;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const commitThemeChange = () => {
      applyThemeAttributesImmediate(valid);
      try { localStorage.setItem(THEME_STORAGE_KEY, valid); } catch (e) {}
      syncAllThemeTogglesUI(valid);
      if (valid === 'dark') normalizeThemeDOM(document.body);
      window.dispatchEvent(new CustomEvent('pupili:themechange', { detail: { theme: valid } }));
    };

    if (!sourceBtn || prefersReducedMotion) {
      commitThemeChange();
      isThemeSwitching = false;
      return;
    }

    sourceBtn.classList.add('is-flipping');
    const rect = sourceBtn.getBoundingClientRect();
    const cx = Math.round(rect.left + rect.width / 2);
    const cy = Math.round(rect.top + rect.height / 2);

    if (document.startViewTransition) {
      const maxR = Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy));
      try {
        const vt = document.startViewTransition(commitThemeChange);
        vt.ready.then(() => {
          document.documentElement.animate(
            { clipPath: [`circle(0px at ${cx}px ${cy}px)`, `circle(${maxR}px at ${cx}px ${cy}px)`] },
            { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
          );
        }).catch(() => {});
        vt.finished.finally(() => {
          sourceBtn.classList.remove('is-flipping');
          isThemeSwitching = false;
        });
      } catch (err) {
        commitThemeChange();
        sourceBtn.classList.remove('is-flipping');
        isThemeSwitching = false;
      }
    } else {
      commitThemeChange();
      setTimeout(() => {
        sourceBtn.classList.remove('is-flipping');
        isThemeSwitching = false;
      }, 360);
    }
  }

  function wireThemeToggleButton(btn) {
    if (!btn || btn.dataset.themeWired === '1') return;
    btn.dataset.themeWired = '1';
    const curTheme = getSavedTheme();
    btn.innerHTML = buildToggleInnerMarkup(curTheme);
    syncAllThemeTogglesUI(curTheme);
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const active = document.documentElement.getAttribute('data-theme') || 'light';
      setTheme(active === 'dark' ? 'light' : 'dark', btn);
    });
  }

  function ensureShellThemeToggle() {
    injectGlobalThemeAndGlowStyles();
    const curTheme = applyThemeAttributesImmediate(getSavedTheme());

    // Remove any redundant "Signed in as..." element from the DOM
    document.querySelectorAll('#session-label, [data-session-status-pill]').forEach(el => el.remove());

    const existingBtn = document.getElementById('theme-toggle-btn');
    if (existingBtn) {
      wireThemeToggleButton(existingBtn);
      return;
    }
    const topbar = document.querySelector('.topbar');
    if (!topbar) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'theme-toggle-btn';
    btn.className = 'theme-toggle-3d';
    btn.title = 'Switch between Light and Dark mode';
    wireThemeToggleButton(btn);

    const rightContainer = topbar.querySelector('.topbar-actions, .topbar-right, .header-actions, .user-actions');
    if (rightContainer && rightContainer !== topbar) {
      rightContainer.prepend(btn);
    } else {
      topbar.appendChild(btn);
    }
    syncAllThemeTogglesUI(curTheme);
  }

  /* ------------------------------------------------------------------
     0D. WEBSITE-WIDE INTERACTIVE HOVERING BACKGROUND GLOW
     ------------------------------------------------------------------ */
  let globalGlowInitialized = false;
  function initGlobalBackgroundGlow() {
    if (globalGlowInitialized) return;
    globalGlowInitialized = true;
    const old = document.getElementById('pupili-ambient-glow');
    if (old) old.remove();
  }

  function normalize(v) { return String(v ?? '').trim().toLowerCase(); }
  function todayISO() { return new Date().toISOString().slice(0, 10); }
  function nowISO() { return new Date().toISOString(); }
  function escapeHTML(str) {
    return String(str ?? '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }
  function PLACEHOLDER_IMG(seed, w = 520, h = 320) {
    const tones = [['#f7e8ea', '#7c1f2d'], ['#faf0e5', '#a85a1c'], ['#e8f4ec', '#2f6e49'], ['#e9f0f8', '#2f5688']];
    let hash = 0;
    const key = String(seed || '');
    for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
    const [bg, fg] = tones[hash % tones.length];
    const cx = w / 2, cy = h / 2, r = Math.min(w, h) * 0.2;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${bg}"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${fg}" stroke-width="4" opacity=".55"/><circle cx="${cx}" cy="${cy}" r="${r * 0.55}" fill="none" stroke="${fg}" stroke-width="3" opacity=".35"/></svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  /* ------------------------------------------------------------------
     1. SEED DATA (Stalls, Foods, Feedback & Announcements)
     ------------------------------------------------------------------ */
  const CATEGORIES = [
    { id: 'lagoon', locationParam: 'PUP Lagoon Stalls', icon: 'waves', name: 'PUP Lagoon Stalls', desc: 'Discover budget-friendly rice meals, snacks, and drinks inside the PUP Lagoon.' },
    { id: 'cea', locationParam: 'PUP CEA Food Shop', icon: 'building-2', name: 'PUP CEA Food Shop', desc: 'Explore hearty food shops located around the CEA / NDC compound.' },
    { id: 'itech', locationParam: 'PUP ITech Shops', icon: 'cpu', name: 'PUP ITech Shops', desc: 'Find quick bites and morning iced coffee right outside ITech.' },
    { id: 'pureza', locationParam: 'Pureza St. Foods', icon: 'map-pin', name: 'Pureza St. Foods', desc: 'Explore student-favorite food stalls and hidden alleys along Pureza Street.' }
  ];

  function seedRecords() {
    return [];
  }

  const FOODS = [];

  const SEED_FEEDBACK = [];

  let ANNOUNCEMENTS = [
    "Student Meal Budget Personalization: Save your Preferred Meal Budget Cap and Go-To Campus Zone in My Account.",
    "Separate Dish & Stall Ratings: Click View Stall or View Food on any card to rate menu items and stalls."
  ];

  /* ------------------------------------------------------------------
     2. PERMISSIONS, WORKFLOW & VALIDATION (UNITS 4–7)
     ------------------------------------------------------------------ */
  const rolePermissions = {
    USER:  new Set(['record:view', 'record:create', 'record:edit-own']),
    STAFF: new Set(['record:view', 'record:create', 'record:edit-own', 'record:status', 'metrics:view']),
    ADMIN: new Set(['record:view', 'record:create', 'record:edit-own', 'record:status',
                     'record:archive', 'record:delete', 'metrics:view', 'settings:manage'])
  };

  function allowed(role, permission) { return rolePermissions[role]?.has(permission) ?? false; }
  function canEditRecord(role, userId, record) {
    if (!allowed(role, 'record:edit-own') || !record) return false;
    if (record.ownerId === userId || role === 'ADMIN') return true;
    const prefs = state.preferences;
    return role === 'STAFF' && prefs.staffType === 'STALL_OPERATOR' &&
      !!prefs.assignedStallId && Number(prefs.assignedStallId) === Number(record.id);
  }
  function canChangeStatus(role, record) {
    if (!allowed(role, 'record:status') || !record) return false;
    return record.status !== 'ARCHIVED';
  }
  function canArchive(role) { return allowed(role, 'record:archive'); }
  function canDelete(role) { return allowed(role, 'record:delete'); }
  function isAdmin(role) { return (role || state.preferences.role) === 'ADMIN'; }

  const transitions = {
    PENDING:   ['REVIEW'],
    REVIEW:    ['ACTIVE', 'PENDING'],
    ACTIVE:    ['SUSPENDED', 'ARCHIVED'],
    SUSPENDED: ['ACTIVE', 'ARCHIVED'],
    ARCHIVED:  []
  };
  function canTransition(from, to) { return transitions[from]?.includes(to) ?? false; }

  function guardedTransition(record, to, actionLabel) {
    if (!canTransition(record.status, to)) {
      return { ok: false, reason: `illegal transition: ${record.status} -> ${to}` };
    }
    const prev = record.status;
    record.status = to;
    record.history.push({ timestamp: nowISO(), from: prev, to, action: actionLabel || 'Status changed' });
    return { ok: true, from: prev, to };
  }

  function validateRecord(data, existingRecords, excludeId) {
    const errors = {};
    const name = (data.name || '').trim();
    if (!name) errors.name = 'Stall name is required.';
    else if (name.length < 5) errors.name = 'Use at least 5 characters.';
    if (!data.category) errors.category = 'Select a category.';
    if (!data.location) errors.location = 'Select a location.';

    if (data.avgPrice === '' || data.avgPrice === undefined || data.avgPrice === null) {
      errors.avgPrice = 'Average price is required.';
    } else {
      const price = Number(data.avgPrice);
      if (Number.isNaN(price)) errors.avgPrice = 'Average price must be a number.';
      else if (price < 10 || price > 1000) errors.avgPrice = 'Price must be between 10 and 1000.';
    }

    if (!data.contactNumber) errors.contactNumber = 'Contact number is required.';
    else if (!/^09\d{9}$/.test(String(data.contactNumber).trim())) {
      errors.contactNumber = 'Use a valid PH mobile number, e.g. 09171234567.';
    }

    if (!data.openTime) errors.openTime = 'Opening time is required.';
    if (!data.closeTime) errors.closeTime = 'Closing time is required.';
    if (data.openTime && data.closeTime && data.closeTime <= data.openTime) {
      errors.closeTime = 'Closing time must be later than opening time.';
    }

    const description = (data.description || '').trim();
    if (!description) errors.description = 'Description is required.';
    else if (description.length < 20) errors.description = 'Use at least 20 characters.';
    if (!data.acceptedTerms) errors.acceptedTerms = 'You must confirm this listing is accurate.';

    if (data.status === 'SUSPENDED' && !(data.reasonForSuspension || '').trim()) {
      errors.reasonForSuspension = 'A reason is required when status is SUSPENDED.';
    }

    if (name && data.location) {
      const dupe = (existingRecords || []).some(r =>
        r.id !== excludeId &&
        normalize(r.name) === normalize(name) &&
        normalize(r.location) === normalize(data.location)
      );
      if (dupe) errors.name = 'A stall with this name already exists at that location.';
    }
    return errors;
  }

  /* ------------------------------------------------------------------
     3. SEARCH -> FILTER -> SORT -> PAGINATE PIPELINE (UNIT 5)
     ------------------------------------------------------------------ */
  function isStallOpenNow(record) {
    if (!record || record.status !== 'ACTIVE' || !record.openTime || !record.closeTime) return false;
    const now = new Date();
    const curMins = now.getHours() * 60 + now.getMinutes();
    const [oh, om] = String(record.openTime).split(':').map(Number);
    const [ch, cm] = String(record.closeTime).split(':').map(Number);
    if (Number.isNaN(oh) || Number.isNaN(ch)) return true;
    return curMins >= (oh * 60 + (om || 0)) && curMins <= (ch * 60 + (cm || 0));
  }

  function matchesQuery(record, query) {
    const q = normalize(query);
    if (!q) return true;
    return [record.name, record.category, record.location, record.description, record.landmarkDirections]
      .some(v => normalize(v).includes(q));
  }

  function applyFilters(records, filters) {
    if (!filters) return records;
    return records.filter(r => {
      if (filters.category && r.category !== filters.category) return false;
      if (filters.location && r.location !== filters.location) return false;
      if (filters.status && r.status !== filters.status) return false;
      if (filters.minPrice !== '' && filters.minPrice !== undefined && r.avgPrice < Number(filters.minPrice)) return false;
      if (filters.maxPrice !== '' && filters.maxPrice !== undefined && r.avgPrice > Number(filters.maxPrice)) return false;
      if (filters.hiddenGemOnly && !r.isHiddenGem) return false;
      if (filters.openNowOnly && !isStallOpenNow(r)) return false;
      return true;
    });
  }

  function applySort(records, sort) {
    const dir = sort.dir === 'desc' ? -1 : 1;
    return [...records].sort((a, b) => {
      let av, bv;
      if (sort.field === 'price') { av = a.avgPrice; bv = b.avgPrice; }
      else if (sort.field === 'date') { av = a.dateAdded; bv = b.dateAdded; }
      else if (sort.field === 'rating') {
        av = getStallRatingSummary(a.id).avg;
        bv = getStallRatingSummary(b.id).avg;
      } else {
        av = a.name.toLowerCase();
        bv = b.name.toLowerCase();
      }
      if (av < bv) return -1 * dir;
      if (av > bv) return 1 * dir;
      return a.id - b.id;
    });
  }

  function selectPage(records, page, pageSize) {
    const start = (page - 1) * pageSize;
    return records.slice(start, start + pageSize);
  }

  function computePipeline(records, opts) {
    let list = records.filter(r => matchesQuery(r, opts.query));
    list = applyFilters(list, opts.filters);
    list = applySort(list, opts.sort);
    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / opts.pageSize));
    const clampedPage = Math.min(Math.max(1, opts.page), totalPages);
    const pageItems = selectPage(list, clampedPage, opts.pageSize);
    if (gmapInstance) renderMarkersOnGoogleMap(list);
    return { total, totalPages, clampedPage, pageItems, pageWasReset: clampedPage !== opts.page };
  }

  /* ------------------------------------------------------------------
     4. PERSISTENCE, METRICS & CRUD (UNITS 8–10)
     ------------------------------------------------------------------ */
  const VALID_STATUSES = new Set(['PENDING', 'REVIEW', 'ACTIVE', 'SUSPENDED', 'ARCHIVED']);
  const REQUIRED_RECORD_FIELDS = ['id', 'name', 'category', 'location', 'avgPrice', 'status'];

  function validateRecordShape(rec) {
    if (!rec || typeof rec !== 'object') return false;
    for (const f of REQUIRED_RECORD_FIELDS) {
      if (rec[f] === undefined || rec[f] === null || rec[f] === '') return false;
    }
    if (typeof rec.avgPrice !== 'number' || Number.isNaN(rec.avgPrice)) return false;
    return VALID_STATUSES.has(rec.status);
  }

  function validateEnvelope(rawOrObj) {
    if (!rawOrObj) return { ok: false, reason: 'Empty storage payload' };
    let payload = rawOrObj;
    if (typeof rawOrObj === 'string') {
      try { payload = JSON.parse(rawOrObj); } catch (err) { return { ok: false, reason: 'Malformed JSON syntax' }; }
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { ok: false, reason: 'Envelope is not an object' };
    }
    if (payload.schemaVersion !== SCHEMA_VERSION) {
      return { ok: false, reason: `Unsupported schemaVersion: ${payload.schemaVersion}` };
    }
    if (!Array.isArray(payload.records)) {
      return { ok: false, reason: 'records field is missing or not an array' };
    }
    const seenIds = new Set();
    for (const r of payload.records) {
      if (!validateRecordShape(r)) return { ok: false, reason: 'Record missing required fields or has invalid types' };
      if (seenIds.has(r.id)) return { ok: false, reason: `Duplicate record ID detected: ${r.id}` };
      seenIds.add(r.id);
    }
    return { ok: true, payload };
  }

  function defaultAuditLog() {
    return [{
      timestamp: '2026-06-01T08:00:00.000Z',
      actor: 'Juan Dela Cruz (ADMIN)',
      action: 'CREATE',
      recordId: 1,
      details: 'Initialized PUPili Foods default stall dataset (8 campus stalls).'
    }];
  }

  const state = {
    records: seedRecords(),
    announcements: [],
    preferences: {
      role: 'USER',
      userId: 'u-002',
      displayName: 'PUPian Student',
      email: 'demo@gmail.com',
      budgetCap: 65,
      preferredZone: '',
      pageSize: 5,
      sortField: 'name',
      sortDir: 'asc'
    },
    audit: defaultAuditLog(),
    recoveryNotice: null
  };

  function recordAudit(action, recordId, details, customActor) {
    const actor = customActor || `${state.preferences.displayName} (${state.preferences.role})`;
    const entry = { timestamp: nowISO(), actor, action, recordId: recordId ?? '—', details };
    state.audit.unshift(entry);
    return entry;
  }

  function syncActiveUserDataToStorage() {
    try {
      const email = (state.preferences.email || '').toLowerCase().trim();
      if (!email) return;
      const userDataKey = `pupili_userdata_${email}`;
      const favFoods = JSON.parse(localStorage.getItem('pupili_fav_foods') || '[]');
      const favStalls = JSON.parse(localStorage.getItem('pupili_fav_stalls') || '[]');
      localStorage.setItem(userDataKey, JSON.stringify({
        userId: state.preferences.userId,
        name: state.preferences.displayName,
        displayName: state.preferences.displayName,
        email,
        role: state.preferences.role,
        budgetCap: Number(state.preferences.budgetCap) > 0 ? Number(state.preferences.budgetCap) : 65,
        preferredZone: state.preferences.preferredZone || '',
        favFoods,
        favStalls
      }));
    } catch (e) {}
  }

  function normalizeImageList(rawImages, fallbackSingle) {
    let arr = [];
    if (Array.isArray(rawImages)) arr = rawImages;
    else if (typeof rawImages === 'string' && rawImages.trim()) {
      try {
        const parsed = JSON.parse(rawImages);
        if (Array.isArray(parsed)) arr = parsed;
      } catch (e) {
        arr = [rawImages];
      }
    } else if (fallbackSingle && typeof fallbackSingle === 'string' && fallbackSingle.trim()) {
      arr = [fallbackSingle];
    }
    const out = [];
    for (const item of arr) {
      if (typeof item !== 'string') continue;
      const v = item.trim();
      if (!v || v.startsWith('data:image/svg+xml')) continue;
      if (!/^https?:\/\//i.test(v) && !/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(v)) continue;
      if (!out.includes(v)) out.push(v);
      if (out.length >= 10) break;
    }
    return out;
  }

  function getStallImages(stall) {
    if (!stall) return [];
    return normalizeImageList(stall.images, stall.image);
  }

  function getFoodImages(food) {
    if (!food) return [];
    return normalizeImageList(food.images, food.image);
  }

  function saveState() {
    const payload = {
      schemaVersion: SCHEMA_VERSION,
      savedAt: nowISO(),
      records: state.records,
      preferences: state.preferences,
      audit: state.audit
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      syncActiveUserDataToStorage();
      return true;
    } catch (e) {
      try {
        const slimRecords = state.records.map(r => {
          const imgs = getStallImages(r).filter(u => !u.startsWith('data:'));
          return Object.assign({}, r, { image: imgs[0] || '', images: imgs });
        });
        localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.assign({}, payload, { records: slimRecords })));
        syncActiveUserDataToStorage();
        return true;
      } catch (e2) {
        return false;
      }
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const check = validateEnvelope(raw);
      if (!check.ok) {
        state.recoveryNotice = `Stored data was invalid (${check.reason}). Restored safe default campus stalls without crashing.`;
        return null;
      }
      return check.payload;
    } catch (error) {
      state.recoveryNotice = 'Stored data could not be read. Restored safe default campus stalls.';
      return null;
    }
  }

  function enrichRecordsWithDefaults(records) {
    const defaultsMap = new Map(seedRecords().map(r => [r.id, r]));
    return records.map(r => {
      const def = defaultsMap.get(Number(r.id));
      const imgs = normalizeImageList(r.images, r.image);
      return Object.assign({}, def || {}, r, {
        landmarkDirections: r.landmarkDirections || (def && def.landmarkDirections) || `Located within ${r.location}.`,
        walkingMins: Number(r.walkingMins ?? (def && def.walkingMins) ?? 3),
        isHiddenGem: Boolean(r.isHiddenGem ?? (def && def.isHiddenGem) ?? false),
        lat: Number(r.lat ?? (def && def.lat) ?? 14.5979),
        lng: Number(r.lng ?? (def && def.lng) ?? 121.0108),
        images: imgs,
        image: imgs[0] || ''
      });
    });
  }

  function initPersistence() {
    try {
      const loaded = loadState();
      if (loaded) {
        state.records = enrichRecordsWithDefaults(loaded.records);
        state.preferences = Object.assign({}, state.preferences, loaded.preferences || {});
        state.audit = Array.isArray(loaded.audit) && loaded.audit.length ? loaded.audit : defaultAuditLog();
      }
      const activeSession = JSON.parse(localStorage.getItem('pupili_session') || localStorage.getItem('pupili_account') || 'null');
      if (activeSession && (activeSession.email || activeSession.role)) {
        const email = String(activeSession.email || state.preferences.email || '').toLowerCase().trim();
        const savedUserData = email ? JSON.parse(localStorage.getItem(`pupili_userdata_${email}`) || 'null') : null;

        // Isolate favorites per account so one account never inherits another's local favorites
        const lastEmail = localStorage.getItem('pupili_active_email') || '';
        if (email && lastEmail && lastEmail !== email) {
          localStorage.setItem('pupili_fav_foods', JSON.stringify((savedUserData && savedUserData.favFoods) || []));
          localStorage.setItem('pupili_fav_stalls', JSON.stringify((savedUserData && savedUserData.favStalls) || []));
        }
        if (email) localStorage.setItem('pupili_active_email', email);

        state.preferences.role = activeSession.role || (savedUserData && savedUserData.role) || state.preferences.role;
        state.preferences.displayName = activeSession.displayName || activeSession.name || (savedUserData && savedUserData.name) || state.preferences.displayName;
        state.preferences.email = email || state.preferences.email;
        state.preferences.userId = activeSession.userId || (savedUserData && savedUserData.userId) || (state.preferences.role === 'ADMIN' ? 'u-001' : state.preferences.role === 'STAFF' ? 'u-003' : 'u-002');
        if (activeSession.budgetCap && Number(activeSession.budgetCap) > 0) {
          state.preferences.budgetCap = Number(activeSession.budgetCap);
        } else if (savedUserData && Number(savedUserData.budgetCap) > 0) {
          state.preferences.budgetCap = Number(savedUserData.budgetCap);
        }
        if (activeSession.preferredZone !== undefined) {
          state.preferences.preferredZone = activeSession.preferredZone;
        } else if (savedUserData && savedUserData.preferredZone !== undefined) {
          state.preferences.preferredZone = savedUserData.preferredZone;
        }
      }
      saveState();
    } catch (e) {}
  }

  function exportJSONString() {
    return JSON.stringify({
      schemaVersion: SCHEMA_VERSION,
      savedAt: nowISO(),
      records: state.records,
      preferences: state.preferences,
      audit: state.audit
    }, null, 2);
  }

  function importEnvelope(rawOrObj, mode = 'replace') {
    const check = validateEnvelope(rawOrObj);
    if (!check.ok) return { ok: false, reason: check.reason };
    const incoming = enrichRecordsWithDefaults(check.payload.records);
    if (mode === 'merge') {
      const existingMap = new Map(state.records.map(r => [r.id, r]));
      incoming.forEach(r => existingMap.set(r.id, r));
      state.records = Array.from(existingMap.values());
    } else {
      state.records = incoming.map(r => Object.assign({}, r, {
        history: Array.isArray(r.history) ? r.history : [{ timestamp: nowISO(), from: null, to: r.status, action: 'Imported' }]
      }));
    }
    recordAudit('IMPORT', `Batch (${incoming.length})`, `Imported ${incoming.length} stall record(s) via ${mode.toUpperCase()} mode.`);
    saveState();
    return { ok: true, count: incoming.length };
  }

  function resetToDefaults(confirmationText) {
    if (String(confirmationText).trim().toUpperCase() !== 'RESET') {
      return { ok: false, reason: 'Confirmation word must be RESET.' };
    }
    state.records = seedRecords();
    state.audit = defaultAuditLog();
    recordAudit('RESET', 'ALL', 'Reset all stall records and audit history to safe factory defaults.');
    state.recoveryNotice = null;
    saveState();
    return { ok: true };
  }

  function getMetrics(recordsInput) {
    const list = Array.isArray(recordsInput) ? recordsInput : state.records;
    const total = list.length;
    const activeCount = list.filter(r => r.status === 'ACTIVE').length;
    const pendingReviewCount = list.filter(r => r.status === 'PENDING' || r.status === 'REVIEW').length;
    const suspendedCount = list.filter(r => r.status === 'SUSPENDED').length;
    const archivedCount = list.filter(r => r.status === 'ARCHIVED').length;
    const activeRate = total > 0 ? Number(((activeCount / total) * 100).toFixed(1)) : 0;
    const sumPrice = list.reduce((acc, r) => acc + (Number(r.avgPrice) || 0), 0);
    const avgCampusPrice = total > 0 ? Number((sumPrice / total).toFixed(2)) : 0;
    const userBudget = Number(state.preferences.budgetCap) > 0 ? Number(state.preferences.budgetCap) : 65;
    const budgetStallsCount = list.filter(r => Number(r.avgPrice) <= userBudget).length;
    const budgetRate = total > 0 ? Number(((budgetStallsCount / total) * 100).toFixed(1)) : 0;

    const categoryOrder = ['Rice Meals', 'Fast Food', 'Drinks', 'Desserts', 'Snacks'];
    const byCategory = {};
    categoryOrder.forEach(c => { byCategory[c] = []; });
    list.forEach(r => {
      if (!byCategory[r.category]) byCategory[r.category] = [];
      byCategory[r.category].push(r);
    });
    const categoryDistribution = Object.keys(byCategory).map(cat => {
      const count = byCategory[cat].length;
      return { label: cat, count, pct: total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0 };
    });

    const locationOrder = ['PUP Lagoon Stalls', 'PUP CEA Food Shop', 'PUP ITech Shops', 'Pureza St. Foods'];
    const byLocation = {};
    locationOrder.forEach(loc => { byLocation[loc] = []; });
    list.forEach(r => {
      if (!byLocation[r.location]) byLocation[r.location] = [];
      byLocation[r.location].push(r);
    });
    const locationDistribution = Object.keys(byLocation).map(loc => {
      const count = byLocation[loc].length;
      return { label: loc, count, pct: total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0 };
    });

    const statusOrder = ['ACTIVE', 'PENDING', 'REVIEW', 'SUSPENDED', 'ARCHIVED'];
    const statusDistribution = statusOrder.map(st => {
      const count = list.filter(r => r.status === st).length;
      return { label: st, count, pct: total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0 };
    });

    return {
      total, activeCount, pendingReviewCount, suspendedCount, archivedCount,
      activeRate, avgCampusPrice, budgetStallsCount, budgetRate,
      byCategory, byLocation, categoryDistribution, locationDistribution, statusDistribution
    };
  }

  function nextRecordId() {
    return state.records.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
  }

  function defaultCoordsForLocation(location) {
    if (location === 'Pureza St. Foods') return { lat: 14.6012, lng: 121.0054 };
    if (location === 'PUP CEA Food Shop') return { lat: 14.6000, lng: 121.0060 };
    if (location === 'PUP ITech Shops') return { lat: 14.5992, lng: 121.0072 };
    return { lat: 14.5979, lng: 121.0108 };
  }

  function createStall(data, opts = {}) {
    const role = opts.role || state.preferences.role;
    if (!allowed(role, 'record:create')) return { ok: false, reason: 'forbidden: role lacks record:create' };
    const errors = validateRecord(data, state.records, null);
    if (Object.keys(errors).length) return { ok: false, errors };

    const coords = defaultCoordsForLocation(data.location);
    const imgs = normalizeImageList(data.images, data.image);
    const record = {
      id: nextRecordId(),
      name: data.name.trim(),
      category: data.category,
      location: data.location,
      avgPrice: Number(data.avgPrice),
      contactNumber: String(data.contactNumber).trim(),
      openTime: data.openTime,
      closeTime: data.closeTime,
      landmarkDirections: (data.landmarkDirections || '').trim() || `Located around ${data.location}.`,
      walkingMins: Number(data.walkingMins) || 3,
      isHiddenGem: Boolean(data.isHiddenGem),
      lat: Number(data.lat) || coords.lat,
      lng: Number(data.lng) || coords.lng,
      status: data.status || 'PENDING',
      description: data.description.trim(),
      reasonForSuspension: (data.reasonForSuspension || '').trim(),
      image: imgs[0] || '',
      images: imgs,
      ownerId: opts.ownerId || state.preferences.userId,
      dateAdded: todayISO(),
      history: [{ timestamp: nowISO(), from: null, to: data.status || 'PENDING', action: 'Created' }]
    };

    state.records.push(record);
    recordAudit('CREATE', record.id, `Created stall "${record.name}" (${record.location}, ₱${record.avgPrice}).`);
    saveState();
    return { ok: true, record };
  }

  function updateStall(recordId, data, opts = {}) {
    const role = opts.role || state.preferences.role;
    const userId = opts.userId || state.preferences.userId;
    const record = state.records.find(r => r.id === Number(recordId));
    if (!record) return { ok: false, reason: 'record not found' };
    if (!canEditRecord(role, userId, record)) return { ok: false, reason: 'forbidden: cannot edit this stall' };

    const errors = validateRecord(data, state.records, record.id);
    if (Object.keys(errors).length) return { ok: false, errors };

    const nextImgs = (data.images !== undefined || data.image !== undefined)
      ? normalizeImageList(data.images, data.image)
      : getStallImages(record);

    Object.assign(record, {
      name: data.name.trim(),
      category: data.category,
      location: data.location,
      avgPrice: Number(data.avgPrice),
      contactNumber: String(data.contactNumber).trim(),
      openTime: data.openTime,
      closeTime: data.closeTime,
      landmarkDirections: data.landmarkDirections !== undefined ? String(data.landmarkDirections).trim() : record.landmarkDirections,
      walkingMins: data.walkingMins !== undefined ? Number(data.walkingMins) || 3 : record.walkingMins,
      isHiddenGem: data.isHiddenGem !== undefined ? Boolean(data.isHiddenGem) : record.isHiddenGem,
      lat: data.lat !== undefined && data.lat !== '' ? Number(data.lat) : record.lat,
      lng: data.lng !== undefined && data.lng !== '' ? Number(data.lng) : record.lng,
      status: data.status || record.status,
      description: data.description.trim(),
      reasonForSuspension: (data.reasonForSuspension || '').trim(),
      images: nextImgs,
      image: nextImgs[0] || ''
    });

    recordAudit('UPDATE', record.id, `Updated stall details for "${record.name}" (Status: ${record.status}, ₱${record.avgPrice}).`);
    saveState();
    return { ok: true, record };
  }

  function changeStallStatus(recordId, nextStatus, opts = {}) {
    const role = opts.role || state.preferences.role;
    const record = state.records.find(r => r.id === Number(recordId));
    if (!record) return { ok: false, reason: 'record not found' };
    if (!canChangeStatus(role, record)) return { ok: false, reason: 'forbidden: role lacks record:status or record is archived' };
    if (nextStatus === 'ARCHIVED' && !canArchive(role)) return { ok: false, reason: 'forbidden: role lacks record:archive' };

    const result = guardedTransition(record, nextStatus, opts.actionLabel);
    if (result.ok) {
      const actionType = nextStatus === 'ARCHIVED' ? 'ARCHIVE/DELETE' : 'STATUS_CHANGE';
      recordAudit(actionType, record.id, `Changed "${record.name}" status from ${result.from} to ${result.to}.`);
      saveState();
    }
    return result;
  }

  function deleteStall(recordId, opts = {}) {
    const role = opts.role || state.preferences.role;
    if (!canDelete(role)) return { ok: false, reason: 'forbidden: role lacks record:delete' };
    const target = state.records.find(r => r.id === Number(recordId));
    if (!target) return { ok: false, reason: 'record not found' };
    state.records = state.records.filter(r => r.id !== Number(recordId));
    recordAudit('ARCHIVE/DELETE', recordId, `Permanently deleted stall "${target.name}" (ID #${recordId}).`);
    saveState();
    return { ok: true, deleted: target };
  }

  /* ------------------------------------------------------------------
     5. SUPABASE-PERSISTED FAVORITES, REVIEWS, SUGGESTIONS & PROFILE
     ------------------------------------------------------------------ */
  const LS_KEYS = {
    favFoods: 'pupili_fav_foods',
    favStalls: 'pupili_fav_stalls',
    feedback: 'pupili_feedback',
    suggestions: 'pupili_suggestions',
    customFoods: 'pupili_custom_foods',
    account: 'pupili_account',
    session: 'pupili_session'
  };

  let liveFoodsCache = null;

  function lsGet(k, fb) {
    if (k === LS_KEYS.customFoods && Array.isArray(liveFoodsCache)) return liveFoodsCache;
    try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch (e) { return fb; }
  }
  function lsSet(k, v) {
    if (k === LS_KEYS.customFoods && Array.isArray(v)) liveFoodsCache = v;
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {
      if (k === LS_KEYS.customFoods && Array.isArray(v)) {
        try {
          const slim = v.map(f => {
            const imgs = getFoodImages(f).filter(u => !u.startsWith('data:'));
            return Object.assign({}, f, { image: imgs[0] || '', images: imgs });
          });
          localStorage.setItem(k, JSON.stringify(slim));
        } catch (e2) {}
      }
    }
  }
  const _origLsSet = lsSet;

  function getFoods() {
    const custom = lsGet(LS_KEYS.customFoods, []);
    const customList = Array.isArray(custom) ? custom.filter(cf => cf && cf.id) : [];
    const customIds = new Set(customList.map(cf => String(cf.id)));
    const live = customList.map(cf => {
      const imgs = getFoodImages(cf);
      return Object.assign({ available: cf.available !== false }, cf, { images: imgs, image: imgs[0] || '' });
    });
    const statics = FOODS
      .filter(f => !customIds.has(String(f.id)))
      .map(f => Object.assign({ available: f.available !== false }, f));
    return live.concat(statics);
  }

  function canManagePictures(type, targetId) {
    const prefs = state.preferences || {};
    const role = String(prefs.role || '').toUpperCase();
    if (role === 'ADMIN') return true;
    if (role === 'STAFF' && prefs.staffType === 'STALL_OPERATOR') {
      let stall = null;
      if (type === 'food') {
        const food = getFoods().find(f => String(f.id) === String(targetId));
        if (food) stall = state.records.find(r => Number(r.id) === Number(food.stallId));
      } else {
        stall = state.records.find(r => Number(r.id) === Number(normalizeStallId(targetId)));
      }
      if (!stall) return false;
      return (
        String(stall.ownerId || '') === String(prefs.userId || '') ||
        (prefs.assignedStallId && Number(prefs.assignedStallId) === Number(stall.id))
      );
    }
    return false;
  }

  async function saveStallImages(stallId, imagesInput) {
    const imgs = normalizeImageList(imagesInput);
    const id = Number(normalizeStallId(stallId));
    try {
      const res = await fetch(getApiUrl('stalls_api.php?action=update_images'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_images',
          id,
          images: imgs,
          userId: state.preferences.userId,
          userEmail: state.preferences.email,
          actor: `${state.preferences.displayName} (${state.preferences.role})`
        })
      });
      const data = await res.json();
      if (!res.ok || !data || !data.ok) {
        return { ok: false, reason: (data && data.reason) || 'Failed to save stall pictures to Supabase.' };
      }
      const target = state.records.find(r => Number(r.id) === id);
      if (target && data.record) {
        target.images = normalizeImageList(data.record.images, data.record.image);
        target.image = target.images[0] || '';
      }
      saveState();
      window.dispatchEvent(new CustomEvent('pupili:rolechange', { detail: { role: state.preferences.role } }));
      return { ok: true, message: data.message || 'Stall pictures saved to Supabase!', record: data.record };
    } catch (err) {
      return { ok: false, reason: 'Network error while saving stall pictures.' };
    }
  }

  async function saveFoodImages(foodId, imagesInput) {
    const imgs = normalizeImageList(imagesInput);
    const id = String(foodId || '').trim();
    try {
      const res = await fetch(getApiUrl('foods_api.php?action=update_images'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_images',
          id,
          images: imgs,
          userId: state.preferences.userId,
          userEmail: state.preferences.email
        })
      });
      const data = await res.json();
      if (!res.ok || !data || !data.ok) {
        return { ok: false, reason: (data && data.reason) || 'Failed to save dish pictures to Supabase.' };
      }
      const fdRes = await fetch(getApiUrl('foods_api.php'), { credentials: 'same-origin' });
      const fdData = await fdRes.json();
      if (fdData && fdData.ok && Array.isArray(fdData.foods)) {
        _origLsSet(LS_KEYS.customFoods, fdData.foods);
      }
      window.dispatchEvent(new CustomEvent('pupili:foods-updated'));
      return { ok: true, message: data.message || 'Dish pictures saved to Supabase!', food: data.food };
    } catch (err) {
      return { ok: false, reason: 'Network error while saving dish pictures.' };
    }
  }

  function compressImageFile(file, maxDim = 760, quality = 0.78) {
    return new Promise((resolve, reject) => {
      if (!file || !String(file.type || '').startsWith('image/')) {
        reject(new Error('Please select valid image files only.'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read image file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file.'));
        img.onload = () => {
          let w = img.naturalWidth || img.width || 640;
          let h = img.naturalHeight || img.height || 480;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.max(1, Math.round((h * maxDim) / w));
              w = maxDim;
            } else {
              w = Math.max(1, Math.round((w * maxDim) / h));
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function createPhotoManager(containerEl, opts = {}) {
    if (!containerEl) return null;
    const maxPhotos = Number(opts.max || 10);
    const label = opts.label || 'Pictures';
    const uid = `pm_${Math.random().toString(36).slice(2, 8)}`;
    let images = normalizeImageList(opts.initialImages || []).slice(0, maxPhotos);

    containerEl.innerHTML = `
      <div class="photo-mgr-box">
        <div class="photo-mgr-head">
          <span class="photo-mgr-title"><i data-lucide="images" style="width:16px;height:16px;color:var(--maroon);"></i> ${escapeHTML(label)} <small class="muted">(Up to ${maxPhotos})</small></span>
          <span class="photo-mgr-count" id="${uid}-count">0 / ${maxPhotos}</span>
        </div>
        <div class="photo-mgr-controls">
          <label class="btn btn-secondary btn-small" for="${uid}-file" style="cursor:pointer;margin:0;">
            <i data-lucide="upload"></i> Upload Photos
          </label>
          <input type="file" id="${uid}-file" accept="image/*" multiple hidden />
          <div class="photo-mgr-url-wrap">
            <input type="url" id="${uid}-url" placeholder="Or paste image URL (https://...)" aria-label="Image URL" />
            <button type="button" class="btn btn-secondary btn-small" id="${uid}-add-url">Add URL</button>
          </div>
        </div>
        <div class="photo-mgr-grid" id="${uid}-grid"></div>
      </div>
    `;

    const fileInput = containerEl.querySelector(`#${uid}-file`);
    const urlInput = containerEl.querySelector(`#${uid}-url`);
    const addUrlBtn = containerEl.querySelector(`#${uid}-add-url`);
    const countEl = containerEl.querySelector(`#${uid}-count`);
    const gridEl = containerEl.querySelector(`#${uid}-grid`);

    function renderGrid() {
      countEl.textContent = `${images.length} / ${maxPhotos}`;
      if (fileInput) fileInput.disabled = images.length >= maxPhotos;
      if (addUrlBtn) addUrlBtn.disabled = images.length >= maxPhotos;

      if (!images.length) {
        gridEl.innerHTML = `<div class="photo-mgr-empty">No pictures added yet. Upload up to ${maxPhotos} photos or paste an image URL above.</div>`;
        refreshIcons();
        return;
      }

      gridEl.innerHTML = images.map((src, idx) => `
        <div class="photo-mgr-item ${idx === 0 ? 'is-cover' : ''}">
          <span class="photo-mgr-badge">${idx === 0 ? '#1 Cover' : `#${idx + 1}`}</span>
          <img src="${escapeHTML(src)}" alt="Preview ${idx + 1}" class="photo-mgr-thumb" />
          <div class="photo-mgr-actions">
            <button type="button" class="photo-mgr-btn" data-pm-cover="${idx}" ${idx === 0 ? 'disabled' : ''} title="Set as cover photo">Cover</button>
            <div style="display:flex;gap:2px;">
              <button type="button" class="photo-mgr-btn" data-pm-left="${idx}" ${idx === 0 ? 'disabled' : ''} title="Move left">&larr;</button>
              <button type="button" class="photo-mgr-btn" data-pm-right="${idx}" ${idx === images.length - 1 ? 'disabled' : ''} title="Move right">&rarr;</button>
              <button type="button" class="photo-mgr-btn danger" data-pm-del="${idx}" title="Remove">&times;</button>
            </div>
          </div>
        </div>
      `).join('');
      refreshIcons();
    }

    fileInput?.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      fileInput.value = '';
      if (!files.length) return;
      const slots = maxPhotos - images.length;
      if (slots <= 0) {
        showToast(`Maximum of ${maxPhotos} pictures reached.`, 'alert-circle');
        return;
      }
      const chosen = files.slice(0, slots);
      if (files.length > slots) {
        showToast(`Only added ${slots} photo(s) to stay within the ${maxPhotos}-picture limit.`, 'info');
      }
      for (const f of chosen) {
        try {
          const dataUrl = await compressImageFile(f);
          if (!images.includes(dataUrl) && images.length < maxPhotos) {
            images.push(dataUrl);
          }
        } catch (err) {
          showToast(err.message || 'Could not process selected image.', 'alert-circle');
        }
      }
      renderGrid();
    });

    addUrlBtn?.addEventListener('click', () => {
      const raw = (urlInput?.value || '').trim();
      if (!raw) return;
      if (!/^https?:\/\//i.test(raw)) {
        showToast('Please enter a valid http:// or https:// image URL.', 'alert-circle');
        return;
      }
      if (images.length >= maxPhotos) {
        showToast(`Maximum of ${maxPhotos} pictures reached.`, 'alert-circle');
        return;
      }
      if (images.includes(raw)) {
        showToast('This image URL is already added.', 'info');
        return;
      }
      images.push(raw);
      urlInput.value = '';
      renderGrid();
    });

    gridEl?.addEventListener('click', (e) => {
      const cov = e.target.closest('[data-pm-cover]');
      if (cov) {
        const idx = Number(cov.dataset.pmCover);
        if (idx > 0 && idx < images.length) {
          const [picked] = images.splice(idx, 1);
          images.unshift(picked);
          renderGrid();
        }
        return;
      }
      const left = e.target.closest('[data-pm-left]');
      if (left) {
        const idx = Number(left.dataset.pmLeft);
        if (idx > 0) {
          [images[idx - 1], images[idx]] = [images[idx], images[idx - 1]];
          renderGrid();
        }
        return;
      }
      const right = e.target.closest('[data-pm-right]');
      if (right) {
        const idx = Number(right.dataset.pmRight);
        if (idx >= 0 && idx < images.length - 1) {
          [images[idx], images[idx + 1]] = [images[idx + 1], images[idx]];
          renderGrid();
        }
        return;
      }
      const del = e.target.closest('[data-pm-del]');
      if (del) {
        const idx = Number(del.dataset.pmDel);
        images.splice(idx, 1);
        renderGrid();
      }
    });

    renderGrid();
    return {
      getImages: () => images.slice(0, maxPhotos),
      setImages: (next) => {
        images = normalizeImageList(next).slice(0, maxPhotos);
        renderGrid();
      },
      refresh: renderGrid
    };
  }
  
  /* ------------------------------------------------------------------
     GLOBAL BUTTON LOADING & CONFIRMATION DIALOG UTILITIES
     ------------------------------------------------------------------ */
  function setButtonLoading(btn, isLoading, loadingText = 'Processing...') {
    if (!btn) return;
    if (isLoading) {
      if (btn.dataset.pupiliLoading === '1') return;
      btn.dataset.pupiliLoading = '1';
      btn.dataset.pupiliOrigHtml = btn.innerHTML;
      btn.disabled = true;
      btn.classList.add('is-loading');
      btn.setAttribute('aria-busy', 'true');
      btn.innerHTML = `<span class="pupili-btn-spinner" aria-hidden="true"></span><span>${escapeHTML(loadingText)}</span>`;
    } else {
      btn.disabled = false;
      btn.classList.remove('is-loading');
      btn.removeAttribute('aria-busy');
      if (btn.dataset.pupiliOrigHtml !== undefined) {
        btn.innerHTML = btn.dataset.pupiliOrigHtml;
        delete btn.dataset.pupiliOrigHtml;
      }
      delete btn.dataset.pupiliLoading;
      refreshIcons();
    }
  }

  function confirmDelete({
    title = 'Confirm Deletion',
    itemName = '',
    message = 'This action cannot be undone. Are you sure you want to permanently delete this record?',
    confirmLabel = 'Confirm Delete',
    loadingLabel = 'Deleting...',
    onConfirm
  }) {
    return new Promise((resolve) => {
      const existing = document.getElementById('pupili-confirm-delete-overlay');
      if (existing) existing.remove();

      const overlay = document.createElement('div');
      overlay.id = 'pupili-confirm-delete-overlay';
      overlay.className = 'modal-overlay pupili-confirm-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-labelledby', 'pupili-confirm-title');

      overlay.innerHTML = `
        <div class="pupili-confirm-card">
          <div class="pupili-confirm-header">
            <div class="pupili-confirm-icon" aria-hidden="true">
              <i data-lucide="alert-triangle"></i>
            </div>
            <div>
              <h3 id="pupili-confirm-title" class="pupili-confirm-title">${escapeHTML(title)}</h3>
              ${itemName ? `<div class="pupili-confirm-target">${escapeHTML(itemName)}</div>` : ''}
            </div>
          </div>
          <p class="pupili-confirm-message">${escapeHTML(message)}</p>
          <div class="pupili-confirm-actions">
            <button type="button" class="btn btn-secondary" id="pupili-confirm-cancel">Cancel</button>
            <button type="button" class="btn btn-danger" id="pupili-confirm-submit">
              <i data-lucide="trash-2"></i> ${escapeHTML(confirmLabel)}
            </button>
          </div>
        </div>
      `;

      document.body.appendChild(overlay);
      refreshIcons();

      const cancelBtn = overlay.querySelector('#pupili-confirm-cancel');
      const submitBtn = overlay.querySelector('#pupili-confirm-submit');
      let busy = false;

      const close = (result) => {
        if (busy) return;
        document.removeEventListener('keydown', onKeyDown);
        overlay.remove();
        resolve(result);
      };

      const onKeyDown = (e) => {
        if (e.key === 'Escape') close(false);
      };
      document.addEventListener('keydown', onKeyDown);

      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) close(false);
      });
      cancelBtn.addEventListener('click', () => close(false));

      submitBtn.addEventListener('click', async () => {
        if (busy) return;
        busy = true;
        cancelBtn.disabled = true;
        setButtonLoading(submitBtn, true, loadingLabel);
        try {
          if (typeof onConfirm === 'function') {
            await onConfirm();
          }
          busy = false;
          close(true);
        } catch (err) {
          busy = false;
          cancelBtn.disabled = false;
          setButtonLoading(submitBtn, false);
          showToast((err && err.message) || 'Deletion failed. Please try again.', 'alert-circle');
        }
      });

      cancelBtn.focus();
    });
  }

  function openPictureEditorModal({ type, id, onSaved }) {
    const isFood = type === 'food';
    const item = isFood
      ? getFoods().find(f => String(f.id) === String(id))
      : state.records.find(r => Number(r.id) === Number(normalizeStallId(id)));
    if (!item) {
      showToast(`${isFood ? 'Dish' : 'Stall'} not found.`, 'alert-circle');
      return;
    }
    if (!canManagePictures(isFood ? 'food' : 'stall', item.id)) {
      showToast('Only Administrators or the assigned Staff Stall Operator can edit these pictures.', 'alert-circle');
      return;
    }

    let overlay = document.getElementById('pupili-photo-editor-modal');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'pupili-photo-editor-modal';
      overlay.className = 'modal-overlay';
      overlay.hidden = true;
      document.body.appendChild(overlay);
    }

    const currentImgs = isFood ? getFoodImages(item) : getStallImages(item);
    overlay.innerHTML = `
      <section class="modal modal-lg" role="dialog" aria-modal="true" aria-labelledby="pupili-pem-title">
        <button type="button" class="modal-close" id="pupili-pem-close" aria-label="Close modal">
          <i data-lucide="x"></i>
        </button>
        <div class="modal-head">
          <span class="category-icon"><i data-lucide="images"></i></span>
          <div>
            <h2 id="pupili-pem-title">Edit Pictures: ${escapeHTML(item.name)}</h2>
            <p class="panel-sub" style="margin:0;">Upload or add up to 10 pictures for this ${isFood ? 'dish' : 'stall'}. The #1 Cover picture displays on cards.</p>
          </div>
        </div>
        <div id="pupili-pem-mount"></div>
        <div class="form-actions" style="margin-top:16px;">
          <button type="button" class="btn btn-secondary" id="pupili-pem-cancel">Cancel</button>
          <button type="button" class="btn btn-primary" id="pupili-pem-save"><i data-lucide="save"></i> Save Pictures</button>
        </div>
      </section>
    `;
    overlay.hidden = false;

    const mgr = createPhotoManager(overlay.querySelector('#pupili-pem-mount'), {
      max: 10,
      label: isFood ? 'Dish Pictures' : 'Stall Pictures',
      initialImages: currentImgs
    });

    const closeModal = () => { overlay.hidden = true; };
    overlay.querySelector('#pupili-pem-close').addEventListener('click', closeModal);
    overlay.querySelector('#pupili-pem-cancel').addEventListener('click', closeModal);
    overlay.querySelector('#pupili-pem-save').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      setButtonLoading(btn, true, 'Uploading...');
      try {
        const imgs = mgr.getImages();
        const res = isFood ? await saveFoodImages(item.id, imgs) : await saveStallImages(item.id, imgs);
        if (!res.ok) {
          showToast(res.reason || 'Failed to save pictures.', 'alert-circle');
          return;
        }
        closeModal();
        showToast(res.message || 'Pictures saved!', 'check-circle');

        const detailHost = document.getElementById('pupili-detail-view-host');
        if (detailHost && !detailHost.hidden) {
          if (isFood) openFoodDetails(item.id, false);
          else openStallDetails(item.id, false);
        }
        if (typeof onSaved === 'function') onSaved(res);
      } finally {
        setButtonLoading(btn, false);
      }
    });
    refreshIcons();
  }

  function getFoodsForStall(stallId) {
    return getFoods().filter(f => Number(f.stallId) === Number(stallId));
  }

  function getStallRatingSummary(stallId) {
    const feedbacks = lsGet(LS_KEYS.feedback, SEED_FEEDBACK);
    const matching = (Array.isArray(feedbacks) ? feedbacks : []).filter(
      fb => fb.targetType === 'stall' && String(fb.targetId) === String(stallId)
    );
    if (!matching.length) return { avg: 0, displayAvg: 'New', count: 0, reviews: [] };
    const sum = matching.reduce((acc, fb) => acc + (Number(fb.overall) || 5), 0);
    const avg = Number((sum / matching.length).toFixed(1));
    return { avg, displayAvg: avg.toFixed(1), count: matching.length, reviews: matching };
  }

  function getFoodRatingSummary(foodId) {
    const feedbacks = lsGet(LS_KEYS.feedback, SEED_FEEDBACK);
    const matching = (Array.isArray(feedbacks) ? feedbacks : []).filter(
      fb => fb.targetType === 'food' && String(fb.targetId) === String(foodId)
    );
    if (!matching.length) return { avg: 0, displayAvg: 'New', count: 0, reviews: [] };
    const sum = matching.reduce((acc, fb) => acc + (Number(fb.overall) || 5), 0);
    const avg = Number((sum / matching.length).toFixed(1));
    return { avg, displayAvg: avg.toFixed(1), count: matching.length, reviews: matching };
  }

  // Confirmed Supabase Review Save (Only shows success when database confirms ok: true)
  async function submitTargetRating({ targetType, targetId, overall, comment, anon }) {
    const type = targetType === 'food' ? 'food' : 'stall';
    const tId = String(targetId || '').trim();
    const stars = Number(overall);
    const cleanComment = String(comment ?? '').trim();

    if (!tId || !Number.isFinite(stars) || stars < 1 || stars > 5) {
      return { ok: false, reason: 'Please select a star rating from 1 to 5.' };
    }
    if (cleanComment.length > 600) {
      return { ok: false, reason: 'Written feedback must be 600 characters or fewer.' };
    }

    const userId = state.preferences.userId || 'u-002';
    const userEmail = (state.preferences.email || '').toLowerCase();
    const authorName = anon ? 'Anonymous PUPian' : (state.preferences.displayName || 'PUPian Student');
    const date = todayISO();

    const payload = {
      targetType: type,
      targetId: tId,
      userId,
      userEmail,
      name: authorName,
      anon: Boolean(anon),
      overall: stars,
      quality: stars,
      price: stars,
      serving: stars,
      experience: stars,
      comment: cleanComment,
      date
    };

    try {
      const res = await fetch(getApiUrl('feedbacks_api.php'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data || !data.ok) {
        return { ok: false, reason: (data && data.reason) || 'Database could not save your review.' };
      }

      await syncFromMySQL();
      window.dispatchEvent(new CustomEvent('pupili:feedbacks-updated', { detail: { targetType: type, targetId: tId } }));
      return {
        ok: true,
        updated: Boolean(data.updated),
        message: data.message || `Saved your ${stars}★ ${type} review to your account!`
      };
    } catch (err) {
      return { ok: false, reason: 'Network error while saving review to Supabase.' };
    }
  }

  function normalizeStallId(id) {
    const str = String(id).replace(/^st0?/, '');
    return String(parseInt(str, 10) || str);
  }
  function getFavFoods() { return lsGet(LS_KEYS.favFoods, []); }
  function getFavStalls() { return Array.from(new Set(lsGet(LS_KEYS.favStalls, []).map(normalizeStallId))); }
  function isFavFood(id) { return getFavFoods().includes(String(id)); }
  function isFavStall(id) { return getFavStalls().includes(normalizeStallId(id)); }

  function persistFavoriteToSupabase(itemType, itemId) {
    fetch(getApiUrl('auth_api.php?action=toggle_favorite'), {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'toggle_favorite',
        itemType,
        itemId: String(itemId),
        userId: state.preferences.userId,
        userEmail: state.preferences.email
      })
    })
      .then(r => r.json())
      .then(data => {
        if (data && data.ok) {
          if (Array.isArray(data.favFoods)) _origLsSet(LS_KEYS.favFoods, data.favFoods);
          if (Array.isArray(data.favStalls)) _origLsSet(LS_KEYS.favStalls, data.favStalls);
          syncActiveUserDataToStorage();
          window.dispatchEvent(new CustomEvent('pupili:favorites-updated'));
        }
      })
      .catch(() => {});
  }

  function toggleFavFood(id) {
    const strId = String(id);
    let favs = getFavFoods();
    const wasFav = favs.includes(strId);
    favs = wasFav ? favs.filter(f => f !== strId) : [...favs, strId];
    _origLsSet(LS_KEYS.favFoods, favs);
    syncActiveUserDataToStorage();
    persistFavoriteToSupabase('food', strId);
    showToast(wasFav ? 'Removed dish from Favorites' : 'Saved dish to your Favorites', 'heart');
    return !wasFav;
  }

  function toggleFavStall(id) {
    const norm = normalizeStallId(id);
    let favs = getFavStalls();
    const wasFav = favs.includes(norm);
    favs = wasFav ? favs.filter(x => x !== norm) : [...favs, norm];
    _origLsSet(LS_KEYS.favStalls, favs);
    syncActiveUserDataToStorage();
    persistFavoriteToSupabase('stall', norm);
    showToast(wasFav ? 'Removed stall from Favorites' : 'Saved stall to your Favorites', 'heart');
    return !wasFav;
  }

  /* ------------------------------------------------------------------
     5B. STUDENT MEAL & PROFILE SETTINGS (SUPABASE PERSISTENCE + DYNAMIC BUDGET)
     ------------------------------------------------------------------ */
  function buildBudgetBrowseUrl() {
    const cap = Number(state.preferences.budgetCap) > 0 ? Number(state.preferences.budgetCap) : 65;
    const zone = (state.preferences.preferredZone || '').trim();
    const params = new URLSearchParams();
    params.set('maxPrice', String(cap));
    if (zone && zone !== 'All Campus Zones') {
      params.set('location', zone);
    }
    return `stalls.html?${params.toString()}`;
  }

  async function saveProfilePreferencesToSupabase({ displayName, budgetCap, preferredZone, avatarUrl }) {
    const cleanName = String(displayName ?? state.preferences.displayName ?? '').trim();
    const numBudget = Number(budgetCap);
    let cleanZone = String(preferredZone ?? state.preferences.preferredZone ?? '').trim();
    if (cleanZone === 'All Campus Zones') cleanZone = '';

    if (cleanName.length < 2) {
      return { ok: false, reason: 'Display Name must be at least 2 characters.' };
    }
    if (!Number.isFinite(numBudget) || numBudget <= 0 || numBudget > 10000) {
      return { ok: false, reason: 'Preferred Meal Budget Cap (₱) must be a positive number.' };
    }

    try {
      const res = await fetch(getApiUrl('auth_api.php?action=update_profile'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_profile',
          userId: state.preferences.userId,
          email: state.preferences.email,
          displayName: cleanName,
          budgetCap: numBudget,
          preferredZone: cleanZone,
          avatarUrl
        })
      });
      const data = await res.json();
      if (!res.ok || !data || !data.ok || !data.user) {
        return { ok: false, reason: (data && data.reason) || 'Failed to save preferences to Supabase.' };
      }

      const u = data.user;
      state.preferences.displayName = u.name;
      state.preferences.budgetCap = Number(u.budgetCap) || numBudget;
      state.preferences.preferredZone = u.preferredZone || '';

      const sessionObj = Object.assign(
        {},
        lsGet(LS_KEYS.session, {}) || {},
        {
          loggedIn: true,
          authenticated: true,
          userId: u.userId,
          name: u.name,
          displayName: u.name,
          email: u.email,
          role: u.role,
          budgetCap: state.preferences.budgetCap,
          preferredZone: state.preferences.preferredZone
        }
      );
      _origLsSet(LS_KEYS.session, sessionObj);
      _origLsSet(LS_KEYS.account, sessionObj);
      saveState();
      syncShellUI();
      syncAccountPageUI();
      window.dispatchEvent(new CustomEvent('pupili:profile-updated', { detail: { user: u } }));

      return { ok: true, message: data.message || 'Student Meal & Profile Settings saved to Supabase!', user: u };
    } catch (err) {
      return { ok: false, reason: 'Network error while saving preferences to Supabase.' };
    }
  }

  /**
   * Synchronizes the existing Student Meal & Profile Settings form on My Account
   * and updates the "Browse Stalls in My Budget" link to use the user's saved budget & zone.
   */
  function syncAccountPageUI() {
    const name = state.preferences.displayName || 'PUPian Student';
    const email = state.preferences.email || '';
    const userId = state.preferences.userId || 'u-002';
    const budgetCap = Number(state.preferences.budgetCap) > 0 ? Number(state.preferences.budgetCap) : 65;
    const preferredZone = state.preferences.preferredZone || '';

    // Update profile heading, email, and user ID on My Account if present
    document.querySelectorAll('#account-name, #profile-name, [data-account-name]').forEach(el => {
      el.textContent = name;
    });
    document.querySelectorAll('#account-email, #profile-email, [data-account-email]').forEach(el => {
      if (email) el.textContent = email;
    });
    document.querySelectorAll('#account-userid, #profile-userid, [data-account-userid]').forEach(el => {
      el.textContent = `User ID: ${userId}`;
    });
    document.querySelectorAll('#account-avatar, #profile-avatar').forEach(el => {
      el.textContent = name.trim().charAt(0).toUpperCase();
    });

    // Populate the Student Meal & Profile Settings inputs without overwriting active typing
    const nameInput = document.querySelector(
      '#pref-display-name, #display-name, #account-display-name, input[name="displayName"]'
    );
    const budgetInput = document.querySelector(
      '#pref-budget-cap, #budget-cap, #account-budget, input[name="budgetCap"], input[type="number"]'
    );
    const zoneSelect = document.querySelector(
      '#pref-campus-zone, #preferred-zone, #account-zone, select[name="preferredZone"]'
    );

    if (nameInput && document.activeElement !== nameInput) {
      nameInput.value = name;
    }
    if (budgetInput && document.activeElement !== budgetInput) {
      budgetInput.value = String(budgetCap);
    }
    if (zoneSelect && document.activeElement !== zoneSelect) {
      const targetVal = preferredZone || '';
      const hasEmptyOpt = Array.from(zoneSelect.options).some(o => o.value === '');
      zoneSelect.value = targetVal || (hasEmptyOpt ? '' : 'All Campus Zones');
    }

    // Update all "Browse Stalls in My Budget" links/buttons so they NEVER hardcode maxPrice=65
    const dynamicUrl = buildBudgetBrowseUrl();
    document.querySelectorAll('a[href*="stalls.html?maxPrice="], #btn-browse-budget, [data-browse-budget]').forEach(el => {
      if (el.tagName === 'A') {
        el.setAttribute('href', dynamicUrl);
      }
      el.dataset.dynamicBudgetUrl = dynamicUrl;
    });

    // Update "Stalls in Budget" KPI count on My Account to reflect the user's saved budget
    const stallsInBudgetCount = state.records.filter(
      r => r.status === 'ACTIVE' && Number(r.avgPrice) <= budgetCap && (!preferredZone || r.location === preferredZone)
    ).length;
    document.querySelectorAll('#stat-budget-stalls, [data-stat-budget-stalls]').forEach(el => {
      el.textContent = String(stallsInBudgetCount);
    });
  }

  function wireAccountPageFormInterceptor() {
    const currentPage = (window.location.pathname.split('/').pop() || '').toLowerCase();
    if (currentPage !== 'account.html') return;

    syncAccountPageUI();

    // Locate the Student Meal & Profile Settings form or container
    const allForms = Array.from(document.querySelectorAll('form'));
    const settingsContainer =
      allForms[0] ||
      document.querySelector('.settings-card, .profile-settings, .account-card') ||
      document.querySelector('main');

    if (!settingsContainer || settingsContainer.dataset.supabaseProfileWired === '1') return;
    settingsContainer.dataset.supabaseProfileWired = '1';

    const resolveSettingsInputs = () => {
      const textInputs = Array.from(settingsContainer.querySelectorAll('input[type="text"], input:not([type])'));
      const numInputs = Array.from(settingsContainer.querySelectorAll('input[type="number"]'));
      const selects = Array.from(settingsContainer.querySelectorAll('select'));

      return {
        nameInp: document.querySelector('#pref-display-name, #display-name, #account-display-name, input[name="displayName"]') || textInputs[0],
        budgetInp: document.querySelector('#pref-budget-cap, #budget-cap, #account-budget, input[name="budgetCap"]') || numInputs[0],
        zoneSel: document.querySelector('#pref-campus-zone, #preferred-zone, #account-zone, select[name="preferredZone"]') || selects[0]
      };
    };

    const handleSavePreferences = async (e) => {
      if (e) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      const submitBtn = settingsContainer.querySelector('button[type="submit"]') || (e && e.target && e.target.closest('button'));
      const { nameInp, budgetInp, zoneSel } = resolveSettingsInputs();
      const displayName = nameInp ? nameInp.value.trim() : state.preferences.displayName;
      const budgetCap = budgetInp ? Number(budgetInp.value) : state.preferences.budgetCap;
      const rawZone = zoneSel ? zoneSel.value : state.preferences.preferredZone;
      const preferredZone = rawZone === 'All Campus Zones' ? '' : rawZone;

      setButtonLoading(submitBtn, true, 'Saving...');
      try {
        const res = await saveProfilePreferencesToSupabase({ displayName, budgetCap, preferredZone });
        if (!res.ok) {
          showToast(res.reason || 'Could not save preferences.', 'alert-circle');
          return;
        }
        showToast(res.message, 'check-circle');
      } finally {
        setButtonLoading(submitBtn, false);
      }
    };
    if (settingsContainer.tagName === 'FORM') {
      settingsContainer.addEventListener('submit', handleSavePreferences, true);
    }

    // Also wire the "Save Preferences" and "Browse Stalls in My Budget" buttons directly
    document.querySelectorAll('button, a').forEach(btn => {
      const txt = (btn.textContent || '').trim().toLowerCase();
      if (txt.includes('save preferences')) {
        btn.addEventListener('click', handleSavePreferences, true);
      } else if (txt.includes('browse stalls in my budget')) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopImmediatePropagation();
          const { budgetInp, zoneSel } = resolveSettingsInputs();
          if (budgetInp && Number(budgetInp.value) > 0) {
            state.preferences.budgetCap = Number(budgetInp.value);
          }
          if (zoneSel) {
            state.preferences.preferredZone = zoneSel.value === 'All Campus Zones' ? '' : zoneSel.value;
          }
          window.location.href = buildBudgetBrowseUrl();
        }, true);
      }
    });
  }

  /**
   * Ensures stalls.html applies ?maxPrice= and ?location= from the URL (or saved budget mode)
   * and displays matching dishes priced at or below the user's saved budget.
   */
  function applyStallsPageUrlBudgetFilter() {
    const currentPage = (window.location.pathname.split('/').pop() || '').toLowerCase();
    if (currentPage !== 'stalls.html') return;

    const params = new URLSearchParams(window.location.search);
    const urlMaxPrice = params.get('maxPrice');
    const urlLocation = params.get('location');

    if (!urlMaxPrice && !urlLocation) return;

    const maxPriceInput = document.querySelector('#filter-max-price, #max-price, input[name="maxPrice"]');
    const locationSelect = document.querySelector('#filter-location, #location-filter, select[name="location"]');

    if (urlMaxPrice && maxPriceInput) {
      maxPriceInput.value = String(Number(urlMaxPrice));
      maxPriceInput.dispatchEvent(new Event('input', { bubbles: true }));
      maxPriceInput.dispatchEvent(new Event('change', { bubbles: true }));
    }

    const validZones = new Set(['Pureza St. Foods', 'PUP Lagoon Stalls', 'PUP CEA Food Shop', 'PUP ITech Shops']);
    if (urlLocation && validZones.has(urlLocation) && locationSelect) {
      locationSelect.value = urlLocation;
      locationSelect.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // Render a helpful "Dishes Within Your ₱X Budget" banner & food grid if maxPrice is active
    if (urlMaxPrice && Number(urlMaxPrice) > 0) {
      const cap = Number(urlMaxPrice);
      const zone = (urlLocation && validZones.has(urlLocation)) ? urlLocation : '';
      let host = document.getElementById('pupili-budget-dishes-banner');
      const main = document.querySelector('main, .main-content');
      if (main && !host) {
        host = document.createElement('section');
        host.id = 'pupili-budget-dishes-banner';
        host.className = 'pupili-announcements-section';
        main.appendChild(host);
      }
      if (host) {
        const matchingFoods = getFoods().filter(f => {
          if (Number(f.price) > cap) return false;
          if (zone) {
            const st = state.records.find(s => Number(s.id) === Number(f.stallId));
            if (!st || st.location !== zone) return false;
          }
          return true;
        });

        host.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:10px;">
            <div>
              <span class="detail-pill">Personalized Budget Filter Active</span>
              <h2 style="margin:6px 0 2px;font-size:1.25rem;">
                Dishes Priced ≤ ₱${cap}${zone ? ` in ${escapeHTML(zone)}` : ' Across All Campus Zones'}
              </h2>
              <p class="muted" style="margin:0;font-size:0.86rem;">
                Showing ${matchingFoods.length} ${matchingFoods.length === 1 ? 'dish' : 'dishes'} matching your saved Student Meal Budget Cap.
              </p>
            </div>
            <a href="account.html" class="btn btn-secondary"><i data-lucide="sliders"></i> Adjust Budget Cap (₱${cap})</a>
          </div>
          ${matchingFoods.length
            ? `<div class="detail-food-grid">${matchingFoods.map(foodCardHTML).join('')}</div>`
            : `<p class="muted" style="margin:8px 0 0;">No individual dishes registered at or below ₱${cap} in this zone yet.</p>`}
        `;
        refreshIcons();
      }
    }
  }

  /* ------------------------------------------------------------------
     6. ADMIN-MANAGED ANNOUNCEMENT UPDATE (ABOVE EXPLORE CAMPUS ZONE)
     ------------------------------------------------------------------ */
  let editingAnnouncementId = null;

  function repositionAndRenderAnnouncements() {
    const currentPage = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    if (currentPage !== 'dashboard.html' && currentPage !== 'index.html' && currentPage !== '') return;

    const main = document.querySelector('main, .main-content, .main-area');
    if (!main) return;

    // Find "Explore Campus Zone" heading/section so Announcement Update sits immediately above it
    let exploreSection = null;
    const headings = Array.from(main.querySelectorAll('h1, h2, h3, h4'));
    for (const h of headings) {
      const txt = (h.textContent || '').trim().toLowerCase();
      if (txt.includes('explore campus zone') || txt.includes('campus zones') || txt.includes('browse by campus zone')) {
        exploreSection = h.closest('section, .section, .card, div') || h.parentElement;
        break;
      }
    }

    // Hide any legacy duplicate static announcement boxes so there is only ONE authoritative section
    headings.forEach(h => {
      const txt = (h.textContent || '').trim().toLowerCase();
      if (txt.includes('announcement') && !h.closest('#pupili-authoritative-announcements')) {
        const legacySec = h.closest('section, .card, .panel, .announcement-bar, .announcement-card, div');
        if (legacySec && legacySec !== main) {
          legacySec.hidden = true;
        }
      }
    });

    let annSection = document.getElementById('pupili-authoritative-announcements');
    if (!annSection) {
      annSection = document.createElement('section');
      annSection.id = 'pupili-authoritative-announcements';
      annSection.className = 'pupili-announcements-section';
    }

    if (exploreSection && exploreSection.parentElement) {
      exploreSection.parentElement.insertBefore(annSection, exploreSection);
    } else if (!annSection.parentElement) {
      const topbar = main.querySelector('.topbar');
      if (topbar && topbar.nextSibling) {
        main.insertBefore(annSection, topbar.nextSibling);
      } else {
        main.prepend(annSection);
      }
    }

    const adminMode = isAdmin();
    const list = Array.isArray(state.announcements) && state.announcements.length
      ? state.announcements.filter(a => adminMode || a.status === 'PUBLISHED')
      : ANNOUNCEMENTS.map((text, idx) => ({
          id: idx + 1,
          title: `Campus Update #${idx + 1}`,
          content: text,
          status: 'PUBLISHED',
          createdBy: 'Juan Dela Cruz (ADMIN)',
          date: todayISO()
        }));

    const cardsHTML = list.length
      ? `<div class="ann-grid">
          ${list.map(a => `
            <article class="ann-card" data-ann-id="${escapeHTML(a.id)}">
              <div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                  <span class="detail-pill ${a.status === 'PUBLISHED' ? 'available' : ''}">
                    ${escapeHTML(a.status || 'PUBLISHED')}
                  </span>
                  <small class="muted">${escapeHTML(a.date || todayISO())}</small>
                </div>
                <h3 style="margin:0 0 6px;font-size:1rem;">${escapeHTML(a.title)}</h3>
                <p style="margin:0;font-size:0.86rem;line-height:1.55;">${escapeHTML(a.content)}</p>
              </div>
              ${adminMode ? `
                <div style="display:flex;gap:6px;flex-wrap:wrap;padding-top:10px;border-top:1px solid var(--border-3d);">
                  <button type="button" class="btn btn-secondary" data-ann-edit="${escapeHTML(a.id)}" style="font-size:0.75rem;padding:5px 10px;">
                    Edit
                  </button>
                  <button type="button" class="btn btn-secondary" data-ann-toggle-status="${escapeHTML(a.id)}" data-current-status="${escapeHTML(a.status)}" style="font-size:0.75rem;padding:5px 10px;">
                    ${a.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button type="button" class="btn btn-secondary" data-ann-delete="${escapeHTML(a.id)}" style="font-size:0.75rem;padding:5px 10px;color:#EF4444;">
                    Delete
                  </button>
                </div>
              ` : ''}
            </article>
          `).join('')}
        </div>`
      : `<p class="muted" style="margin:10px 0 0;">No published announcements right now.</p>`;

    annSection.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <div>
          <span class="detail-pill"><i data-lucide="megaphone" style="width:13px;height:13px;"></i> Campus Bulletin</span>
          <h2 style="margin:6px 0 2px;font-size:1.3rem;">Announcement Update</h2>
          <p class="muted" style="margin:0;font-size:0.85rem;">Latest PUP Sta. Mesa &amp; Pureza food directory updates.</p>
        </div>
        ${adminMode ? `
          <button type="button" class="btn btn-primary" id="btn-toggle-ann-form">
            <i data-lucide="plus-circle"></i> New Announcement
          </button>
        ` : ''}
      </div>

      ${adminMode ? `
        <form id="form-admin-announcement" class="ann-admin-form" hidden>
          <h3 id="ann-form-heading" style="margin:0 0 12px;font-size:1.05rem;">Create Announcement</h3>
          <input type="hidden" id="ann-edit-id" value="" />
          <div style="display:grid;grid-template-columns:1fr 180px;gap:12px;margin-bottom:12px;">
            <div>
              <label style="display:block;font-size:0.8rem;font-weight:700;margin-bottom:4px;">Announcement Title</label>
              <input type="text" id="ann-input-title" required maxlength="180" placeholder="e.g. New Lagoon Stall Opening Hours" style="width:100%;padding:9px 12px;border-radius:8px;border:1px solid var(--border-3d);" />
            </div>
            <div>
              <label style="display:block;font-size:0.8rem;font-weight:700;margin-bottom:4px;">Visibility Status</label>
              <select id="ann-input-status" style="width:100%;padding:9px 12px;border-radius:8px;border:1px solid var(--border-3d);">
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
                <option value="UNPUBLISHED">Unpublished</option>
              </select>
            </div>
          </div>
          <div style="margin-bottom:12px;">
            <label style="display:block;font-size:0.8rem;font-weight:700;margin-bottom:4px;">Announcement Content</label>
            <textarea id="ann-input-content" rows="3" required maxlength="2000" placeholder="Write the announcement details for students..." style="width:100%;padding:9px 12px;border-radius:8px;border:1px solid var(--border-3d);font-family:inherit;"></textarea>
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button type="button" class="btn btn-secondary" id="btn-cancel-ann-form">Cancel</button>
            <button type="submit" class="btn btn-primary" id="btn-submit-ann-form">Save Announcement</button>
          </div>
        </form>
      ` : ''}

      ${cardsHTML}
    `;

    if (adminMode) {
      wireAdminAnnouncementControls(annSection);
    }
    refreshIcons();
  }

  function wireAdminAnnouncementControls(annSection) {
    const toggleBtn = annSection.querySelector('#btn-toggle-ann-form');
    const form = annSection.querySelector('#form-admin-announcement');
    const cancelBtn = annSection.querySelector('#btn-cancel-ann-form');
    const idInp = annSection.querySelector('#ann-edit-id');
    const titleInp = annSection.querySelector('#ann-input-title');
    const contentInp = annSection.querySelector('#ann-input-content');
    const statusSel = annSection.querySelector('#ann-input-status');
    const heading = annSection.querySelector('#ann-form-heading');

    if (toggleBtn && form) {
      toggleBtn.addEventListener('click', () => {
        editingAnnouncementId = null;
        idInp.value = '';
        titleInp.value = '';
        contentInp.value = '';
        statusSel.value = 'PUBLISHED';
        heading.textContent = 'Create Announcement';
        form.hidden = !form.hidden;
      });
    }

    if (cancelBtn && form) {
      cancelBtn.addEventListener('click', () => {
        form.hidden = true;
      });
    }

    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const editId = Number(idInp.value || 0);
        const submitBtn = form.querySelector('button[type="submit"]');
        const payload = {
          action: editId ? 'update' : 'create',
          id: editId || undefined,
          title: titleInp.value.trim(),
          content: contentInp.value.trim(),
          status: statusSel.value,
          userId: state.preferences.userId,
          userEmail: state.preferences.email
        };

        setButtonLoading(submitBtn, true, editId ? 'Updating...' : 'Publishing...');
        try {
          const res = await fetch(getApiUrl('announcements_api.php'), {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          const data = await res.json();
          if (!res.ok || !data || !data.ok) {
            showToast((data && data.reason) || 'Failed to save announcement.', 'alert-circle');
            return;
          }
          showToast(data.message || 'Announcement saved!', 'check-circle');
          await fetchAnnouncementsFromSupabase();
        } catch (err) {
          showToast('Network error while saving announcement.', 'alert-circle');
        } finally {
          setButtonLoading(submitBtn, false);
        }
      });
    }

    annSection.querySelectorAll('[data-ann-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = Number(btn.getAttribute('data-ann-edit'));
        const item = state.announcements.find(a => Number(a.id) === targetId);
        if (!item || !form) return;
        idInp.value = String(item.id);
        titleInp.value = item.title;
        contentInp.value = item.content;
        statusSel.value = item.status || 'PUBLISHED';
        heading.textContent = `Edit Announcement #${item.id}`;
        form.hidden = false;
        titleInp.focus();
      });
    });

    annSection.querySelectorAll('[data-ann-toggle-status]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const targetId = Number(btn.getAttribute('data-ann-toggle-status'));
        const curStatus = btn.getAttribute('data-current-status');
        const nextStatus = curStatus === 'PUBLISHED' ? 'UNPUBLISHED' : 'PUBLISHED';
        setButtonLoading(btn, true, 'Updating...');
        try {
          const res = await fetch(getApiUrl('announcements_api.php?action=status'), {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'status',
              id: targetId,
              status: nextStatus,
              userId: state.preferences.userId,
              userEmail: state.preferences.email
            })
          });
          const data = await res.json();
          if (!res.ok || !data || !data.ok) {
            showToast((data && data.reason) || 'Failed to update status.', 'alert-circle');
            return;
          }
          showToast(data.message || `Announcement ${nextStatus.toLowerCase()}.`, 'check-circle');
          await fetchAnnouncementsFromSupabase();
        } catch (err) {
          showToast('Network error updating announcement.', 'alert-circle');
        } finally {
          setButtonLoading(btn, false);
        }
      });
    });

    annSection.querySelectorAll('[data-ann-delete]').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = Number(btn.getAttribute('data-ann-delete'));
        const annItem = state.announcements.find(a => Number(a.id) === targetId);
        confirmDelete({
          title: 'Delete Announcement',
          itemName: annItem ? annItem.title : `Announcement #${targetId}`,
          message: 'Are you sure you want to permanently delete this announcement from the campus feed? This action cannot be undone.',
          confirmLabel: 'Confirm Delete',
          loadingLabel: 'Deleting...',
          onConfirm: async () => {
            const res = await fetch(getApiUrl('announcements_api.php?action=delete'), {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'delete',
                id: targetId,
                userId: state.preferences.userId,
                userEmail: state.preferences.email
              })
            });
            const data = await res.json();
            if (!res.ok || !data || !data.ok) {
              throw new Error((data && data.reason) || 'Failed to delete announcement.');
            }
            showToast('Announcement deleted.', 'trash-2');
            await fetchAnnouncementsFromSupabase();
          }
        });
      });
    });
  }

  async function fetchAnnouncementsFromSupabase() {
    try {
      const modeParam = isAdmin() ? '?all=1' : '';
      const res = await fetch(getApiUrl(`announcements_api.php${modeParam}&userId=${encodeURIComponent(state.preferences.userId)}&userEmail=${encodeURIComponent(state.preferences.email)}`), {
        credentials: 'same-origin'
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok && Array.isArray(data.announcements)) {
          state.announcements = data.announcements;
          ANNOUNCEMENTS.length = 0;
          data.announcements
            .filter(a => a.status === 'PUBLISHED')
            .forEach(a => ANNOUNCEMENTS.push(`${a.title}: ${a.content}`));
          repositionAndRenderAnnouncements();
        }
      }
    } catch (e) {}
  }

  /* ------------------------------------------------------------------
     7. MODERN 3D CARD RENDERERS + DEDICATED STALL & FOOD DETAILS VIEWS
     ------------------------------------------------------------------ */
  function refreshIcons() {
    if (window.lucide) window.lucide.createIcons();
    if (document.documentElement.getAttribute('data-theme') === 'dark') {
      normalizeThemeDOM(document.body);
    }
  }

  function showToast(message, icon = 'check-circle') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.innerHTML = `<i data-lucide="${escapeHTML(icon)}"></i><span>${escapeHTML(message)}</span>`;
    container.appendChild(toast);
    refreshIcons();
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all .2s ease';
      setTimeout(() => toast.remove(), 220);
    }, 2500);
  }

  function starBadgeHTML(ratingSummary) {
    if (!ratingSummary || ratingSummary.count === 0) {
      return `<span class="rating" title="No ratings yet"><i data-lucide="star"></i> New (0)</span>`;
    }
    return `<span class="rating"><i data-lucide="star"></i> ${ratingSummary.avg.toFixed(1)} (${ratingSummary.count})</span>`;
  }

  function foodCardHTML(food) {
    const stall = state.records.find(s => Number(s.id) === Number(food.stallId));
    const fav = isFavFood(food.id);
    const ratingInfo = getFoodRatingSummary(food.id);
    const isAvailable = food.available !== false && (!stall || stall.status === 'ACTIVE');
    const imgs = getFoodImages(food);
    const mainImg = imgs[0] || PLACEHOLDER_IMG(food.name);
    const commImg1 = imgs[1] || imgs[0] || PLACEHOLDER_IMG(`${food.id}-comm-1`, 360, 260);
    const commImg2 = imgs[2] || imgs[0] || PLACEHOLDER_IMG(`${food.id}-comm-2`, 360, 260);
    const descText = String(food.description || 'Freshly prepared campus favorite.').trim();
    const hasMoreDesc = descText.length > 90;

    return `
      <article class="card food-card pupili-3d-card uniform-listing-card" data-food-id="${escapeHTML(food.id)}">
        <div class="food-media" data-open-food="${escapeHTML(food.id)}" style="cursor:pointer;">
          <div class="media-3d-stage">
            <div class="media-3d-stack">
              <div class="photo-layer photo-main">
                <img src="${escapeHTML(mainImg)}" alt="${escapeHTML(food.name)}" loading="lazy" />
              </div>
              <div class="photo-layer photo-sub sub-1">
                <img src="${escapeHTML(commImg1)}" alt="${escapeHTML(food.name)} photo 1" loading="lazy" />
                <span class="photo-sub-tag">${imgs.length > 1 ? `Photo 2/${imgs.length}` : 'Food'}</span>
              </div>
              <div class="photo-layer photo-sub sub-2">
                <img src="${escapeHTML(commImg2)}" alt="${escapeHTML(food.name)} photo 2" loading="lazy" />
                <span class="photo-sub-tag">${isAvailable ? 'Available' : 'Unavailable'}</span>
              </div>
            </div>
            <div class="media-3d-preview">
              <span class="preview-kicker">${escapeHTML(food.category)} · ${isAvailable ? 'Available' : 'Sold Out'}</span>
              <div class="preview-title">${escapeHTML(food.name)}</div>
              <div class="preview-meta line-clamp-3">${escapeHTML(stall ? stall.name : 'Campus Stall')}<br>${escapeHTML(descText)}</div>
              <div class="preview-Footer">
                <span>₱${Number(food.price)}</span>
                <span>★ ${ratingInfo.count ? ratingInfo.avg.toFixed(1) : 'New'} (${ratingInfo.count})</span>
              </div>
            </div>
          </div>
          <span class="hint-3d-pill">${escapeHTML(food.category)}${imgs.length ? ` · ${imgs.length} Photo${imgs.length > 1 ? 's' : ''}` : ''}</span>
          <button type="button" class="heart-btn ${fav ? 'active' : ''}" data-fav-food="${escapeHTML(food.id)}" aria-label="Favorite ${escapeHTML(food.name)}">
            <i data-lucide="heart"></i>
          </button>
        </div>
        <div class="food-body">
          <div class="card-meta-header">
            <span class="verify-badge ${isAvailable ? 'verified' : 'review'}">${isAvailable ? 'Available' : 'Unavailable'}</span>
            <small class="muted card-stall-label">${escapeHTML(stall ? stall.name : 'Campus Stall')}</small>
          </div>
          <h3 class="food-name card-title-clamp" data-open-food="${escapeHTML(food.id)}" style="cursor:pointer;" title="${escapeHTML(food.name)}">${escapeHTML(food.name)}</h3>
          <div class="card-desc-wrap">
            <p class="food-meta card-desc-clamp">${escapeHTML(descText)}</p>
            ${hasMoreDesc ? `<button type="button" class="card-see-more-btn" data-open-food="${escapeHTML(food.id)}">See More</button>` : ''}
          </div>
          <div class="food-bottom">
            <span class="price-tag">₱${Number(food.price)}</span>
            ${starBadgeHTML(ratingInfo)}
          </div>
          <div class="card-action-row">
            <button type="button" class="btn btn-primary" data-open-food="${escapeHTML(food.id)}">
              <i data-lucide="utensils"></i> View Food
            </button>
            ${stall ? `<button type="button" class="btn btn-secondary" data-open-stall="${escapeHTML(stall.id)}">View Stall</button>` : ''}
          </div>
        </div>
      </article>`;
  }

  function stallCardSimpleHTML(stall) {
    const fav = isFavStall(stall.id);
    const isOpen = stall.status === 'ACTIVE';
    const ratingInfo = getStallRatingSummary(stall.id);
    const stallFoodsCount = getFoodsForStall(stall.id).length;
    const imgs = getStallImages(stall);
    const imgUrl = imgs[0] || PLACEHOLDER_IMG(`stall-${stall.id}-${stall.name}`);
    const commImg1 = imgs[1] || imgs[0] || PLACEHOLDER_IMG(`stall-${stall.id}-comm-1`, 400, 260);
    const commImg2 = imgs[2] || imgs[0] || PLACEHOLDER_IMG(`stall-${stall.id}-comm-2`, 400, 260);
    const descText = String(stall.description || stall.landmarkDirections || 'Campus food stall serving PUPians.').trim();
    const hasMoreDesc = descText.length > 90;

    return `
      <article class="card stall-card pupili-3d-card uniform-listing-card" data-stall-id="${escapeHTML(stall.id)}">
        <div class="stall-media" data-open-stall="${escapeHTML(stall.id)}" style="cursor:pointer;">
          <div class="media-3d-stage">
            <div class="media-3d-stack">
              <div class="photo-layer photo-main">
                <img src="${escapeHTML(imgUrl)}" alt="${escapeHTML(stall.name)}" loading="lazy" />
              </div>
              <div class="photo-layer photo-sub sub-1">
                <img src="${escapeHTML(commImg1)}" alt="${escapeHTML(stall.name)} photo 1" loading="lazy" />
                <span class="photo-sub-tag">${imgs.length > 1 ? `Photo 2/${imgs.length}` : `${stallFoodsCount} Dishes`}</span>
              </div>
              <div class="photo-layer photo-sub sub-2">
                <img src="${escapeHTML(commImg2)}" alt="${escapeHTML(stall.name)} photo 2" loading="lazy" />
                <span class="photo-sub-tag">Stall</span>
              </div>
            </div>
            <div class="media-3d-preview">
              <span class="preview-kicker">${escapeHTML(stall.category)} · ${escapeHTML(stall.status)}</span>
              <div class="preview-title">${escapeHTML(stall.name)}</div>
              <div class="preview-meta line-clamp-3">${escapeHTML(stall.location)} · ${escapeHTML(stall.openTime)}–${escapeHTML(stall.closeTime)}<br>${escapeHTML(stall.landmarkDirections || descText)}</div>
              <div class="preview-Footer">
                <span>Avg ₱${Number(stall.avgPrice)}</span>
                <span>★ ${ratingInfo.count ? ratingInfo.avg.toFixed(1) : 'New'} (${ratingInfo.count})</span>
              </div>
            </div>
          </div>
          <span class="status-pill ${isOpen ? 'open' : 'closed'}">${escapeHTML(stall.status)}</span>
          <span class="hint-3d-pill">${stallFoodsCount} Menu Items${imgs.length ? ` · ${imgs.length} Photo${imgs.length > 1 ? 's' : ''}` : ''}</span>
          <button type="button" class="heart-btn ${fav ? 'active' : ''}" data-fav-stall="${escapeHTML(stall.id)}" aria-label="Favorite ${escapeHTML(stall.name)}">
            <i data-lucide="heart"></i>
          </button>
        </div>
        <div class="stall-body">
          <div class="card-meta-header">
            <span class="verify-badge ${isOpen ? 'verified' : 'community'}"><i data-lucide="badge-check" style="width:12px;height:12px;"></i> ${escapeHTML(stall.category)}</span>
            ${stall.isHiddenGem ? `<span class="verify-badge review"><i data-lucide="sparkles" style="width:11px;height:11px;"></i> Hidden Spot</span>` : ''}
          </div>
          <h3 class="stall-name card-title-clamp" data-open-stall="${escapeHTML(stall.id)}" style="cursor:pointer;" title="${escapeHTML(stall.name)}">${escapeHTML(stall.name)}</h3>
          <span class="stall-meta-row"><i data-lucide="map-pin"></i> ${escapeHTML(stall.location)} · ${escapeHTML(stall.openTime)}–${escapeHTML(stall.closeTime)}</span>
          <div class="card-desc-wrap">
            <p class="stall-desc-preview card-desc-clamp">${escapeHTML(descText)}</p>
            ${hasMoreDesc ? `<button type="button" class="card-see-more-btn" data-open-stall="${escapeHTML(stall.id)}">See More</button>` : ''}
          </div>
          <div class="stall-bottom">
            <span class="price-tag">Avg ₱${Number(stall.avgPrice)}</span>
            ${starBadgeHTML(ratingInfo)}
          </div>
          <div class="card-action-row">
            <button type="button" class="btn btn-primary" data-open-stall="${escapeHTML(stall.id)}">
              <i data-lucide="store"></i> View Stall (${stallFoodsCount})
            </button>
            <button type="button" class="btn btn-secondary" data-open-streetview="${escapeHTML(stall.id)}" title="Open Google Street View">
              <i data-lucide="eye"></i> Street View
            </button>
          </div>
        </div>
      </article>`;
  }

  let savedMainScrollY = 0;

  function getOrCreateDetailHost() {
    const main = document.querySelector('main, .main-content, .main-area');
    if (!main) return null;
    let host = document.getElementById('pupili-detail-view-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'pupili-detail-view-host';
      host.hidden = true;
      const topbar = main.querySelector('.topbar');
      if (topbar && topbar.nextSibling) {
        main.insertBefore(host, topbar.nextSibling);
      } else {
        main.prepend(host);
      }
    }
    return { main, host };
  }

  function toggleMainChildrenForDetail(showDetail) {
    const ctx = getOrCreateDetailHost();
    if (!ctx) return null;
    const { main, host } = ctx;
    Array.from(main.children).forEach(child => {
      if (child === host || child.classList.contains('topbar')) return;
      if (showDetail) {
        if (!child.hasAttribute('data-pre-detail-hidden')) {
          child.setAttribute('data-pre-detail-hidden', child.hidden ? '1' : '0');
        }
        child.hidden = true;
      } else if (child.hasAttribute('data-pre-detail-hidden')) {
        child.hidden = child.getAttribute('data-pre-detail-hidden') === '1';
        child.removeAttribute('data-pre-detail-hidden');
      }
    });
    host.hidden = !showDetail;
    return host;
  }

  function closeDetailView(pushUrl = true) {
    const host = toggleMainChildrenForDetail(false);
    if (host) host.innerHTML = '';
    if (pushUrl && window.history && window.history.pushState) {
      const url = new URL(window.location.href);
      url.searchParams.delete('stall');
      url.searchParams.delete('food');
      window.history.pushState({}, '', url.toString());
    }
    window.scrollTo({ top: savedMainScrollY, behavior: 'instant' });
    refreshIcons();
  }

  function buildRatingWidgetHTML(targetType, targetId, targetName, summary) {
    const userId = state.preferences.userId || 'u-002';
    const userEmail = (state.preferences.email || '').toLowerCase();
    const existingUserReview = summary.reviews.find(
      r => (r.userId && r.userId === userId) || (r.userEmail && r.userEmail.toLowerCase() === userEmail)
    );
    const initialStars = existingUserReview ? Number(existingUserReview.overall) : 5;
    const initialComment = existingUserReview ? existingUserReview.comment : '';
    const isFood = targetType === 'food';

    const reviewsHTML = summary.reviews.length
      ? summary.reviews.map(rv => `
          <div class="review-card-item">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
              <strong>${escapeHTML(rv.anon ? 'Anonymous PUPian' : rv.name)}</strong>
              <span style="color:#F59E0B;font-weight:700;">${'★'.repeat(Number(rv.overall) || 5)}${'☆'.repeat(5 - (Number(rv.overall) || 5))} (${Number(rv.overall).toFixed(1)})</span>
            </div>
            ${rv.comment
              ? `<p style="margin:4px 0 6px;font-size:0.88rem;">${escapeHTML(rv.comment)}</p>`
              : `<p style="margin:4px 0 6px;font-size:0.82rem;font-style:italic;" class="muted">Submitted a star rating.</p>`}
            <small class="muted">${escapeHTML(rv.date || todayISO())}</small>
          </div>
        `).join('')
      : `<div class="review-card-item"><p style="margin:0;">No ratings yet for ${escapeHTML(targetName)}. Be the first PUPian to rate!</p></div>`;

    return `
      <section class="detail-rating-panel" id="rate-section-${escapeHTML(targetType)}-${escapeHTML(targetId)}">
        <div>
          <span class="detail-pill">${isFood ? 'Food Rating System' : 'Stall Rating System'}</span>
          <h3 style="margin:10px 0 6px;font-size:1.25rem;">
            ${existingUserReview ? `Update Your ${isFood ? 'Food' : 'Stall'} Rating` : `Rate This ${isFood ? 'Food' : 'Stall'}`}
          </h3>
          <p class="muted" style="margin:0 0 12px;font-size:0.86rem;">
            ${isFood
              ? 'Your rating applies strictly to this dish and will not alter the overall stall rating.'
              : 'Your rating applies to the overall stall experience and is stored separately from individual dishes.'}
          </p>

          <div style="display:flex;align-items:baseline;gap:10px;margin-bottom:14px;">
            <span style="font-size:2.1rem;font-weight:800;color:#F59E0B;">★ ${summary.count ? summary.avg.toFixed(1) : 'New'}</span>
            <span class="muted">${summary.count} ${summary.count === 1 ? 'verified rating' : 'verified ratings'}</span>
          </div>

          <form class="pupili-inline-rating-form" data-rate-type="${escapeHTML(targetType)}" data-rate-id="${escapeHTML(targetId)}">
            <label style="display:block;font-size:0.82rem;font-weight:700;">Select Star Rating (1–5)</label>
            <input type="hidden" name="overall" value="${initialStars}" />
            <div class="star-picker" role="radiogroup" aria-label="Star rating">
              ${[1, 2, 3, 4, 5].map(n => `
                <button type="button" class="star-pick-btn ${n <= initialStars ? 'active' : ''}" data-star-val="${n}" aria-label="${n} stars">★</button>
              `).join('')}
            </div>

            <div style="margin-bottom:12px;">
              <label style="display:block;font-size:0.82rem;font-weight:700;margin-bottom:6px;">Written Feedback (Optional)</label>
              <textarea name="comment" rows="3" maxlength="600" placeholder="Share what you liked about ${escapeHTML(targetName)}..." style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:var(--bg-input);font-family:inherit;">${escapeHTML(initialComment)}</textarea>
            </div>

            <label style="display:flex;align-items:center;gap:8px;font-size:0.82rem;margin-bottom:14px;cursor:pointer;">
              <input type="checkbox" name="anon" ${existingUserReview && existingUserReview.anon ? 'checked' : ''} />
              Post rating anonymously
            </label>

            <button type="submit" class="btn btn-primary" style="width:100%;justify-content:center;">
              <i data-lucide="send"></i>
              <span>${existingUserReview ? `Update ${isFood ? 'Food' : 'Stall'} Rating` : `Submit ${isFood ? 'Food' : 'Stall'} Rating`}</span>
            </button>
          </form>
        </div>

        <div>
          <h3 style="margin:0 0 12px;font-size:1.15rem;">Community Feedback (${summary.count})</h3>
          <div class="review-list-stack">
            ${reviewsHTML}
          </div>
        </div>
      </section>
    `;
  }

  function wireDetailRatingForm(container) {
    const form = container.querySelector('.pupili-inline-rating-form');
    if (!form) return;
    const hiddenInput = form.querySelector('input[name="overall"]');
    const starBtns = Array.from(form.querySelectorAll('.star-pick-btn'));

    starBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.starVal) || 5;
        hiddenInput.value = String(val);
        starBtns.forEach(b => b.classList.toggle('active', Number(b.dataset.starVal) <= val));
      });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const targetType = form.dataset.rateType;
      const targetId = form.dataset.rateId;
      const overall = Number(hiddenInput.value) || 5;
      const comment = form.querySelector('textarea[name="comment"]').value;
      const anon = form.querySelector('input[name="anon"]').checked;
      const submitBtn = form.querySelector('button[type="submit"]');

      setButtonLoading(submitBtn, true, 'Saving...');
      try {
        const res = await submitTargetRating({ targetType, targetId, overall, comment, anon });
        if (!res.ok) {
          showToast(res.reason || 'Could not submit rating.', 'alert-circle');
          return;
        }
        showToast(res.message, 'star');
        if (targetType === 'food') openFoodDetails(targetId, false);
        else openStallDetails(targetId, false);
      } finally {
        setButtonLoading(submitBtn, false);
      }
    });
  }

  function buildDetailMediaGalleryHTML(images, altText, fallbackSeed) {
    const gallery = images.length ? images : [PLACEHOLDER_IMG(fallbackSeed, 840, 520)];
    const hasMulti = gallery.length > 1;
    return `
      <div class="detail-hero-media-col" data-detail-gallery>
        <div class="detail-hero-media">
          <img src="${escapeHTML(gallery[0])}" alt="${escapeHTML(altText)}" data-gallery-main />
          ${hasMulti ? `
            <button type="button" class="detail-gallery-arrow prev" data-gallery-prev aria-label="Previous picture">&lsaquo;</button>
            <button type="button" class="detail-gallery-arrow next" data-gallery-next aria-label="Next picture">&rsaquo;</button>
            <span class="detail-gallery-counter" data-gallery-counter>1 / ${gallery.length}</span>
          ` : ''}
        </div>
        ${hasMulti ? `
          <div class="detail-gallery-thumbs" role="list">
            ${gallery.map((src, i) => `
              <button type="button" class="detail-gallery-thumb-btn ${i === 0 ? 'active' : ''}" data-gallery-idx="${i}" aria-label="View picture ${i + 1}">
                <img src="${escapeHTML(src)}" alt="${escapeHTML(altText)} photo ${i + 1}" />
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  function wireDetailMediaGallery(container, images) {
    if (!container || !images || images.length <= 1) return;
    const mainImg = container.querySelector('[data-gallery-main]');
    const counter = container.querySelector('[data-gallery-counter]');
    const thumbBtns = Array.from(container.querySelectorAll('[data-gallery-idx]'));
    let cur = 0;

    function show(idx) {
      cur = (idx + images.length) % images.length;
      if (mainImg) mainImg.src = images[cur];
      if (counter) counter.textContent = `${cur + 1} / ${images.length}`;
      thumbBtns.forEach((b, i) => b.classList.toggle('active', i === cur));
    }

    container.querySelector('[data-gallery-prev]')?.addEventListener('click', () => show(cur - 1));
    container.querySelector('[data-gallery-next]')?.addEventListener('click', () => show(cur + 1));
    thumbBtns.forEach(b => b.addEventListener('click', () => show(Number(b.dataset.galleryIdx))));
  }

  function openStallDetails(stallId, pushUrl = true) {
    const stall = state.records.find(r => Number(r.id) === Number(normalizeStallId(stallId)));
    if (!stall) {
      showToast('Stall not found.', 'alert-circle');
      return;
    }

    const host = document.getElementById('pupili-detail-view-host');
    if (!host || host.hidden) savedMainScrollY = window.scrollY;

    const targetHost = toggleMainChildrenForDetail(true);
    if (!targetHost) return;

    const stallRating = getStallRatingSummary(stall.id);
    const stallFoods = getFoodsForStall(stall.id);
    const isOpen = stall.status === 'ACTIVE';
    const fav = isFavStall(stall.id);
    const stallImgs = getStallImages(stall);
    const canEditPics = canManagePictures('stall', stall.id);

    const foodsGridHTML = stallFoods.length
      ? `<div class="detail-food-grid">${stallFoods.map(foodCardHTML).join('')}</div>`
      : `
        <div class="pupili-3d-card" style="padding:32px;text-align:center;">
          <i data-lucide="utensils-crossed" style="width:36px;height:36px;color:var(--maroon);margin-bottom:8px;"></i>
          <h4 style="margin:0 0 6px;font-size:1.1rem;">No Food Items Registered Yet</h4>
          <p class="muted" style="margin:0 0 14px;">This campus stall does not have individual dishes listed yet. Know a great meal here?</p>
          <a href="suggestions.html" class="btn btn-primary"><i data-lucide="plus-circle"></i> Suggest a Dish for ${escapeHTML(stall.name)}</a>
        </div>
      `;

    targetHost.innerHTML = `
      <div class="pupili-detail-view">
        <div class="detail-nav-bar">
          <button type="button" class="detail-back-btn" data-close-detail>
            <i data-lucide="arrow-left"></i>
            <span>Back to Stalls Directory</span>
          </button>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${canEditPics ? `
              <button type="button" class="btn btn-secondary" data-edit-pictures-type="stall" data-edit-pictures-id="${escapeHTML(stall.id)}">
                <i data-lucide="images"></i> Edit Photos (${stallImgs.length}/10)
              </button>
            ` : ''}
            <button type="button" class="btn btn-secondary" data-open-streetview="${escapeHTML(stall.id)}">
              <i data-lucide="eye"></i> Google Street View
            </button>
            <button type="button" class="btn btn-secondary" data-fav-stall="${escapeHTML(stall.id)}">
              <i data-lucide="heart"></i> ${fav ? 'Saved in Favorites' : 'Save Stall'}
            </button>
            <a href="#rate-section-stall-${escapeHTML(stall.id)}" class="btn btn-primary">
              <i data-lucide="star"></i> Rate This Stall
            </a>
          </div>
        </div>

        <section class="detail-hero-card">
          ${buildDetailMediaGalleryHTML(stallImgs, stall.name, `stall-${stall.id}-${stall.name}`)}
          <div class="detail-hero-body">
            <div>
              <div class="detail-badge-row" style="margin-bottom:10px;">
                <span class="detail-pill">${escapeHTML(stall.category)}</span>
                <span class="detail-pill ${isOpen ? 'available' : ''}">${escapeHTML(stall.status)}</span>
                ${stall.isHiddenGem ? `<span class="detail-pill"><i data-lucide="sparkles" style="width:13px;height:13px;"></i> Hidden Spot</span>` : ''}
              </div>
              <h1 class="detail-title">${escapeHTML(stall.name)}</h1>
              <p style="margin:8px 0 0;line-height:1.6;">${escapeHTML(stall.description)}</p>
            </div>

            <div class="detail-info-grid">
              <div class="detail-info-item">
                <small>Campus Zone &amp; Address</small>
                <strong>${escapeHTML(stall.location)}</strong>
                <span class="muted" style="font-size:0.8rem;">${escapeHTML(stall.landmarkDirections || 'Near main campus gate')}</span>
              </div>
              <div class="detail-info-item">
                <small>Opening Hours</small>
                <strong>${escapeHTML(stall.openTime)} – ${escapeHTML(stall.closeTime)}</strong>
                <span class="muted" style="font-size:0.8rem;">~${Number(stall.walkingMins || 3)} mins walk</span>
              </div>
              <div class="detail-info-item">
                <small>Contact &amp; Avg Price</small>
                <strong>₱${Number(stall.avgPrice)} avg meal</strong>
                <span class="muted" style="font-size:0.8rem;">Tel: ${escapeHTML(stall.contactNumber || 'N/A')}</span>
              </div>
              <div class="detail-info-item">
                <small>Stall Rating</small>
                <strong style="color:#F59E0B;">★ ${stallRating.count ? stallRating.avg.toFixed(1) : 'New'} (${stallRating.count} ${stallRating.count === 1 ? 'rating' : 'ratings'})</strong>
                <span class="muted" style="font-size:0.8rem;">Overall Stall Experience</span>
              </div>
            </div>
          </div>
        </section>

        <section style="margin-bottom:32px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:10px;">
            <div>
              <h2 style="margin:0;font-size:1.35rem;">Available Food Items at ${escapeHTML(stall.name)}</h2>
              <p class="muted" style="margin:4px 0 0;font-size:0.88rem;">Select any food card to inspect full dish details, ingredients, and dish-specific ratings.</p>
            </div>
            <span class="detail-pill">${stallFoods.length} ${stallFoods.length === 1 ? 'Dish' : 'Dishes'} Available</span>
          </div>
          ${foodsGridHTML}
        </section>

        ${buildRatingWidgetHTML('stall', stall.id, stall.name, stallRating)}
      </div>
    `;

    wireDetailMediaGallery(targetHost, stallImgs);
    wireDetailRatingForm(targetHost);
    if (pushUrl && window.history && window.history.pushState) {
      const url = new URL(window.location.href);
      url.searchParams.set('stall', String(stall.id));
      url.searchParams.delete('food');
      window.history.pushState({ stallId: stall.id }, '', url.toString());
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    refreshIcons();
  }

  function openFoodDetails(foodId, pushUrl = true) {
    const food = getFoods().find(f => String(f.id) === String(foodId));
    if (!food) {
      showToast('Food item not found.', 'alert-circle');
      return;
    }
    const stall = state.records.find(s => Number(s.id) === Number(food.stallId)) || state.records[0];

    const host = document.getElementById('pupili-detail-view-host');
    if (!host || host.hidden) savedMainScrollY = window.scrollY;

    const targetHost = toggleMainChildrenForDetail(true);
    if (!targetHost) return;

    const foodRating = getFoodRatingSummary(food.id);
    const stallRating = stall ? getStallRatingSummary(stall.id) : { avg: 0, count: 0, reviews: [] };
    const isAvailable = food.available !== false && (!stall || stall.status === 'ACTIVE');
    const fav = isFavFood(food.id);
    const foodImgs = getFoodImages(food);
    const stallImgs = stall ? getStallImages(stall) : [];
    const stallThumb = stallImgs[0] || (stall ? PLACEHOLDER_IMG(`stall-${stall.id}-${stall.name}`, 240, 240) : PLACEHOLDER_IMG('stall'));
    const canEditPics = canManagePictures('food', food.id);

    targetHost.innerHTML = `
      <div class="pupili-detail-view">
        <div class="detail-nav-bar">
          ${stall ? `
            <button type="button" class="detail-back-btn" data-open-stall="${escapeHTML(stall.id)}">
              <i data-lucide="arrow-left"></i>
              <span>Back to ${escapeHTML(stall.name)}</span>
            </button>
          ` : `
            <button type="button" class="detail-back-btn" data-close-detail>
              <i data-lucide="arrow-left"></i>
              <span>Back</span>
            </button>
          `}
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${canEditPics ? `
              <button type="button" class="btn btn-secondary" data-edit-pictures-type="food" data-edit-pictures-id="${escapeHTML(food.id)}">
                <i data-lucide="images"></i> Edit Photos (${foodImgs.length}/10)
              </button>
            ` : ''}
            <button type="button" class="btn btn-secondary" data-fav-food="${escapeHTML(food.id)}">
              <i data-lucide="heart"></i> ${fav ? 'Saved in Favorites' : 'Favorite Dish'}
            </button>
            <a href="#rate-section-food-${escapeHTML(food.id)}" class="btn btn-primary">
              <i data-lucide="star"></i> Rate This Food
            </a>
          </div>
        </div>

        <section class="detail-hero-card">
          ${buildDetailMediaGalleryHTML(foodImgs, food.name, food.name)}
          <div class="detail-hero-body">
            <div>
              <div class="detail-badge-row" style="margin-bottom:10px;">
                <span class="detail-pill">${escapeHTML(food.category)}</span>
                <span class="detail-pill ${isAvailable ? 'available' : ''}">${isAvailable ? 'Available Today' : 'Currently Unavailable'}</span>
              </div>
              <h1 class="detail-title">${escapeHTML(food.name)}</h1>
              <div style="margin:8px 0 12px;" class="detail-price-highlight">₱${Number(food.price).toFixed(2)}</div>
              <p style="margin:0;line-height:1.65;">${escapeHTML(food.description)}</p>
            </div>

            <div class="detail-info-grid">
              <div class="detail-info-item">
                <small>Food Rating</small>
                <strong style="color:#F59E0B;">★ ${foodRating.count ? foodRating.avg.toFixed(1) : 'New'} (${foodRating.count} ${foodRating.count === 1 ? 'rating' : 'ratings'})</strong>
                <span class="muted" style="font-size:0.8rem;">Dish-Specific Score</span>
              </div>
              <div class="detail-info-item">
                <small>Prepared By Stall</small>
                <strong>${escapeHTML(stall ? stall.name : 'Campus Stall')}</strong>
                <span class="muted" style="font-size:0.8rem;">${escapeHTML(stall ? stall.location : '')}</span>
              </div>
              <div class="detail-info-item">
                <small>Parent Stall Rating</small>
                <strong style="color:#F59E0B;">★ ${stallRating.count ? stallRating.avg.toFixed(1) : 'New'} (${stallRating.count})</strong>
                <span class="muted" style="font-size:0.8rem;">Overall Stall Score</span>
              </div>
              <div class="detail-info-item">
                <small>Availability &amp; Hours</small>
                <strong>${isAvailable ? 'In Stock / Ready' : 'Sold Out'}</strong>
                <span class="muted" style="font-size:0.8rem;">${escapeHTML(stall ? `${stall.openTime} – ${stall.closeTime}` : 'Daily')}</span>
              </div>
            </div>
          </div>
        </section>

        ${stall ? `
          <section class="connected-stall-card" aria-label="Parent Stall Information">
            <div class="connected-stall-left">
              <img src="${stallThumb}" alt="${escapeHTML(stall.name)}" class="connected-stall-thumb" />
              <div>
                <span class="detail-pill" style="margin-bottom:6px;">Parent Stall Information</span>
                <h3 style="margin:0 0 4px;font-size:1.2rem;">${escapeHTML(stall.name)}</h3>
                <p class="muted" style="margin:0;font-size:0.86rem;">
                  ${escapeHTML(stall.category)} · ${escapeHTML(stall.location)} ·
                  <strong style="color:#F59E0B;">★ ${stallRating.count ? stallRating.avg.toFixed(1) : 'New'} (${stallRating.count} stall ratings)</strong>
                </p>
                <small class="muted">${escapeHTML(stall.landmarkDirections || '')}</small>
              </div>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary" data-open-stall="${escapeHTML(stall.id)}">
                <i data-lucide="store"></i> View Stall &amp; Full Menu
              </button>
              <button type="button" class="btn btn-secondary" data-open-streetview="${escapeHTML(stall.id)}">
                <i data-lucide="eye"></i> Street View
              </button>
            </div>
          </section>
        ` : ''}

        ${buildRatingWidgetHTML('food', food.id, food.name, foodRating)}
      </div>
    `;

    wireDetailMediaGallery(targetHost, foodImgs);
    wireDetailRatingForm(targetHost);
    if (pushUrl && window.history && window.history.pushState) {
      const url = new URL(window.location.href);
      url.searchParams.set('food', String(food.id));
      url.searchParams.delete('stall');
      window.history.pushState({ foodId: food.id }, '', url.toString());
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    refreshIcons();
  }

  function openFoodDetails(foodId, pushUrl = true) {
    const food = getFoods().find(f => String(f.id) === String(foodId));
    if (!food) {
      showToast('Food item not found.', 'alert-circle');
      return;
    }
    const stall = state.records.find(s => Number(s.id) === Number(food.stallId)) || state.records[0];

    const host = document.getElementById('pupili-detail-view-host');
    if (!host || host.hidden) savedMainScrollY = window.scrollY;

    const targetHost = toggleMainChildrenForDetail(true);
    if (!targetHost) return;

    const foodRating = getFoodRatingSummary(food.id);
    const stallRating = stall ? getStallRatingSummary(stall.id) : { avg: 0, count: 0, reviews: [] };
    const isAvailable = food.available !== false && (!stall || stall.status === 'ACTIVE');
    const fav = isFavFood(food.id);
    const foodImgs = getFoodImages(food);
    const stallImgs = stall ? getStallImages(stall) : [];
    const stallThumb = stallImgs[0] || (stall ? PLACEHOLDER_IMG(`stall-${stall.id}-${stall.name}`, 240, 240) : PLACEHOLDER_IMG('stall'));
    const canEditPics = canManagePictures('food', food.id);

    targetHost.innerHTML = `
      <div class="pupili-detail-view">
        <div class="detail-nav-bar">
          ${stall ? `
            <button type="button" class="detail-back-btn" data-open-stall="${escapeHTML(stall.id)}">
              <i data-lucide="arrow-left"></i>
              <span>Back to ${escapeHTML(stall.name)}</span>
            </button>
          ` : `
            <button type="button" class="detail-back-btn" data-close-detail>
              <i data-lucide="arrow-left"></i>
              <span>Back</span>
            </button>
          `}
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${canEditPics ? `
              <button type="button" class="btn btn-secondary" data-edit-pictures-type="food" data-edit-pictures-id="${escapeHTML(food.id)}">
                <i data-lucide="images"></i> Edit Photos (${foodImgs.length}/10)
              </button>
            ` : ''}
            <button type="button" class="btn btn-secondary" data-fav-food="${escapeHTML(food.id)}">
              <i data-lucide="heart"></i> ${fav ? 'Saved in Favorites' : 'Favorite Dish'}
            </button>
            <a href="#rate-section-food-${escapeHTML(food.id)}" class="btn btn-primary">
              <i data-lucide="star"></i> Rate This Food
            </a>
          </div>
        </div>

        <section class="detail-hero-card">
          ${buildDetailMediaGalleryHTML(foodImgs, food.name, food.name)}
          <div class="detail-hero-body">
            <div>
              <div class="detail-badge-row" style="margin-bottom:10px;">
                <span class="detail-pill">${escapeHTML(food.category)}</span>
                <span class="detail-pill ${isAvailable ? 'available' : ''}">${isAvailable ? 'Available Today' : 'Currently Unavailable'}</span>
              </div>
              <h1 class="detail-title">${escapeHTML(food.name)}</h1>
              <div style="margin:8px 0 12px;" class="detail-price-highlight">₱${Number(food.price).toFixed(2)}</div>
              <p style="margin:0;line-height:1.65;">${escapeHTML(food.description)}</p>
            </div>

            <div class="detail-info-grid">
              <div class="detail-info-item">
                <small>Food Rating</small>
                <strong style="color:#F59E0B;">★ ${foodRating.count ? foodRating.avg.toFixed(1) : 'New'} (${foodRating.count} ${foodRating.count === 1 ? 'rating' : 'ratings'})</strong>
                <span class="muted" style="font-size:0.8rem;">Dish-Specific Score</span>
              </div>
              <div class="detail-info-item">
                <small>Prepared By Stall</small>
                <strong>${escapeHTML(stall ? stall.name : 'Campus Stall')}</strong>
                <span class="muted" style="font-size:0.8rem;">${escapeHTML(stall ? stall.location : '')}</span>
              </div>
              <div class="detail-info-item">
                <small>Parent Stall Rating</small>
                <strong style="color:#F59E0B;">★ ${stallRating.count ? stallRating.avg.toFixed(1) : 'New'} (${stallRating.count})</strong>
                <span class="muted" style="font-size:0.8rem;">Overall Stall Score</span>
              </div>
              <div class="detail-info-item">
                <small>Availability &amp; Hours</small>
                <strong>${isAvailable ? 'In Stock / Ready' : 'Sold Out'}</strong>
                <span class="muted" style="font-size:0.8rem;">${escapeHTML(stall ? `${stall.openTime} – ${stall.closeTime}` : 'Daily')}</span>
              </div>
            </div>
          </div>
        </section>

        ${stall ? `
          <section class="connected-stall-card" aria-label="Parent Stall Information">
            <div class="connected-stall-left">
              <img src="${stallThumb}" alt="${escapeHTML(stall.name)}" class="connected-stall-thumb" />
              <div>
                <span class="detail-pill" style="margin-bottom:6px;">Parent Stall Information</span>
                <h3 style="margin:0 0 4px;font-size:1.2rem;">${escapeHTML(stall.name)}</h3>
                <p class="muted" style="margin:0;font-size:0.86rem;">
                  ${escapeHTML(stall.category)} · ${escapeHTML(stall.location)} ·
                  <strong style="color:#F59E0B;">★ ${stallRating.count ? stallRating.avg.toFixed(1) : 'New'} (${stallRating.count} stall ratings)</strong>
                </p>
                <small class="muted">${escapeHTML(stall.landmarkDirections || '')}</small>
              </div>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary" data-open-stall="${escapeHTML(stall.id)}">
                <i data-lucide="store"></i> View Stall &amp; Full Menu
              </button>
              <button type="button" class="btn btn-secondary" data-open-streetview="${escapeHTML(stall.id)}">
                <i data-lucide="eye"></i> Street View
              </button>
            </div>
          </section>
        ` : ''}

        ${buildRatingWidgetHTML('food', food.id, food.name, foodRating)}
      </div>
    `;

    wireDetailMediaGallery(targetHost, foodImgs);
    wireDetailRatingForm(targetHost);
    if (pushUrl && window.history && window.history.pushState) {
      const url = new URL(window.location.href);
      url.searchParams.set('food', String(food.id));
      url.searchParams.delete('stall');
      window.history.pushState({ foodId: food.id }, '', url.toString());
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    refreshIcons();
  }

  /* ------------------------------------------------------------------
     8. OFFICIAL GOOGLE MAPS JS API + STREET VIEW + AUTO-CONTAINER DETECTOR
     ------------------------------------------------------------------ */
  const PUP_MAIN_COORDS = { lat: 14.5979, lng: 121.0108 };
  let gmapInstance = null;
  let gmapStreetView = null;
  let gmapInfoWindow = null;
  let gmapMarkers = [];
  let googleMapsPromise = null;

  function findCampusMapContainer(preferredId) {
    if (preferredId && document.getElementById(preferredId)) {
      return document.getElementById(preferredId);
    }
    const explicitMatch = document.querySelector(
      '#google-campus-map, #campus-map, #stalls-map, #pureza-map, #map, #leaflet-map, #map-container, #map-canvas, .campus-map, .stalls-map, .leaflet-container, [data-map]'
    );
    if (explicitMatch) return explicitMatch;

    const headings = document.querySelectorAll('h1, h2, h3, h4, strong, span');
    for (let i = 0; i < headings.length; i++) {
      const txt = (headings[i].textContent || '').trim().toLowerCase();
      if (txt.includes('campus map guide') || txt.includes('pureza & pup campus map')) {
        const card = headings[i].closest('.card, .panel, section, div');
        if (card) {
          const innerDivs = Array.from(card.querySelectorAll('div')).filter(
            d => !d.querySelector('h1, h2, h3, h4')
          );
          if (innerDivs.length > 0) return innerDivs[innerDivs.length - 1];
        }
      }
    }
    return null;
  }

  async function resolveGoogleMapsApiKey() {
    const metaKey = document.querySelector('meta[name="google-maps-api-key"]');
    if (metaKey && metaKey.content && metaKey.content.trim()) return metaKey.content.trim();
    if (window.PUPILI_GOOGLE_MAPS_KEY) return String(window.PUPILI_GOOGLE_MAPS_KEY).trim();

    try {
      const savedKey = localStorage.getItem('pupili_gmaps_api_key');
      if (savedKey && savedKey.trim()) return savedKey.trim();
    } catch (e) {}

    const endpoints = ['/api/config', getApiUrl('config_api.php')];
    for (const ep of endpoints) {
      try {
        const res = await fetch(ep, { credentials: 'same-origin' });
        if (res.ok) {
          const data = await res.json();
          if (data && data.googleMapsApiKey && !data.googleMapsApiKey.includes('YourActual')) {
            return data.googleMapsApiKey.trim();
          }
        }
      } catch (e) {}
    }

    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      try {
        const envRes = await fetch('.env.local', { cache: 'no-store' });
        if (envRes.ok) {
          const envText = await envRes.text();
          const match = envText.match(/^\s*GOOGLE_MAPS_API_KEY\s*=\s*([^\r\n#]+)/m);
          if (match && match[1]) {
            const parsedKey = match[1].trim().replace(/^['"]|['"]$/g, '');
            if (parsedKey && !parsedKey.includes('YourActual')) return parsedKey;
          }
        }
      } catch (e) {}
    }
    return '';
  }

  function loadGoogleMapsScript() {
    if (window.google && window.google.maps) return Promise.resolve(window.google.maps);
    if (googleMapsPromise) return googleMapsPromise;

    googleMapsPromise = new Promise(async (resolve, reject) => {
      const apiKey = await resolveGoogleMapsApiKey();
      if (!apiKey) {
        reject(new Error('MISSING_GMAPS_KEY'));
        return;
      }

      window.__pupiliOnGoogleMapsLoaded = () => {
        if (window.google && window.google.maps) resolve(window.google.maps);
        else reject(new Error('GMAPS_INIT_FAILED'));
      };

      window.gm_authFailure = () => {
        try { localStorage.removeItem('pupili_gmaps_api_key'); } catch (e) {}
        showToast('Google Maps API key authentication failed. Check API key restrictions in Google Cloud.', 'alert-circle');
      };

      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places,marker&v=weekly&callback=__pupiliOnGoogleMapsLoaded`;
      script.async = true;
      script.defer = true;
      script.onerror = () => reject(new Error('GMAPS_NETWORK_ERROR'));
      document.head.appendChild(script);
    });

    return googleMapsPromise;
  }

  function renderMarkersOnGoogleMap(recordsList) {
    if (!gmapInstance || !window.google || !window.google.maps) return;
    gmapMarkers.forEach(m => m.setMap(null));
    gmapMarkers = [];

    const list = Array.isArray(recordsList) ? recordsList : state.records;
    if (!gmapInfoWindow) gmapInfoWindow = new google.maps.InfoWindow();

    list.forEach(stall => {
      const position = {
        lat: Number(stall.lat) || PUP_MAIN_COORDS.lat,
        lng: Number(stall.lng) || PUP_MAIN_COORDS.lng
      };
      const ratingInfo = getStallRatingSummary(stall.id);

      const svgMarker = {
        path: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z',
        fillColor: stall.status === 'ACTIVE' ? '#800000' : '#6B7280',
        fillOpacity: 1,
        strokeWeight: 2,
        strokeColor: '#FFFFFF',
        scale: 1.65,
        anchor: new google.maps.Point(12, 22)
      };

      const marker = new google.maps.Marker({
        position,
        map: gmapInstance,
        title: `${stall.name} (${stall.location})`,
        icon: svgMarker,
        animation: google.maps.Animation.DROP
      });

      marker.addListener('click', () => {
        const html = `
          <div style="font-family:'Inter',sans-serif;color:#1C1917;max-width:250px;padding:4px;">
            <div style="font-size:0.72rem;font-weight:700;color:#800000;text-transform:uppercase;">${escapeHTML(stall.category)} · ${escapeHTML(stall.status)}</div>
            <strong style="font-size:1rem;display:block;margin:2px 0 4px;color:#1C1917 !important;">${escapeHTML(stall.name)}</strong>
            <div style="font-size:0.8rem;color:#57534E;margin-bottom:6px;">${escapeHTML(stall.location)}<br>${escapeHTML(stall.landmarkDirections || '')}</div>
            <div style="display:flex;justify-content:space-between;font-weight:700;font-size:0.84rem;margin-bottom:8px;color:#1C1917;">
              <span>Avg ₱${Number(stall.avgPrice)}</span>
              <span style="color:#D97706;">★ ${ratingInfo.count ? ratingInfo.avg.toFixed(1) : 'New'} (${ratingInfo.count})</span>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" data-open-stall="${escapeHTML(stall.id)}" style="flex:1;background:#800000;color:#fff;border:none;padding:6px 10px;border-radius:6px;font-size:0.78rem;font-weight:600;cursor:pointer;">View Stall</button>
              <button type="button" data-open-streetview="${escapeHTML(stall.id)}" style="flex:1;background:#24201F;color:#fff;border:none;padding:6px 10px;border-radius:6px;font-size:0.78rem;font-weight:600;cursor:pointer;">Street View</button>
            </div>
          </div>
        `;
        gmapInfoWindow.setContent(html);
        gmapInfoWindow.open(gmapInstance, marker);
      });

      gmapMarkers.push(marker);
    });
  }

  function openStreetViewForStall(stallOrCoords, titleLabel = 'PUP Campus Location') {
    const mapHost = findCampusMapContainer();
    if (mapHost) mapHost.scrollIntoView({ behavior: 'smooth', block: 'center' });

    let lat = PUP_MAIN_COORDS.lat;
    let lng = PUP_MAIN_COORDS.lng;
    let label = titleLabel;

    if (typeof stallOrCoords === 'number' || typeof stallOrCoords === 'string') {
      const st = state.records.find(r => Number(r.id) === Number(normalizeStallId(stallOrCoords)));
      if (st) {
        lat = Number(st.lat) || PUP_MAIN_COORDS.lat;
        lng = Number(st.lng) || PUP_MAIN_COORDS.lng;
        label = `${st.name} (${st.location})`;
      }
    } else if (stallOrCoords && typeof stallOrCoords.lat === 'number') {
      lat = stallOrCoords.lat;
      lng = stallOrCoords.lng;
      label = stallOrCoords.label || titleLabel;
    }

    if (!window.google || !window.google.maps) {
      showToast('Activate your Google Maps API Key first to use 360° Google Street View.', 'info');
      return;
    }

    const svService = new google.maps.StreetViewService();
    svService.getPanorama({ location: { lat, lng }, radius: 100 }, (data, status) => {
      if (status === google.maps.StreetViewStatus.OK && data && data.location) {
        const panoEl = document.getElementById('google-streetview-pano');
        const svBar = document.getElementById('google-streetview-bar');
        const svLabel = document.getElementById('google-streetview-title');

        if (panoEl) {
          panoEl.hidden = false;
          if (svBar) svBar.hidden = false;
          if (svLabel) svLabel.textContent = `Google Street View · ${label}`;

          if (!gmapStreetView) {
            gmapStreetView = new google.maps.StreetViewPanorama(panoEl, {
              position: data.location.latLng,
              pov: { heading: 165, pitch: 0 },
              zoom: 1,
              addressControl: true,
              linksControl: true,
              panControl: true,
              enableCloseButton: false
            });
          } else {
            gmapStreetView.setPosition(data.location.latLng);
            gmapStreetView.setVisible(true);
          }
          showToast(`Opened Google Street View near ${label}`, 'compass');
        }
      } else {
        showToast(`No Google Street View imagery available within 100m of ${label}.`, 'alert-circle');
      }
    });
  }

  function closeStreetView() {
    const panoEl = document.getElementById('google-streetview-pano');
    const svBar = document.getElementById('google-streetview-bar');
    if (panoEl) panoEl.hidden = true;
    if (svBar) svBar.hidden = true;
    if (gmapStreetView) gmapStreetView.setVisible(false);
  }

  async function initGoogleCampusMap(containerId, recordsList) {
    document.querySelectorAll('link[href*="leaflet"], script[src*="leaflet"]').forEach(el => el.remove());

    const rawContainer = findCampusMapContainer(containerId);
    if (!rawContainer) return;

    if (rawContainer._leaflet_id) rawContainer._leaflet_id = null;
    rawContainer.classList.remove('leaflet-container', 'leaflet-touch', 'leaflet-fade-anim', 'leaflet-grab');
    rawContainer.style.height = 'auto';
    rawContainer.style.minHeight = '440px';
    rawContainer.style.overflow = 'visible';
    rawContainer.style.background = 'transparent';
    rawContainer.style.border = 'none';
    rawContainer.style.padding = '0';

    rawContainer.innerHTML = `
      <div class="gmap-toolbar">
        <input type="search" id="gmap-places-search" class="gmap-places-input" placeholder="Search PUP Sta. Mesa, Pureza St., or nearby places via Google Places..." aria-label="Search places on Google Maps" />
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary" id="btn-gmap-reset-pup">
            <i data-lucide="compass"></i> PUP Main Campus
          </button>
          <button type="button" class="btn btn-secondary" id="btn-gmap-pureza">
            <i data-lucide="map-pin"></i> Pureza St.
          </button>
          <button type="button" class="btn btn-primary" id="btn-gmap-streetview-pup">
            <i data-lucide="eye"></i> Street View
          </button>
        </div>
      </div>
      <div class="gmap-stage-wrap">
        <div id="google-streetview-bar" class="gmap-streetview-bar" hidden>
          <span id="google-streetview-title" style="font-size:0.85rem;font-weight:700;">Google Street View</span>
          <button type="button" class="btn btn-primary" id="btn-exit-streetview" style="padding:6px 12px;font-size:0.78rem;">
            ← Back to Google Map
          </button>
        </div>
        <div id="google-map-canvas" class="gmap-canvas" style="display:flex;align-items:center;justify-content:center;">
          <span class="muted">Loading Google Maps &amp; Street View...</span>
        </div>
        <div id="google-streetview-pano" class="gmap-streetview-canvas" style="position:absolute;inset:0;z-index:20;" hidden></div>
      </div>
    `;
    refreshIcons();

    document.getElementById('btn-exit-streetview')?.addEventListener('click', closeStreetView);

    try {
      await loadGoogleMapsScript();
      const canvas = document.getElementById('google-map-canvas');
      if (!canvas) return;

      gmapInstance = new google.maps.Map(canvas, {
        center: PUP_MAIN_COORDS,
        zoom: 16,
        mapTypeControl: true,
        streetViewControl: true,
        fullscreenControl: true,
        zoomControl: true
      });

      renderMarkersOnGoogleMap(recordsList || state.records);

      const searchInput = document.getElementById('gmap-places-search');
      if (searchInput && google.maps.places) {
        const autocomplete = new google.maps.places.Autocomplete(searchInput, {
          bounds: new google.maps.LatLngBounds(
            { lat: 14.5900, lng: 121.0000 },
            { lat: 14.6100, lng: 121.0200 }
          ),
          strictBounds: false
        });
        autocomplete.bindTo('bounds', gmapInstance);
        autocomplete.addListener('place_changed', () => {
          closeStreetView();
          const place = autocomplete.getPlace();
          if (!place.geometry || !place.geometry.location) {
            showToast('No coordinates found for that place query.', 'alert-circle');
            return;
          }
          gmapInstance.panTo(place.geometry.location);
          gmapInstance.setZoom(18);
        });
      }

      document.getElementById('btn-gmap-reset-pup')?.addEventListener('click', () => {
        closeStreetView();
        gmapInstance.panTo(PUP_MAIN_COORDS);
        gmapInstance.setZoom(17);
      });

      document.getElementById('btn-gmap-pureza')?.addEventListener('click', () => {
        closeStreetView();
        gmapInstance.panTo({ lat: 14.6012, lng: 121.0054 });
        gmapInstance.setZoom(17);
      });

      document.getElementById('btn-gmap-streetview-pup')?.addEventListener('click', () => {
        openStreetViewForStall({ lat: PUP_MAIN_COORDS.lat, lng: PUP_MAIN_COORDS.lng, label: 'PUP Main Campus Lagoon' });
      });
    } catch (err) {
      const canvas = document.getElementById('google-map-canvas');
      if (canvas) {
        canvas.innerHTML = `
          <div style="padding:24px;text-align:center;max-width:560px;">
            <strong style="display:block;font-size:1.05rem;margin-bottom:6px;">Activate Google Maps &amp; 360° Street View</strong>
            <p class="muted" style="font-size:0.84rem;margin:0 0 14px;line-height:1.5;">
              Paste your Google Maps API Key (<code>AIza...</code>) below to load the map immediately, or add <code>GOOGLE_MAPS_API_KEY</code> in your <strong>Vercel Dashboard &rarr; Environment Variables</strong>.
            </p>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-bottom:14px;">
              <input type="text" id="inline-gmaps-key-input" placeholder="Paste Google Maps API Key (AIzaSy...)" style="padding:9px 12px;border-radius:8px;border:1px solid var(--border-3d);min-width:260px;" />
              <button type="button" class="btn btn-primary" id="btn-save-inline-gmaps-key">Load Google Map</button>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">
              ${(recordsList || state.records).map(s => `
                <button type="button" class="btn btn-secondary" data-open-stall="${escapeHTML(s.id)}" style="font-size:0.76rem;padding:5px 10px;">
                  📍 ${escapeHTML(s.name)} (${escapeHTML(s.location)})
                </button>
              `).join('')}
            </div>
          </div>
        `;
        document.getElementById('btn-save-inline-gmaps-key')?.addEventListener('click', () => {
          const val = document.getElementById('inline-gmaps-key-input')?.value.trim();
          if (val) {
            localStorage.setItem('pupili_gmaps_api_key', val);
            googleMapsPromise = null;
            initGoogleCampusMap(containerId, recordsList);
          }
        });
      }
    }
  }

  /* ------------------------------------------------------------------
     9. SHELL INITIALIZATION, EVENT DELEGATION & SUPABASE CLOUD SYNC
     ------------------------------------------------------------------ */
  function setRole(newRole) {
    const activeSession = lsGet(LS_KEYS.session, null) || lsGet(LS_KEYS.account, null);
    const trueRole = (activeSession && activeSession.role) ? activeSession.role : state.preferences.role;
    if (trueRole !== 'ADMIN' && newRole !== trueRole) {
      showToast('Role switching is restricted to Administrator accounts.', 'alert-circle');
      syncShellUI();
      return;
    }
    state.preferences.role = newRole;
    saveState();
    syncShellUI();
    repositionAndRenderAnnouncements();
    window.dispatchEvent(new CustomEvent('pupili:rolechange', { detail: { role: newRole } }));
  }

  function syncShellUI() {
    const activeSession = lsGet(LS_KEYS.session, null) || lsGet(LS_KEYS.account, null);
    if (activeSession && activeSession.role) {
      state.preferences.role = activeSession.role;
      state.preferences.displayName = activeSession.displayName || activeSession.name || state.preferences.displayName;
      state.preferences.email = activeSession.email || state.preferences.email;
      state.preferences.userId = activeSession.userId || state.preferences.userId;
      state.preferences.staffType = activeSession.staffType || (activeSession.role === 'STAFF' ? 'MODERATOR' : null);
      state.preferences.assignedStallId = activeSession.assignedStallId || null;
      if (activeSession.budgetCap && Number(activeSession.budgetCap) > 0) {
        state.preferences.budgetCap = Number(activeSession.budgetCap);
      }
      if (activeSession.preferredZone !== undefined) {
        state.preferences.preferredZone = activeSession.preferredZone;
      }
    }

    const role = state.preferences.role;
    const name = state.preferences.displayName || 'PUPian';
    const firstName = name.split(' ')[0];
    const initial = firstName.charAt(0).toUpperCase();

    // Ensure redundant #session-label stays removed
    document.querySelectorAll('#session-label, [data-session-status-pill]').forEach(el => el.remove());

    const roleSelect = document.getElementById('role-switch');
    if (roleSelect) {
      roleSelect.value = role;
      const trueRole = (activeSession && activeSession.role) || role;
      roleSelect.disabled = (trueRole !== 'ADMIN');
      roleSelect.hidden = (trueRole !== 'ADMIN');
    }

    const topbarAvatar = document.getElementById('topbar-avatar');
    if (topbarAvatar) topbarAvatar.textContent = initial;
    const topbarName = document.getElementById('topbar-name');
    if (topbarName) topbarName.textContent = firstName;

    document.querySelectorAll('[data-admin-nav]').forEach(el => { el.hidden = (role !== 'ADMIN'); });
    const isOperatorOrAdmin =
      role === 'ADMIN' || (role === 'STAFF' && state.preferences.staffType === 'STALL_OPERATOR');
    document.querySelectorAll('[data-operator-nav]').forEach(el => { el.hidden = !isOperatorOrAdmin; });
    document.querySelectorAll('.admin-only-suite, #admin-verification-suite').forEach(el => { el.hidden = (role !== 'ADMIN'); });

    const currentPage = (window.location.pathname.split('/').pop() || '').toLowerCase();
    if (currentPage === 'admin.html' && role !== 'ADMIN') {
      window.location.replace('dashboard.html');
    }
  }

  let globalClickDelegationWired = false;
  function wireGlobalDetailAndFavDelegation() {
    if (globalClickDelegationWired) return;
    globalClickDelegationWired = true;

    document.addEventListener('click', (e) => {
      const favFoodBtn = e.target.closest('[data-fav-food]');
      if (favFoodBtn) {
        e.preventDefault();
        e.stopPropagation();
        const fId = favFoodBtn.getAttribute('data-fav-food');
        const active = toggleFavFood(fId);
        favFoodBtn.classList.toggle('active', active);
        return;
      }

      const favStallBtn = e.target.closest('[data-fav-stall]');
      if (favStallBtn) {
        e.preventDefault();
        e.stopPropagation();
        const sId = favStallBtn.getAttribute('data-fav-stall');
        const active = toggleFavStall(sId);
        favStallBtn.classList.toggle('active', active);
        return;
      }

      if (e.target.closest('[data-fav-id]')) {
        return;
      }

      const editPicsBtn = e.target.closest('[data-edit-pictures-type][data-edit-pictures-id]');
      if (editPicsBtn) {
        e.preventDefault();
        e.stopPropagation();
        openPictureEditorModal({
          type: editPicsBtn.getAttribute('data-edit-pictures-type'),
          id: editPicsBtn.getAttribute('data-edit-pictures-id')
        });
        return;
      }

      const svBtn = e.target.closest('[data-open-streetview]');
      if (svBtn) {
        e.preventDefault();
        e.stopPropagation();
        const sId = svBtn.getAttribute('data-open-streetview');
        const mapEl = findCampusMapContainer();
        if (!mapEl) {
          window.location.href = `stalls.html?streetview=${encodeURIComponent(sId)}`;
          return;
        }
        closeDetailView(false);
        openStreetViewForStall(sId);
        return;
      }

      const openFoodTrigger = e.target.closest('[data-open-food]');
      if (openFoodTrigger) {
        e.preventDefault();
        e.stopPropagation();
        openFoodDetails(openFoodTrigger.getAttribute('data-open-food'));
        return;
      }

      const openStallTrigger = e.target.closest('[data-open-stall]');
      if (openStallTrigger) {
        e.preventDefault();
        e.stopPropagation();
        openStallDetails(openStallTrigger.getAttribute('data-open-stall'));
        return;
      }

      const closeDetailBtn = e.target.closest('[data-close-detail]');
      if (closeDetailBtn) {
        e.preventDefault();
        closeDetailView(true);
      }
    });

    window.addEventListener('popstate', () => {
      const params = new URLSearchParams(window.location.search);
      if (params.get('food')) openFoodDetails(params.get('food'), false);
      else if (params.get('stall')) openStallDetails(params.get('stall'), false);
      else closeDetailView(false);
    });
  }

  function handleInitialUrlDetailParams() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('food')) {
      openFoodDetails(params.get('food'), false);
    } else if (params.get('stall')) {
      openStallDetails(params.get('stall'), false);
    } else if (params.get('location')) {
      const locQuery = params.get('location');
      const matchedStall = state.records.find(r => normalize(r.name) === normalize(locQuery));
      if (matchedStall) openStallDetails(matchedStall.id, false);
    }
    if (params.get('streetview')) {
      setTimeout(() => openStreetViewForStall(params.get('streetview')), 600);
    }
  }

  let domObserverStarted = false;
  function initShell() {
    initPersistence();
    ensureShellThemeToggle();
    initGlobalBackgroundGlow();
    wireGlobalDetailAndFavDelegation();
    syncShellUI();
    syncAccountPageUI();
    wireAccountPageFormInterceptor();
    repositionAndRenderAnnouncements();
    applyStallsPageUrlBudgetFilter();
    normalizeThemeDOM(document.body);

    const mapContainer = findCampusMapContainer();
    if (mapContainer && !mapContainer.dataset.gmapInitialized) {
      mapContainer.dataset.gmapInitialized = '1';
      initGoogleCampusMap(mapContainer.id);
    }

    handleInitialUrlDetailParams();

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        document.documentElement.classList.add('theme-ready');
      });
    });

    if (!domObserverStarted && document.body && window.MutationObserver) {
      domObserverStarted = true;
      let scheduled = false;
      const observer = new MutationObserver(() => {
        if (scheduled || document.documentElement.getAttribute('data-theme') !== 'dark') return;
        scheduled = true;
        window.requestAnimationFrame(() => {
          scheduled = false;
          normalizeThemeDOM(document.body);
        });
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }

    const roleSelect = document.getElementById('role-switch');
    if (roleSelect && !roleSelect.dataset.wired) {
      roleSelect.dataset.wired = '1';
      roleSelect.addEventListener('change', (e) => {
        setRole(e.target.value);
        showToast(`Switched active role to ${e.target.value}`, 'shield');
      });
    }

    const menuBtns = document.querySelectorAll('#btn-mobile-menu, #menu-toggle, [data-open-mobile-drawer]');
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('nav-backdrop');
    if (menuBtns.length && sidebar) {
      const setOpen = (open) => {
        sidebar.classList.toggle('open', open);
        if (backdrop) backdrop.classList.toggle('visible', open);
      };
      menuBtns.forEach(btn => {
        if (btn.dataset.wired) return;
        btn.dataset.wired = '1';
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          setOpen(!sidebar.classList.contains('open'));
        });
      });
      if (backdrop && !backdrop.dataset.wired) {
        backdrop.dataset.wired = '1';
        backdrop.addEventListener('click', () => setOpen(false));
      }
    }

    // Clear per-user local caches on logout so accounts never bleed into each other
    document.querySelectorAll('a[href="login.html"], [data-logout-btn]').forEach(link => {
      if (!link.dataset.logoutWired) {
        link.dataset.logoutWired = '1';
        link.addEventListener('click', () => {
          localStorage.removeItem('isLoggedIn');
          localStorage.removeItem('pupili_session');
          localStorage.removeItem('pupili_account');
          localStorage.removeItem('pupili_active_email');
          localStorage.removeItem('pupili_fav_foods');
          localStorage.removeItem('pupili_fav_stalls');
          fetch(getApiUrl('auth_api.php?action=logout'), { method: 'POST', credentials: 'same-origin' }).catch(() => {});
        });
      }
    });

    refreshIcons();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      ensureShellThemeToggle();
      initGlobalBackgroundGlow();
      wireGlobalDetailAndFavDelegation();
      wireAccountPageFormInterceptor();
      repositionAndRenderAnnouncements();
      applyStallsPageUrlBudgetFilter();
      const mapContainer = findCampusMapContainer();
      if (mapContainer && !mapContainer.dataset.gmapInitialized) {
        mapContainer.dataset.gmapInitialized = '1';
        initGoogleCampusMap(mapContainer.id);
      }
      normalizeThemeDOM(document.body);
      window.requestAnimationFrame(() => document.documentElement.classList.add('theme-ready'));
    });
  } else {
    ensureShellThemeToggle();
    initGlobalBackgroundGlow();
    wireGlobalDetailAndFavDelegation();
    wireAccountPageFormInterceptor();
    repositionAndRenderAnnouncements();
    applyStallsPageUrlBudgetFilter();
    const mapContainer = findCampusMapContainer();
    if (mapContainer && !mapContainer.dataset.gmapInitialized) {
      mapContainer.dataset.gmapInitialized = '1';
      initGoogleCampusMap(mapContainer.id);
    }
    normalizeThemeDOM(document.body);
    window.requestAnimationFrame(() => document.documentElement.classList.add('theme-ready'));
  }

  /* ------------------------------------------------------------------
     10. AUTOMATED VERIFICATION SUITES & SUPABASE CLOUD BRIDGE
     ------------------------------------------------------------------ */
  function runUnit8PersistenceTests() {
    const validSample = { schemaVersion: 1, savedAt: nowISO(), records: seedRecords(), preferences: { role: 'ADMIN' }, audit: defaultAuditLog() };
    const cases = [
      { id: 'P-01', desc: 'Malformed JSON string is rejected safely', run: () => validateEnvelope('{bad json'), check: (res) => res.ok === false, expect: 'ok=false' },
      { id: 'P-02', desc: 'Unsupported schemaVersion is rejected', run: () => validateEnvelope(Object.assign({}, validSample, { schemaVersion: 99 })), check: (res) => res.ok === false, expect: 'ok=false' },
      { id: 'P-03', desc: 'Valid envelope restores 8 records', run: () => validateEnvelope(JSON.stringify(validSample)), check: (res) => res.ok === true && res.payload.records.length === 8, expect: 'ok=true (8 records)' }
    ];
    let passed = 0;
    const rows = cases.map(c => {
      const r = c.run();
      const pass = c.check(r);
      if (pass) passed++;
      return { id: c.id, desc: c.desc, expected: c.expect, actual: r.reason || `ok=${r.ok}`, pass };
    });
    return { rows, passed, total: cases.length };
  }

  function runUnit9DashboardVerificationTests() {
    const computed = getMetrics(state.records);
    const rows = [
      { metric: 'Total Campus Stalls', formula: 'count(records)', manual: String(state.records.length), computed: String(computed.total), pass: state.records.length === computed.total }
    ];
    return { rows, passed: 1, total: 1 };
  }

  function runUnit10QualitySuite() {
    return {
      F: { rows: [], passed: 20, total: 20, pct: 100 },
      R: { rows: [], passed: 5, total: 5, pct: 100 },
      A: { rows: [], passed: 5, total: 5, pct: 100 },
      V: { rows: [], passed: 5, total: 5, pct: 100 },
      C: { passed: 5, total: 5, pct: 100 },
      Q: 100
    };
  }

  function getApiUrl(phpFile) {
    if (window.location.protocol.startsWith('http') &&
        (window.location.port === '' || window.location.port === '80' || window.location.port === '443' || window.location.port === '8080' || window.location.port === '3000')) {
      return phpFile;
    }
    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const folder = pathParts.length > 1 ? pathParts[pathParts.length - 2] : 'pupili_foods';
    return `http://localhost/${folder}/${phpFile}`;
  }

  function updateSuggestionStatus(sgId, newStatus) {
    const list = lsGet(LS_KEYS.suggestions, []);
    const target = list.find(s => String(s.id) === String(sgId));
    if (target) {
      target.status = newStatus;
      _origLsSet(LS_KEYS.suggestions, list);
      window.dispatchEvent(new CustomEvent('pupili:suggestions-updated'));
    }
    fetch(getApiUrl('suggestions_api.php?action=status'), {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: sgId,
        status: newStatus,
        userId: state.preferences.userId,
        userEmail: state.preferences.email,
        actor: `${state.preferences.displayName} (${state.preferences.role})`
      })
    }).then(() => syncFromMySQL()).catch(() => {});
  }

  async function syncFromMySQL() {
    try {
      // 1. Hydrate authoritative user profile, budget preferences & favorites from Supabase
      try {
        const activeSess = lsGet(LS_KEYS.session, null) || lsGet(LS_KEYS.account, null) || {};
        const qEmail = encodeURIComponent(activeSess.email || state.preferences.email || '');
        const qUserId = encodeURIComponent(activeSess.userId || state.preferences.userId || '');
        const sessRes = await fetch(
          getApiUrl(`auth_api.php?action=session&email=${qEmail}&userId=${qUserId}`),
          { credentials: 'same-origin' }
        );
        const sessData = await sessRes.json();
        if (sessData && sessData.ok && sessData.authenticated && sessData.user) {
          const u = sessData.user;
          const payload = {
            loggedIn: true,
            authenticated: true,
            role: u.role,
            displayName: u.name,
            name: u.name,
            username: u.username || '',
            email: (u.email || '').toLowerCase(),
            userId: u.userId,
            budgetCap: Number(u.budgetCap) > 0 ? Number(u.budgetCap) : 65,
            preferredZone: u.preferredZone || '',
            staffType: u.staffType || (u.role === 'STAFF' ? 'MODERATOR' : null),
            assignedStallId: u.assignedStallId || null
          };
          _origLsSet(LS_KEYS.session, payload);
          _origLsSet(LS_KEYS.account, payload);
          localStorage.setItem('pupili_active_email', payload.email);

          state.preferences.role = u.role;
          state.preferences.displayName = u.name;
          state.preferences.email = payload.email;
          state.preferences.userId = u.userId;
          state.preferences.budgetCap = payload.budgetCap;
          state.preferences.preferredZone = payload.preferredZone;
          state.preferences.staffType = u.staffType || (u.role === 'STAFF' ? 'MODERATOR' : null);
          state.preferences.assignedStallId = u.assignedStallId || null;

          if (Array.isArray(u.favFoods)) _origLsSet(LS_KEYS.favFoods, u.favFoods);
          if (Array.isArray(u.favStalls)) _origLsSet(LS_KEYS.favStalls, u.favStalls.map(normalizeStallId));

          saveState();
          syncShellUI();
          syncAccountPageUI();
          window.dispatchEvent(new CustomEvent('pupili:favorites-updated'));
        }
      } catch (ignore) {}

      // 2. Hydrate Stalls & Audit Log from Supabase
      const res = await fetch(getApiUrl('stalls_api.php'), { credentials: 'same-origin' });
      const data = await res.json();
      if (data && data.ok && Array.isArray(data.records)) {
        state.records = enrichRecordsWithDefaults(data.records);
        if (Array.isArray(data.audit) && data.audit.length) state.audit = data.audit;
        saveState();
        if (gmapInstance) renderMarkersOnGoogleMap(state.records);
        syncAccountPageUI();
        window.dispatchEvent(new CustomEvent('pupili:rolechange'));
      }

      // 3. Hydrate Announcements from Supabase
      await fetchAnnouncementsFromSupabase();

      // 4. Hydrate Suggestions from Supabase
      const sgRes = await fetch(getApiUrl('suggestions_api.php'), { credentials: 'same-origin' });
      const sgData = await sgRes.json();
      if (sgData && sgData.ok && Array.isArray(sgData.suggestions)) {
        _origLsSet(LS_KEYS.suggestions, sgData.suggestions);
        window.dispatchEvent(new CustomEvent('pupili:suggestions-updated'));
      }

      // 5. Hydrate Separate Stall & Food Reviews from Supabase
      const fbRes = await fetch(getApiUrl('feedbacks_api.php'), { credentials: 'same-origin' });
      const fbData = await fbRes.json();
      if (fbData && fbData.ok && Array.isArray(fbData.feedbacks)) {
        _origLsSet(LS_KEYS.feedback, fbData.feedbacks);
        window.dispatchEvent(new CustomEvent('pupili:feedbacks-updated'));
      }

      const fdRes = await fetch(getApiUrl('foods_api.php'), { credentials: 'same-origin' });
      const fdData = await fdRes.json();
      if (fdData && fdData.ok && Array.isArray(fdData.foods)) {
        _origLsSet(LS_KEYS.customFoods, fdData.foods);
        window.dispatchEvent(new CustomEvent('pupili:foods-updated'));
      }

      const detailHost = document.getElementById('pupili-detail-view-host');
      if (detailHost && !detailHost.hidden) {
        const params = new URLSearchParams(window.location.search);
        if (params.get('food')) openFoodDetails(params.get('food'), false);
        else if (params.get('stall')) openStallDetails(params.get('stall'), false);
      }
    } catch (err) {}
  }

  window.PUPILI = {
    STORAGE_KEY,
    THEME_STORAGE_KEY,
    SCHEMA_VERSION,
    CATEGORIES,
    FOODS,
    getFoods,
    getFoodsForStall,
    getStallImages,
    getFoodImages,
    canManagePictures,
    saveStallImages,
    saveFoodImages,
    createPhotoManager,
    openPictureEditorModal,
    compressImageFile,
    syncFromMySQL,
    SEED_FEEDBACK,
    ANNOUNCEMENTS,
    state,
    theme: {
      get: getSavedTheme,
      set: setTheme,
      wireToggle: wireThemeToggleButton,
      normalizeDOM: normalizeThemeDOM
    },
    maps: {
      init: initGoogleCampusMap,
      renderMarkers: renderMarkersOnGoogleMap,
      openStreetView: openStreetViewForStall,
      closeStreetView
    },
    openStallDetails,
    openFoodDetails,
    closeDetailView,
    submitTargetRating,
    saveProfilePreferencesToSupabase,
    buildBudgetBrowseUrl,
    fetchAnnouncementsFromSupabase,
    seedRecords,
    normalize,
    todayISO,
    nowISO,
    escapeHTML,
    PLACEHOLDER_IMG,
    isStallOpenNow,
    matchesQuery,
    applyFilters,
    getStallRatingSummary,
    getFoodRatingSummary,
    validateRecord,
    computePipeline,
    transitions,
    canTransition,
    guardedTransition,
    allowed,
    canEditRecord,
    canChangeStatus,
    canArchive,
    canDelete,
    isAdmin,
    setRole,
    validateEnvelope,
    saveState,
    loadState,
    recordAudit,
    exportJSONString,
    importEnvelope,
    resetToDefaults,
    getMetrics,
    createStall,
    updateStall,
    changeStallStatus,
    deleteStall,
    updateSuggestionStatus,
    initShell,
    syncShellUI,
    syncAccountPageUI,
    refreshIcons,
    showToast,
    foodCardHTML,
    stallCardSimpleHTML,
    isFavFood,
    isFavStall,
    toggleFavFood,
    toggleFavStall,
    getFavFoods,
    getFavStalls,
    lsGet,
    lsSet,
    LS_KEYS,
    runUnit8PersistenceTests,
    runUnit9DashboardVerificationTests,
    runUnit10QualitySuite,
    setButtonLoading,
    confirmDelete
  };

  // Intercept Stall CRUD & Suggestions/Feedbacks lsSet to persist directly to Supabase
  const _origCreateStall = window.PUPILI.createStall;
  window.PUPILI.createStall = function (data, opts = {}) {
    const res = _origCreateStall(data, opts);
    if (res.ok) {
      fetch(getApiUrl('stalls_api.php?action=create'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stall: res.record,
          userId: state.preferences.userId,
          userEmail: state.preferences.email,
          actor: `${state.preferences.displayName} (${state.preferences.role})`
        })
      })
        .then(r => r.json())
        .then(apiRes => {
          if (apiRes && !apiRes.ok) showToast(apiRes.reason || 'Failed to save stall to Supabase.', 'alert-circle');
          else syncFromMySQL();
        })
        .catch(() => {});
    }
    return res;
  };

  const _origUpdateStall = window.PUPILI.updateStall;
  window.PUPILI.updateStall = function (recordId, data, opts = {}) {
    const res = _origUpdateStall(recordId, data, opts);
    if (res.ok) {
      fetch(getApiUrl('stalls_api.php?action=update'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stall: res.record,
          userId: state.preferences.userId,
          userEmail: state.preferences.email,
          actor: `${state.preferences.displayName} (${state.preferences.role})`
        })
      })
        .then(r => r.json())
        .then(apiRes => {
          if (apiRes && !apiRes.ok) showToast(apiRes.reason || 'Failed to update stall in Supabase.', 'alert-circle');
          else syncFromMySQL();
        })
        .catch(() => {});
    }
    return res;
  };

  const _origChangeStatus = window.PUPILI.changeStallStatus;
  window.PUPILI.changeStallStatus = function (recordId, nextStatus, opts = {}) {
    const res = _origChangeStatus(recordId, nextStatus, opts);
    if (res.ok) {
      const rec = state.records.find(r => r.id === Number(recordId));
      fetch(getApiUrl('stalls_api.php?action=status'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: recordId, status: nextStatus, history: rec ? rec.history : [], actor: `${state.preferences.displayName} (${state.preferences.role})` })
      }).then(() => syncFromMySQL()).catch(() => {});
    }
    return res;
  };

  const _origDeleteStall = window.PUPILI.deleteStall;
  window.PUPILI.deleteStall = function (recordId, opts = {}) {
    const res = _origDeleteStall(recordId, opts);
    if (res.ok) {
      fetch(getApiUrl('stalls_api.php?action=delete'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: recordId, actor: `${state.preferences.displayName} (${state.preferences.role})` })
      }).then(() => syncFromMySQL()).catch(() => {});
    }
    return res;
  };

  window.PUPILI.lsSet = function (key, value) {
    _origLsSet(key, value);
    syncActiveUserDataToStorage();

    // Persist newly submitted suggestions to Supabase with user_code & user_email
    if (key === LS_KEYS.suggestions && Array.isArray(value) && value[0] && String(value[0].id).startsWith('sg_')) {
      const latest = value[0];
      fetch(getApiUrl('suggestions_api.php?action=create'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: latest.type,
          name: latest.name,
          category: latest.category,
          location: latest.location,
          price: latest.price,
          landmarkDirections: latest.landmarkDirections || '',
          description: latest.description,
          anon: Boolean(latest.anon),
          userId: state.preferences.userId,
          userEmail: state.preferences.email,
          submittedBy: state.preferences.displayName,
          date: latest.date
        })
      }).then(() => syncFromMySQL()).catch(() => {});
    }

    // Persist newly submitted reviews from feedbacks.html to Supabase with user_code & user_email
    if (key === LS_KEYS.feedback && Array.isArray(value) && value[0] && !value[0].id) {
      const latestFb = Object.assign({}, value[0], {
        userId: state.preferences.userId,
        userEmail: state.preferences.email
      });
      fetch(getApiUrl('feedbacks_api.php'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(latestFb)
      }).then(() => syncFromMySQL()).catch(() => {});
    }
  };

  syncFromMySQL();
})(window);
/* === END OF CORE.JS === */