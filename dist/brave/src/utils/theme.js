/**
 * Theme resolution and root document class management.
 * Scopes all enhancements under `html.just-ux-enabled` so disabling restores
 * the original JUST portal appearance immediately.
 */
(function initTheme(globalScope) {
  'use strict';

  const THEME_CLASSES = ['just-ux-theme-light', 'just-ux-theme-dark'];

  /**
   * Resolves `'system'` into `'light'` or `'dark'` using prefers-color-scheme.
   * @param {'light'|'dark'|'system'} themePreference
   * @returns {'light'|'dark'}
   */
  function resolveTheme(themePreference) {
    if (themePreference === 'dark') return 'dark';
    if (themePreference === 'light') return 'light';
    if (
      typeof globalScope.matchMedia === 'function' &&
      globalScope.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
    return 'light';
  }

  /**
   * Applies or clears root `<html>` classes for enhancement state, theme, and direction.
   * @param {HTMLElement} rootEl
   * @param {{ enabled: boolean, theme: string, enhancedTables?: boolean }} settings
   * @param {'rtl'|'ltr'} direction
   */
  function applyRootClasses(rootEl, settings, direction) {
    if (!rootEl || !rootEl.classList) return;

    rootEl.classList.remove(...THEME_CLASSES, 'just-ux-rtl', 'just-ux-ltr', 'just-ux-tables-off');

    if (!settings || !settings.enabled) {
      rootEl.classList.remove('just-ux-enabled');
      rootEl.removeAttribute('data-just-ux-theme');
      return;
    }

    const resolved = resolveTheme(settings.theme);
    rootEl.classList.add('just-ux-enabled');
    rootEl.classList.add(resolved === 'dark' ? 'just-ux-theme-dark' : 'just-ux-theme-light');
    rootEl.classList.add(direction === 'ltr' ? 'just-ux-ltr' : 'just-ux-rtl');
    rootEl.setAttribute('data-just-ux-theme', resolved);

    if (settings.enhancedTables === false) {
      rootEl.classList.add('just-ux-tables-off');
    }
  }

  const JustUxTheme = {
    resolveTheme,
    applyRootClasses
  };

  globalScope.JustUxTheme = JustUxTheme;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = JustUxTheme;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
