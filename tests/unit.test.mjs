import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');

test('Build outputs exist and reference valid files for root and all target browsers', async () => {
  const rootManifest = JSON.parse(
    await fs.readFile(path.join(ROOT, 'manifest.json'), 'utf8'),
  );
  assert.equal(
    rootManifest.manifest_version,
    3,
    'root manifest.json should use MV3',
  );
  await fs.access(path.join(ROOT, rootManifest.action.default_popup));

  const targets = ['chrome', 'edge', 'brave', 'opera', 'firefox'];
  for (const target of targets) {
    const targetDir = path.join(ROOT, 'dist', target);
    const manifestPath = path.join(targetDir, 'manifest.json');
    const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));

    assert.equal(manifest.manifest_version, 3, `${target} should use MV3`);
    assert.ok(manifest.name.length <= 45, `${target} name exceeds 45 chars`);
    assert.ok(
      (manifest.short_name || '').length <= 12,
      `${target} short_name exceeds 12 chars`,
    );
    assert.ok(
      manifest.description.length <= 132,
      `${target} description exceeds 132 chars`,
    );
    assert.ok(
      manifest.action?.default_popup,
      `${target} missing default_popup`,
    );
    await fs.access(path.join(targetDir, manifest.action.default_popup));

    if (target === 'firefox') {
      assert.ok(
        Array.isArray(manifest.background?.scripts),
        'Firefox should use background.scripts',
      );
      assert.ok(
        manifest.browser_specific_settings?.gecko?.id,
        'Firefox should define gecko id',
      );
    } else {
      assert.equal(
        manifest.background?.service_worker,
        'src/background/service-worker.js',
        `${target} should use service_worker`,
      );
    }

    for (const cs of manifest.content_scripts) {
      for (const file of [...cs.css, ...cs.js]) {
        await fs.access(path.join(targetDir, file));
      }
    }

    await fs.access(
      path.join(targetDir, 'assets/fonts/cairo-arabic-400.woff2'),
    );
    await fs.access(
      path.join(targetDir, 'assets/fonts/cairo-arabic-700.woff2'),
    );
  }
});

test('JustUxCompat works across callback-based chrome.* and promise-based browser.*', async () => {
  const compat = require('../src/compat/browser-api.js');

  // Test Chrome callback style
  globalThis.chrome = {
    runtime: { lastError: null, getManifest: () => ({ version: '1.0.0' }) },
    storage: {
      sync: {
        get: (keys, cb) =>
          cb({ justUxSettings: { enabled: true, theme: 'dark' } }),
        set: (_items, cb) => cb(),
      },
    },
  };
  delete globalThis.browser;

  assert.equal(compat.getEngineName(), 'chromium');
  const chromeData = await compat.storage.get('justUxSettings');
  assert.equal(chromeData.justUxSettings.theme, 'dark');

  // Test Firefox Promise style
  globalThis.browser = {
    runtime: { getManifest: () => ({ version: '1.0.0' }) },
    storage: {
      sync: {
        get: async () => ({
          justUxSettings: { enabled: false, theme: 'light' },
        }),
        set: async () => {},
      },
    },
  };

  assert.equal(compat.getEngineName(), 'firefox-or-gecko');
  const ffData = await compat.storage.get('justUxSettings');
  assert.equal(ffData.justUxSettings.enabled, false);

  delete globalThis.chrome;
  delete globalThis.browser;
});

test('JustUxStorage normalizes and persists settings safely', async () => {
  let memStore = {};
  globalThis.browser = {
    runtime: { getManifest: () => ({ version: '1.0.0' }) },
    storage: {
      sync: {
        get: async (query) => {
          if (typeof query === 'object' && query !== null) {
            const out = {};
            for (const [k, def] of Object.entries(query)) {
              out[k] = k in memStore ? memStore[k] : def;
            }
            return out;
          }
          return { [query]: memStore[query] };
        },
        set: async (items) => {
          Object.assign(memStore, items);
        },
      },
    },
  };

  const storage = require('../src/utils/storage.js');
  const defaults = await storage.ensureDefaults();
  assert.equal(defaults.enabled, true);
  assert.equal(defaults.theme, 'light');

  const invalidNormalized = storage.normalizeSettings({
    enabled: 'yes',
    theme: 'neon',
    popupLang: 'fr',
  });
  assert.equal(invalidNormalized.enabled, true);
  assert.equal(invalidNormalized.theme, 'light');
  assert.equal(invalidNormalized.popupLang, 'auto');

  const saved = await storage.saveSettings({
    theme: 'dark',
    sidebarSearch: false,
    popupLang: 'ar',
  });
  assert.equal(saved.theme, 'dark');
  assert.equal(saved.sidebarSearch, false);
  assert.equal(saved.popupLang, 'ar');

  const reloaded = await storage.loadSettings();
  assert.equal(reloaded.theme, 'dark');
  assert.equal(reloaded.sidebarSearch, false);
  assert.equal(reloaded.popupLang, 'ar');

  delete globalThis.browser;
});

test('JustUxTheme resolves system theme and toggles root classes cleanly', () => {
  const theme = require('../src/utils/theme.js');

  const classSet = new Set();
  const attrs = new Map();
  const fakeRoot = {
    classList: {
      add: (...cls) => cls.forEach((c) => classSet.add(c)),
      remove: (...cls) => cls.forEach((c) => classSet.delete(c)),
    },
    setAttribute: (k, v) => attrs.set(k, v),
    removeAttribute: (k) => attrs.delete(k),
  };

  theme.applyRootClasses(
    fakeRoot,
    { enabled: true, theme: 'dark', enhancedTables: true },
    'rtl',
  );
  assert.ok(classSet.has('just-ux-enabled'));
  assert.ok(classSet.has('just-ux-theme-dark'));
  assert.ok(classSet.has('just-ux-rtl'));
  assert.equal(attrs.get('data-just-ux-theme'), 'dark');

  theme.applyRootClasses(fakeRoot, { enabled: false, theme: 'dark' }, 'rtl');
  assert.equal(classSet.size, 0);
  assert.equal(attrs.has('data-just-ux-theme'), false);
});

test('JustUxDetector protects JUST logos and JustUxEnhancer normalizes Arabic search', () => {
  const detector = require('../src/content/dom-detector.js');
  const enhancer = require('../src/content/dom-enhancer.js');

  const arLogo = {
    tagName: 'IMG',
    getAttribute: (name) =>
      name === 'src'
        ? '/stuservices/images/just_logo_new_ar.png'
        : name === 'alt'
          ? 'JUST Logo'
          : '',
    classList: { contains: () => false },
  };
  const langIcon = {
    tagName: 'IMG',
    getAttribute: (name) =>
      name === 'src'
        ? '/stuservices/images/En_lang_icon.png'
        : name === 'alt'
          ? 'English'
          : '',
    classList: { contains: () => false },
  };

  assert.equal(detector.isUniversityLogo(arLogo), true);
  assert.equal(detector.isUniversityLogo(langIcon), false);

  assert.equal(
    enhancer.normalizeSearchText('الإمتحانات الإلكترونية'),
    'الامتحانات الالكترونيه',
  );
  assert.equal(
    enhancer.normalizeSearchText('استثناءات التسجيل'),
    'استثناءات التسجيل',
  );
});

test('CSS includes login grid, mobile stacking, and OnlineExamSchedule rules', async () => {
  const css = await fs.readFile(
    path.join(ROOT, 'src', 'content', 'styles.css'),
    'utf8',
  );
  assert.ok(css.includes('.just-ux-login-page'), 'Missing login grid class');
  assert.ok(
    css.includes('.just-ux-login-app-bar'),
    'Missing login app bar fix',
  );
  assert.ok(
    css.includes('.just-ux-exam-schedule'),
    'Missing OnlineExamSchedule class',
  );
  assert.ok(
    css.includes('.just-ux-exam-card'),
    'Missing exam summary card class',
  );
  assert.ok(
    css.includes('.just-ux-last-reg'),
    'Missing lastregisterdcourses class',
  );
  assert.ok(
    css.includes('.just-ux-lastreg-grid'),
    'Missing lastregisterdcourses grid layout class',
  );
  assert.ok(
    css.includes('body.just-ux-popup-page'),
    'Missing Attendance popup class',
  );
  assert.ok(
    css.includes('.ui-dialog table[id^="ctl00_"]'),
    'Missing dialog table styling',
  );
  assert.ok(
    css.includes('tr:not([style*="background" i])'),
    'Missing StudentCard semantic row guard',
  );
  assert.ok(
    css.includes('.just-ux-marks-workspace'),
    'Missing Split Workspace Grid class',
  );
  assert.ok(
    css.includes('.just-ux-sem-grid'),
    'Missing 2-column Semesters selector Grid class',
  );
  assert.ok(
    css.includes('.just-ux-marks-semesters.is-accordion'),
    'Missing <=1024px vertical accordion class',
  );
  assert.ok(
    css.includes('select.just-ux-filter-select'),
    'Missing all-in-one filter range select class',
  );
  assert.ok(
    css.includes('.just-ux-marks-table'),
    'Missing simple marks table class',
  );
  assert.ok(
    !css.includes(
      'just-ux-marks-toolbar,\n  html.just-ux-enabled .just-ux-marks-alert',
    ),
    'Print block should be removed for marks.aspx',
  );
  assert.ok(
    css.includes('.just-ux-subpage-header'),
    'Missing subpage header strip styles',
  );
  assert.ok(
    css.includes('.just-ux-notice-pill'),
    'Missing collapsible notice pill styles',
  );
  assert.ok(
    css.includes('.just-ux-nav-shortcuts'),
    'Missing sidebar shortcuts panel styles',
  );
  assert.ok(
    !css.includes('.just-ux-lastreg-abs-strip'),
    'Absence tracker strip should be removed',
  );
  assert.ok(
    !css.includes('.just-ux-attend-tracker'),
    'Attendance popup tracker should be removed',
  );
  assert.ok(
    css.includes('.just-ux-plan-bar'),
    'Missing plan search/filter bar styles',
  );
  assert.ok(
    css.includes('.just-ux-plan-search-wrap'),
    'Missing enhanced plan search wrapper styles',
  );
  assert.ok(
    css.includes('input[type="search"]'),
    'Missing global search input form styling',
  );
  assert.ok(
    css.includes('.just-ux-target-calc'),
    'Missing target GPA calculator styles',
  );
});

test('dom-enhancer exports applyEnhancements and destroyEnhancements safely', async () => {
  const enhancerSrc = await fs.readFile(
    path.join(ROOT, 'src', 'content', 'dom-enhancer.js'),
    'utf8',
  );
  assert.ok(
    enhancerSrc.includes('function enhanceLoginPage'),
    'Missing enhanceLoginPage',
  );
  assert.ok(
    enhancerSrc.includes('function enhanceOnlineExamSchedule'),
    'Missing enhanceOnlineExamSchedule',
  );
  assert.ok(
    enhancerSrc.includes('function enhanceLastRegisteredCourses'),
    'Missing enhanceLastRegisteredCourses',
  );
  assert.ok(
    enhancerSrc.includes('function enhanceSubpageHeader'),
    'Missing enhanceSubpageHeader',
  );
  assert.ok(
    enhancerSrc.includes('function enhanceCollapsibleNotices'),
    'Missing enhanceCollapsibleNotices',
  );
  assert.ok(
    enhancerSrc.includes('function enhancePlanProgressPages'),
    'Missing enhancePlanProgressPages',
  );
  assert.ok(
    enhancerSrc.includes("'just-ux-login-page'"),
    'Missing login teardown class',
  );
  assert.ok(
    enhancerSrc.includes("'just-ux-exam-schedule'"),
    'Missing exam schedule teardown class',
  );
  assert.ok(
    enhancerSrc.includes("'just-ux-lastreg-raw-hidden'"),
    'Missing lastregisterdcourses hidden class teardown',
  );
  assert.ok(
    enhancerSrc.includes("'just-ux-lastreg-row-hidden'"),
    'Missing lastregisterdcourses row teardown',
  );
  assert.ok(
    enhancerSrc.includes("'just-ux-promoted-hidden'"),
    'Missing subpage header promoted hidden teardown',
  );
  assert.ok(
    enhancerSrc.includes("'just-ux-notice-banner'"),
    'Missing notice banner teardown',
  );
  assert.ok(
    enhancerSrc.includes("'just-ux-notice-minimized'"),
    'Missing notice minimized teardown',
  );
  assert.ok(
    enhancerSrc.includes("'just-ux-plan-hidden'"),
    'Missing plan filter hidden teardown',
  );
});

