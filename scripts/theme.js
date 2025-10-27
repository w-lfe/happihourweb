(function(){
  const STORAGE_KEY = 'hh-theme';
  const prefersLight = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)').matches : false;

  const applyTheme = (theme) => {
    const root = document.documentElement;
    root.classList.remove('theme-light', 'theme-dark');
    if (theme === 'light') root.classList.add('theme-light');
    else root.classList.add('theme-dark');
    root.setAttribute('data-theme', theme);
    document.body && document.body.setAttribute('data-theme', theme);
  };

  const getStoredTheme = () => {
    try {
      return localStorage.getItem(STORAGE_KEY) || '';
    } catch (_) {
      return '';
    }
  };

  const storeTheme = (theme) => {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (_) {}
  };

  const initTheme = () => {
    const stored = getStoredTheme();
    const theme = stored || (prefersLight ? 'light' : 'dark');
    applyTheme(theme);
    return theme;
  };

  const setTheme = (theme) => {
    const next = theme === 'light' ? 'light' : 'dark';
    applyTheme(next);
    storeTheme(next);
  };

  const getTheme = () => document.documentElement.classList.contains('theme-light') ? 'light' : 'dark';

  if (!document.getElementById('hh-theme-style')) {
    const style = document.createElement('style');
    style.id = 'hh-theme-style';
    style.textContent = `:root.theme-dark {
  --amber: #f7c440;
  --amber-deep: #f59b1a;
  --foam: #fef4d9;
  --coffee: #32180d;
  --espresso: #1c0d06;
  --tan: #f2ddb7;
  --off-white: #fff9ed;
  --success: #5cc18c;
  --ink-primary: #fff9ed;
  --ink-muted: rgba(255, 249, 237, 0.72);
  --ink-soft: rgba(255, 249, 237, 0.55);
  --surface-card: rgba(255, 249, 237, 0.08);
  --surface-card-gradient: linear-gradient(140deg, rgba(68, 38, 22, 0.82), rgba(28, 13, 6, 0.78));
  --surface-overlay: rgba(28, 13, 6, 0.72);
  --surface-overlay-gradient: linear-gradient(160deg, rgba(42, 21, 12, 0.92), rgba(14, 7, 4, 0.88));
  --stroke-subtle: rgba(255, 249, 237, 0.12);
}
:root.theme-light {
  --amber: #d9983a;
  --amber-deep: #c77c2b;
  --foam: #fef4e5;
  --coffee: #f4e1c8;
  --espresso: #2d170b;
  --tan: #b38962;
  --off-white: #2d170b;
  --success: #3d7f58;
  --ink-primary: #2d170b;
  --ink-muted: rgba(45, 23, 11, 0.7);
  --ink-soft: rgba(45, 23, 11, 0.5);
  --surface-card: rgba(255, 255, 255, 0.92);
  --surface-card-gradient: linear-gradient(145deg, rgba(255, 255, 255, 0.98), rgba(250, 236, 210, 0.9));
  --surface-overlay: rgba(255, 255, 255, 0.95);
  --surface-overlay-gradient: linear-gradient(165deg, rgba(255, 247, 233, 0.96), rgba(245, 226, 196, 0.9));
  --stroke-subtle: rgba(45, 23, 11, 0.16);
}
.theme-light body {
  background: radial-gradient(circle at top left, #f6e6cf, #fef9f0);
  color: var(--ink-primary);
}
.theme-light a {
  color: var(--ink-primary);
}
.theme-light header {
  background: linear-gradient(180deg, rgba(245, 231, 211, 0.9), rgba(248, 236, 217, 0.72));
  border-bottom: 1px solid var(--stroke-subtle);
  box-shadow: 0 6px 18px rgba(45, 23, 11, 0.08);
}
.theme-light .panel,
.theme-light .hero,
.theme-light .friends-hero,
.theme-light .social-hero,
.theme-light .pending-hero,
.theme-light .friends-panel,
.theme-light .events-panel,
.theme-light .printful-section,
.theme-light .shop-hero,
.theme-light .profile-details .detail-card,
.theme-light .detail-card,
.theme-light .external-store,
.theme-light .event-card,
.theme-light .settings-card,
.theme-light .settings-panel,
.theme-light .arcade-wrapper,
.theme-light .pong-stage,
.theme-light .pong-sidebar,
.theme-light .profile-card,
.theme-light .venue-card,
.theme-light .deal-card,
.theme-light .list-panel > *,
.theme-light .friends-item,
.theme-light .friends-empty,
.theme-light .map-wrapper,
.theme-light .support-card,
.theme-light .auth-card,
.theme-light .form-card {
  background: var(--surface-card-gradient) !important;
  border: 1px solid var(--stroke-subtle) !important;
  color: var(--ink-primary) !important;
  box-shadow: 0 10px 26px rgba(45, 23, 11, 0.08);
}
.theme-light .map-canvas {
  filter: saturate(1.05) brightness(1.02);
}
.theme-light .profile-details .detail-card {
  background: rgba(255, 255, 255, 0.96) !important;
}
.theme-light .nav-link-icon {
  background: rgba(45, 23, 11, 0.08);
  border-color: rgba(45, 23, 11, 0.18);
  color: var(--ink-primary);
}
.theme-light .nav-link-icon:hover,
.theme-light .nav-link-icon:focus-visible,
.theme-light .nav-link-icon.active {
  background: rgba(217, 152, 58, 0.26);
  border-color: var(--amber);
  color: var(--ink-primary);
}
.theme-light .nav-links a {
  color: var(--ink-muted);
  border-bottom-color: transparent;
}
.theme-light .nav-links a:hover,
.theme-light .nav-links a:focus,
.theme-light .nav-links a.active {
  color: var(--ink-primary);
  border-bottom-color: var(--amber);
}
.theme-light .btn-ghost {
  background: rgba(45, 23, 11, 0.08);
  color: var(--ink-primary);
  border-color: rgba(45, 23, 11, 0.2);
}
.theme-light .btn-ghost:hover,
.theme-light .btn-ghost:focus-visible {
  background: rgba(217, 152, 58, 0.22);
  color: var(--ink-primary);
  border-color: var(--amber);
}
.theme-light .btn-primary {
  color: var(--ink-primary);
  box-shadow: 0 8px 18px rgba(217, 152, 58, 0.3);
}
.theme-light .filter-pill,
.theme-light .feed-tab {
  background: rgba(45, 23, 11, 0.06);
  color: var(--ink-muted);
  border: 1px solid rgba(45, 23, 11, 0.14);
}
.theme-light .filter-pill.active,
.theme-light .feed-tab.active {
  background: rgba(217, 152, 58, 0.26);
  color: var(--ink-primary);
  border-color: var(--amber);
}
.theme-light .friends-count,
.theme-light .friends-handle,
.theme-light .friends-status,
.theme-light .day-label,
.theme-light .info-line,
.theme-light .meta,
.theme-light .meta span,
.theme-light .empty-state,
.theme-light .hint,
.theme-light .form-hint,
.theme-light .toast,
.theme-light .deal-time,
.theme-light footer,
.theme-light .footer-text,
.theme-light .subtitle,
.theme-light .muted,
.theme-light .support-card p,
.theme-light .support-hint,
.theme-light .profile-bio .detail-label {
  color: var(--ink-muted) !important;
}
.theme-light .meta strong,
.theme-light .map-legend h3,
.theme-light .map-legend li,
.theme-light .section-heading h2,
.theme-light .list-header h2,
.theme-light .friends-name,
.theme-light .detail-label,
.theme-light .friends-count strong,
.theme-light .detail-value {
  color: var(--ink-primary) !important;
}
.theme-light .map-legend {
  background: var(--surface-overlay);
  border: 1px solid var(--stroke-subtle);
  color: var(--ink-muted);
  box-shadow: 0 12px 28px rgba(45, 23, 11, 0.12);
}
.theme-light .map-legend ul li {
  color: var(--ink-muted);
}
.theme-light .map-legend h3 {
  color: var(--ink-primary);
}
.theme-light .legend-dot {
  border-color: rgba(45, 23, 11, 0.2);
}
.theme-light .favorite-btn {
  color: rgba(217, 152, 58, 0.6);
}
.theme-light .favorite-btn:hover,
.theme-light .favorite-btn.active {
  color: var(--amber);
}
.theme-light input,
.theme-light select,
.theme-light textarea {
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid var(--stroke-subtle);
  color: var(--ink-primary);
  box-shadow: inset 0 1px 1px rgba(45, 23, 11, 0.08);
}
.theme-light input:focus,
.theme-light select:focus,
.theme-light textarea:focus {
  border-color: var(--amber);
  box-shadow: 0 0 0 4px rgba(217, 152, 58, 0.2);
  background: rgba(255, 255, 255, 0.98);
}
.theme-light input::placeholder,
.theme-light textarea::placeholder {
  color: var(--ink-soft);
}
.theme-light .friends-empty {
  background: rgba(255, 255, 255, 0.95);
  border: 1px dashed rgba(45, 23, 11, 0.18);
  color: var(--ink-muted);
}
.theme-light .toast.ok {
  background: rgba(61, 127, 88, 0.12);
  border-color: rgba(61, 127, 88, 0.4);
  color: var(--success);
}
.theme-light .toast.err {
  background: rgba(217, 92, 80, 0.12);
  border-color: rgba(217, 92, 80, 0.4);
  color: #b03a28;
}
.theme-light footer {
  color: var(--ink-soft);
  border-top: 1px solid var(--stroke-subtle);
  background: rgba(255, 255, 255, 0.78);
}
.theme-light .brand-logo {
  background: radial-gradient(circle at top, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0.78));
  box-shadow: 0 10px 28px rgba(45, 23, 11, 0.18);
}
.theme-light .profile-settings-link {
  background: rgba(45, 23, 11, 0.08);
  border-color: rgba(45, 23, 11, 0.18);
  color: var(--ink-muted);
}
.theme-light .profile-settings-link:hover,
.theme-light .profile-settings-link:focus-visible {
  background: rgba(217, 152, 58, 0.22);
  color: var(--ink-primary);
  border-color: var(--amber);
}
.theme-light .nav-avatar {
  background: rgba(45, 23, 11, 0.08);
  color: var(--ink-primary);
  box-shadow: 0 6px 16px rgba(45, 23, 11, 0.18);
}
.theme-light .nav-avatar:hover,
.theme-light .nav-avatar:focus {
  box-shadow: 0 10px 24px rgba(45, 23, 11, 0.22);
  transform: translateY(-2px);
}
.theme-light .friends-list .friends-name {
  color: var(--ink-primary);
}
.theme-light .friends-list .friends-handle {
  color: var(--ink-muted);
}
.theme-light .map-header,
.theme-light .list-header {
  border-bottom: 1px solid rgba(45, 23, 11, 0.12);
}
.theme-light .support-cta {
  background: rgba(217, 152, 58, 0.18);
  color: var(--ink-primary);
  border: 1px solid rgba(217, 152, 58, 0.28);
}
.theme-light .support-cta:hover {
  background: rgba(217, 152, 58, 0.26);
}
.theme-light .feed-tabs {
  background: rgba(217, 152, 58, 0.12);
}
.theme-light .empty-state strong {
  color: var(--ink-primary);
}
.theme-light .pong-stage canvas {
  background: radial-gradient(circle at center, rgba(217, 152, 58, 0.14), rgba(255, 255, 255, 0.9));
  border: 1px solid var(--stroke-subtle);
  box-shadow: 0 18px 32px rgba(45, 23, 11, 0.14);
}
.theme-light .pong-scoreboard {
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid var(--stroke-subtle);
}
.theme-light .pong-status {
  color: var(--ink-muted);
}
.theme-light .events-locked,
.theme-light .friends-item {
  background: rgba(255, 255, 255, 0.95);
  border-color: var(--stroke-subtle);
  color: var(--ink-primary);
}
.theme-light .friends-empty {
  background: rgba(255, 255, 255, 0.95);
  border: 1px dashed rgba(45, 23, 11, 0.18);
  color: var(--ink-muted);
}
.theme-light .friends-item .friends-name strong,
.theme-light .friends-item strong {
  color: var(--ink-primary);
}
.theme-light .friends-item .friends-handle {
  color: var(--ink-muted);
}
.theme-light .friends-count span {
  color: var(--ink-muted);
}
.theme-light .tag {
  background: rgba(217, 152, 58, 0.18);
  color: var(--ink-primary);
}
.theme-light .preference-card {
  background: rgba(217, 152, 58, 0.16);
  color: var(--ink-primary);
  border: 1px solid rgba(217, 152, 58, 0.22);
}
.theme-light .preference-card:hover,
.theme-light .preference-card.active {
  background: rgba(217, 152, 58, 0.28);
}
.theme-light .friends-name,
.theme-light .detail-value,
.theme-light .detail-value strong {
  color: var(--ink-primary) !important;
}
.theme-light .friends-handle {
  color: var(--ink-muted) !important;
}
.theme-light .friends-hero,
.theme-light .friends-section {
  background: var(--surface-card-gradient) !important;
  border: 1px solid var(--stroke-subtle) !important;
  color: var(--ink-primary);
  box-shadow: 0 10px 26px rgba(45, 23, 11, 0.08);
}
.theme-light .friends-hero p {
  color: var(--ink-muted);
}
.theme-light .social-compose,
.theme-light .social-feed {
  background: var(--surface-card-gradient) !important;
  border: 1px solid var(--stroke-subtle) !important;
  color: var(--ink-primary);
  box-shadow: 0 10px 26px rgba(45, 23, 11, 0.08);
}
.theme-light .compose-textarea {
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid var(--stroke-subtle);
  color: var(--ink-primary);
}
.theme-light .compose-textarea:focus {
  background: rgba(255, 255, 255, 0.98);
}
.theme-light .feed-status {
  background: rgba(255, 255, 255, 0.94);
  border: 1px dashed var(--stroke-subtle);
  color: var(--ink-muted);
}
.theme-light .post-card {
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid var(--stroke-subtle);
  color: var(--ink-primary);
}
.theme-light .post-handle,
.theme-light .post-meta {
  color: var(--ink-muted);
}
.theme-light .post-actions .status-pill {
  background: rgba(217, 152, 58, 0.14);
  border-color: var(--stroke-subtle);
  color: var(--ink-muted);
}
.theme-light .pending-section {
  background: var(--surface-card-gradient) !important;
  border: 1px solid var(--stroke-subtle) !important;
  color: var(--ink-primary);
}
.theme-light .pending-item {
  background: rgba(255, 255, 255, 0.95);
  border: 1px solid var(--stroke-subtle);
  color: var(--ink-primary);
}
.theme-light .pending-handle,
.theme-light .pending-meta {
  color: var(--ink-muted);
}
.theme-light .pending-empty {
  background: rgba(255, 255, 255, 0.94);
  border: 1px dashed var(--stroke-subtle);
  color: var(--ink-muted);
}
.theme-light .layout-two-column,
.theme-light .feed-section,
.theme-light .profile-section,
.theme-light main {
  background: transparent;
}
.theme-light .card,
.theme-light .card * {
  color: inherit;
}
.theme-light .toast,
.theme-light .toast * {
  color: inherit;
}`;

    document.head.appendChild(style);
  }

  initTheme();

  window.HHTheme = {
    setTheme,
    getTheme,
  };
})();



