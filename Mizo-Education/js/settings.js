/* =====================================================
   MIZO ACADEMY — SETTINGS + ACCESSIBILITY
   Colour theme (light / dark / system) plus a small set of
   accessibility preferences. Everything is saved in
   localStorage and applied as data-* attributes on <html>,
   which css/styles.css reacts to.

   Keep STORAGE_KEY in sync with the bootstrap script in the
   <head> of index.html — that one applies the theme before
   first paint so the page never flashes light theme.

   Depends on: nothing (uses toast() from app.js when present)
   ===================================================== */

const Settings = {
  STORAGE_KEY: 'mizo-academy.settings.v1',

  defaults: {
    theme: 'system',     // 'light' | 'dark' | 'system'
    textSize: 'normal',  // 'normal' | 'large' | 'xlarge'
    contrast: false,     // high contrast
    motion: false,       // reduce motion
    font: false,         // readable / dyslexia-friendly font
    focus: false,        // strong focus ring
  },

  /** Checkbox id → preference key */
  switches: {
    optContrast: 'contrast',
    optMotion: 'motion',
    optFont: 'font',
    optFocus: 'focus',
  },

  state: null,
  root: null,
  panel: null,
  fab: null,

  // ── Storage ─────────────────────────────────────────

  /** Allowed values — anything else in storage is dropped. */
  allowed: {
    theme: ['light', 'dark', 'system'],
    textSize: ['normal', 'large', 'xlarge'],
  },

  load() {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || '{}') || {};
    } catch (e) {
      saved = {};
    }
    if (!saved || typeof saved !== 'object') saved = {};

    // Never trust stored values: keep only known keys with known shapes, so tapped or
    // hand-edited storage cannot inject arbitrary strings into data-* attributes.
    const pick = (key) => (this.allowed[key].includes(saved[key]) ? saved[key] : this.defaults[key]);
    this.state = {
      theme: pick('theme'),
      textSize: pick('textSize'),
      contrast: saved.contrast === true,
      motion: saved.motion === true,
      font: saved.font === true,
      focus: saved.focus === true,
    };
    return this.state;
  },

  save() {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      /* private mode or storage disabled — preferences still apply for this visit */
    }
  },

  // ── Applying preferences ────────────────────────────

  systemIsDark() {
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  },

  apply() {
    const html = document.documentElement;
    const s = this.state;
    const dark = s.theme === 'dark' || (s.theme === 'system' && this.systemIsDark());

    html.setAttribute('data-theme', dark ? 'dark' : 'light');
    html.setAttribute('data-text-size', s.textSize);

    if (s.contrast) html.setAttribute('data-contrast', 'high');
    else html.removeAttribute('data-contrast');

    if (s.motion) html.setAttribute('data-motion', 'reduce');
    else html.removeAttribute('data-motion');

    if (s.font) html.setAttribute('data-font', 'readable');
    else html.removeAttribute('data-font');

    if (s.focus) html.setAttribute('data-focus', 'strong');
    else html.removeAttribute('data-focus');
  },

  syncUI() {
    const s = this.state;

    document.querySelectorAll('input[name="theme"]').forEach(input => {
      input.checked = input.value === s.theme;
    });

    document.querySelectorAll('input[name="textSize"]').forEach(input => {
      input.checked = input.value === s.textSize;
    });

    Object.keys(this.switches).forEach(id => {
      const input = document.getElementById(id);
      if (input) input.checked = !!s[this.switches[id]];
    });
  },

  set(key, value) {
    this.state[key] = value;
    this.apply();
    this.save();
    this.syncUI();
  },

  resetAll() {
    this.state = Object.assign({}, this.defaults);
    this.apply();
    this.save();
    this.syncUI();
    if (typeof toast === 'function') toast('Settings reset to defaults.');
  },

  // ── Panel ───────────────────────────────────────────

  openPanel() {
    if (!this.panel) return;
    this.panel.hidden = false;
    this.fab.setAttribute('aria-expanded', 'true');
    this.fab.setAttribute('aria-label', 'Close settings and accessibility options');
    this.panel.focus();
  },

  closePanel() {
    if (!this.panel) return;
    this.panel.hidden = true;
    this.fab.setAttribute('aria-expanded', 'false');
    this.fab.setAttribute('aria-label', 'Open settings and accessibility options');
  },

  togglePanel() {
    if (!this.panel) return;
    if (this.panel.hidden) this.openPanel();
    else this.closePanel();
  },

  initPanel() {
    this.root = document.getElementById('settings');
    this.panel = document.getElementById('settingsPanel');
    this.fab = document.getElementById('settingsFab');
    if (!this.root || !this.panel || !this.fab) return;

    this.fab.addEventListener('click', () => this.togglePanel());

    const closeBtn = document.getElementById('settingsClose');
    if (closeBtn) closeBtn.addEventListener('click', () => this.closePanel());

    const resetBtn = document.getElementById('settingsReset');
    if (resetBtn) resetBtn.addEventListener('click', () => this.resetAll());

    this.panel.addEventListener('change', event => {
      const input = event.target;

      if (input.type === 'radio' && input.name === 'theme') return this.set('theme', input.value);
      if (input.type === 'radio' && input.name === 'textSize') return this.set('textSize', input.value);

      const key = this.switches[input.id];
      if (key) return this.set(key, input.checked);
    });

    // Click anywhere outside the widget closes the panel
    document.addEventListener('click', event => {
      if (this.panel.hidden) return;
      if (!this.root.contains(event.target)) this.closePanel();
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !this.panel.hidden) {
        this.closePanel();
        this.fab.focus();
      }
    });

    // Follow the OS theme while "System" is selected
    if (window.matchMedia) {
      const query = window.matchMedia('(prefers-color-scheme: dark)');
      const onChange = () => {
        if (this.state.theme === 'system') this.apply();
      };
      if (query.addEventListener) query.addEventListener('change', onChange);
      else if (query.addListener) query.addListener(onChange);
    }
  },

  init() {
    this.load();
    this.apply();
    this.syncUI();
    this.initPanel();
  },
};

document.addEventListener('DOMContentLoaded', () => Settings.init());
