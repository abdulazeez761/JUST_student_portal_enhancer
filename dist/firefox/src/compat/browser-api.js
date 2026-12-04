/**
 * Cross-browser WebExtension API compatibility layer.
 * Abstracts differences between `browser.*` (Promise-based, Firefox/Safari)
 * and `chrome.*` (callback or Promise-based, Chrome/Edge/Brave/Opera).
 */
(function initCompat(globalScope) {
  'use strict';

  /**
   * Resolves the underlying WebExtension API namespace.
   * @returns {object|null}
   */
  function getRawApi() {
    if (typeof globalScope.browser !== 'undefined' && globalScope.browser.runtime) {
      return globalScope.browser;
    }
    if (typeof globalScope.chrome !== 'undefined' && globalScope.chrome.runtime) {
      return globalScope.chrome;
    }
    return null;
  }

  /**
   * Invokes a WebExtension API method and normalizes its return value to a Promise.
   * Handles both Promise-returning (`browser.*` / MV3 `chrome.*`) and callback-style APIs.
   * @param {object} target
   * @param {string} method
   * @param {...any} args
   * @returns {Promise<any>}
   */
  function callAsync(target, method, ...args) {
    const raw = getRawApi();
    if (!target || typeof target[method] !== 'function') {
      return Promise.reject(new Error(`WebExtension API method unavailable: ${method}`));
    }

    return new Promise((resolve, reject) => {
      let settled = false;
      const done = (value, err) => {
        if (settled) return;
        settled = true;
        if (err) {
          reject(err);
        } else {
          resolve(value);
        }
      };

      try {
        const result = target[method](...args, (callbackResult) => {
          const lastError = raw && raw.runtime && raw.runtime.lastError;
          if (lastError) {
            done(undefined, new Error(lastError.message || String(lastError)));
          } else {
            done(callbackResult);
          }
        });

        if (result && typeof result.then === 'function') {
          result.then(
            (res) => done(res),
            (err) => done(undefined, err)
          );
        }
      } catch (err) {
        // Fallback if the browser rejects extra callback argument on Promise-only APIs
        try {
          const promiseResult = target[method](...args);
          if (promiseResult && typeof promiseResult.then === 'function') {
            promiseResult.then(
              (res) => done(res),
              (innerErr) => done(undefined, innerErr)
            );
            return;
          }
          done(promiseResult);
        } catch (fallbackErr) {
          done(undefined, fallbackErr);
        }
      }
    });
  }

  /**
   * Returns `storage.sync` when available, falling back to `storage.local`.
   * @returns {object|null}
   */
  function getStorageArea() {
    const raw = getRawApi();
    if (!raw || !raw.storage) return null;
    return raw.storage.sync || raw.storage.local || null;
  }

  function getLocalStorageArea() {
    const raw = getRawApi();
    if (!raw || !raw.storage) return null;
    return raw.storage.local || raw.storage.sync || null;
  }

  const JustUxCompat = {
    getRawApi,
    getEngineName() {
      const raw = getRawApi();
      if (!raw) return 'unknown';
      if (typeof globalScope.browser !== 'undefined' && raw === globalScope.browser) {
        return 'firefox-or-gecko';
      }
      return 'chromium';
    },

    storage: {
      async get(keys) {
        const area = getStorageArea();
        if (!area) return {};
        return callAsync(area, 'get', keys);
      },
      async set(items) {
        const area = getStorageArea();
        if (!area) return;
        return callAsync(area, 'set', items);
      },
      onChanged(listener) {
        const raw = getRawApi();
        if (!raw || !raw.storage || !raw.storage.onChanged) return () => {};
        raw.storage.onChanged.addListener(listener);
        return () => raw.storage.onChanged.removeListener(listener);
      }
    },

    localStorage: {
      async get(keys) {
        const area = getLocalStorageArea();
        if (!area) return {};
        return callAsync(area, 'get', keys);
      },
      async set(items) {
        const area = getLocalStorageArea();
        if (!area) return;
        return callAsync(area, 'set', items);
      }
    },

    tabs: {
      async query(queryInfo) {
        const raw = getRawApi();
        if (!raw || !raw.tabs) return [];
        return callAsync(raw.tabs, 'query', queryInfo);
      },
      async create(createProperties) {
        const raw = getRawApi();
        if (!raw || !raw.tabs) return null;
        return callAsync(raw.tabs, 'create', createProperties);
      },
      async sendMessage(tabId, message) {
        const raw = getRawApi();
        if (!raw || !raw.tabs) return null;
        return callAsync(raw.tabs, 'sendMessage', tabId, message);
      }
    },

    runtime: {
      getManifest() {
        const raw = getRawApi();
        return raw && raw.runtime && typeof raw.runtime.getManifest === 'function'
          ? raw.runtime.getManifest()
          : {};
      },
      getURL(relPath) {
        const raw = getRawApi();
        return raw && raw.runtime && typeof raw.runtime.getURL === 'function'
          ? raw.runtime.getURL(relPath)
          : relPath;
      },
      onInstalled(listener) {
        const raw = getRawApi();
        if (!raw || !raw.runtime || !raw.runtime.onInstalled) return;
        raw.runtime.onInstalled.addListener(listener);
      },
      onMessage(listener) {
        const raw = getRawApi();
        if (!raw || !raw.runtime || !raw.runtime.onMessage) return;
        raw.runtime.onMessage.addListener(listener);
      },
      sendMessage(message) {
        const raw = getRawApi();
        if (!raw || !raw.runtime) return Promise.resolve(null);
        return callAsync(raw.runtime, 'sendMessage', message);
      }
    }
  };

  globalScope.JustUxCompat = JustUxCompat;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = JustUxCompat;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