test('JustUxStorage normalizes and persists portalData via localStorage', async () => {
  let memLocal = {};
  globalThis.browser = {
    runtime: { getManifest: () => ({ version: '1.0.1' }) },
    storage: {
      local: {
        get: async (query) => {
          const out = {};
          for (const [k, def] of Object.entries(query)) {
            out[k] = k in memLocal ? memLocal[k] : def;
          }
          return out;
        },
        set: async (items) => {
          Object.assign(memLocal, items);
        },
      },
      sync: {
        get: async (q) => q,
        set: async () => {},
      },
    },
  };

  delete require.cache[require.resolve('../src/compat/browser-api.js')];
  delete require.cache[require.resolve('../src/utils/storage.js')];
  const storage = require('../src/utils/storage.js');

  const normalized = storage.normalizePortalData({
    pinnedPages: Array.from({ length: 12 }, (_, i) => ({
      key: `k${i}`,
      href: `/p${i}`,
      label: `P${i}`,
    })).concat([{ key: '  ' }]),
    recentPages: Array.from({ length: 10 }, (_, i) => ({
      key: `r${i}`,
      href: `/r${i}`,
      label: `R${i}`,
      ts: i,
    })),
    absences: { 'course:101': { count: 99, credits: -4, updatedAt: 5 } },
    dismissedNotices: {
      'default:notice:0': { minimized: true, untilTs: 123456 },
    },
  });

  assert.equal(normalized.pinnedPages.length, 8);
  assert.equal(normalized.recentPages.length, 6);
  assert.equal(normalized.absences['course:101'].count, 50);
  assert.equal(normalized.absences['course:101'].credits, 0);
  assert.equal(normalized.dismissedNotices['default:notice:0'].minimized, true);

  const saved = await storage.savePortalData(() => normalized);
  assert.equal(saved.pinnedPages[0].key, 'k0');
  const loaded = await storage.loadPortalData();
  assert.equal(loaded.dismissedNotices['default:notice:0'].untilTs, 123456);

  delete globalThis.browser;
});

test('JustUxMarks calculates JUST 4.20 GPA, retaken exclusions, and hypothetical courses', () => {
  const marks = require('../src/content/marks-enhancer.js');
  assert.equal(marks.JUST_GRADE_POINTS['A+'], 4.2);
  assert.equal(marks.JUST_GRADE_POINTS.F, 0.5);

  // Regression test: "الحالة الفصلية" must not overwrite "المعدل الفصلي"
  const fakeWeightDiv = {
    children: [
      { textContent: 'المعدل الفصلي: 3.85' },
      { textContent: 'المعدل التراكمي: 3.47' },
      { textContent: 'التقدير: جيد جداً' },
      { textContent: 'الحالة الفصلية: على لائحة الشرف' },
    ],
  };
  const parsedDetails = marks.parseSemDetails(fakeWeightDiv);
  assert.equal(parsedDetails.semGpa, 3.85);
  assert.equal(parsedDetails.cumGpa, 3.47);
  assert.equal(parsedDetails.rating, 'جيد جداً');
  assert.equal(parsedDetails.standing, 'على لائحة الشرف');

  const sampleSemesters = [
    {
      index: 0,
      name: 'Exempted',
      semGpa: 0,
      cumGpa: 0,
      rating: '',
      standing: 'بلا',
      isExemptGroup: true,
      courses: [
        {
          uid: 's0-r0',
          id: '2510990',
          credits: 3,
          points: null,
          grade: '',
          result: 'معفى',
          isExempt: true,
          isFailed: false,
        },
      ],
    },
    {
      index: 1,
      name: 'Sem 1',
      semGpa: 0.5,
      cumGpa: 0.5,
      rating: 'ضعيف',
      standing: 'بلا',
      isExemptGroup: false,
      courses: [
        {
          uid: 's1-r0',
          id: '821024',
          credits: 3,
          points: 0.5,
          grade: 'F',
          result: 'راسب',
          isExempt: false,
          isFailed: true,
          isRetakenOlder: true,
        },
      ],
    },
    {
      index: 2,
      name: 'Sem 2',
      semGpa: 4.0,
      cumGpa: 4.0,
      rating: 'ممتاز',
      standing: 'على لائحة الشرف',
      isExemptGroup: false,
      courses: [
        {
          uid: 's2-r0',
          id: '821024',
          credits: 3,
          points: 1.5,
          grade: 'D-',
          result: 'ناجح',
          isExempt: false,
          isFailed: false,
        },
        {
          uid: 's2-r1',
          id: '821013',
          credits: 3,
          points: 4.0,
          grade: 'A',
          result: 'ناجح',
          isExempt: false,
          isFailed: false,
        },
      ],
    },
  ];

  const stats = marks.computeStats(sampleSemesters, {}, []);
  assert.equal(stats.earnedCredits, 6);
  assert.equal(stats.exemptedCredits, 3);
  assert.equal(stats.honorCount, 1);
  // (1.5*3 + 4.0*3) / 6 = 2.75 (older F 0.50 is excluded)
  assert.equal(stats.simulatedCumGpa, 2.75);

  // Simulator override changing D- to A+
  const simStats = marks.computeStats(sampleSemesters, { 's2-r0': 'A+' }, [
    { name: 'Future', credits: 3, grade: 'A' },
  ]);
  // (4.2*3 + 4.0*3 + 4.0*3) / 9 = 4.07
  assert.equal(simStats.simulatedCumGpa, 4.07);

  // Filter range & status checks (preset range, custom min/max range, and inverted bounds)
  assert.equal(
    marks.courseMatchesFilter(sampleSemesters[0].courses[0], 'range:F:A+', ''),
    false,
  );
  assert.equal(
    marks.courseMatchesFilter(sampleSemesters[1].courses[0], 'range:F:C', ''),
    true,
  );
  assert.equal(
    marks.courseMatchesFilter(
      sampleSemesters[2].courses[0],
      { filter: 'custom', rangeMin: 'D-', rangeMax: 'B' },
      '',
    ),
    true,
  );
  assert.equal(
    marks.courseMatchesFilter(
      sampleSemesters[2].courses[1],
      { filter: 'custom', rangeMin: 'B', rangeMax: 'D-' },
      '',
    ),
    false,
  );
  assert.equal(
    marks.courseMatchesFilter(sampleSemesters[0].courses[0], 'exempt', ''),
    true,
  );

  // Per-semester target GPA calculator checks
  assert.equal(stats.totalGradedCreditsForGpa, 6);
  assert.equal(stats.totalQualityPoints, 16.5);

  const reachable = marks.calculateTargetSemesterGpa({
    targetCumGpa: 3.15,
    nextCredits: 15,
    currentPoints: stats.totalQualityPoints,
    currentCredits: stats.totalGradedCreditsForGpa,
  });
  assert.equal(reachable.status, 'achievable');
  assert.equal(reachable.achievable, true);
  assert.equal(reachable.requiredGpa, 3.31);

  const impossible = marks.calculateTargetSemesterGpa({
    targetCumGpa: 4.0,
    nextCredits: 15,
    currentPoints: stats.totalQualityPoints,
    currentCredits: stats.totalGradedCreditsForGpa,
  });
  assert.equal(impossible.status, 'unreachable');
  assert.equal(impossible.achievable, false);
  assert.equal(impossible.maxReachableCumGpa, 3.79);

  const alreadyMet = marks.calculateTargetSemesterGpa({
    targetCumGpa: 1.4,
    nextCredits: 15,
    currentPoints: 30,
    currentCredits: 10,
  });
  assert.equal(alreadyMet.status, 'already_achieved');
  assert.equal(alreadyMet.achievable, true);

  const exactMinFloor = marks.calculateTargetSemesterGpa({
    targetCumGpa: 1.5,
    nextCredits: 15,
    currentPoints: 30,
    currentCredits: 10,
  });
  assert.equal(exactMinFloor.status, 'achievable');
  assert.equal(exactMinFloor.requiredGpa, 0.5);

  // English Dean's Honor List detection
  const enHonors = marks.computeStats(
    [
      {
        isExemptGroup: false,
        standing: "Dean's Honor List",
        cumGpa: 3.9,
        courses: [],
      },
    ],
    null,
    null,
  );
  assert.equal(enHonors.honorCount, 1);
});

test('Popup uses bundled Cairo font, dua reminder, and removed features guide page', async () => {
  const popupHtml = await fs.readFile(
    path.join(ROOT, 'src', 'popup', 'popup.html'),
    'utf8',
  );
  const popupCss = await fs.readFile(
    path.join(ROOT, 'src', 'popup', 'popup.css'),
    'utf8',
  );
  const popupJs = await fs.readFile(
    path.join(ROOT, 'src', 'popup', 'popup.js'),
    'utf8',
  );
  const swJs = await fs.readFile(
    path.join(ROOT, 'src', 'background', 'service-worker.js'),
    'utf8',
  );
  assert.ok(
    popupCss.includes("font-family: 'Cairo'") &&
      popupCss.includes('cairo-arabic-400.woff2'),
    'Popup CSS must load bundled Cairo font',
  );
  assert.ok(
    popupHtml.includes('dua-reminder') &&
      popupHtml.includes('ادعوا لي ولوالداي بالرحمة'),
    'Popup HTML must include heart dua reminder',
  );
  assert.ok(
    popupJs.includes('duaReminder'),
    'Popup JS must include duaReminder translations',
  );
  assert.ok(
    !popupHtml.includes('openFeaturesBtn'),
    'Features button should be removed from popup',
  );
  assert.ok(
    !swJs.includes('JUST_UX_OPEN_FEATURES'),
    'Open features handler should be removed from service worker',
  );
  await assert.rejects(
    fs.access(path.join(ROOT, 'src', 'features', 'features.html')),
  );
});

/**
 * Lightweight mock DOM helper for Node.js integration tests without external deps.
 */
