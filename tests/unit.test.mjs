import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');

test('Build outputs exist and reference valid files for root and all target browsers', async () => {
  const rootManifest = JSON.parse(await fs.readFile(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.equal(rootManifest.manifest_version, 3, 'root manifest.json should use MV3');
  await fs.access(path.join(ROOT, rootManifest.action.default_popup));

  const targets = ['chrome', 'edge', 'brave', 'opera', 'firefox'];
  for (const target of targets) {
    const targetDir = path.join(ROOT, 'dist', target);
    const manifestPath = path.join(targetDir, 'manifest.json');
    const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));

    assert.equal(manifest.manifest_version, 3, `${target} should use MV3`);
    assert.ok(manifest.name.length <= 45, `${target} name exceeds 45 chars`);
    assert.ok((manifest.short_name || '').length <= 12, `${target} short_name exceeds 12 chars`);
    assert.ok(manifest.description.length <= 132, `${target} description exceeds 132 chars`);
    assert.ok(manifest.action?.default_popup, `${target} missing default_popup`);
    await fs.access(path.join(targetDir, manifest.action.default_popup));

    if (target === 'firefox') {
      assert.ok(Array.isArray(manifest.background?.scripts), 'Firefox should use background.scripts');
      assert.ok(manifest.browser_specific_settings?.gecko?.id, 'Firefox should define gecko id');
    } else {
      assert.equal(
        manifest.background?.service_worker,
        'src/background/service-worker.js',
        `${target} should use service_worker`
      );
    }

    for (const cs of manifest.content_scripts) {
      for (const file of [...cs.css, ...cs.js]) {
        await fs.access(path.join(targetDir, file));
      }
    }

    await fs.access(path.join(targetDir, 'assets/fonts/cairo-arabic-400.woff2'));
    await fs.access(path.join(targetDir, 'assets/fonts/cairo-arabic-700.woff2'));
  }
});

test('JustUxCompat works across callback-based chrome.* and promise-based browser.*', async () => {
  const compat = require('../src/compat/browser-api.js');

  // Test Chrome callback style
  globalThis.chrome = {
    runtime: { lastError: null, getManifest: () => ({ version: '1.0.0' }) },
    storage: {
      sync: {
        get: (keys, cb) => cb({ justUxSettings: { enabled: true, theme: 'dark' } }),
        set: (_items, cb) => cb()
      }
    }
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
        get: async () => ({ justUxSettings: { enabled: false, theme: 'light' } }),
        set: async () => {}
      }
    }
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
        }
      }
    }
  };

  const storage = require('../src/utils/storage.js');
  const defaults = await storage.ensureDefaults();
  assert.equal(defaults.enabled, true);
  assert.equal(defaults.theme, 'light');

  const invalidNormalized = storage.normalizeSettings({ enabled: 'yes', theme: 'neon', popupLang: 'fr' });
  assert.equal(invalidNormalized.enabled, true);
  assert.equal(invalidNormalized.theme, 'light');
  assert.equal(invalidNormalized.popupLang, 'auto');

  const saved = await storage.saveSettings({ theme: 'dark', sidebarSearch: false, popupLang: 'ar' });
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
      remove: (...cls) => cls.forEach((c) => classSet.delete(c))
    },
    setAttribute: (k, v) => attrs.set(k, v),
    removeAttribute: (k) => attrs.delete(k)
  };

  theme.applyRootClasses(fakeRoot, { enabled: true, theme: 'dark', enhancedTables: true }, 'rtl');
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
      name === 'src' ? '/stuservices/images/just_logo_new_ar.png' : name === 'alt' ? 'JUST Logo' : '',
    classList: { contains: () => false }
  };
  const langIcon = {
    tagName: 'IMG',
    getAttribute: (name) =>
      name === 'src' ? '/stuservices/images/En_lang_icon.png' : name === 'alt' ? 'English' : '',
    classList: { contains: () => false }
  };

  assert.equal(detector.isUniversityLogo(arLogo), true);
  assert.equal(detector.isUniversityLogo(langIcon), false);

  assert.equal(enhancer.normalizeSearchText('الإمتحانات الإلكترونية'), 'الامتحانات الالكترونيه');
  assert.equal(enhancer.normalizeSearchText('استثناءات التسجيل'), 'استثناءات التسجيل');
});

