/**
 * Content Script Orchestrator.
 * Applies root theme classes early, initializes DOM enhancements when ready,
 * and reacts dynamically to popup toggles or OS color-scheme changes.
 */
(function initContentScript(globalScope) {
  'use strict';

  const compat = globalScope.JustUxCompat;
  const storage = globalScope.JustUxStorage;
  const theme = globalScope.JustUxTheme;
  const detector = globalScope.JustUxDetector;
  const enhancer = globalScope.JustUxEnhancer;

  if (!compat || !storage || !theme || !detector || !enhancer) return;

  let currentSettings = { ...storage.DEFAULT_SETTINGS };

  function syncUI(settings) {
    currentSettings = storage.normalizeSettings(settings);
    if (!document.body) return;

    const direction = detector.detectDirection(document);
    const info = detector.inspectPortal(document);
    if (info.pageType === 'unknown') {
      theme.applyRootClasses(document.documentElement, { enabled: false }, direction);
      enhancer.destroyEnhancements(document);
      return;
    }

    theme.applyRootClasses(document.documentElement, currentSettings, direction);

    if (currentSettings.enabled) {
      enhancer.applyEnhancements(document, currentSettings);
    } else {
      enhancer.destroyEnhancements(document);
    }
  }

  async function init() {
    const settings = await storage.loadSettings();
    currentSettings = settings;

    const runDomPhase = () => syncUI(currentSettings);

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', runDomPhase, { once: true });
    } else {
      runDomPhase();
    }

    storage.subscribeSettings((updated) => {
      syncUI(updated);
    });

    compat.runtime.onMessage((message) => {
      if (message && message.type === 'JUST_UX_SETTINGS_UPDATED' && message.settings) {
        syncUI(message.settings);
      }
    });

    if (typeof globalScope.matchMedia === 'function') {
      const mq = globalScope.matchMedia('(prefers-color-scheme: dark)');
      const onSchemeChange = () => {
        if (currentSettings.enabled && currentSettings.theme === 'system') {
          syncUI(currentSettings);
        }
      };
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', onSchemeChange);
      }
    }
  }

  init();
})(typeof globalThis !== 'undefined' ? globalThis : this);