function createMockDom(pathname, search = '') {
  function parseAttrs(el, tag) {
    el.tagName = tag.toUpperCase();
    el.children = [];
    el.childNodes = [];
    el.parentNode = null;
    el.parentElement = null;
    el.attributes = new Map();
    const rawDataset = {};
    const toDataAttr = (prop) =>
      `data-${String(prop).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
    el.dataset = new Proxy(rawDataset, {
      set: (target, prop, val) => {
        target[prop] = String(val);
        el.attributes.set(toDataAttr(prop), String(val));
        return true;
      },
      deleteProperty: (target, prop) => {
        delete target[prop];
        el.attributes.delete(toDataAttr(prop));
        return true;
      },
    });
    el.style = { display: '', width: '' };
    el.innerHTML = '';
    el.value = '';
    el.checked = false;
    el.selected = false;
    el._listeners = new Map();
    const classSet = new Set();
    el.classList = {
      add: (...c) => {
        c.forEach((x) => x && classSet.add(x));
        el.attributes.set('class', [...classSet].join(' '));
      },
      remove: (...c) => {
        c.forEach((x) => classSet.delete(x));
        el.attributes.set('class', [...classSet].join(' '));
      },
      toggle: (x, force) => {
        const has = classSet.has(x);
        const next = typeof force === 'boolean' ? force : !has;
        if (next) classSet.add(x);
        else classSet.delete(x);
        el.attributes.set('class', [...classSet].join(' '));
        return next;
      },
      contains: (x) => classSet.has(x),
    };
    Object.defineProperty(el, 'className', {
      get: () => [...classSet].join(' '),
      set: (val) => {
        classSet.clear();
        String(val || '')
          .split(/\s+/)
          .filter(Boolean)
          .forEach((c) => classSet.add(c));
        el.attributes.set('class', [...classSet].join(' '));
      },
    });
    Object.defineProperty(el, 'id', {
      get: () => el.attributes.get('id') || '',
      set: (val) => el.attributes.set('id', String(val)),
    });
    Object.defineProperty(el, 'previousElementSibling', {
      get: () => {
        if (!el.parentNode) return null;
        const idx = el.parentNode.children.indexOf(el);
        return idx > 0 ? el.parentNode.children[idx - 1] : null;
      },
    });
    Object.defineProperty(el, 'nextSibling', {
      get: () => {
        if (!el.parentNode) return null;
        const idx = el.parentNode.childNodes.indexOf(el);
        return idx >= 0 && idx < el.parentNode.childNodes.length - 1
          ? el.parentNode.childNodes[idx + 1]
          : null;
      },
    });
    Object.defineProperty(el, 'firstChild', {
      get: () => el.childNodes[0] || null,
    });
    Object.defineProperty(el, 'textContent', {
      get: () =>
        el._text !== undefined
          ? el._text
          : el.childNodes
              .map((c) => (c.nodeType === 3 ? c.textContent : c.textContent))
              .join(''),
      set: (val) => {
        el._text = String(val ?? '');
        el.children = [];
        el.childNodes = [];
      },
    });
    el.setAttribute = (k, v) => {
      el.attributes.set(k, String(v));
      if (k.startsWith('data-')) {
        const camel = k
          .slice(5)
          .replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        el.dataset[camel] = String(v);
      }
    };
    el.getAttribute = (k) =>
      el.attributes.has(k) ? el.attributes.get(k) : null;
    el.removeAttribute = (k) => el.attributes.delete(k);
    el.addEventListener = (type, fn) => {
      if (!el._listeners.has(type)) el._listeners.set(type, []);
      el._listeners.get(type).push(fn);
    };
    el.dispatchEvent = (ev) => {
      const list = el._listeners.get(ev.type) || [];
      list.forEach((fn) => fn(ev));
    };
    el.click = () =>
      el.dispatchEvent({
        type: 'click',
        preventDefault: () => {},
        stopPropagation: () => {},
      });
    el.appendChild = (child) => {
      if (child.parentNode && child.parentNode.removeChild)
        child.parentNode.removeChild(child);
      child.parentNode = el;
      child.parentElement = el;
      if (child.nodeType !== 3) el.children.push(child);
      el.childNodes.push(child);
      if (
        el.tagName === 'SELECT' &&
        child.tagName === 'OPTION' &&
        (child.selected || el.children.length === 1)
      ) {
        el.value = child.value;
      }
      return child;
    };
    el.insertBefore = (newNode, refNode) => {
      if (!refNode) return el.appendChild(newNode);
      if (newNode.parentNode && newNode.parentNode.removeChild)
        newNode.parentNode.removeChild(newNode);
      newNode.parentNode = el;
      newNode.parentElement = el;
      const cnIdx = el.childNodes.indexOf(refNode);
      el.childNodes.splice(
        cnIdx >= 0 ? cnIdx : el.childNodes.length,
        0,
        newNode,
      );
      if (newNode.nodeType !== 3) {
        const cIdx = el.children.indexOf(refNode);
        el.children.splice(cIdx >= 0 ? cIdx : el.children.length, 0, newNode);
      }
      return newNode;
    };
    el.removeChild = (child) => {
      el.children = el.children.filter((c) => c !== child);
      el.childNodes = el.childNodes.filter((c) => c !== child);
      child.parentNode = null;
      child.parentElement = null;
    };
    el.remove = () => {
      if (el.parentNode) el.parentNode.removeChild(el);
    };
    el.replaceChildren = () => {
      el.children = [];
      el.childNodes = [];
      el._text = undefined;
    };

    function matchesSimple(node, sel) {
      if (!node || node.nodeType === 3) return false;
      const s = sel.trim();
      if (!s) return false;
      const parts = s
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length > 1) return parts.some((p) => matchesSimple(node, p));
      // Check descendant selector `A B` or `A > B` (handles common cases used in enhancers)
      if (/\s+/.test(s) && !s.startsWith('[')) {
        const tokens = s.replace(/\s*>\s*/g, ' > ').split(/\s+/);
        const last = tokens[tokens.length - 1];
        if (!matchesSimple(node, last)) return false;
        let cur = node.parentElement;
        if (tokens.length === 3 && tokens[1] === '>') {
          return Boolean(cur && matchesSimple(cur, tokens[0]));
        }
        while (cur) {
          if (matchesSimple(cur, tokens[0])) return true;
          cur = cur.parentElement;
        }
        return false;
      }
      if (s === 'table' || /^[a-z0-9]+$/i.test(s))
        return node.tagName === s.toUpperCase();
      if (s.startsWith('#')) return node.id === s.slice(1);
      if (s.startsWith('.')) return node.classList.contains(s.slice(1));
      if (s.startsWith('[')) {
        const m = s.match(/^\[([^\]=~*^$]+)([*^$]?=)"?([^"\]]*)"?\]$/);
        if (!m) {
          const attrOnly = s.slice(1, -1);
          return node.attributes.has(attrOnly);
        }
        const [, attr, op, val] = m;
        const actual = node.getAttribute(attr) || '';
        if (op === '=') return actual === val;
        if (op === '^=') return actual.startsWith(val);
        if (op === '$=') return actual.endsWith(val);
        if (op === '*=') return actual.includes(val);
      }
      const tagAttrOnly = s.match(/^([a-z0-9]+)\[([^\]=~*^$]+)\]$/i);
      if (tagAttrOnly)
        return (
          node.tagName === tagAttrOnly[1].toUpperCase() &&
          node.attributes.has(tagAttrOnly[2])
        );
      const tagAttr = s.match(/^([a-z0-9]+)\[([^\]=~*^$]+)="([^"]*)"\]$/i);
      if (tagAttr)
        return (
          node.tagName === tagAttr[1].toUpperCase() &&
          (node.getAttribute(tagAttr[2]) || '') === tagAttr[3]
        );
      const tagAttrPrefix = s.match(
        /^([a-z0-9]+)\[([^\]=~*^$]+)\^="([^"]+)"\]$/i,
      );
      if (tagAttrPrefix)
        return (
          node.tagName === tagAttrPrefix[1].toUpperCase() &&
          (node.getAttribute(tagAttrPrefix[2]) || '').startsWith(
            tagAttrPrefix[3],
          )
        );
      const tagAttrSuffix = s.match(
        /^([a-z0-9]+)\[([^\]=~*^$]+)\$="([^"]+)"\]$/i,
      );
      if (tagAttrSuffix)
        return (
          node.tagName === tagAttrSuffix[1].toUpperCase() &&
          (node.getAttribute(tagAttrSuffix[2]) || '').endsWith(tagAttrSuffix[3])
        );
      const tagCls = s.match(/^([a-z0-9]+)\.([a-z0-9_-]+)$/i);
      if (tagCls)
        return (
          node.tagName === tagCls[1].toUpperCase() &&
          node.classList.contains(tagCls[2])
        );
      const tagId = s.match(/^([a-z0-9]+)#([a-z0-9_-]+)$/i);
      if (tagId)
        return node.tagName === tagId[1].toUpperCase() && node.id === tagId[2];
      return false;
    }

    el.querySelectorAll = (sel) => {
      const out = [];
      const walk = (n) => {
        for (const c of n.children) {
          if (matchesSimple(c, sel)) out.push(c);
          walk(c);
        }
      };
      walk(el);
      return out;
    };
    el.querySelector = (sel) => el.querySelectorAll(sel)[0] || null;
    el.closest = (sel) => {
      let cur = el;
      while (cur) {
        if (matchesSimple(cur, sel)) return cur;
        cur = cur.parentElement;
      }
      return null;
    };
    return el;
  }

  const doc = {
    location: {
      origin: 'https://services.just.edu.jo',
      href: `https://services.just.edu.jo${pathname}${search}`,
      pathname,
      search,
    },
    title: 'JUST Portal',
    _listeners: new Map(),
    addEventListener: (t, fn) => {
      if (!doc._listeners.has(t)) doc._listeners.set(t, []);
      doc._listeners.get(t).push(fn);
    },
    dispatchEvent: (ev) =>
      (doc._listeners.get(ev.type) || []).forEach((fn) => fn(ev)),
    createElement: (tag) => parseAttrs({ nodeType: 1 }, tag),
    createElementNS: (_ns, tag) => parseAttrs({ nodeType: 1 }, tag),
    createTextNode: (txt) => ({ nodeType: 3, textContent: String(txt) }),
  };
  doc.documentElement = doc.createElement('html');
  doc.head = doc.createElement('head');
  doc.body = doc.createElement('body');
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);
  doc.querySelector = (sel) => doc.documentElement.querySelector(sel);
  doc.querySelectorAll = (sel) => doc.documentElement.querySelectorAll(sel);
  doc.getElementById = (id) => doc.querySelector(`#${id}`);
  return doc;
}

test('DOM integration: OrderDocuments, TracePlan, StudentCard, Attendance & English marks_en enhance and restore cleanly', () => {
  globalThis.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
  const enhancer = require('../src/content/dom-enhancer.js');
  const detector = require('../src/content/dom-detector.js');
  const marks = require('../src/content/marks-enhancer.js');
  globalThis.JustUxDetector = detector;
  globalThis.JustUxMarks = marks;

  try {
    // 1. OrderDocuments.aspx safety: NotificationSpan with <input type="submit"> must NOT collapse
    const orderDoc = createMockDom(
      '/stuservices/Student/Reg/Documents/OrderDocuments.aspx',
    );
    globalThis.document = orderDoc;
    const menuDiv = orderDoc.createElement('div');
    menuDiv.className = 'menuDiv';
    const menuUl = orderDoc.createElement('ul');
    menuUl.id = 'ctl00_MainMenuOnSeat';
    menuDiv.appendChild(menuUl);
    const mainDiv = orderDoc.createElement('div');
    mainDiv.className = 'mainContent';
    const actionNotice = orderDoc.createElement('div');
    actionNotice.className = 'NotificationSpan';
    actionNotice.appendChild(orderDoc.createElement('input'));
    const textNotice = orderDoc.createElement('div');
    textNotice.className = 'NotificationSpan';
    textNotice.textContent = 'تنبيه هام بخصوص استلام الوثائق';
    mainDiv.appendChild(actionNotice);
    mainDiv.appendChild(textNotice);
    orderDoc.body.appendChild(menuDiv);
    orderDoc.body.appendChild(mainDiv);

    enhancer.applyEnhancements(orderDoc, {
      sidebarSearch: true,
      enhancedTables: true,
      showQuickServices: true,
    });
    assert.equal(
      orderDoc.querySelectorAll('.just-ux-notice-pill').length,
      1,
      'Only informational NoticeSpan gets pill',
    );
    assert.equal(
      actionNotice.classList.contains('just-ux-notice-banner'),
      false,
      'Button NoticeSpan must remain untouched',
    );
    assert.equal(textNotice.classList.contains('just-ux-notice-banner'), true);
    enhancer.destroyEnhancements(orderDoc);
    assert.equal(
      orderDoc.querySelectorAll('[data-just-ux-injected="true"]').length,
      0,
      'All injected nodes removed',
    );

    // 2. TracePlan.aspx filter + subpage header promotion & restore
    const traceDoc = createMockDom('/stuservices/Student/Reg/TracePlan.aspx');
    globalThis.document = traceDoc;
    const tMenu = traceDoc.createElement('div');
    tMenu.className = 'menuDiv';
    const tUl = traceDoc.createElement('ul');
    tUl.id = 'ctl00_MainMenuOnSeat';
    tMenu.appendChild(tUl);
    const tMain = traceDoc.createElement('div');
    tMain.className = 'mainContent';
    const fsEl = traceDoc.createElement('fieldset');
    const legEl = traceDoc.createElement('legend');
    legEl.textContent = 'المساقات المتبقية';
    const gv = traceDoc.createElement('table');
    gv.id = 'ctl00_contentPH_gvRequiredCoursesToCompletePlan';
    const makeRow = (docRef, vals) => {
      const tr = docRef.createElement('tr');
      vals.forEach((v) => {
        const td = docRef.createElement('td');
        td.textContent = v;
        tr.appendChild(td);
      });
      return tr;
    };
    const r1 = makeRow(traceDoc, [
      '1',
      'اجباري تخصص',
      '0',
      '101',
      'Algorithms',
      '3',
      'عادي',
    ]);
    const r2 = makeRow(traceDoc, [
      '2',
      'اجباري كلية',
      '0',
      '102',
      'Calculus',
      '3',
      'عادي',
    ]);
    gv.appendChild(r1);
    gv.appendChild(r2);
    fsEl.appendChild(legEl);
    fsEl.appendChild(gv);
    tMain.appendChild(fsEl);
    traceDoc.body.appendChild(tMenu);
    traceDoc.body.appendChild(tMain);

    enhancer.applyEnhancements(traceDoc, {
      sidebarSearch: true,
      enhancedTables: true,
      showQuickServices: true,
    });
    assert.ok(
      traceDoc.querySelector('.just-ux-subpage-header'),
      'Subpage header injected',
    );
    assert.equal(
      legEl.classList.contains('just-ux-promoted-hidden'),
      true,
      'Original legend promoted safely',
    );
    const pills = traceDoc.querySelectorAll('.just-ux-plan-pill');
    assert.equal(pills.length, 3, 'All + 2 categories generated');
    pills[1].click();
    assert.equal(r1.classList.contains('just-ux-plan-hidden'), false);
    assert.equal(r2.classList.contains('just-ux-plan-hidden'), true);
    enhancer.destroyEnhancements(traceDoc);
    assert.equal(
      r2.classList.contains('just-ux-plan-hidden'),
      false,
      'Hidden filter class cleaned on teardown',
    );
    assert.equal(
      legEl.classList.contains('just-ux-promoted-hidden'),
      false,
      'Legend restored on teardown',
    );

    // 3. Popup/Attendance.aspx: body styles applied cleanly without absence tracker widget
    const attDoc = createMockDom(
      '/stuservices/Student/Popup/Attendance.aspx',
      '?lineno=105',
    );
    globalThis.document = attDoc;
    const form1 = attDoc.createElement('form');
    form1.id = 'form1';
    const attFs = attDoc.createElement('fieldset');
    const attGv = attDoc.createElement('table');
    attGv.id = 'stuAttendGV';
    attFs.appendChild(attGv);
    form1.appendChild(attFs);
    attDoc.body.appendChild(form1);

    enhancer.applyEnhancements(attDoc, {
      sidebarSearch: true,
      enhancedTables: true,
      showQuickServices: true,
    });
    assert.equal(
      attDoc.body.classList.contains('just-ux-popup-page'),
      true,
      'Popup body styling applied',
    );
    assert.equal(
      attDoc.querySelector('.just-ux-attend-tracker'),
      null,
      'Absence tracker widget removed',
    );
    enhancer.destroyEnhancements(attDoc);
    assert.equal(
      attDoc.body.classList.contains('just-ux-popup-page'),
      false,
      'Popup class removed on teardown',
    );

    // 4. StudentCard.aspx status filtering & hidden section auto-expand/restore (without summary hours pill)
    const cardDoc = createMockDom('/stuservices/Student/Reg/StudentCard.aspx');
    globalThis.document = cardDoc;
    const cMenu = cardDoc.createElement('div');
    cMenu.className = 'menuDiv';
    const cUl = cardDoc.createElement('ul');
    cUl.id = 'ctl00_MainMenuOnSeat';
    cMenu.appendChild(cUl);
    const cMain = cardDoc.createElement('div');
    cMain.className = 'mainContent';
    const cFs = cardDoc.createElement('fieldset');
    const cSection = cardDoc.createElement('div');
    cSection.setAttribute('style', 'display:none');
    cSection.style.display = 'none';
    const cTbl = cardDoc.createElement('table');
    cTbl.id = 'ctl00_contentPH_gvOriginalPlanCourses';
    const remRow = makeRow(cardDoc, ['CS101', '', '3', '']);
    const regRow = makeRow(cardDoc, ['CS202', '', '3', '']);
    regRow.setAttribute('style', 'background-color: lightskyblue');
    cTbl.appendChild(remRow);
    cTbl.appendChild(regRow);
    cSection.appendChild(cTbl);
    cFs.appendChild(cSection);
    cMain.appendChild(cFs);
    cardDoc.body.appendChild(cMenu);
    cardDoc.body.appendChild(cMain);

    enhancer.applyEnhancements(cardDoc, {
      sidebarSearch: true,
      enhancedTables: true,
      showQuickServices: true,
    });
    assert.equal(
      cardDoc.querySelector('.just-ux-plan-summary'),
      null,
      'StudentCard omits noisy course/hour summary badge',
    );
    assert.ok(
      cardDoc.querySelector('.just-ux-plan-search-wrap'),
      'StudentCard uses enhanced search bar wrapper',
    );
    const cardPills = cardDoc.querySelectorAll('.just-ux-plan-pill');
    assert.equal(
      cardPills.length,
      5,
      'StudentCard renders All + 4 status pills',
    );
    cardPills[1].click(); // 'remaining'
    assert.equal(
      cSection.style.display,
      'block',
      'Collapsed StudentCard section expands for matching filter',
    );
    assert.equal(remRow.classList.contains('just-ux-plan-hidden'), false);
    assert.equal(regRow.classList.contains('just-ux-plan-hidden'), true);
    enhancer.destroyEnhancements(cardDoc);
    assert.equal(
      cSection.style.display,
      'none',
      'Collapsed section original display restored on teardown',
    );

    // 5. English marks_en.aspx rendering + Simulator Target GPA Calculator
    const marksDoc = createMockDom('/stuservices/Student/Reg/marks_en.aspx');
    globalThis.document = marksDoc;
    const mMain = marksDoc.createElement('div');
    mMain.className = 'mainContent_En';
    const mFs = marksDoc.createElement('fieldset');
    const pnl = marksDoc.createElement('div');
    pnl.id = 'ctl00_contentPH_pnlTranscript';
    const sem = marksDoc.createElement('div');
    sem.className = 'sem';
    const sName = marksDoc.createElement('div');
    sName.className = 'sem-name';
    sName.textContent = 'First 2025/2026';
    const sDet = marksDoc.createElement('div');
    sDet.className = 'sem-details';
    [
      'Semester GPA: 3.50',
      'Cumulative GPA: 3.50',
      'Rating: Very Good',
      'Standing: None',
    ].forEach((line) => {
      const d = marksDoc.createElement('div');
      d.textContent = line;
      sDet.appendChild(d);
    });
    const mTbl = marksDoc.createElement('table');
    mTbl.appendChild(
      makeRow(marksDoc, [
        'CS101',
        '101',
        'Programming',
        '3',
        '3.50',
        'B+',
        'Pass',
      ]),
    );
    sem.appendChild(sName);
    sem.appendChild(sDet);
    sem.appendChild(mTbl);
    pnl.appendChild(sem);
    mFs.appendChild(pnl);
    mMain.appendChild(mFs);
    marksDoc.body.appendChild(mMain);

    marks.enhanceMarksPage(marksDoc, { language: 'en' });
    const appEl = marksDoc.getElementById('just-ux-marks-app');
    assert.equal(
      appEl.getAttribute('dir'),
      'ltr',
      'marks_en.aspx sets LTR direction',
    );
    const simCb = marksDoc.querySelector('.just-ux-sim-checkbox');
    simCb.checked = true;
    simCb.dispatchEvent({ type: 'change' });
    assert.ok(
      marksDoc.querySelector('.just-ux-target-calc'),
      'Target GPA Calculator renders inside Simulator panel',
    );
    assert.ok(
      marksDoc
        .querySelector('.just-ux-target-title')
        .textContent.includes('Target GPA Calculator'),
      'Target Calculator renders localized English title',
    );
    const credOptions = marksDoc
      .querySelectorAll('.just-ux-target-cred-sel option')
      .map((o) => Number(o.value));
    assert.equal(
      credOptions.length,
      19,
      'Target semester credits dropdown supports every integer 3..21',
    );
    assert.equal(credOptions[0], 3);
    assert.equal(credOptions[credOptions.length - 1], 21);
    const targetCredSel = marksDoc.querySelector('.just-ux-target-cred-sel');
    targetCredSel.value = '17';
    targetCredSel.dispatchEvent({ type: 'change' });
    assert.ok(
      marksDoc
        .querySelector('.just-ux-target-result')
        .textContent.includes('17 cr'),
      'Target Calculator updates live for non-multiple-of-3 credit loads like 17',
    );
  } finally {
    delete globalThis.document;
    delete globalThis.JustUxDetector;
    delete globalThis.JustUxMarks;
  }
});