test('CSS includes login grid, mobile stacking, and OnlineExamSchedule rules', async () => {
  const css = await fs.readFile(path.join(ROOT, 'src', 'content', 'styles.css'), 'utf8');
  assert.ok(css.includes('.just-ux-login-page'), 'Missing login grid class');
  assert.ok(css.includes('.just-ux-login-app-bar'), 'Missing login app bar fix');
  assert.ok(css.includes('.just-ux-exam-schedule'), 'Missing OnlineExamSchedule class');
  assert.ok(css.includes('.just-ux-exam-card'), 'Missing exam summary card class');
  assert.ok(css.includes('.just-ux-last-reg'), 'Missing lastregisterdcourses class');
  assert.ok(css.includes('.just-ux-lastreg-grid'), 'Missing lastregisterdcourses grid layout class');
  assert.ok(css.includes('body.just-ux-popup-page'), 'Missing Attendance popup class');
  assert.ok(css.includes('.ui-dialog table[id^="ctl00_"]'), 'Missing dialog table styling');
  assert.ok(css.includes('tr:not([style*="background" i])'), 'Missing StudentCard semantic row guard');
  assert.ok(css.includes('.just-ux-marks-workspace'), 'Missing Split Workspace Grid class');
  assert.ok(css.includes('.just-ux-sem-grid'), 'Missing 2-column Semesters selector Grid class');
  assert.ok(css.includes('.just-ux-marks-semesters.is-accordion'), 'Missing <=1024px vertical accordion class');
  assert.ok(css.includes('select.just-ux-filter-select'), 'Missing all-in-one filter range select class');
  assert.ok(css.includes('.just-ux-marks-table'), 'Missing simple marks table class');
  assert.ok(!css.includes('just-ux-marks-toolbar,\n  html.just-ux-enabled .just-ux-marks-alert'), 'Print block should be removed for marks.aspx');
  assert.ok(css.includes('.just-ux-subpage-header'), 'Missing subpage header strip styles');
  assert.ok(css.includes('.just-ux-notice-pill'), 'Missing collapsible notice pill styles');
  assert.ok(css.includes('.just-ux-nav-shortcuts'), 'Missing sidebar shortcuts panel styles');
  assert.ok(!css.includes('.just-ux-lastreg-abs-strip'), 'Absence tracker strip should be removed');
  assert.ok(!css.includes('.just-ux-attend-tracker'), 'Attendance popup tracker should be removed');
  assert.ok(css.includes('.just-ux-plan-bar'), 'Missing plan search/filter bar styles');
  assert.ok(css.includes('.just-ux-plan-search-wrap'), 'Missing enhanced plan search wrapper styles');
  assert.ok(css.includes('input[type="search"]'), 'Missing global search input form styling');
  assert.ok(css.includes('.just-ux-target-calc'), 'Missing target GPA calculator styles');
});

