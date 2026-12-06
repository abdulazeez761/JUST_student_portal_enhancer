/**
 * Safe, read-only sequential data fetcher, allowlist guard, /TSPD/ circuit breaker,
 * and per-source TTL cache for the JUST portal home dashboard.
 *
 * PRIVACY & SAFETY:
 * - Hard-coded allowlist of 12 portal paths ONLY.
 * - Throws immediately on any non-GET method or non-allowlisted URL.
 * - Stops all fetching for 15 minutes if F5 /TSPD/ bot challenge or login redirect is seen.
 * - Stores parsed summaries locally (chrome.storage.local / fallback); zero external requests.
 */
(function initPortalData(globalScope) {
  'use strict';

  const DASHBOARD_CACHE_KEY = 'justUxDashboardCache';
  const PORTAL_ORIGIN = 'https://services.just.edu.jo';
  const STUDENT_BASE_PATH = '/stuservices/Student/';
  const TSPD_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes
  const MIN_STEP_DELAY_MS = 650;
  const INITIAL_WARM_DELAY_MS = 900;
  const JITTER_DELAY_MS = 280;
  const CURRENT_CACHE_VERSION = 3;

  /**
   * Explicit hard-coded allowlist of read-only GET targets.
   */
  const ALLOWED_PORTAL_PATHS = Object.freeze([
    'SemResult/CurrentSemesterResult.aspx',
    'Reg/marks.aspx',
    'Reg/AcademicPlan.aspx',
    'Reg/TracePlan.aspx',
    'Reg/lastregisterdcourses.aspx',
    'Finance/CreditDeposit.aspx',
    'Finance/FeesPostponeStatus.aspx',
    'OnlineExams/OnlineExamSchedule.aspx',
    'Schedules/finalExam.aspx',
    'Reg/Exceptions/Withdrawal.aspx',
    'Incomplete/IncompleteExamForm.aspx',
    'Info/GuidanceMsg.aspx'
  ]);

  const ALLOWED_PATH_MAP = new Map(
    ALLOWED_PORTAL_PATHS.map((p) => [p.toLowerCase(), p])
  );

  const SOURCE_CONFIG = Object.freeze({
    lastRegistered: { path: 'Reg/lastregisterdcourses.aspx', ttlMs: 6 * 60 * 60 * 1000, priority: 1 },
    financeCredit: { path: 'Finance/CreditDeposit.aspx', ttlMs: 15 * 60 * 1000, priority: 2 },
    financePostpone: { path: 'Finance/FeesPostponeStatus.aspx', ttlMs: 15 * 60 * 1000, priority: 3 },
    gpa: { path: 'SemResult/CurrentSemesterResult.aspx', ttlMs: 60 * 60 * 1000, priority: 4 },
    marks: { path: 'Reg/marks.aspx', ttlMs: 6 * 60 * 60 * 1000, priority: 5 },
    withdrawal: { path: 'Reg/Exceptions/Withdrawal.aspx', ttlMs: 30 * 60 * 1000, priority: 6 },
    incomplete: { path: 'Incomplete/IncompleteExamForm.aspx', ttlMs: 30 * 60 * 1000, priority: 7 },
    onlineExams: { path: 'OnlineExams/OnlineExamSchedule.aspx', ttlMs: 6 * 60 * 60 * 1000, priority: 8 },
    finalExams: { path: 'Schedules/finalExam.aspx', ttlMs: 6 * 60 * 60 * 1000, priority: 9 },
    academicPlan: { path: 'Reg/AcademicPlan.aspx', ttlMs: 7 * 24 * 60 * 60 * 1000, priority: 10 },
    tracePlan: { path: 'Reg/TracePlan.aspx', ttlMs: 6 * 60 * 60 * 1000, priority: 11 },
    messages: { path: 'Info/GuidanceMsg.aspx', ttlMs: 15 * 60 * 1000, priority: 12 }
  });

  /**
   * Validates and resolves a portal relative path or URL against the hard-coded allowlist.
   * Rejects any query strings, external origins, logout URLs, payment URLs, or unlisted paths.
   * @param {string} targetPath
   * @param {Location|{ origin?: string, pathname?: string }} [loc]
   * @returns {string} Canonical absolute HTTPS URL
   */
  function resolveAllowlistedUrl(targetPath, loc) {
    if (typeof targetPath !== 'string' || !targetPath.trim()) {
      throw new Error('[JUST-UX] Rejected empty request path');
    }

    const trimmed = targetPath.trim();
    if (/logout|epayportal|sturegistration|[?#]/i.test(trimmed)) {
      throw new Error(`[JUST-UX] Blocked forbidden URL pattern: ${trimmed}`);
    }

    const origin = (loc && loc.origin && loc.origin !== 'null') ? loc.origin : PORTAL_ORIGIN;
    if (origin.toLowerCase() !== PORTAL_ORIGIN) {
      throw new Error(`[JUST-UX] Blocked non-JUST origin: ${origin}`);
    }

    let parsed;
    try {
      const base = `${origin}${STUDENT_BASE_PATH}`;
      parsed = new URL(trimmed, base);
    } catch (_err) {
      throw new Error(`[JUST-UX] Invalid URL: ${trimmed}`);
    }

    if (parsed.origin.toLowerCase() !== PORTAL_ORIGIN || parsed.search || parsed.hash) {
      throw new Error(`[JUST-UX] Blocked URL with query/hash/foreign origin: ${parsed.href}`);
    }

    const pathLower = parsed.pathname.toLowerCase();
    const prefix = '/stuservices/student/';
    const idx = pathLower.indexOf(prefix);
    if (idx !== 0) {
      throw new Error(`[JUST-UX] Blocked URL outside student portal path: ${parsed.pathname}`);
    }

    const relLower = pathLower.slice(prefix.length);
    const canonicalRel = ALLOWED_PATH_MAP.get(relLower);
    if (!canonicalRel) {
      throw new Error(`[JUST-UX] Blocked non-allowlisted path: ${relLower}`);
    }

    return `${PORTAL_ORIGIN}${STUDENT_BASE_PATH}${canonicalRel}`;
  }

  /**
   * Executes a strictly read-only GET request to an allowlisted JUST portal URL.
   * Throws immediately on any HTTP method other than GET or any non-allowlisted target.
   */
  async function safeFetchAllowlisted(targetPath, options = {}) {
    if (options && options.method !== undefined && String(options.method).toUpperCase() !== 'GET') {
      throw new Error(`[JUST-UX] Non-GET HTTP method rejected: ${options.method}`);
    }

    const fetchImpl = options.fetchImpl || globalScope.fetch;
    if (typeof fetchImpl !== 'function') {
      throw new Error('[JUST-UX] Fetch API unavailable');
    }

    const safeUrl = resolveAllowlistedUrl(targetPath, options.location || globalScope.location);
    const response = await fetchImpl(safeUrl, {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'follow'
    });

    const htmlText = await response.text();
    const responseUrl = response.url || safeUrl;
    const parsers = globalScope.JustUxPortalParsers;
    const validation = parsers
      ? parsers.validatePortalHtml(htmlText, responseUrl)
      : { ok: Boolean(htmlText), reason: htmlText ? 'ok' : 'invalid' };

    return {
      ok: response.ok && validation.ok,
      httpStatus: response.status,
      reason: response.ok ? validation.reason : (validation.reason !== 'ok' ? validation.reason : 'http_error'),
      url: responseUrl,
      htmlText
    };
  }

  function getStorageBackend() {
    const compat = globalScope.JustUxCompat;
    const hasExtensionApi = Boolean(compat && (!compat.getRawApi || compat.getRawApi()));
    if (hasExtensionApi && compat.localStorage) {
      return {
        async get(key, fallback) {
          const res = await compat.localStorage.get({ [key]: fallback });
          return (res && res[key]) || fallback;
        },
        async set(key, value) {
          await compat.localStorage.set({ [key]: value });
        }
      };
    }
    return {
      async get(key, fallback) {
        try {
          if (globalScope.localStorage) {
            const raw = globalScope.localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
          }
        } catch (_err) {
          // ignore
        }
        return fallback;
      },
      async set(key, value) {
        try {
          if (globalScope.localStorage) {
            globalScope.localStorage.setItem(key, JSON.stringify(value));
          }
        } catch (_err) {
          // ignore
        }
      }
    };
  }

  function defaultCacheRecord() {
    return {
      cacheVersion: CURRENT_CACHE_VERSION,
      scopeId: '',
      tspdBlockedUntil: 0,
      lastBlockReason: '',
      seenMessagesHash: '',
      sources: {}
    };
  }

  function normalizeCacheRecord(raw, expectedScopeId = '') {
    const src = raw && typeof raw === 'object' ? raw : {};
    const isUpgradingFromV1 = src.cacheVersion !== CURRENT_CACHE_VERSION;
    if (expectedScopeId && src.scopeId && src.scopeId !== expectedScopeId) {
      return {
        ...defaultCacheRecord(),
        scopeId: expectedScopeId,
        tspdBlockedUntil: !isUpgradingFromV1 && Number.isFinite(src.tspdBlockedUntil) ? src.tspdBlockedUntil : 0,
        lastBlockReason: !isUpgradingFromV1 && typeof src.lastBlockReason === 'string' ? src.lastBlockReason : ''
      };
    }
    const sources = {};
    if (src.sources && typeof src.sources === 'object') {
      for (const [k, entry] of Object.entries(src.sources)) {
        if (!SOURCE_CONFIG[k] || !entry || typeof entry !== 'object') continue;
        // Drop pre-v3 lastRegistered & incomplete cache so fixed day tokens ("حد"/"ثل") and empty-row check re-sync
        if (isUpgradingFromV1 && (k === 'lastRegistered' || k === 'incomplete')) continue;
        sources[k] = {
          fetchedAt: Number.isFinite(entry.fetchedAt) ? entry.fetchedAt : 0,
          data: entry.data ?? null
        };
      }
    }
    return {
      cacheVersion: CURRENT_CACHE_VERSION,
      scopeId: typeof src.scopeId === 'string' ? src.scopeId : expectedScopeId,
      tspdBlockedUntil: !isUpgradingFromV1 && Number.isFinite(src.tspdBlockedUntil) ? src.tspdBlockedUntil : 0,
      lastBlockReason: !isUpgradingFromV1 && typeof src.lastBlockReason === 'string' ? src.lastBlockReason : '',
      seenMessagesHash: typeof src.seenMessagesHash === 'string' ? src.seenMessagesHash : '',
      sources
    };
  }

  async function loadDashboardCache(scopeId = '') {
    const backend = getStorageBackend();
    const raw = await backend.get(DASHBOARD_CACHE_KEY, null);
    return normalizeCacheRecord(raw, scopeId);
  }

  async function saveDashboardCache(record) {
    const backend = getStorageBackend();
    await backend.set(DASHBOARD_CACHE_KEY, record);
  }

  async function clearSavedDashboardData(scopeId = '') {
    const current = await loadDashboardCache(scopeId);
    const cleared = {
      cacheVersion: CURRENT_CACHE_VERSION,
      scopeId: scopeId || current.scopeId || '',
      // Preserve active bot-defense cooldown so clearing cache never triggers burst retries
      tspdBlockedUntil: current.tspdBlockedUntil > Date.now() ? current.tspdBlockedUntil : 0,
      lastBlockReason: current.tspdBlockedUntil > Date.now() ? current.lastBlockReason : '',
      seenMessagesHash: '',
      sources: {}
    };
    await saveDashboardCache(cleared);
    return cleared;
  }

  function computeScopeId(doc) {
    const stuEl = doc && doc.getElementById ? doc.getElementById('ctl00_lblStuNo') : null;
    const P = globalScope.JustUxPortalParsers;
    const raw = stuEl ? stuEl.textContent : '';
    if (P && typeof P.hashString === 'function') {
      return P.hashString(P.cleanText(raw) || 'student');
    }
    return 'student';
  }

  /**
   * Passively parses and caches a natively navigated allowlisted subpage DOM
   * without making any background HTTP requests (works seamlessly even behind /TSPD/).
   */
  async function ingestSubpageDocument(doc, explicitScopeId = '') {
    if (!doc || !doc.location || !doc.location.pathname) return null;
    const pathClean = doc.location.pathname.toLowerCase().replace(/_en\.aspx$/, '.aspx');
    const prefix = '/stuservices/student/';
    const idx = pathClean.indexOf(prefix);
    if (idx === -1) return null;
    const relPath = pathClean.slice(idx + prefix.length);

    const matchedEntry = Object.entries(SOURCE_CONFIG).find(
      ([, cfg]) => cfg.path.toLowerCase() === relPath
    );
    if (!matchedEntry) return null;

    const [sourceKey] = matchedEntry;
    const parsed = parseSourcePayload(sourceKey, doc);
    if (!parsed || parsed.ok === false) return null;

    const scopeId = explicitScopeId || computeScopeId(doc);
    const cache = await loadDashboardCache(scopeId);
    cache.cacheVersion = CURRENT_CACHE_VERSION;
    if (scopeId) cache.scopeId = scopeId;
    cache.sources[sourceKey] = {
      fetchedAt: Date.now(),
      data: parsed
    };
    await saveDashboardCache(cache);
    return { sourceKey, parsed };
  }

  async function markMessagesSeen(scopeId, combinedHash) {
    if (!combinedHash) return;
    const current = await loadDashboardCache(scopeId);
    current.seenMessagesHash = combinedHash;
    await saveDashboardCache(current);
  }

  function parseSourcePayload(sourceKey, htmlText) {
    const P = globalScope.JustUxPortalParsers;
    if (!P) return null;

    switch (sourceKey) {
      case 'lastRegistered':
        return P.parseLastRegisteredCourses(htmlText);
      case 'financeCredit':
        return P.parseFinanceStatus(htmlText, null);
      case 'financePostpone':
        return P.parseFinanceStatus(null, htmlText);
      case 'gpa':
        return P.parseCurrentSemesterGpa(htmlText);
      case 'marks':
        return P.parseMarksHistory(htmlText);
      case 'withdrawal': {
        const res = P.parseRequestsStatus({ withdrawalDoc: htmlText });
        return { ok: res.ok, items: res.items };
      }
      case 'incomplete': {
        const res = P.parseRequestsStatus({ incompleteDoc: htmlText });
        return { ok: res.ok, items: res.items };
      }
      case 'onlineExams':
        return P.parseExams(htmlText, null);
      case 'finalExams':
        return P.parseExams(null, htmlText);
      case 'academicPlan':
        return P.parseAcademicPlanSummary(htmlText);
      case 'tracePlan':
        return P.parseTracePlan(htmlText);
      case 'messages':
        return P.parseGuidanceMessages(htmlText);
      default:
        return null;
    }
  }

  function delayMs(ms) {
    return new Promise((resolve) => globalScope.setTimeout(resolve, ms));
  }

  let activeRefreshPromise = null;

  /**
   * Builds unified read-only dashboard view model from cached source records.
   */
  function buildDashboardSnapshot(cacheRecord) {
    const s = (cacheRecord && cacheRecord.sources) || {};
    const getVal = (key) => (s[key] && s[key].data ? s[key].data : null);

    let lastUpdatedAt = 0;
    for (const entry of Object.values(s)) {
      if (entry && entry.fetchedAt > lastUpdatedAt) {
        lastUpdatedAt = entry.fetchedAt;
      }
    }

    const lastReg = getVal('lastRegistered');
    const finCredit = getVal('financeCredit');
    const finPost = getVal('financePostpone');
    const gpa = getVal('gpa');
    const marks = getVal('marks');
    const withdrawal = getVal('withdrawal');
    const incomplete = getVal('incomplete');
    const onlineExams = getVal('onlineExams');
    const finalExams = getVal('finalExams');
    const academicPlan = getVal('academicPlan');
    const tracePlan = getVal('tracePlan');
    const messages = getVal('messages');

    const finance = finCredit || finPost
      ? {
          ok: Boolean((finCredit && finCredit.ok) || (finPost && finPost.ok)),
          balance: finCredit ? finCredit.balance : null,
          dues: finCredit ? finCredit.dues : null,
          currency: finCredit ? finCredit.currency : '',
          hasDues: Boolean(finCredit && finCredit.hasDues),
          postponeText: finPost ? finPost.postponeText : '',
          hasDeferment: Boolean(finPost && finPost.hasDeferment)
        }
      : null;

    const exams = onlineExams || finalExams
      ? {
          ok: Boolean((onlineExams && onlineExams.ok) || (finalExams && finalExams.ok)),
          list: [
            ...((onlineExams && onlineExams.exams) || []),
            ...((finalExams && finalExams.exams) || [])
          ]
        }
      : null;

    const requestItems = [
      ...((withdrawal && withdrawal.items) || []),
      ...((incomplete && incomplete.items) || []),
      ...((lastReg && Array.isArray(lastReg.withdrawalForms) ? lastReg.withdrawalForms.map((f) => ({
        typeAr: 'طلب سحب مساق',
        typeEn: 'Course Drop Request',
        title: f.title,
        status: f.status,
        tier: 'pending',
        href: f.href
      })) : []))
    ];
    if (finance && finance.hasDeferment) {
      requestItems.push({
        typeAr: 'تأجيل دفع الرسوم',
        typeEn: 'Fee Deferment',
        title: finance.postponeText,
        status: finance.postponeText,
        tier: 'approved',
        href: 'Finance/FeesPostponeStatus.aspx'
      });
    }

    const requests = (withdrawal || incomplete || lastReg || finPost)
      ? {
          ok: Boolean((withdrawal && withdrawal.ok) || (incomplete && incomplete.ok) || (lastReg && lastReg.ok) || (finPost && finPost.postponeText)),
          items: requestItems
        }
      : null;

    const hasNewMessages = Boolean(
      messages &&
        messages.ok &&
        messages.totalCount > 0 &&
        messages.combinedHash &&
        messages.combinedHash !== cacheRecord.seenMessagesHash
    );

    const isCooldownActive = Boolean(cacheRecord.tspdBlockedUntil && cacheRecord.tspdBlockedUntil > Date.now());

    return {
      lastUpdatedAt,
      blocked: isCooldownActive,
      blockedUntil: cacheRecord.tspdBlockedUntil || 0,
      blockReason: isCooldownActive ? (cacheRecord.lastBlockReason || 'tspd') : '',
      lastReg,
      finance,
      gpa,
      marks,
      requests,
      exams,
      academicPlan,
      tracePlan,
      messages: messages ? { ...messages, hasNewSinceVisit: hasNewMessages } : null,
      sourceTimestamps: Object.fromEntries(
        Object.entries(s).map(([k, v]) => [k, v.fetchedAt || 0])
      )
    };
  }

  /**
   * Sequentially refreshes stale (or forced) portal sources while respecting /TSPD/ cooldowns.
   */
  async function syncDashboardData({
    scopeId = '',
    force = false,
    location = globalScope.location,
    fetchImpl = globalScope.fetch,
    stepDelayMs = MIN_STEP_DELAY_MS,
    initialDelayMs,
    onProgress
  } = {}) {
    if (activeRefreshPromise) return activeRefreshPromise;

    const run = async () => {
      const cache = await loadDashboardCache(scopeId);
      cache.cacheVersion = CURRENT_CACHE_VERSION;
      if (scopeId) cache.scopeId = scopeId;
      const now = Date.now();

      if (typeof onProgress === 'function') {
        onProgress(buildDashboardSnapshot(cache), { fetching: false, currentSource: null });
      }

      if (cache.tspdBlockedUntil > now) {
        return buildDashboardSnapshot(cache);
      }

      const orderedKeys = Object.entries(SOURCE_CONFIG)
        .sort((a, b) => a[1].priority - b[1].priority)
        .map(([k]) => k);

      const staleKeys = orderedKeys.filter((k) => {
        const entry = cache.sources[k];
        if (!entry || !entry.fetchedAt) return true;
        if (force) {
          // Even on manual refresh, avoid re-fetching 7-day 380KB AcademicPlan unless > 1 hour old
          const minForceAge = k === 'academicPlan' ? 60 * 60 * 1000 : 15 * 1000;
          return now - entry.fetchedAt > minForceAge;
        }
        return now - entry.fetchedAt > SOURCE_CONFIG[k].ttlMs;
      });

      const warmDelay =
        typeof initialDelayMs === 'number'
          ? initialDelayMs
          : (!force && stepDelayMs > 0 ? INITIAL_WARM_DELAY_MS : 0);

      for (let i = 0; i < staleKeys.length; i += 1) {
        const key = staleKeys[i];
        const cfg = SOURCE_CONFIG[key];

        if (typeof onProgress === 'function') {
          onProgress(buildDashboardSnapshot(cache), {
            fetching: true,
            currentSource: key,
            doneCount: i,
            totalCount: staleKeys.length
          });
        }

        if (i === 0 && warmDelay > 0) {
          await delayMs(warmDelay);
        } else if (i > 0 && stepDelayMs > 0) {
          const jitter = Math.floor(Math.random() * JITTER_DELAY_MS);
          await delayMs(stepDelayMs + jitter);
        }

        let result;
        try {
          result = await safeFetchAllowlisted(cfg.path, { location, fetchImpl });
        } catch (_err) {
          continue;
        }

        if (!result.ok) {
          if (result.reason === 'tspd' || result.reason === 'login') {
            cache.tspdBlockedUntil = Date.now() + TSPD_COOLDOWN_MS;
            cache.lastBlockReason = result.reason;
            await saveDashboardCache(cache);
            if (typeof onProgress === 'function') {
              onProgress(buildDashboardSnapshot(cache), {
                fetching: false,
                currentSource: null,
                abortedReason: result.reason
              });
            }
            return buildDashboardSnapshot(cache);
          }
          continue;
        }

        const parsed = parseSourcePayload(key, result.htmlText);
        if (parsed && parsed.ok !== false) {
          cache.sources[key] = {
            fetchedAt: Date.now(),
            data: parsed
          };
          await saveDashboardCache(cache);
          if (typeof onProgress === 'function') {
            onProgress(buildDashboardSnapshot(cache), {
              fetching: i < staleKeys.length - 1,
              currentSource: key,
              doneCount: i + 1,
              totalCount: staleKeys.length
            });
          }
        }
      }

      if (typeof onProgress === 'function') {
        onProgress(buildDashboardSnapshot(cache), { fetching: false, currentSource: null });
      }
      return buildDashboardSnapshot(cache);
    };

    activeRefreshPromise = run().finally(() => {
      activeRefreshPromise = null;
    });
    return activeRefreshPromise;
  }

  const JustUxPortalData = {
    DASHBOARD_CACHE_KEY,
    PORTAL_ORIGIN,
    TSPD_COOLDOWN_MS,
    ALLOWED_PORTAL_PATHS,
    SOURCE_CONFIG,
    resolveAllowlistedUrl,
    safeFetchAllowlisted,
    loadDashboardCache,
    saveDashboardCache,
    clearSavedDashboardData,
    markMessagesSeen,
    computeScopeId,
    ingestSubpageDocument,
    buildDashboardSnapshot,
    syncDashboardData
  };

  globalScope.JustUxPortalData = JustUxPortalData;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = JustUxPortalData;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