.theme-light .friends-counter {
  background: var(--surface-card-gradient);
  border-color: var(--stroke-subtle);
  color: var(--ink-primary);
}
.theme-light .friends-counter .counter-value {
  color: var(--ink-primary);
}
.theme-light .friends-counter .counter-label {
  color: var(--ink-muted);
}
.theme-light .friends-counter.pending.has-pending .counter-value {
  color: var(--amber);
}
.theme-light .friends-note {
  color: var(--ink-muted);
}
.theme-light .friends-item .friends-meta {
  color: var(--ink-muted);
}
.theme-light .pending-badge {
  background: rgba(217, 152, 58, 0.18);
  border-color: rgba(217, 152, 58, 0.32);
  color: var(--ink-primary);
}
.theme-light .pending-actions .btn-outline {
  color: var(--ink-primary);
  border-color: var(--stroke-subtle);
}
.theme-light .pending-actions .btn-outline:hover {
  color: var(--ink-primary);
}
.theme-light .social-hero,
.theme-light .pending-hero {
  background: var(--surface-card-gradient) !important;
  border: 1px solid var(--stroke-subtle) !important;
  color: var(--ink-primary);
  box-shadow: 0 10px 26px rgba(45, 23, 11, 0.08);
}
.theme-light .social-hero p,
.theme-light .pending-hero p {
  color: var(--ink-muted);
}