test('dom-enhancer exports applyEnhancements and destroyEnhancements safely', async () => {
  const enhancerSrc = await fs.readFile(path.join(ROOT, 'src', 'content', 'dom-enhancer.js'), 'utf8');
  assert.ok(enhancerSrc.includes('function enhanceLoginPage'), 'Missing enhanceLoginPage');
  assert.ok(enhancerSrc.includes('function enhanceOnlineExamSchedule'), 'Missing enhanceOnlineExamSchedule');
  assert.ok(enhancerSrc.includes('function enhanceLastRegisteredCourses'), 'Missing enhanceLastRegisteredCourses');
  assert.ok(enhancerSrc.includes('function enhanceSubpageHeader'), 'Missing enhanceSubpageHeader');
  assert.ok(enhancerSrc.includes('function enhanceCollapsibleNotices'), 'Missing enhanceCollapsibleNotices');
  assert.ok(enhancerSrc.includes('function enhancePlanProgressPages'), 'Missing enhancePlanProgressPages');
  assert.ok(enhancerSrc.includes("'just-ux-login-page'"), 'Missing login teardown class');
  assert.ok(enhancerSrc.includes("'just-ux-exam-schedule'"), 'Missing exam schedule teardown class');
  assert.ok(enhancerSrc.includes("'just-ux-lastreg-raw-hidden'"), 'Missing lastregisterdcourses hidden class teardown');
  assert.ok(enhancerSrc.includes("'just-ux-lastreg-row-hidden'"), 'Missing lastregisterdcourses row teardown');
  assert.ok(enhancerSrc.includes("'just-ux-promoted-hidden'"), 'Missing subpage header promoted hidden teardown');
  assert.ok(enhancerSrc.includes("'just-ux-notice-banner'"), 'Missing notice banner teardown');
  assert.ok(enhancerSrc.includes("'just-ux-notice-minimized'"), 'Missing notice minimized teardown');
  assert.ok(enhancerSrc.includes("'just-ux-plan-hidden'"), 'Missing plan filter hidden teardown');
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
        }
      },
      sync: {
        get: async (q) => q,
        set: async () => {}
      }
    }
  };

  delete require.cache[require.resolve('../src/compat/browser-api.js')];
  delete require.cache[require.resolve('../src/utils/storage.js')];
  const storage = require('../src/utils/storage.js');

  const normalized = storage.normalizePortalData({
    pinnedPages: Array.from({ length: 12 }, (_, i) => ({ key: `k${i}`, href: `/p${i}`, label: `P${i}` })).concat([{ key: '  ' }]),
    recentPages: Array.from({ length: 10 }, (_, i) => ({ key: `r${i}`, href: `/r${i}`, label: `R${i}`, ts: i })),
    absences: { 'course:101': { count: 99, credits: -4, updatedAt: 5 } },
    dismissedNotices: { 'default:notice:0': { minimized: true, untilTs: 123456 } }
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
      { textContent: 'الحالة الفصلية: على لائحة الشرف' }
    ]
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
      courses: [{ uid: 's0-r0', id: '2510990', credits: 3, points: null, grade: '', result: 'معفى', isExempt: true, isFailed: false }]
    },
    {
      index: 1,
      name: 'Sem 1',
      semGpa: 0.5,
      cumGpa: 0.5,
      rating: 'ضعيف',
      standing: 'بلا',
      isExemptGroup: false,
      courses: [{ uid: 's1-r0', id: '821024', credits: 3, points: 0.5, grade: 'F', result: 'راسب', isExempt: false, isFailed: true, isRetakenOlder: true }]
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
        { uid: 's2-r0', id: '821024', credits: 3, points: 1.5, grade: 'D-', result: 'ناجح', isExempt: false, isFailed: false },
        { uid: 's2-r1', id: '821013', credits: 3, points: 4.0, grade: 'A', result: 'ناجح', isExempt: false, isFailed: false }
      ]
    }
  ];

  const stats = marks.computeStats(sampleSemesters, {}, []);
  assert.equal(stats.earnedCredits, 6);
  assert.equal(stats.exemptedCredits, 3);
  assert.equal(stats.honorCount, 1);
  // (1.5*3 + 4.0*3) / 6 = 2.75 (older F 0.50 is excluded)
  assert.equal(stats.simulatedCumGpa, 2.75);

  // Simulator override changing D- to A+
  const simStats = marks.computeStats(sampleSemesters, { 's2-r0': 'A+' }, [{ name: 'Future', credits: 3, grade: 'A' }]);
  // (4.2*3 + 4.0*3 + 4.0*3) / 9 = 4.07
  assert.equal(simStats.simulatedCumGpa, 4.07);

  // Filter range & status checks (preset range, custom min/max range, and inverted bounds)
  assert.equal(marks.courseMatchesFilter(sampleSemesters[0].courses[0], 'range:F:A+', ''), false);
  assert.equal(marks.courseMatchesFilter(sampleSemesters[1].courses[0], 'range:F:C', ''), true);
  assert.equal(marks.courseMatchesFilter(sampleSemesters[2].courses[0], { filter: 'custom', rangeMin: 'D-', rangeMax: 'B' }, ''), true);
  assert.equal(marks.courseMatchesFilter(sampleSemesters[2].courses[1], { filter: 'custom', rangeMin: 'B', rangeMax: 'D-' }, ''), false);
  assert.equal(marks.courseMatchesFilter(sampleSemesters[0].courses[0], 'exempt', ''), true);

  // Per-semester target GPA calculator checks
  assert.equal(stats.totalGradedCreditsForGpa, 6);
  assert.equal(stats.totalQualityPoints, 16.5);

  const reachable = marks.calculateTargetSemesterGpa({
    targetCumGpa: 3.15,
    nextCredits: 15,
    currentPoints: stats.totalQualityPoints,
    currentCredits: stats.totalGradedCreditsForGpa
  });
  assert.equal(reachable.status, 'achievable');
  assert.equal(reachable.achievable, true);
  assert.equal(reachable.requiredGpa, 3.31);

  const impossible = marks.calculateTargetSemesterGpa({
    targetCumGpa: 4.0,
    nextCredits: 15,
    currentPoints: stats.totalQualityPoints,
    currentCredits: stats.totalGradedCreditsForGpa
  });
  assert.equal(impossible.status, 'unreachable');
  assert.equal(impossible.achievable, false);
  assert.equal(impossible.maxReachableCumGpa, 3.79);

  const alreadyMet = marks.calculateTargetSemesterGpa({
    targetCumGpa: 1.4,
    nextCredits: 15,
    currentPoints: 30,
    currentCredits: 10
  });
  assert.equal(alreadyMet.status, 'already_achieved');
  assert.equal(alreadyMet.achievable, true);

  const exactMinFloor = marks.calculateTargetSemesterGpa({
    targetCumGpa: 1.5,
    nextCredits: 15,
    currentPoints: 30,
    currentCredits: 10
  });
  assert.equal(exactMinFloor.status, 'achievable');
  assert.equal(exactMinFloor.requiredGpa, 0.5);

  // English Dean's Honor List detection
  const enHonors = marks.computeStats(
    [{ isExemptGroup: false, standing: "Dean's Honor List", cumGpa: 3.9, courses: [] }],
    null,
    null
  );
  assert.equal(enHonors.honorCount, 1);
});

