/**
 * Persistent preference manager built on JustUxCompat.storage.
 * Works across content scripts, popup UI, background service worker, and Node unit tests.
 */
(function initStorage(globalScope) {
  'use strict';

  const STORAGE_KEY = 'justUxSettings';
  const PORTAL_DATA_KEY = 'justUxPortalData';

  const DEFAULT_PORTAL_DATA = Object.freeze({
    pinnedPages: [], // Array of { key, href, label }
    recentPages: [], // Array of { key, href, label, ts }
    absences: {}, // { [courseKey]: { count, credits, updatedAt } }
    dismissedNotices: {} // { [noticeKey]: { minimized, untilTs } }
  });

  const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    theme: 'light', // 'light' | 'dark' | 'system'
    popupLang: 'auto', // 'auto' | 'en' | 'ar'
    showQuickServices: true,
    sidebarSearch: true,
    enhancedTables: true
  });

  const VALID_THEMES = new Set(['light', 'dark', 'system']);
  const VALID_LANGS = new Set(['auto', 'en', 'ar']);

  /**
   * Sanitizes partial or stored preferences against known schema & defaults.
   * @param {object} raw
   * @returns {object}
   */
  function normalizeSettings(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    return {
      enabled: typeof source.enabled === 'boolean' ? source.enabled : DEFAULT_SETTINGS.enabled,
      theme: VALID_THEMES.has(source.theme) ? source.theme : DEFAULT_SETTINGS.theme,
      popupLang: VALID_LANGS.has(source.popupLang) ? source.popupLang : DEFAULT_SETTINGS.popupLang,
      showQuickServices:
        typeof source.showQuickServices === 'boolean'
          ? source.showQuickServices
          : DEFAULT_SETTINGS.showQuickServices,
      sidebarSearch:
        typeof source.sidebarSearch === 'boolean'
          ? source.sidebarSearch
          : DEFAULT_SETTINGS.sidebarSearch,
      enhancedTables:
        typeof source.enhancedTables === 'boolean'
          ? source.enhancedTables
          : DEFAULT_SETTINGS.enhancedTables
    };
  }

  function getCompat() {
    return globalScope.JustUxCompat || null;
  }

  async function loadSettings() {
    const compat = getCompat();
    if (!compat) return { ...DEFAULT_SETTINGS };
    try {
      const result = await compat.storage.get({ [STORAGE_KEY]: DEFAULT_SETTINGS });
      return normalizeSettings(result && result[STORAGE_KEY]);
    } catch (_err) {
      return { ...DEFAULT_SETTINGS };
    }
  }

  async function saveSettings(partial) {
    const current = await loadSettings();
    const next = normalizeSettings({ ...current, ...(partial || {}) });
    const compat = getCompat();
    if (compat) {
      await compat.storage.set({ [STORAGE_KEY]: next });
    }
    return next;
  }

  async function ensureDefaults() {
    const compat = getCompat();
    if (!compat) return { ...DEFAULT_SETTINGS };
    try {
      const existing = await compat.storage.get(STORAGE_KEY);
      if (!existing || !existing[STORAGE_KEY]) {
        await compat.storage.set({ [STORAGE_KEY]: { ...DEFAULT_SETTINGS } });
        return { ...DEFAULT_SETTINGS };
      }
      const normalized = normalizeSettings(existing[STORAGE_KEY]);
      await compat.storage.set({ [STORAGE_KEY]: normalized });
      return normalized;
    } catch (_err) {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function subscribeSettings(callback) {
    const compat = getCompat();
    if (!compat) return () => {};
    return compat.storage.onChanged((changes) => {
      if (changes && changes[STORAGE_KEY] && changes[STORAGE_KEY].newValue) {
        callback(normalizeSettings(changes[STORAGE_KEY].newValue));
      }
    });
  }

  /**
   * Sanitizes user workspace state (pins, recents, absences, notice preferences).
   * @param {object} raw
   * @returns {object}
   */
  function normalizePortalData(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};

    const pinnedPages = Array.isArray(source.pinnedPages)
      ? source.pinnedPages
          .filter((item) => item && typeof item.key === 'string' && item.key.trim())
          .slice(0, 8)
          .map((item) => ({
            key: item.key.trim(),
            href: typeof item.href === 'string' ? item.href : '',
            label: typeof item.label === 'string' ? item.label : item.key
          }))
      : [];

    const recentPages = Array.isArray(source.recentPages)
      ? source.recentPages
          .filter((item) => item && typeof item.key === 'string' && item.key.trim())
          .slice(0, 6)
          .map((item) => ({
            key: item.key.trim(),
            href: typeof item.href === 'string' ? item.href : '',
            label: typeof item.label === 'string' ? item.label : item.key,
            ts: Number.isFinite(item.ts) ? item.ts : 0
          }))
      : [];

    const absences = {};
    if (source.absences && typeof source.absences === 'object') {
      for (const [k, v] of Object.entries(source.absences)) {
        if (!v || typeof v !== 'object') continue;
        const count = Number.isFinite(v.count) ? Math.max(0, Math.min(50, Math.round(v.count))) : 0;
        const credits = Number.isFinite(v.credits) ? Math.max(0, Math.min(12, v.credits)) : 3;
        absences[k] = {
          count,
          credits,
          updatedAt: Number.isFinite(v.updatedAt) ? v.updatedAt : 0
        };
      }
    }

    const dismissedNotices = {};
    if (source.dismissedNotices && typeof source.dismissedNotices === 'object') {
      for (const [k, v] of Object.entries(source.dismissedNotices)) {
        if (!v || typeof v !== 'object') continue;
        dismissedNotices[k] = {
          minimized: Boolean(v.minimized),
          untilTs: Number.isFinite(v.untilTs) ? v.untilTs : 0
        };
      }
    }

    return { pinnedPages, recentPages, absences, dismissedNotices };
  }

  function getLocalArea(compat) {
    return (compat && (compat.localStorage || compat.storage)) || null;
  }

  async function loadPortalData() {
    const compat = getCompat();
    const area = getLocalArea(compat);
    if (!area) {
      return normalizePortalData(DEFAULT_PORTAL_DATA);
    }
    try {
      const result = await area.get({ [PORTAL_DATA_KEY]: DEFAULT_PORTAL_DATA });
      return normalizePortalData(result && result[PORTAL_DATA_KEY]);
    } catch (_err) {
      return normalizePortalData(DEFAULT_PORTAL_DATA);
    }
  }

  async function savePortalData(updater) {
    const compat = getCompat();
    const area = getLocalArea(compat);
    const current = await loadPortalData();
    const rawNext = typeof updater === 'function' ? updater(current) : { ...current, ...(updater || {}) };
    const next = normalizePortalData(rawNext);
    if (area) {
      await area.set({ [PORTAL_DATA_KEY]: next });
    }
    return next;
  }

  const JustUxStorage = {
    STORAGE_KEY,
    PORTAL_DATA_KEY,
    DEFAULT_SETTINGS,
    DEFAULT_PORTAL_DATA,
    normalizeSettings,
    normalizePortalData,
    loadSettings,
    saveSettings,
    ensureDefaults,
    subscribeSettings,
    loadPortalData,
    savePortalData
  };

  globalScope.JustUxStorage = JustUxStorage;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = JustUxStorage;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
