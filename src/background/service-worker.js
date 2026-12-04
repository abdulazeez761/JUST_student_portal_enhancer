/**
 * Background Service Worker / Script.
 * Initializes default settings on install and handles settings requests cleanly
 * across Chromium MV3 service workers and Firefox MV3 background scripts.
 */
(function initBackground(globalScope) {
  'use strict';

  if (typeof globalScope.JustUxCompat === 'undefined' && typeof importScripts === 'function') {
    importScripts('../compat/browser-api.js', '../utils/storage.js');
  }

  const compat = globalScope.JustUxCompat;
  const storage = globalScope.JustUxStorage;

  if (!compat || !storage) return;

  compat.runtime.onInstalled(() => {
    storage.ensureDefaults().catch(() => {});
  });

  compat.runtime.onMessage((message, _sender, sendResponse) => {
    if (!message || typeof message !== 'object') return false;

    if (message.type === 'JUST_UX_GET_SETTINGS') {
      storage
        .loadSettings()
        .then((settings) => sendResponse({ ok: true, settings }))
        .catch(() => sendResponse({ ok: false, settings: storage.DEFAULT_SETTINGS }));
      return true;
    }

    return false;
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