test('Popup uses bundled Cairo font, dua reminder, and removed features guide page', async () => {
  const popupHtml = await fs.readFile(path.join(ROOT, 'src', 'popup', 'popup.html'), 'utf8');
  const popupCss = await fs.readFile(path.join(ROOT, 'src', 'popup', 'popup.css'), 'utf8');
  const popupJs = await fs.readFile(path.join(ROOT, 'src', 'popup', 'popup.js'), 'utf8');
  const swJs = await fs.readFile(path.join(ROOT, 'src', 'background', 'service-worker.js'), 'utf8');
  assert.ok(popupCss.includes("font-family: 'Cairo'") && popupCss.includes('cairo-arabic-400.woff2'), 'Popup CSS must load bundled Cairo font');
  assert.ok(popupHtml.includes('dua-reminder') && popupHtml.includes('ادعولي ولوالداي بالرحمة'), 'Popup HTML must include heart dua reminder');
  assert.ok(popupJs.includes('duaReminder'), 'Popup JS must include duaReminder translations');
  assert.ok(!popupHtml.includes('openFeaturesBtn'), 'Features button should be removed from popup');
  assert.ok(!swJs.includes('JUST_UX_OPEN_FEATURES'), 'Open features handler should be removed from service worker');
  await assert.rejects(fs.access(path.join(ROOT, 'src', 'features', 'features.html')));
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
    const toDataAttr = (prop) => `data-${String(prop).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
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
      }
    });
    el.style = { display: '' };
    el.value = '';
    el.checked = false;
    el.selected = false;
    el._listeners = new Map();
    const classSet = new Set();
    el.classList = {
      add: (...c) => { c.forEach((x) => x && classSet.add(x)); el.attributes.set('class', [...classSet].join(' ')); },
      remove: (...c) => { c.forEach((x) => classSet.delete(x)); el.attributes.set('class', [...classSet].join(' ')); },
      toggle: (x, force) => {
        const has = classSet.has(x);
        const next = typeof force === 'boolean' ? force : !has;
        if (next) classSet.add(x); else classSet.delete(x);
        el.attributes.set('class', [...classSet].join(' '));
        return next;
      },
      contains: (x) => classSet.has(x)
    };
    Object.defineProperty(el, 'className', {
      get: () => [...classSet].join(' '),
      set: (val) => {
        classSet.clear();
        String(val || '').split(/\s+/).filter(Boolean).forEach((c) => classSet.add(c));
        el.attributes.set('class', [...classSet].join(' '));
      }
    });
    Object.defineProperty(el, 'id', {
      get: () => el.attributes.get('id') || '',
      set: (val) => el.attributes.set('id', String(val))
    });
    Object.defineProperty(el, 'previousElementSibling', {
      get: () => {
        if (!el.parentNode) return null;
        const idx = el.parentNode.children.indexOf(el);
        return idx > 0 ? el.parentNode.children[idx - 1] : null;
      }
    });
    Object.defineProperty(el, 'nextSibling', {
      get: () => {
        if (!el.parentNode) return null;
        const idx = el.parentNode.childNodes.indexOf(el);
        return idx >= 0 && idx < el.parentNode.childNodes.length - 1 ? el.parentNode.childNodes[idx + 1] : null;
      }
    });
    Object.defineProperty(el, 'firstChild', {
      get: () => el.childNodes[0] || null
    });
    Object.defineProperty(el, 'textContent', {
      get: () => el._text !== undefined ? el._text : el.childNodes.map((c) => c.nodeType === 3 ? c.textContent : c.textContent).join(''),
      set: (val) => { el._text = String(val ?? ''); el.children = []; el.childNodes = []; }
    });
    el.setAttribute = (k, v) => {
      el.attributes.set(k, String(v));
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        el.dataset[camel] = String(v);
      }
    };
    el.getAttribute = (k) => el.attributes.has(k) ? el.attributes.get(k) : null;
    el.removeAttribute = (k) => el.attributes.delete(k);
    el.addEventListener = (type, fn) => {
      if (!el._listeners.has(type)) el._listeners.set(type, []);
      el._listeners.get(type).push(fn);
    };
    el.dispatchEvent = (ev) => {
      const list = el._listeners.get(ev.type) || [];
      list.forEach((fn) => fn(ev));
    };
    el.click = () => el.dispatchEvent({ type: 'click', preventDefault: () => {}, stopPropagation: () => {} });
    el.appendChild = (child) => {
      if (child.parentNode && child.parentNode.removeChild) child.parentNode.removeChild(child);
      child.parentNode = el;
      child.parentElement = el;
      if (child.nodeType !== 3) el.children.push(child);
      el.childNodes.push(child);
      if (el.tagName === 'SELECT' && child.tagName === 'OPTION' && (child.selected || el.children.length === 1)) {
        el.value = child.value;
      }
      return child;
    };
    el.insertBefore = (newNode, refNode) => {
      if (!refNode) return el.appendChild(newNode);
      if (newNode.parentNode && newNode.parentNode.removeChild) newNode.parentNode.removeChild(newNode);
      newNode.parentNode = el;
      newNode.parentElement = el;
      const cnIdx = el.childNodes.indexOf(refNode);
      el.childNodes.splice(cnIdx >= 0 ? cnIdx : el.childNodes.length, 0, newNode);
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
    el.remove = () => { if (el.parentNode) el.parentNode.removeChild(el); };
    el.replaceChildren = () => { el.children = []; el.childNodes = []; el._text = undefined; };

    function matchesSimple(node, sel) {
      if (!node || node.nodeType === 3) return false;
      const s = sel.trim();
      if (!s) return false;
      const parts = s.split(',').map((p) => p.trim()).filter(Boolean);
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
      if (s === 'table' || /^[a-z0-9]+$/i.test(s)) return node.tagName === s.toUpperCase();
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
      if (tagAttrOnly) return node.tagName === tagAttrOnly[1].toUpperCase() && node.attributes.has(tagAttrOnly[2]);
      const tagAttr = s.match(/^([a-z0-9]+)\[([^\]=~*^$]+)="([^"]*)"\]$/i);
      if (tagAttr) return node.tagName === tagAttr[1].toUpperCase() && (node.getAttribute(tagAttr[2]) || '') === tagAttr[3];
      const tagIdPrefix = s.match(/^table\[id\^="([^"]+)"\]$/i);
      if (tagIdPrefix) return node.tagName === 'TABLE' && node.id.startsWith(tagIdPrefix[1]);
      const tagIdSuffix = s.match(/^table\[id\$="([^"]+)"\]$/i);
      if (tagIdSuffix) return node.tagName === 'TABLE' && node.id.endsWith(tagIdSuffix[1]);
      const tagCls = s.match(/^([a-z0-9]+)\.([a-z0-9_-]+)$/i);
      if (tagCls) return node.tagName === tagCls[1].toUpperCase() && node.classList.contains(tagCls[2]);
      const tagId = s.match(/^([a-z0-9]+)#([a-z0-9_-]+)$/i);
      if (tagId) return node.tagName === tagId[1].toUpperCase() && node.id === tagId[2];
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
      search
    },
    title: 'JUST Portal',
    _listeners: new Map(),
    addEventListener: (t, fn) => {
      if (!doc._listeners.has(t)) doc._listeners.set(t, []);
      doc._listeners.get(t).push(fn);
    },
    dispatchEvent: (ev) => (doc._listeners.get(ev.type) || []).forEach((fn) => fn(ev)),
    createElement: (tag) => parseAttrs({ nodeType: 1 }, tag),
    createElementNS: (_ns, tag) => parseAttrs({ nodeType: 1 }, tag),
    createTextNode: (txt) => ({ nodeType: 3, textContent: String(txt) })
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
    const orderDoc = createMockDom('/stuservices/Student/Reg/Documents/OrderDocuments.aspx');
    globalThis.document = orderDoc;
    const menuDiv = orderDoc.createElement('div'); menuDiv.className = 'menuDiv';
    const menuUl = orderDoc.createElement('ul'); menuUl.id = 'ctl00_MainMenuOnSeat';
    menuDiv.appendChild(menuUl);
    const mainDiv = orderDoc.createElement('div'); mainDiv.className = 'mainContent';
    const actionNotice = orderDoc.createElement('div'); actionNotice.className = 'NotificationSpan';
    actionNotice.appendChild(orderDoc.createElement('input'));
    const textNotice = orderDoc.createElement('div'); textNotice.className = 'NotificationSpan';
    textNotice.textContent = 'تنبيه هام بخصوص استلام الوثائق';
    mainDiv.appendChild(actionNotice);
    mainDiv.appendChild(textNotice);
    orderDoc.body.appendChild(menuDiv);
    orderDoc.body.appendChild(mainDiv);

    enhancer.applyEnhancements(orderDoc, { sidebarSearch: true, enhancedTables: true, showQuickServices: true });
    assert.equal(orderDoc.querySelectorAll('.just-ux-notice-pill').length, 1, 'Only informational NoticeSpan gets pill');
    assert.equal(actionNotice.classList.contains('just-ux-notice-banner'), false, 'Button NoticeSpan must remain untouched');
    assert.equal(textNotice.classList.contains('just-ux-notice-banner'), true);
    enhancer.destroyEnhancements(orderDoc);
    assert.equal(orderDoc.querySelectorAll('[data-just-ux-injected="true"]').length, 0, 'All injected nodes removed');

    // 2. TracePlan.aspx filter + subpage header promotion & restore
    const traceDoc = createMockDom('/stuservices/Student/Reg/TracePlan.aspx');
    globalThis.document = traceDoc;
    const tMenu = traceDoc.createElement('div'); tMenu.className = 'menuDiv';
    const tUl = traceDoc.createElement('ul'); tUl.id = 'ctl00_MainMenuOnSeat';
    tMenu.appendChild(tUl);
    const tMain = traceDoc.createElement('div'); tMain.className = 'mainContent';
    const fsEl = traceDoc.createElement('fieldset');
    const legEl = traceDoc.createElement('legend'); legEl.textContent = 'المساقات المتبقية';
    const gv = traceDoc.createElement('table'); gv.id = 'ctl00_contentPH_gvRequiredCoursesToCompletePlan';
    const makeRow = (docRef, vals) => {
      const tr = docRef.createElement('tr');
      vals.forEach((v) => { const td = docRef.createElement('td'); td.textContent = v; tr.appendChild(td); });
      return tr;
    };
    const r1 = makeRow(traceDoc, ['1', 'اجباري تخصص', '0', '101', 'Algorithms', '3', 'عادي']);
    const r2 = makeRow(traceDoc, ['2', 'اجباري كلية', '0', '102', 'Calculus', '3', 'عادي']);
    gv.appendChild(r1); gv.appendChild(r2);
    fsEl.appendChild(legEl); fsEl.appendChild(gv); tMain.appendChild(fsEl);
    traceDoc.body.appendChild(tMenu); traceDoc.body.appendChild(tMain);

    enhancer.applyEnhancements(traceDoc, { sidebarSearch: true, enhancedTables: true, showQuickServices: true });
    assert.ok(traceDoc.querySelector('.just-ux-subpage-header'), 'Subpage header injected');
    assert.equal(legEl.classList.contains('just-ux-promoted-hidden'), true, 'Original legend promoted safely');
    const pills = traceDoc.querySelectorAll('.just-ux-plan-pill');
    assert.equal(pills.length, 3, 'All + 2 categories generated');
    pills[1].click();
    assert.equal(r1.classList.contains('just-ux-plan-hidden'), false);
    assert.equal(r2.classList.contains('just-ux-plan-hidden'), true);
    enhancer.destroyEnhancements(traceDoc);
    assert.equal(r2.classList.contains('just-ux-plan-hidden'), false, 'Hidden filter class cleaned on teardown');
    assert.equal(legEl.classList.contains('just-ux-promoted-hidden'), false, 'Legend restored on teardown');

    // 3. Popup/Attendance.aspx: body styles applied cleanly without absence tracker widget
    const attDoc = createMockDom('/stuservices/Student/Popup/Attendance.aspx', '?lineno=105');
    globalThis.document = attDoc;
    const form1 = attDoc.createElement('form'); form1.id = 'form1';
    const attFs = attDoc.createElement('fieldset');
    const attGv = attDoc.createElement('table'); attGv.id = 'stuAttendGV';
    attFs.appendChild(attGv); form1.appendChild(attFs); attDoc.body.appendChild(form1);

    enhancer.applyEnhancements(attDoc, { sidebarSearch: true, enhancedTables: true, showQuickServices: true });
    assert.equal(attDoc.body.classList.contains('just-ux-popup-page'), true, 'Popup body styling applied');
    assert.equal(attDoc.querySelector('.just-ux-attend-tracker'), null, 'Absence tracker widget removed');
    enhancer.destroyEnhancements(attDoc);
    assert.equal(attDoc.body.classList.contains('just-ux-popup-page'), false, 'Popup class removed on teardown');

    // 4. StudentCard.aspx status filtering & hidden section auto-expand/restore (without summary hours pill)
    const cardDoc = createMockDom('/stuservices/Student/Reg/StudentCard.aspx');
    globalThis.document = cardDoc;
    const cMenu = cardDoc.createElement('div'); cMenu.className = 'menuDiv';
    const cUl = cardDoc.createElement('ul'); cUl.id = 'ctl00_MainMenuOnSeat';
    cMenu.appendChild(cUl);
    const cMain = cardDoc.createElement('div'); cMain.className = 'mainContent';
    const cFs = cardDoc.createElement('fieldset');
    const cSection = cardDoc.createElement('div'); cSection.setAttribute('style', 'display:none'); cSection.style.display = 'none';
    const cTbl = cardDoc.createElement('table'); cTbl.id = 'ctl00_contentPH_gvOriginalPlanCourses';
    const remRow = makeRow(cardDoc, ['CS101', '', '3', '']);
    const regRow = makeRow(cardDoc, ['CS202', '', '3', '']); regRow.setAttribute('style', 'background-color: lightskyblue');
    cTbl.appendChild(remRow); cTbl.appendChild(regRow);
    cSection.appendChild(cTbl); cFs.appendChild(cSection); cMain.appendChild(cFs);
    cardDoc.body.appendChild(cMenu); cardDoc.body.appendChild(cMain);

    enhancer.applyEnhancements(cardDoc, { sidebarSearch: true, enhancedTables: true, showQuickServices: true });
    assert.equal(cardDoc.querySelector('.just-ux-plan-summary'), null, 'StudentCard omits noisy course/hour summary badge');
    assert.ok(cardDoc.querySelector('.just-ux-plan-search-wrap'), 'StudentCard uses enhanced search bar wrapper');
    const cardPills = cardDoc.querySelectorAll('.just-ux-plan-pill');
    assert.equal(cardPills.length, 5, 'StudentCard renders All + 4 status pills');
    cardPills[1].click(); // 'remaining'
    assert.equal(cSection.style.display, 'block', 'Collapsed StudentCard section expands for matching filter');
    assert.equal(remRow.classList.contains('just-ux-plan-hidden'), false);
    assert.equal(regRow.classList.contains('just-ux-plan-hidden'), true);
    enhancer.destroyEnhancements(cardDoc);
    assert.equal(cSection.style.display, 'none', 'Collapsed section original display restored on teardown');

    // 5. English marks_en.aspx rendering + Simulator Target GPA Calculator
    const marksDoc = createMockDom('/stuservices/Student/Reg/marks_en.aspx');
    globalThis.document = marksDoc;
    const mMain = marksDoc.createElement('div'); mMain.className = 'mainContent_En';
    const mFs = marksDoc.createElement('fieldset');
    const pnl = marksDoc.createElement('div'); pnl.id = 'ctl00_contentPH_pnlTranscript';
    const sem = marksDoc.createElement('div'); sem.className = 'sem';
    const sName = marksDoc.createElement('div'); sName.className = 'sem-name'; sName.textContent = 'First 2025/2026';
    const sDet = marksDoc.createElement('div'); sDet.className = 'sem-details';
    ['Semester GPA: 3.50', 'Cumulative GPA: 3.50', 'Rating: Very Good', 'Standing: None'].forEach((line) => {
      const d = marksDoc.createElement('div'); d.textContent = line; sDet.appendChild(d);
    });
    const mTbl = marksDoc.createElement('table');
    mTbl.appendChild(makeRow(marksDoc, ['CS101', '101', 'Programming', '3', '3.50', 'B+', 'Pass']));
    sem.appendChild(sName); sem.appendChild(sDet); sem.appendChild(mTbl);
    pnl.appendChild(sem); mFs.appendChild(pnl); mMain.appendChild(mFs); marksDoc.body.appendChild(mMain);

    marks.enhanceMarksPage(marksDoc, { language: 'en' });
    const appEl = marksDoc.getElementById('just-ux-marks-app');
    assert.equal(appEl.getAttribute('dir'), 'ltr', 'marks_en.aspx sets LTR direction');
    const simCb = marksDoc.querySelector('.just-ux-sim-checkbox');
    simCb.checked = true;
    simCb.dispatchEvent({ type: 'change' });
    assert.ok(marksDoc.querySelector('.just-ux-target-calc'), 'Target GPA Calculator renders inside Simulator panel');
    assert.ok(
      marksDoc.querySelector('.just-ux-target-title').textContent.includes('Target GPA Calculator'),
      'Target Calculator renders localized English title'
    );
    const credOptions = marksDoc.querySelectorAll('.just-ux-target-cred-sel option').map((o) => Number(o.value));
    assert.equal(credOptions.length, 19, 'Target semester credits dropdown supports every integer 3..21');
    assert.equal(credOptions[0], 3);
    assert.equal(credOptions[credOptions.length - 1], 21);
    const targetCredSel = marksDoc.querySelector('.just-ux-target-cred-sel');
    targetCredSel.value = '17';
    targetCredSel.dispatchEvent({ type: 'change' });
    assert.ok(
      marksDoc.querySelector('.just-ux-target-result').textContent.includes('17 cr'),
      'Target Calculator updates live for non-multiple-of-3 credit loads like 17'
    );
  } finally {
    delete globalThis.document;
    delete globalThis.JustUxDetector;
    delete globalThis.JustUxMarks;
  }
});