/**
 * Minimal zero-dependency HTML -> createMockDom Document parser for testing sanitized HTML fixtures in Node.js.
 */
function parseFixtureHtmlToMockDoc(
  html,
  pathname = '/stuservices/Student/Default.aspx',
) {
  const doc = createMockDom(pathname);
  const stack = [doc.body];
  const voidTags = new Set(['br', 'hr', 'img', 'input', 'meta', 'link']);
  const tokenRe = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z0-9]+)([^>]*)>|([^<]+)/g;
  let match;

  while ((match = tokenRe.exec(html)) !== null) {
    const [, closingSlash, tagNameRaw, attrStr, textChunk] = match;
    const parent = stack[stack.length - 1] || doc.body;

    if (textChunk !== undefined) {
      if (textChunk) {
        const txt = textChunk
          .replace(/&nbsp;/gi, '\u00a0')
          .replace(/&amp;/gi, '&');
        parent.appendChild(doc.createTextNode(txt));
      }
      continue;
    }

    if (!tagNameRaw) continue;
    const tagLower = tagNameRaw.toLowerCase();

    if (closingSlash) {
      for (let i = stack.length - 1; i > 0; i -= 1) {
        if (stack[i].tagName === tagLower.toUpperCase()) {
          stack.length = i;
          break;
        }
      }
      continue;
    }

    const el = doc.createElement(tagLower);
    const attrRe =
      /([a-zA-Z0-9:_-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
    let am;
    while ((am = attrRe.exec(attrStr || '')) !== null) {
      const aName = am[1];
      const aVal = am[2] ?? am[3] ?? am[4] ?? '';
      el.setAttribute(aName, aVal);
      if (aName.toLowerCase() === 'class') el.className = aVal;
      if (aName.toLowerCase() === 'selected') el.selected = true;
      if (aName.toLowerCase() === 'style') {
        const dm = aVal.match(/display\s*:\s*([^;]+)/i);
        if (dm) el.style.display = dm[1].trim();
      }
    }

    // Track innerHTML slice between opening and matching closing tag for <br> schedule parsing
    if (tagLower === 'td' && attrStr !== undefined) {
      const startPos = tokenRe.lastIndex;
      const closePos = html.toLowerCase().indexOf('</td>', startPos);
      if (closePos !== -1) {
        el.innerHTML = html.slice(startPos, closePos);
      }
    }

    parent.appendChild(el);
    if (!voidTags.has(tagLower) && !/\/\s*$/.test(attrStr || '')) {
      stack.push(el);
    }
  }
  return doc;
}

class MockDOMParser {
  parseFromString(str) {
    return parseFixtureHtmlToMockDoc(str);
  }
}

test('JustUxPortalData enforces strict 12-URL allowlist, GET-only guard, and 15-min TSPD circuit breaker', async () => {
  const parsers = require('../src/content/portal-parsers.js');
  const dataLayer = require('../src/content/portal-data.js');
  globalThis.JustUxPortalParsers = parsers;

  try {
    // Allowlisted paths pass cleanly
    assert.equal(
      dataLayer.resolveAllowlistedUrl('SemResult/CurrentSemesterResult.aspx'),
      'https://services.just.edu.jo/stuservices/Student/SemResult/CurrentSemesterResult.aspx',
    );
    assert.equal(
      dataLayer.resolveAllowlistedUrl('Reg/lastregisterdcourses.aspx'),
      'https://services.just.edu.jo/stuservices/Student/Reg/lastregisterdcourses.aspx',
    );

    // Forbidden URLs must throw before fetch runs
    const blockedCases = [
      '../logout.aspx',
      'logout.aspx?s=all',
      'ePayPortal/Login.aspx',
      'https://services.just.edu.jo/sturegistration/',
      'Reg/ReviewMark.aspx',
      'Reg/Documents/OrderDocuments.aspx',
      'Finance/StudentFine.aspx',
      'Schedules/RealFinalExams.aspx',
      'Reg/marks.aspx?tamper=1',
      'https://evil.example.com/stuservices/Student/Reg/marks.aspx',
    ];
    for (const badUrl of blockedCases) {
      assert.throws(
        () => dataLayer.resolveAllowlistedUrl(badUrl),
        /Blocked|forbidden/i,
        `Should block ${badUrl}`,
      );
    }

    // Non-GET HTTP methods must throw immediately before fetch runs
    let fetchCalled = false;
    await assert.rejects(
      dataLayer.safeFetchAllowlisted('Reg/marks.aspx', {
        method: 'POST',
        fetchImpl: async () => {
          fetchCalled = true;
          return { ok: true, status: 200, text: async () => '' };
        },
      }),
      /Only GET|Non-GET/i,
    );
    assert.equal(
      fetchCalled,
      false,
      'Non-GET method must never invoke fetchImpl',
    );

    // Validation checks: normal shell (even with passive /TSPD/ script tag) vs challenge vs Login vs invalid
    assert.equal(
      parsers.validatePortalHtml(
        '<html><script src="/TSPD/0812ab?type=9"></script><span id="ctl00_nameLbl">[NAME]</span></html>',
      ).reason,
      'ok',
    );
    assert.equal(
      parsers.validatePortalHtml(
        '<script src="/TSPD/0812ab?type=8">window["bobcmn"]</script>',
      ).reason,
      'tspd',
    );
    assert.equal(
      parsers.validatePortalHtml(
        '<script src="/TSPD/0812ab?type=8">TSPD_101_DID</script>',
      ).reason,
      'tspd',
    );
    assert.equal(
      parsers.validatePortalHtml(
        '<div class="LoginDiv"><table class="LoginTable"></table></div>',
      ).reason,
      'login',
    );
    assert.equal(
      parsers.validatePortalHtml('<div>random empty body</div>').reason,
      'invalid',
    );

    // /TSPD/ circuit breaker stops queue after 1st challenge and refuses fetches for 15 minutes
    let memStore = {};
    globalThis.localStorage = {
      getItem: (k) => (k in memStore ? memStore[k] : null),
      setItem: (k, v) => {
        memStore[k] = String(v);
      },
    };

    let fetchAttempts = 0;
    const snap1 = await dataLayer.syncDashboardData({
      scopeId: 'test_stu',
      stepDelayMs: 0,
      fetchImpl: async (url) => {
        fetchAttempts += 1;
        return {
          ok: true,
          status: 200,
          url,
          text: async () =>
            '<html><script src="/TSPD/abc">bobcmn</script></html>',
        };
      },
    });
    assert.equal(
      fetchAttempts,
      1,
      'Queue must halt immediately after first /TSPD/ challenge',
    );
    assert.equal(snap1.blocked, true);
    assert.equal(snap1.blockReason, 'tspd');

    // Second call during 15-minute cooldown must make 0 network requests
    const snap2 = await dataLayer.syncDashboardData({
      scopeId: 'test_stu',
      force: true,
      stepDelayMs: 0,
      fetchImpl: async () => {
        fetchAttempts += 1;
        return { ok: true, status: 200, text: async () => '' };
      },
    });
    assert.equal(
      fetchAttempts,
      1,
      'Cooldown must suppress all subsequent fetches for 15 minutes',
    );
    assert.equal(snap2.blocked, true);

    await dataLayer.clearSavedDashboardData('test_stu');
    const postClear = await dataLayer.loadDashboardCache('test_stu');
    assert.equal(
      Object.keys(postClear.sources).length,
      0,
      'clearSavedDashboardData clears cached sources',
    );
    assert.ok(
      postClear.tspdBlockedUntil > Date.now(),
      'Active TSPD safety cooldown remains preserved after clear',
    );

    // Passive subpage ingestion works without any network fetch (even during TSPD background pause)
    const finSubDoc = parseFixtureHtmlToMockDoc(
      `
      <span id="ctl00_lblStuNo">[ID]</span>
      <span id="ctl00_contentPH_creditLbl">50.00</span>
      <span id="ctl00_contentPH_debitLbl">0.00</span>
      <span id="ctl00_contentPH_lblCurrency">د.أ</span>
    `,
      '/stuservices/Student/Finance/CreditDeposit.aspx',
    );
    const ingested = await dataLayer.ingestSubpageDocument(
      finSubDoc,
      'test_stu',
    );
    assert.equal(ingested.sourceKey, 'financeCredit');
    const afterIngest = dataLayer.buildDashboardSnapshot(
      await dataLayer.loadDashboardCache('test_stu'),
    );
    assert.equal(afterIngest.finance.balance, 50);
  } finally {
    delete globalThis.localStorage;
    delete globalThis.JustUxPortalParsers;
  }
});

test('JustUxPortalParsers parses sanitized fixtures for every portal source with missing-selector fallbacks', () => {
  globalThis.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
  globalThis.DOMParser = MockDOMParser;
  const parsers = require('../src/content/portal-parsers.js');

  try {
    // 1. CurrentSemesterResult.aspx fixture
    const gpaHtml = `
      <select id="ctl00_contentPH_ddlSemester">
        <option selected="selected" value="20261">الفصل الأول 2026/2027</option>
      </select>
      <table id="ctl00_contentPH_currentSemResultGV">
        <tr><th>رقم السطر</th><th>رمز المساق</th><th>اسم المساق</th><th>رقم الشعبة</th><th>عدد الساعات</th><th>الأعمال</th><th>العلامة</th><th>الرمز</th><th>النتيجة</th><th>الفصل</th></tr>
        <tr><td>1711011</td><td>CS101</td><td>برمجة الحاسوب</td><td>1</td><td>3</td><td>45</td><td>[GRADE]</td><td>A</td><td>ناجح</td><td>20261</td></tr>
      </table>
      <span id="ctl00_contentPH_lblSemAvgWeight">3.80 من 4.20</span>
      <span id="ctl00_contentPH_lblCumAvgWeight">3.62 من 4.20</span>
      <span id="ctl00_contentPH_lblCumAvgRank">جيد جداً</span>
    `;
    const gpaRes = parsers.parseCurrentSemesterGpa(gpaHtml);
    assert.equal(gpaRes.ok, true);
    assert.equal(gpaRes.semGpa, 3.8);
    assert.equal(gpaRes.cumGpa, 3.62);
    assert.equal(gpaRes.cumRank, 'جيد جداً');
    assert.equal(gpaRes.releasedGrades.length, 1);
    assert.equal(gpaRes.releasedGrades[0].name, 'برمجة الحاسوب');
    assert.equal(
      parsers.parseCurrentSemesterGpa('<div>missing</div>').ok,
      false,
    );

    // 2. Reg/marks.aspx fixture (retakes, failed, exempt, remedial 0990)
    const marksHtml = `
      <div id="ctl00_contentPH_pnlTranscript">
        <div class="sem">
          <div class="sem-name">معفى</div>
          <table id="ctl00_rep0_grvCourses">
            <tr><th>رقم السطر</th><th>رمز المساق</th><th>اسم المساق</th><th>عدد الساعات</th><th>النقاط</th><th>الرمز</th><th>النتيجة</th></tr>
            <tr><td>2510990</td><td>&nbsp;</td><td>مهارات حاسوب استدراكي</td><td>3</td><td></td><td></td><td>معفى</td></tr>
            <tr><td>1000101</td><td>&nbsp;</td><td>لغة انجليزية معفاة</td><td>3</td><td></td><td></td><td>معفى</td></tr>
          </table>
          <div id="ctl00_rep0_weightDiv" class="sem-details"><div><b>المعدل الفصلي:</b> 0</div><div><b>المعدل التراكمي:</b> 0</div></div>
        </div>
        <div class="sem">
          <div class="sem-name">الفصل الأول 2025/2026</div>
          <table id="ctl00_rep1_grvCourses">
            <tr><th>رقم السطر</th><th>رمز المساق</th><th>اسم المساق</th><th>عدد الساعات</th><th>النقاط</th><th>الرمز</th><th>النتيجة</th></tr>
            <tr><td>1712011</td><td>&nbsp;</td><td>تراكيب البيانات</td><td>3</td><td>0.50</td><td>F</td><td>راسب</td></tr>
            <tr><td>1711011</td><td>&nbsp;</td><td>مبادئ البرمجة</td><td>3</td><td>3.50</td><td>B+</td><td>ناجح</td></tr>
          </table>
          <div id="ctl00_rep1_weightDiv" class="sem-details">
            <div><b>المعدل الفصلي:</b> 2.00</div>
            <div><b>المعدل التراكمي:</b> 2.00</div>
            <div><b>الحالة الفصلية:</b> بلا</div>
          </div>
        </div>
        <div class="sem">
          <div class="sem-name">الفصل الثاني 2025/2026</div>
          <table id="ctl00_rep2_grvCourses">
            <tr><th>رقم السطر</th><th>رمز المساق</th><th>اسم المساق</th><th>عدد الساعات</th><th>النقاط</th><th>الرمز</th><th>النتيجة</th></tr>
            <tr><td>1712011</td><td>&nbsp;</td><td>تراكيب البيانات</td><td>3</td><td>3.75</td><td>A-</td><td>ناجح</td></tr>
            <tr><td>1710990</td><td>CS0990</td><td>مساق استدراكي</td><td>3</td><td>3.00</td><td>B-</td><td>ناجح</td></tr>
          </table>
          <div id="ctl00_rep2_weightDiv" class="sem-details">
            <div><b>المعدل الفصلي:</b> 3.75</div>
            <div><b>المعدل التراكمي:</b> 3.62</div>
          </div>
        </div>
      </div>
    `;
    const marksRes = parsers.parseMarksHistory(marksHtml);
    assert.equal(marksRes.ok, true);
    // Completed credits: مبادئ البرمجة (3) + retaken تراكيب البيانات (3) = 6 (excludes F older attempt, 0990 remedial, and exempt)
    assert.equal(marksRes.completedCredits, 6);
    assert.equal(marksRes.exemptCredits, 3);
    assert.equal(marksRes.semDelta, 1.75);
    assert.equal(marksRes.latestSemName, 'الفصل الثاني 2025/2026');
    assert.equal(parsers.parseMarksHistory('<div>empty</div>').ok, false);

    // 3. Reg/AcademicPlan.aspx fixture (#ctl00_contentPH_gvPlanDesc)
    const planHtml = `
      <table id="ctl00_contentPH_gvPlanDesc">
        <tr><th>المتطلب</th><th>عدد الساعات</th></tr>
        <tr><td>جامعة إجباري</td><td>18</td></tr>
        <tr><td>جامعة اختياري</td><td>9</td></tr>
        <tr><td>كلية إجباري</td><td>24</td></tr>
        <tr><td>قسم إجباري</td><td>69</td></tr>
        <tr><td>قسم اختياري</td><td>12</td></tr>
      </table>
    `;
    const planRes = parsers.parseAcademicPlanSummary(planHtml);
    assert.equal(planRes.ok, true);
    assert.equal(planRes.totalPlanHours, 132);
    assert.equal(planRes.breakdown.length, 5);
    assert.equal(
      parsers.parseAcademicPlanSummary('<div>missing</div>').ok,
      false,
    );

    // 4. Reg/TracePlan.aspx fixture
    const traceHtml = `
      <table id="ctl00_contentPH_gvRequiredCoursesToCompletePlan">
        <tr><th>#</th><th>نوع المتطلب</th><th>رقم المجموعة</th><th>رقم السطر</th><th>المساق</th><th>عدد الساعات</th><th>نوع المساق</th></tr>
        <tr><td>1</td><td>جامعة إجباري</td><td>&nbsp;</td><td>2510101</td><td>العلوم العسكرية</td><td>3</td><td>نظري</td></tr>
        <tr><td>2</td><td>قسم اختياري</td><td>42</td><td>1714910</td><td>موضوعات خاصة 1</td><td>3</td><td>نظري</td></tr>
        <tr><td>3</td><td>قسم اختياري</td><td>42</td><td>1714920</td><td>موضوعات خاصة 2</td><td>3</td><td>نظري</td></tr>
      </table>
    `;
    const traceRes = parsers.parseTracePlan(traceHtml);
    assert.equal(traceRes.ok, true);
    assert.equal(traceRes.remainingCoursesCount, 3);
    assert.equal(traceRes.compulsoryCount, 1);
    assert.equal(
      traceRes.electiveGroupCount,
      1,
      'Candidate pool rows grouped honestly as 1 elective group',
    );
    assert.equal(parsers.parseTracePlan('<div>missing</div>').ok, false);

    // 5. Reg/lastregisterdcourses.aspx fixture (including JUST abbreviations حد ثل خميس, double-space single-digit time, ثن ربع)
    const regHtml = `
      <span id="ctl00_contentPH_semLbl">الفصل الأول 2026/2027</span>
      <table id="ctl00_contentPH_coursesGV">
        <tr><th>رقم السطر</th><th>رمز المساق</th><th>رقم الشعبة</th><th>اسم المساق</th><th>الساعات</th><th>القاعة - الوقت</th><th>المدرس</th><th>المكتب</th><th>الرسوم</th><th>حالة الشعبة</th><th>طريقة تدريس المساق</th></tr>
        <tr><td>1713111</td><td>CS311</td><td>1</td><td>خوارزميات</td><td>3</td><td>حد ثل خميس - G2-104 -  9:00**10:00<br><br> -  - </td><td>[NAME]</td><td>C2</td><td>مدفوعة</td><td>مسجل</td><td>وجاهي</td></tr>
        <tr><td>1713115</td><td>CS315</td><td>2</td><td>برمجة شبكات</td><td>3</td><td>ثن ربع - متزامن الحضور منصة الكترونية - 13:00**14:00<br><br>غير محدد - غير متزامن الحضور منصة الكترونية - </td><td>[NAME]</td><td></td><td>مدفوعة</td><td>مسجل</td><td>مدمج</td></tr>
        <tr><td>1713222</td><td>CS322</td><td>2</td><td>مشروع تخرج</td><td>3</td><td>غير محدد - متزامن الحضور منصة الكترونية - حسب القسم<br><br>غير محدد - غير متزامن الحضور منصة الكترونية - </td><td>[NAME]</td><td></td><td>مدفوعة</td><td>مسجل</td><td>إلكتروني كامل عن بعد</td></tr>
      </table>
      <table id="ctl00_contentPH_gvForms"><tr><td colspan="8">لا يوجد طلبات</td></tr></table>
    `;
    const regRes = parsers.parseLastRegisteredCourses(regHtml);
    assert.equal(regRes.ok, true);
    assert.equal(regRes.registeredHours, 9);
    assert.equal(regRes.coursesCount, 3);
    assert.equal(regRes.sessions.length, 2);
    assert.deepEqual(regRes.sessions[0].days, [0, 2, 4]);
    assert.equal(regRes.sessions[0].room, 'G2-104');
    assert.equal(regRes.sessions[0].timeDisplay, '9:00 - 10:00 AM');
    assert.deepEqual(regRes.sessions[1].days, [1, 3]);
    assert.equal(regRes.sessions[1].timeDisplay, '1:00 - 2:00 PM');
    assert.equal(regRes.asyncCourses.length, 1);
    assert.equal(regRes.withdrawalForms.length, 0);
    assert.equal(
      parsers.parseLastRegisteredCourses('<div>missing</div>').ok,
      false,
    );

    // 6. Finance/CreditDeposit.aspx + Finance/FeesPostponeStatus.aspx fixtures
    const finHtml = `
      <span id="ctl00_contentPH_creditLbl">25.50</span>
      <span id="ctl00_contentPH_debitLbl">140.00</span>
      <span id="ctl00_contentPH_lblCurrency">د.أ</span>
    `;
    const postHtml = `<span id="ctl00_contentPH_lblFeesPostponeStatus">ليس لديك تأجيل دفع رسوم</span>`;
    const finRes = parsers.parseFinanceStatus(finHtml, postHtml);
    assert.equal(finRes.ok, true);
    assert.equal(finRes.balance, 25.5);
    assert.equal(finRes.dues, 140);
    assert.equal(finRes.hasDues, true);
    assert.equal(finRes.hasDeferment, false);
    assert.equal(
      parsers.parseFinanceStatus('<div>missing</div>', null).ok,
      false,
    );

    // 7. Registration appointment countdown parser
    const refNow = new Date(2026, 11, 4, 10, 0, 0).getTime();
    const regAppt = parsers.parseRegistrationAppointment(
      'المستوى الأكاديمي : [LEVEL] / موعد التسجيل لك في 06/12/2026 09:00:00 ص',
      refNow,
    );
    assert.equal(regAppt.ok, true);
    assert.equal(regAppt.state, 'upcoming');
    assert.equal(parsers.parseRegistrationAppointment('').ok, false);

    // 8. OnlineExamSchedule.aspx (duplicate RTL + LTR tables -> NO double count) + finalExam.aspx
    const onlineExamHtml = `
      <div id="ctl00_contentPH_pnlSchedule">
        <table dir="rtl" border="1">
          <tr><th>الفصل الدراسي</th><th>اسم المساق</th><th>رمز المساق</th><th>نوع الإمتحان</th><th>التاريخ</th><th>الوقت</th><th>المختبر</th><th>موقع المختبر</th><th>رقم الجهاز</th><th>حالة الطالب</th></tr>
          <tr><td>20261</td><td>نظرية التشفير</td><td>أ س261</td><td>نصفي</td><td>20/12/2026</td><td>11:00</td><td>Lab 3</td><td>G1</td><td>14</td><td>فعال</td></tr>
        </table>
        <table dir="ltr" border="1">
          <tr><th>Semester</th><th>Course Name</th><th>Course Symbol</th><th>Exam Type</th><th>Date</th><th>Time</th><th>Lab Name</th><th>Lab Location</th><th>PC No</th><th>Status</th></tr>
          <tr><td>20261</td><td>Cryptography</td><td>CIS261</td><td>Midterm</td><td>20/12/2026</td><td>11:00</td><td>Lab 3</td><td>G1</td><td>14</td><td>Active</td></tr>
        </table>
      </div>
    `;
    const finalExamHtml = `<table id="ctl00_contentPH_examsGV"><tr><td colspan="9">لا يوجد امتحانات</td></tr></table>`;
    const examRes = parsers.parseExams(onlineExamHtml, finalExamHtml);
    assert.equal(examRes.ok, true);
    assert.equal(
      examRes.exams.length,
      1,
      'Must parse RTL table only without double-counting duplicate LTR table',
    );
    assert.equal(examRes.exams[0].courseName, 'نظرية التشفير');
    assert.equal(
      parsers.parseExams('<div>empty</div>', '<div>empty</div>').ok,
      false,
    );

    // 9. Requests status (Withdrawal + Incomplete + empty tables)
    const withdrawalHtml = `
      <table id="ctl00_contentPH_gvStudentFormsList">
        <tr><th>رقم الطلب</th><th>نوع النموذج</th><th>الحالة</th></tr>
        <tr><td>[ID]</td><td>زيادة عبء</td><td>قيد الدراسة</td></tr>
      </table>
      <table id="ctl00_contentPH_gvExtraSemForms"><tr><td colspan="3">لا يوجد طلبات</td></tr></table>
      <table id="ctl00_contentPH_gvUniversityWithdrawForms"><tr><td colspan="3">لا يوجد طلبات</td></tr></table>
    `;
    const incompleteHtml = `
      <table id="ctl00_contentPH_gvLastRequests"><tr><td colspan="10">لا يوجد أعذار حتى الآن</td></tr></table>
      <table id="ctl00_contentPH_gvStudentMedicalExcuse"><tr><td>لا يوجد بيانات</td></tr></table>
    `;
    const reqRes = parsers.parseRequestsStatus({
      withdrawalDoc: withdrawalHtml,
      incompleteDoc: incompleteHtml,
    });
    assert.equal(reqRes.ok, true);
    assert.equal(reqRes.items.length, 1);
    assert.equal(reqRes.items[0].tier, 'pending');
    assert.equal(parsers.parseRequestsStatus({}).ok, false);

    // 10. Info/GuidanceMsg.aspx (empty vs populated hashes)
    const msgEmptyHtml = `
      <table id="ctl00_contentPH_gvAffairMsgs"><tr><td colspan="3">لا يوجد رسائل</td></tr></table>
      <table id="ctl00_contentPH_inboxGV"><tr><td colspan="11">لا يوجد رسائل</td></tr></table>
    `;
    const msgEmpty = parsers.parseGuidanceMessages(msgEmptyHtml);
    assert.equal(msgEmpty.ok, true);
    assert.equal(msgEmpty.totalCount, 0);

    const msgFullHtml = `
      <table id="ctl00_contentPH_gvAffairMsgs"><tr><td>[NAME]</td><td>رسالة بخصوص الإرشاد</td><td>01/12/2026</td></tr></table>
      <table id="ctl00_contentPH_inboxGV"><tr><td colspan="11">لا يوجد رسائل</td></tr></table>
    `;
    const msgFull = parsers.parseGuidanceMessages(msgFullHtml);
    assert.equal(msgFull.ok, true);
    assert.equal(msgFull.totalCount, 1);
    assert.ok(msgFull.combinedHash.length > 0);
    assert.equal(parsers.parseGuidanceMessages('<div>missing</div>').ok, false);

    // 11. Default.aspx Home Notices (urgent vs info, excludes #ctl00_contentPH_HyperLink1)
    const homeDoc = parseFixtureHtmlToMockDoc(`
      <div class="mainContent">
        <table id="table1">
          <tr><td>
            <div id="ctl00_contentPH_pnlDreamSpark">
              <span class="NotificationSpan">هام: آخر موعد لتقديم الطلبات بتاريخ 15/12/2026 <a href="Reg/TracePlan.aspx">تفاصيل</a></span>
            </div>
            <span class="NotificationSpan"><a id="ctl00_contentPH_HyperLink1" href="http://www.onlinecourses.com/">Get Information From Top Accredited Schools</a></span>
          </td></tr>
        </table>
      </div>
    `);
    const homeNotices = parsers.parseHomeNotices(homeDoc);
    assert.equal(
      homeNotices.length,
      1,
      'Leftover onlinecourses HyperLink1 banner must be excluded',
    );
    assert.equal(homeNotices[0].category, 'urgent');
    assert.equal(homeNotices[0].date, '15/12/2026');
  } finally {
    delete globalThis.Node;
    delete globalThis.DOMParser;
  }
});

test('DOM integration: Home Dashboard renders KPIs, sections, merged Favorites+QuickAccess, hides template link, and tears down cleanly', async () => {
  globalThis.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
  const detector = require('../src/content/dom-detector.js');
  const parsers = require('../src/content/portal-parsers.js');
  const dataLayer = require('../src/content/portal-data.js');
  const dashboard = require('../src/content/dashboard-home.js');
  const enhancer = require('../src/content/dom-enhancer.js');
  const storage = require('../src/utils/storage.js');

  globalThis.JustUxDetector = detector;
  globalThis.JustUxPortalParsers = parsers;
  globalThis.JustUxPortalData = dataLayer;
  globalThis.JustUxDashboard = dashboard;

  // Provide pinned bookmark & prevent live network by presetting TSPD cooldown in memory
  let memLocal = {
    justUxPortalData: {
      pinnedPages: [
        { key: 'reg/marks', href: 'Reg/marks.aspx', label: 'كشف العلامات' },
      ],
      recentPages: [
        {
          key: 'info/studentinfo',
          href: 'Info/StudentInfo.aspx',
          label: 'المعلومات الشخصية',
          ts: 1,
        },
      ],
      absences: {},
      dismissedNotices: {},
    },
    justUxDashboardCache: {
      cacheVersion: 3,
      scopeId: '',
      tspdBlockedUntil: Date.now() + 600000,
      lastBlockReason: 'tspd',
      seenMessagesHash: '',
      sources: {},
    },
  };

  globalThis.browser = {
    runtime: { getManifest: () => ({ version: '1.0.1' }) },
    storage: {
      local: {
        get: async (q) =>
          Object.fromEntries(
            Object.keys(q).map((k) => [k, memLocal[k] ?? q[k]]),
          ),
        set: async (items) => {
          Object.assign(memLocal, items);
        },
      },
      sync: { get: async (q) => q, set: async () => {} },
    },
  };
  delete require.cache[require.resolve('../src/compat/browser-api.js')];
  globalThis.JustUxCompat = require('../src/compat/browser-api.js');
  globalThis.JustUxStorage = storage;

  try {
    const homeDoc = parseFixtureHtmlToMockDoc(
      `
      <form id="aspnetForm">
        <div class="InfoDiv">
          <span id="ctl00_nameLbl">[NAME]</span>
          <span id="ctl00_lblStuNo">[ID]</span>
          <span id="ctl00_lblStudentLevelAndRegDate">المستوى : [LEVEL] / 20/12/2026 09:00 ص</span>
        </div>
        <div class="columnsWrapper">
          <div class="menuDiv">
            <ul id="ctl00_MainMenuOnSeat">
              <li><a href="Default.aspx">الصفحة الرئيسية</a></li>
              <li class="HasSubMenu">
                <div class="ContainerSubMenu" style="display:block"><div class="SubMenuDiv"><ul>
                  <li><a href="Reg/marks.aspx">كشف العلامات</a></li>
                  <li><a href="Reg/AcademicPlan.aspx">الخطة الأكاديمية</a></li>
                  <li><a href="Reg/lastregisterdcourses.aspx">آخر المواد المسجلة</a></li>
                </ul></div></div>
                <a>التسجيل</a>
              </li>
              <li><a href="https://services.just.edu.jo/complaintsandsuggestions">الشكاوى والاقتراحات</a></li>
              <li><a href="Passwords/ChangeADpass.aspx">تغيير كلمة السر</a></li>
            </ul>
          </div>
          <div class="mainContent">
            <table id="table1">
              <tr><td>
                <div id="ctl00_contentPH_pnlDreamSpark">
                  <span class="NotificationSpan">تنبيه بخصوص مواعيد التسجيل 10/12/2026</span>
                </div>
                <span class="NotificationSpan"><a id="ctl00_contentPH_HyperLink1" href="http://www.onlinecourses.com/">Get Information From Top Accredited Schools</a></span>
              </td></tr>
            </table>
          </div>
        </div>
        <div id="FooterDiv" class="Footer">جميع الحقوق محفوظة</div>
      </form>
    `,
      '/stuservices/Student/Default.aspx',
    );

    globalThis.document = homeDoc;
    enhancer.applyEnhancements(homeDoc, {
      enabled: true,
      theme: 'light',
      sidebarSearch: true,
      showQuickServices: true,
      enhancedTables: true,
    });

    // Allow microtasks (loadPortalDataSafe + syncDashboardData cache read) to flush
    await new Promise((r) => setTimeout(r, 30));

    assert.ok(
      homeDoc.querySelector('.just-ux-dash-root'),
      'Dashboard root rendered on Default.aspx',
    );
    assert.equal(
      homeDoc.querySelectorAll('.just-ux-kpi-card').length,
      4,
      'Exactly 4 KPI cards rendered',
    );
    assert.ok(
      homeDoc.querySelector('.just-ux-today-card'),
      'Today classes widget rendered',
    );
    assert.ok(
      homeDoc.querySelector('.just-ux-upcoming-card'),
      'Upcoming deadlines/exams widget rendered',
    );
    assert.ok(
      homeDoc.querySelector('.just-ux-requests-card'),
      'Requests status widget rendered',
    );
    assert.ok(
      homeDoc.querySelector('.just-ux-messages-card'),
      'Messages widget rendered',
    );
    assert.ok(
      homeDoc.querySelector('.just-ux-notices-card'),
      'Categorized notices widget rendered',
    );
    assert.ok(
      homeDoc.querySelector('.just-ux-plan-card'),
      'Study plan progress widget rendered',
    );
    assert.ok(
      homeDoc.querySelector('.just-ux-footer-help'),
      'Footer Help links block rendered',
    );
    assert.equal(
      homeDoc.querySelector('.just-ux-hub-shortcuts'),
      null,
      'Separate favorites/recents chip row removed to eliminate duplication',
    );

    // Verify pinned card appears first in merged Quick Access grid and is deduplicated
    const quickWraps = homeDoc.querySelectorAll('.just-ux-quick-card-wrap');
    assert.ok(quickWraps.length >= 3);
    assert.equal(
      quickWraps[0].classList.contains('is-pinned'),
      true,
      'Pinned page appears first in unified quick grid',
    );
    const marksCards = quickWraps.filter((w) =>
      (w.querySelector('.just-ux-quick-card')?.getAttribute('href') || '')
        .toLowerCase()
        .includes('reg/marks'),
    );
    assert.equal(
      marksCards.length,
      1,
      'Pinned page is not duplicated in quick grid',
    );

    // Verify leftover template banner is hidden via CSS class, NOT deleted from ASP.NET form
    const hyperLink = homeDoc.getElementById('ctl00_contentPH_HyperLink1');
    assert.ok(hyperLink, 'Native HyperLink1 stays in DOM inside aspnetForm');
    assert.equal(
      hyperLink
        .closest('.NotificationSpan')
        .classList.contains('just-ux-template-link-hidden'),
      true,
    );

    // Inactive submenu collapsed by default; Home link highlighted active
    const subMenus = homeDoc.querySelectorAll('.ContainerSubMenu');
    assert.equal(
      subMenus[0].style.display,
      'none',
      'Inactive sidebar submenu collapses by default',
    );
    assert.ok(
      homeDoc.querySelector('a.just-ux-nav-active'),
      'Current Home link highlighted active in sidebar',
    );

    // Teardown checks
    enhancer.destroyEnhancements(homeDoc);
    assert.equal(
      homeDoc.querySelectorAll('[data-just-ux-injected="true"]').length,
      0,
      'All injected dashboard & help elements removed cleanly',
    );
    assert.equal(
      hyperLink
        .closest('.NotificationSpan')
        .classList.contains('just-ux-template-link-hidden'),
      false,
      'Native template banner class restored on teardown',
    );
    assert.equal(
      subMenus[0].style.display,
      'block',
      'Submenu original inline display restored on teardown',
    );
  } finally {
    delete globalThis.document;
    delete globalThis.Node;
    delete globalThis.JustUxDetector;
    delete globalThis.JustUxPortalParsers;
    delete globalThis.JustUxPortalData;
    delete globalThis.JustUxDashboard;
    delete globalThis.JustUxCompat;
    delete globalThis.JustUxStorage;
    delete globalThis.browser;
  }
});

test('DOM integration: Home Dashboard renders live English/LTR mode, financial dues alert, study plan bar, and messages new indicator', async () => {
  globalThis.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
  globalThis.DOMParser = MockDOMParser;
  const detector = require('../src/content/dom-detector.js');
  const parsers = require('../src/content/portal-parsers.js');
  const dataLayer = require('../src/content/portal-data.js');
  const dashboard = require('../src/content/dashboard-home.js');
  const enhancer = require('../src/content/dom-enhancer.js');
  const theme = require('../src/utils/theme.js');

  globalThis.JustUxDetector = detector;
  globalThis.JustUxPortalParsers = parsers;
  globalThis.JustUxPortalData = dataLayer;
  globalThis.JustUxDashboard = dashboard;

  const scopeId = parsers.hashString('[ID]');
  const nowFuture = Date.now() + 60 * 60 * 1000;
  let memLocal = {
    justUxPortalData: {
      pinnedPages: [],
      recentPages: [],
      absences: {},
      dismissedNotices: {},
    },
    justUxDashboardCache: {
      cacheVersion: 3,
      scopeId,
      tspdBlockedUntil: nowFuture,
      lastBlockReason: 'tspd',
      seenMessagesHash: 'older-hash',
      sources: {
        lastRegistered: {
          fetchedAt: Date.now(),
          data: {
            ok: true,
            semesterLabel: 'First 2026/2027',
            registeredHours: 12,
            coursesCount: 4,
            courses: [],
            sessions: [],
            asyncCourses: [
              {
                code: 'CIS400',
                section: '1',
                name: 'Graduation Project',
                instructor: '[NAME]',
                delivery: 'Online',
              },
            ],
            withdrawalForms: [],
          },
        },
        financeCredit: {
          fetchedAt: Date.now(),
          data: {
            ok: true,
            balance: 0,
            dues: 250,
            currency: 'JOD',
            hasDues: true,
            postponeText: '',
            hasDeferment: false,
          },
        },
        gpa: {
          fetchedAt: Date.now(),
          data: {
            ok: true,
            semGpa: 3.9,
            cumGpa: 3.7,
            cumRank: 'Excellent',
            termName: 'First',
            releasedGrades: [],
          },
        },
        marks: {
          fetchedAt: Date.now(),
          data: {
            ok: true,
            completedCredits: 90,
            exemptCredits: 3,
            latestSemGpa: 3.9,
            prevSemGpa: 3.6,
            semDelta: 0.3,
            latestSemName: 'Second',
            latestCourses: [],
          },
        },
        academicPlan: {
          fetchedAt: Date.now(),
          data: {
            ok: true,
            totalPlanHours: 132,
            breakdown: [
              {
                label: 'University Compulsory',
                categoryKey: 'univ_compulsory',
                hours: 18,
              },
              {
                label: 'Department Compulsory',
                categoryKey: 'dept_compulsory',
                hours: 114,
              },
            ],
          },
        },
        tracePlan: {
          ok: true,
          fetchedAt: Date.now(),
          data: {
            ok: true,
            remainingCoursesCount: 14,
            compulsoryCount: 12,
            compulsoryHours: 36,
            electiveGroupCount: 1,
            byCategory: {},
          },
        },
        messages: {
          fetchedAt: Date.now(),
          data: {
            ok: true,
            totalCount: 2,
            messages: [{ source: 'advisor', preview: '[NAME]', hash: 'h1' }],
            combinedHash: 'new-hash',
          },
        },
      },
    },
  };

  globalThis.browser = {
    runtime: { getManifest: () => ({ version: '1.0.1' }) },
    storage: {
      local: {
        get: async (q) =>
          Object.fromEntries(
            Object.keys(q).map((k) => [k, memLocal[k] ?? q[k]]),
          ),
        set: async (items) => {
          Object.assign(memLocal, items);
        },
      },
      sync: { get: async (q) => q, set: async () => {} },
    },
  };
  delete require.cache[require.resolve('../src/compat/browser-api.js')];
  globalThis.JustUxCompat = require('../src/compat/browser-api.js');

  try {
    const enDoc = parseFixtureHtmlToMockDoc(
      `
      <form id="aspnetForm">
        <div class="InfoDiv_En">
          <span id="ctl00_nameLbl">[NAME]</span>
          <span id="ctl00_lblStuNo">[ID]</span>
          <span id="ctl00_lblStudentLevelAndRegDate">Level: [LEVEL] / 25/12/2026 10:00 AM</span>
        </div>
        <div class="columnsWrapper">
          <div class="menuDiv_En">
            <ul id="ctl00_MainMenuOnSeat">
              <li><a href="Default_En.aspx">Home Page</a></li>
              <li><a href="Reg/marks.aspx">Grades</a></li>
            </ul>
          </div>
          <div class="mainContent_En"></div>
        </div>
        <div id="FooterDiv" class="Footer_En">All Rights Reserved</div>
      </form>
    `,
      '/stuservices/Student/Default_En.aspx',
    );

    globalThis.document = enDoc;
    const settings = {
      enabled: true,
      theme: 'dark',
      sidebarSearch: true,
      showQuickServices: true,
      enhancedTables: true,
    };
    theme.applyRootClasses(enDoc.documentElement, settings, 'ltr');
    enhancer.applyEnhancements(enDoc, settings);
    await new Promise((r) => setTimeout(r, 30));

    assert.equal(
      enDoc.documentElement.classList.contains('just-ux-theme-dark'),
      true,
    );
    assert.equal(enDoc.documentElement.classList.contains('just-ux-ltr'), true);
    assert.ok(
      enDoc
        .querySelector('.just-ux-dash-title')
        .textContent.includes('Student Dashboard'),
    );
    assert.ok(
      enDoc
        .querySelectorAll('.just-ux-kpi-card')
        .some((c) => c.classList.contains('is-danger')),
      'Finance card highlights dues > 0 with danger class',
    );
    assert.ok(
      enDoc.querySelector('.just-ux-msg-new-badge'),
      'Messages card flags new message since last visit',
    );
    assert.equal(
      enDoc.querySelectorAll('.just-ux-plan-seg').length,
      2,
      'Study plan stacked segments render cleanly',
    );
    assert.ok(
      enDoc
        .querySelector('.just-ux-dash-empty-box')
        .textContent.includes('No classes scheduled today'),
    );
  } finally {
    delete globalThis.document;
    delete globalThis.Node;
    delete globalThis.DOMParser;
    delete globalThis.JustUxDetector;
    delete globalThis.JustUxPortalParsers;
    delete globalThis.JustUxPortalData;
    delete globalThis.JustUxDashboard;
    delete globalThis.JustUxCompat;
    delete globalThis.browser;
  }
});

test('JustUxEnhancer parses RealFinalExams halls, bidi times, and enhances populated dropdown results cleanly', () => {
  globalThis.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
  const detector = require('../src/content/dom-detector.js');
  const enhancer = require('../src/content/dom-enhancer.js');
  globalThis.JustUxDetector = detector;

  try {
    // 1. Balanced-parens hall parser for multi-lab strings with nested "(المباني الطبية)"
    const halls = enhancer.parseExamHalls(
      'ONLINE LAB N2L-1 (السعة: 64) (الموقع: Online Labs (المباني الطبية)) ONLINE LAB NB66 (السعة: 170) (الموقع: Online Labs (مجمع القاعات الصفية))',
    );
    assert.equal(halls.length, 2);
    assert.deepEqual(halls[0], {
      name: 'ONLINE LAB N2L-1',
      capacity: '64',
      location: 'Online Labs (المباني الطبية)',
    });
    assert.deepEqual(halls[1], {
      name: 'ONLINE LAB NB66',
      capacity: '170',
      location: 'Online Labs (مجمع القاعات الصفية)',
    });

    // 2. Bidi/military time normalization in 12h format ("1100 - 1000" -> "10:00 – 11:00 AM")
    assert.equal(enhancer.formatExamTimeRange('1100 - 1000'), '10:00 – 11:00 AM');
    assert.equal(enhancer.formatExamTimeRange('1000 - 1100'), '10:00 – 11:00 AM');
    assert.equal(
      enhancer.formatExamTimeRange('13:30 - 14:30'),
      '1:30 – 2:30 PM',
    );

    // 3. Row parsing splits delivery mode & computes upcoming vs past relative to nowMs
    const refNow = new Date(2026, 11, 4, 10, 0, 0).getTime();
    const parsedUpcoming = enhancer.parseFinalExamScheduleRow(
      [
        '[LINE_NO]',
        'CIS261',
        'نظرية التشفير (امتحان محوسب)',
        'امتحان أول',
        'Sun 06/12/2026',
        '1100 - 1000',
        'ONLINE LAB SA1 (السعة: 190) (الموقع: Online Labs (عمادة شؤون الطلبة))',
      ],
      refNow,
    );
    assert.equal(parsedUpcoming.courseName, 'نظرية التشفير');
    assert.equal(parsedUpcoming.deliveryMode, 'cbt');
    assert.equal(parsedUpcoming.statusTier, 'upcoming');
    assert.equal(parsedUpcoming.diffDays, 2);
    assert.equal(parsedUpcoming.timeFormatted, '10:00 – 11:00 AM');
    assert.equal(parsedUpcoming.halls[0].name, 'ONLINE LAB SA1');

    // 4. DOM enhancement on populated RealFinalExams.aspx & empty state guard
    const emptyDoc = parseFixtureHtmlToMockDoc(
      `
      <form id="aspnetForm">
        <div class="menuDiv"><ul id="ctl00_MainMenuOnSeat"><li><a href="RealFinalExams.aspx">جدول الامتحانات</a></li></ul></div>
        <div class="mainContent">
          <fieldset>
            <legend>جدول الامتحانات</legend>
            <select id="ctl00_contentPH_ddlExamTypes"><option value="0">اختر</option></select>
            <table id="ctl00_contentPH_gvExamSchedules"><tbody><tr><td colspan="7">لا يوجد امتحانات</td></tr></tbody></table>
          </fieldset>
        </div>
      </form>
    `,
      '/stuservices/Student/Schedules/RealFinalExams.aspx',
    );
    globalThis.document = emptyDoc;
    enhancer.applyEnhancements(emptyDoc, {
      enabled: true,
      theme: 'light',
      sidebarSearch: true,
      enhancedTables: true,
    });
    assert.equal(
      emptyDoc.getElementById('just-ux-finalexam-app'),
      null,
      'Empty gvExamSchedules must not mount cards UI',
    );

    const popDoc = parseFixtureHtmlToMockDoc(
      `
      <form id="aspnetForm">
        <div class="menuDiv"><ul id="ctl00_MainMenuOnSeat"><li><a href="RealFinalExams.aspx">جدول الامتحانات</a></li></ul></div>
        <div class="mainContent">
          <fieldset>
            <legend>جدول الامتحانات</legend>
            <select id="ctl00_contentPH_ddlExamTypes"><option selected="selected" value="1">امتحان أول</option></select>
            <table id="ctl00_contentPH_gvExamSchedules">
              <tbody>
                <tr><th>رقم السطر</th><th>رمز المساق</th><th>المساق</th><th>نوع الامتحان</th><th>التاريخ</th><th>الوقت</th><th>القاعات</th></tr>
                <tr><td>[LINE_NO]</td><td>CIS261</td><td>نظرية التشفير (امتحان محوسب)</td><td>امتحان أول</td><td>Sun 06/12/2026</td><td>1100 - 1000</td><td>ONLINE LAB N2L-1 (السعة: 64) (الموقع: Online Labs (المباني الطبية)) ONLINE LAB SA1 (السعة: 190) (الموقع: Online Labs (عمادة شؤون الطلبة))</td></tr>
                <tr><td>[LINE_NO]</td><td>BIT441</td><td>تراسل بيانات الأعمال (امتحان ورقي)</td><td>امتحان أول</td><td>Sat 14/11/2026</td><td>1100 - 1000</td><td>NG76 (السعة: 420) (الموقع: مجمع القاعات الصفية)</td></tr>
              </tbody>
            </table>
          </fieldset>
        </div>
      </form>
    `,
      '/stuservices/Student/Schedules/RealFinalExams.aspx',
    );
    globalThis.document = popDoc;
    enhancer.applyEnhancements(popDoc, {
      enabled: true,
      theme: 'light',
      sidebarSearch: true,
      enhancedTables: true,
    });

    const app = popDoc.getElementById('just-ux-finalexam-app');
    assert.ok(
      app,
      'Cards workspace renders when RealFinalExams table is populated',
    );
    assert.equal(popDoc.querySelectorAll('.just-ux-finalexam-card').length, 2);
    assert.equal(
      popDoc.querySelectorAll('.just-ux-finalexam-hall-chip').length,
      3,
      'Splits 2+1 halls into 3 structured chips',
    );
    assert.equal(
      popDoc
        .getElementById('ctl00_contentPH_gvExamSchedules')
        .classList.contains('just-ux-finalexam-raw-hidden'),
      true,
    );

    // Filter by Paper exam mode pill
    const pills = popDoc.querySelectorAll('.just-ux-plan-pill');
    const paperPill = pills.find((p) => p.textContent === 'ورقي');
    assert.ok(paperPill);
    paperPill.click();
    const cards = popDoc.querySelectorAll('.just-ux-finalexam-card');
    assert.equal(cards.filter((c) => c.style.display !== 'none').length, 1);

    // Switch to Table View and confirm raw table becomes visible
    const toggleBtn = app.querySelector('.just-ux-lastreg-toggle-btn');
    toggleBtn.click();
    assert.equal(
      popDoc
        .getElementById('ctl00_contentPH_gvExamSchedules')
        .classList.contains('just-ux-finalexam-raw-hidden'),
      false,
    );

    // Teardown restores cleanly
    enhancer.destroyEnhancements(popDoc);
    assert.equal(
      popDoc.querySelectorAll('[data-just-ux-injected="true"]').length,
      0,
    );
    assert.equal(
      popDoc
        .getElementById('ctl00_contentPH_gvExamSchedules')
        .classList.contains('just-ux-finalexam-raw-hidden'),
      false,
    );
  } finally {
    delete globalThis.document;
    delete globalThis.Node;
    delete globalThis.JustUxDetector;
  }
});

test('JustUxEnhancer transforms 4-level nested AcademicPlan.aspx into searchable collapsible explorer with clean teardown', () => {
  globalThis.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
  const detector = require('../src/content/dom-detector.js');
  const enhancer = require('../src/content/dom-enhancer.js');
  globalThis.JustUxDetector = detector;

  try {
    const acadDoc = parseFixtureHtmlToMockDoc(
      `
      <form id="aspnetForm">
        <div class="menuDiv"><ul id="ctl00_MainMenuOnSeat"><li><a href="Reg/AcademicPlan.aspx">الخطة الأكاديمية</a></li></ul></div>
        <div class="mainContent">
          <fieldset>
            <legend>الخطة الأكاديمية</legend>
            <div id="ctl00_contentPH_pnlAcademicPlan">
              <div>
                <table id="ctl00_contentPH_gvPlanDesc">
                  <tbody>
                    <tr><th>المتطلب</th><th>عدد الساعات</th></tr>
                    <tr><td>جامعة إجباري</td><td>18</td></tr>
                    <tr><td>قسم إجباري</td><td>69</td></tr>
                  </tbody>
                </table>
              </div>
              <table id="table1">
                <tbody><tr><td>
                  <table id="ctl00_contentPH_schedualGV">
                    <tbody>
                      <tr><th>المتطلب</th><th>&nbsp;</th></tr>
                      <tr>
                        <td>
                          <table id="tableDDL"><tbody>
                            <tr><th colspan="2">جامعة إجباري</th></tr>
                            <tr><td><strong>الساعات</strong></td><td>18</td></tr>
                          </tbody></table>
                        </td>
                        <td>
                          <table id="ctl00_contentPH_schedualGV_ctl02_couGV"><tbody>
                            <tr><td>
                              <table id="coursesTbl"><tbody>
                                <tr>
                                  <td><strong>رقم السطر :</strong> 821104</td>
                                  <td><strong>المساق :</strong> التربية الوطنية</td>
                                  <td><strong>الساعات :</strong> 3</td>
                                  <td><strong>الحد الأدنى من الساعات المقطوعة :</strong> 0</td>
                                </tr>
                                <tr><td colspan="4">
                                  <table id="ctl00_contentPH_schedualGV_ctl02_couGV_ctl03_PreGV"><tbody>
                                    <tr><td>821100</td><td>مكافئ</td><td>القيادة والمسؤولية</td><td>3</td></tr>
                                  </tbody></table>
                                </td></tr>
                              </tbody></table>
                            </td></tr>
                          </tbody></table>
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <table id="tableDDL"><tbody>
                            <tr><th colspan="2">قسم إجباري</th></tr>
                            <tr><td><strong>الساعات</strong></td><td>69</td></tr>
                          </tbody></table>
                        </td>
                        <td>
                          <table id="ctl00_contentPH_schedualGV_ctl03_couGV"><tbody>
                            <tr><td>
                              <table id="coursesTbl"><tbody>
                                <tr>
                                  <td><strong>رقم السطر :</strong> 1714991</td>
                                  <td><strong>المساق :</strong> مشروع تخرج</td>
                                  <td><strong>الساعات :</strong> 3</td>
                                  <td><strong>الحد الأدنى من الساعات المقطوعة :</strong> 90</td>
                                </tr>
                                <tr><td colspan="4">
                                  <table id="ctl00_contentPH_schedualGV_ctl03_couGV_ctl02_PreGV"><tbody>
                                    <tr><td>1713111</td><td>سابق نجاح</td><td>هندسة برمجيات</td><td>3</td></tr>
                                  </tbody></table>
                                </td></tr>
                              </tbody></table>
                            </td></tr>
                          </tbody></table>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </td></tr></tbody>
              </table>
            </div>
          </fieldset>
        </div>
      </form>
    `,
      '/stuservices/Student/Reg/AcademicPlan.aspx',
    );

    globalThis.document = acadDoc;
    const parsedTree = enhancer.parseAcademicPlanTree(acadDoc);
    assert.ok(parsedTree);
    assert.equal(parsedTree.totalHours, 87);
    assert.equal(parsedTree.totalCourses, 2);
    assert.equal(parsedTree.categories.length, 2);
    assert.equal(
      parsedTree.categories[0].courses[0].relations[0].tier,
      'equivalent',
    );
    assert.equal(parsedTree.categories[1].courses[0].minHoursNum, 90);
    assert.equal(
      parsedTree.categories[1].courses[0].relations[0].tier,
      'prereq',
    );

    enhancer.applyEnhancements(acadDoc, {
      enabled: true,
      theme: 'light',
      sidebarSearch: true,
      enhancedTables: true,
    });

    const app = acadDoc.getElementById('just-ux-acadplan-app');
    assert.ok(app, 'AcademicPlan explorer renders inside pnlAcademicPlan');
    assert.equal(acadDoc.querySelectorAll('.just-ux-acadplan-cat').length, 2);
    assert.equal(acadDoc.querySelectorAll('.just-ux-acadplan-card').length, 2);
    assert.equal(
      acadDoc.querySelectorAll('.just-ux-acadplan-min-badge').length,
      1,
      'Only non-zero min standing (>0) renders badge',
    );
    assert.equal(
      acadDoc.querySelectorAll('.just-ux-acadplan-rel-item').length,
      2,
    );

    // Filter by "Has Prerequisites"
    const prereqFilterBtn = app.querySelector('.is-rel-filter');
    assert.ok(prereqFilterBtn);
    prereqFilterBtn.click();
    assert.equal(
      acadDoc
        .querySelectorAll('.just-ux-acadplan-card')
        .filter((c) => c.style.display !== 'none').length,
      1,
    );

    // Clear relation filter then toggle Collapse All
    prereqFilterBtn.click();
    const collapseBtn = app.querySelector('.just-ux-acadplan-btn');
    collapseBtn.click();
    assert.equal(
      acadDoc.querySelectorAll('.just-ux-acadplan-cat.is-open').length,
      0,
    );

    // Switch to Table View reveals native tables
    const table1 = acadDoc.getElementById('table1');
    assert.equal(
      table1.classList.contains('just-ux-acadplan-raw-hidden'),
      true,
    );
    app.querySelector('.just-ux-lastreg-toggle-btn').click();
    assert.equal(
      table1.classList.contains('just-ux-acadplan-raw-hidden'),
      false,
    );

    // Clean teardown removes everything
    enhancer.destroyEnhancements(acadDoc);
    assert.equal(
      acadDoc.querySelectorAll('[data-just-ux-injected="true"]').length,
      0,
    );
    assert.equal(
      table1.classList.contains('just-ux-acadplan-raw-hidden'),
      false,
    );
  } finally {
    delete globalThis.document;
    delete globalThis.Node;
    delete globalThis.JustUxDetector;
  }
});

test('Home Dashboard moves auto-opened jQuery UI survey/notice popups into Notices section without blocking or deleting DOM nodes', async () => {
  globalThis.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
  const detector = require('../src/content/dom-detector.js');
  const parsers = require('../src/content/portal-parsers.js');
  const dataLayer = require('../src/content/portal-data.js');
  const dashboard = require('../src/content/dashboard-home.js');
  const enhancer = require('../src/content/dom-enhancer.js');

  globalThis.JustUxDetector = detector;
  globalThis.JustUxPortalParsers = parsers;
  globalThis.JustUxPortalData = dataLayer;
  globalThis.JustUxDashboard = dashboard;

  let memLocal = {
    justUxPortalData: { pinnedPages: [], recentPages: [], absences: {}, dismissedNotices: {} },
    justUxDashboardCache: {
      cacheVersion: 3,
      scopeId: '',
      tspdBlockedUntil: Date.now() + 600000,
      lastBlockReason: 'tspd',
      seenMessagesHash: '',
      sources: {}
    }
  };
  globalThis.browser = {
    runtime: { getManifest: () => ({ version: '1.1.2' }) },
    storage: {
      local: {
        get: async (q) => Object.fromEntries(Object.keys(q).map((k) => [k, memLocal[k] ?? q[k]])),
        set: async (items) => { Object.assign(memLocal, items); }
      },
      sync: { get: async (q) => q, set: async () => {} }
    }
  };
  delete require.cache[require.resolve('../src/compat/browser-api.js')];
  globalThis.JustUxCompat = require('../src/compat/browser-api.js');

  try {
    const popHomeDoc = parseFixtureHtmlToMockDoc(`
      <form id="aspnetForm">
        <div class="InfoDiv"><span id="ctl00_nameLbl">[NAME]</span><span id="ctl00_lblStuNo">[ID]</span></div>
        <div class="columnsWrapper">
          <div class="menuDiv"><ul id="ctl00_MainMenuOnSeat"><li><a href="Default.aspx">الصفحة الرئيسية</a></li></ul></div>
          <div class="mainContent">
            <table id="table1"><tr><td><span class="NotificationSpan">إعلان مايكروسوفت المجاني</span></td></tr></table>
          </div>
        </div>
        <div class="ui-dialog" style="display:block">
          <div class="ui-dialog-titlebar">
            <span class="ui-dialog-title">استبانة حول نماذج التدريس الثلاثة المعتمدة</span>
            <a href="#" class="ui-dialog-titlebar-close">close</a>
          </div>
          <div id="divMoheSurvey" class="ui-dialog-content">
            يرجى التكرم بتعبئة الرابط التالي لاستبانة علمية من هيئة اعتماد مؤسسات التعليم العالي.
            <a href="https://docs.google.com/forms/d/sample/preview">رابط الإستبانة</a>
          </div>
        </div>
      </form>
      <div class="ui-widget-overlay"></div>
    `, '/stuservices/Student/Default.aspx');

    let closeClicked = false;
    const dialogEl = popHomeDoc.querySelector('.ui-dialog');
    const closeAnchor = popHomeDoc.querySelector('.ui-dialog-titlebar-close');
    closeAnchor.addEventListener('click', () => {
      closeClicked = true;
      dialogEl.style.display = 'none';
    });

    globalThis.document = popHomeDoc;
    enhancer.applyEnhancements(popHomeDoc, { enabled: true, theme: 'light', sidebarSearch: true, showQuickServices: true, enhancedTables: true });
    await new Promise((r) => setTimeout(r, 20));

    assert.equal(closeClicked, true, 'Auto-opened popup must be closed via .ui-dialog-titlebar-close');
    assert.equal(dialogEl.style.display, 'none', 'Blocking dialog is hidden');
    assert.equal(
      popHomeDoc.querySelector('.ui-widget-overlay').classList.contains('just-ux-home-modal-hidden'),
      true,
      'Overlay backdrop is cleared reversibly'
    );

    const noticeItems = popHomeDoc.querySelectorAll('.just-ux-dash-notice-item');
    assert.equal(noticeItems.length, 2, 'Popup notice + static announcement both appear in Notices section');
    assert.equal(noticeItems[0].classList.contains('is-survey'), true, 'Survey popup uses survey notice styling');
    assert.ok(
      noticeItems[0].querySelector('.just-ux-dash-notice-title').textContent.includes('نماذج التدريس'),
      'Popup title moves into Notice card'
    );
    assert.ok(
      noticeItems[0].querySelector('.just-ux-dash-inline-link').getAttribute('href').includes('docs.google.com/forms'),
      'Survey link preserved inside Notices card'
    );
    assert.ok(popHomeDoc.getElementById('divMoheSurvey'), 'Native dialog DOM remains safely inside aspnetForm');

    enhancer.destroyEnhancements(popHomeDoc);
    assert.equal(
      popHomeDoc.querySelector('.ui-widget-overlay').classList.contains('just-ux-home-modal-hidden'),
      false,
      'Reversible hidden class cleaned on teardown'
    );
  } finally {
    delete globalThis.document;
    delete globalThis.Node;
    delete globalThis.JustUxDetector;
    delete globalThis.JustUxPortalParsers;
    delete globalThis.JustUxPortalData;
    delete globalThis.JustUxDashboard;
    delete globalThis.JustUxCompat;
    delete globalThis.browser;
  }
});
