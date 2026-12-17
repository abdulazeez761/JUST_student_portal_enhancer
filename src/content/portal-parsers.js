/**
 * Pure, read-only HTML/DOM parsers for JUST Student Services pages.
 * All functions are side-effect-free, defensive against missing selectors,
 * and executable both in browser content scripts and Node.js unit tests.
 */
(function initPortalParsers(globalScope) {
  'use strict';

  function cleanText(raw) {
    return (raw || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function normalizeArabicText(raw) {
    return cleanText(raw)
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه');
  }

  function parseNumber(raw, fallback = null) {
    const cleaned = cleanText(raw).replace(/,/g, '');
    const m = cleaned.match(/-?\d+(?:\.\d+)?/);
    if (!m) return fallback;
    const val = Number.parseFloat(m[0]);
    return Number.isFinite(val) ? val : fallback;
  }

  function hashString(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
  }

  /**
   * Validates raw HTML fetched from JUST portal before parsing.
   * Detects F5 Shape Bot Defense (/TSPD/), session-expired Login redirects, and invalid shells.
   * @param {string} htmlText
   * @param {string} [responseUrl]
   * @returns {{ ok: boolean, reason: 'ok'|'tspd'|'login'|'invalid' }}
   */
  function validatePortalHtml(htmlText, responseUrl = '') {
    const html = String(htmlText || '');
    const urlLow = String(responseUrl || '').toLowerCase();

    if (!html.trim()) {
      return { ok: false, reason: 'invalid' };
    }

    if (
      urlLow.includes('login.aspx') ||
      html.includes('class="LoginDiv"') ||
      html.includes("class='LoginDiv'") ||
      html.includes('ctl00_contentPH_btnLogin') ||
      html.includes('LoginTable')
    ) {
      return { ok: false, reason: 'login' };
    }

    if (urlLow.includes('/tspd/') || html.includes('bobcmn') || html.includes('cf-turnstile')) {
      return { ok: false, reason: 'tspd' };
    }

    const hasMarker =
      html.includes('ctl00_nameLbl') ||
      html.includes('ctl00_MainMenuOnSeat') ||
      html.includes('id="aspnetForm"') ||
      html.includes("id='aspnetForm'");

    if (hasMarker) {
      return { ok: true, reason: 'ok' };
    }

    if (html.includes('/TSPD/') || html.includes('TSPD_101_DID')) {
      return { ok: false, reason: 'tspd' };
    }

    return { ok: false, reason: 'invalid' };
  }

  /**
   * Parses HTML string safely in browser DOMParser or returns document directly if passed.
   * @param {string|Document} input
   * @returns {Document|null}
   */
  function toDocument(input) {
    if (!input) return null;
    if (typeof input === 'object' && typeof input.querySelector === 'function') {
      return input;
    }
    if (typeof input === 'string' && typeof globalScope.DOMParser === 'function') {
      const parser = new globalScope.DOMParser();
      return parser.parseFromString(input, 'text/html');
    }
    return null;
  }

  /**
   * Finds column index by matching header text patterns against <th> or first row cells.
   */
  function findColumnIndex(headerRow, patterns, fallbackIndex) {
    if (!headerRow) return fallbackIndex;
    const cells = Array.from(headerRow.querySelectorAll('th, td'));
    if (cells.length === 0) return fallbackIndex;
    const normPatterns = patterns.map((p) => normalizeArabicText(p));
    for (let i = 0; i < cells.length; i += 1) {
      const txt = normalizeArabicText(cells[i].textContent);
      if (normPatterns.some((pat) => txt === pat || txt.includes(pat))) {
        return i;
      }
    }
    return fallbackIndex;
  }

  function isEmptyGridRow(tr) {
    if (!tr) return true;
    const tds = Array.from(tr.querySelectorAll('td'));
    if (tds.length === 0) return true;
    if (tds.length === 1) {
      const norm = normalizeArabicText(tds[0].textContent);
      if (
        !norm ||
        norm.includes('لا يوجد') ||
        norm.includes('لايوجد') ||
        norm.includes('no data') ||
        norm.includes('no record') ||
        norm.includes('no request') ||
        norm.includes('no message') ||
        norm.includes('no exam')
      ) {
        return true;
      }
    }
    return false;
  }

  /**
   * Parses SemResult/CurrentSemesterResult.aspx
   */
  function parseCurrentSemesterGpa(input) {
    const doc = toDocument(input);
    if (!doc) return { ok: false, semGpa: null, cumGpa: null, cumRank: '', termName: '', releasedGrades: [] };

    const semEl = doc.getElementById('ctl00_contentPH_lblSemAvgWeight');
    const cumEl = doc.getElementById('ctl00_contentPH_lblCumAvgWeight');
    const rankEl = doc.getElementById('ctl00_contentPH_lblCumAvgRank');
    const ddl = doc.getElementById('ctl00_contentPH_ddlSemester');

    if (!semEl && !cumEl && !doc.getElementById('ctl00_contentPH_currentSemResultGV')) {
      return { ok: false, semGpa: null, cumGpa: null, cumRank: '', termName: '', releasedGrades: [] };
    }

    const semGpa = semEl ? parseNumber(semEl.textContent, null) : null;
    const cumGpa = cumEl ? parseNumber(cumEl.textContent, null) : null;
    const cumRank = rankEl ? cleanText(rankEl.textContent) : '';

    let termName = '';
    if (ddl) {
      const opts = Array.from(ddl.querySelectorAll('option'));
      const selOpt = opts.find((o) => o.selected || o.getAttribute('selected') !== null) || opts[0];
      termName = selOpt ? cleanText(selOpt.textContent) : '';
    }

    const releasedGrades = [];
    const gv = doc.getElementById('ctl00_contentPH_currentSemResultGV');
    if (gv) {
      const rows = Array.from(gv.querySelectorAll('tr'));
      const headerRow = rows.find((r) => r.querySelectorAll('th').length > 0);
      const codeCol = findColumnIndex(headerRow, ['رقم السطر', 'رمز المساق', 'course no', 'symbol'], 0);
      const nameCol = findColumnIndex(headerRow, ['اسم المساق', 'course name'], 2);
      const markCol = findColumnIndex(headerRow, ['العلامة', 'mark', 'total'], 6);
      const gradeCol = findColumnIndex(headerRow, ['الرمز', 'grade', 'letter'], 7);
      const resCol = findColumnIndex(headerRow, ['النتيجة', 'result'], 8);

      for (const tr of rows) {
        if (isEmptyGridRow(tr)) continue;
        const tds = Array.from(tr.querySelectorAll('td'));
        if (tds.length < 6) continue;
        const grade = cleanText(tds[gradeCol]?.textContent);
        const mark = cleanText(tds[markCol]?.textContent);
        const result = cleanText(tds[resCol]?.textContent);
        const name = cleanText(tds[nameCol]?.textContent);
        const code = cleanText(tds[codeCol]?.textContent);
        if (name && (grade || mark || result)) {
          releasedGrades.push({ code, name, grade, mark, result, termName });
        }
      }
    }

    return {
      ok: true,
      semGpa,
      cumGpa,
      cumRank,
      termName,
      releasedGrades
    };
  }

  /**
   * Parses Reg/marks.aspx for completed credit hours, GPA trend, and latest graded courses.
   * Excludes failed courses, exempted courses, remedial 0990 courses, and deduplicates retakes.
   */
  function parseMarksHistory(input) {
    const doc = toDocument(input);
    if (!doc) {
      return {
        ok: false,
        completedCredits: 0,
        exemptCredits: 0,
        latestSemGpa: null,
        prevSemGpa: null,
        latestCumGpa: null,
        prevCumGpa: null,
        semDelta: null,
        cumDelta: null,
        latestSemName: '',
        latestCourses: []
      };
    }

    const container = doc.getElementById('ctl00_contentPH_pnlTranscript') || doc;
    const semNodes = Array.from(container.querySelectorAll('.sem'));
    if (semNodes.length === 0) {
      return {
        ok: false,
        completedCredits: 0,
        exemptCredits: 0,
        latestSemGpa: null,
        prevSemGpa: null,
        latestCumGpa: null,
        prevCumGpa: null,
        semDelta: null,
        cumDelta: null,
        latestSemName: '',
        latestCourses: []
      };
    }

    const gradedSemesters = [];
    const latestAttemptByKey = new Map();
    const exemptByKey = new Map();

    for (const semEl of semNodes) {
      const semNameEl = semEl.querySelector('.sem-name');
      const semName = semNameEl ? cleanText(semNameEl.textContent) : '';
      const weightDiv = semEl.querySelector('div[id$="_weightDiv"], .sem-details');

      let semGpa = null;
      let cumGpa = null;
      let standing = '';
      if (weightDiv) {
        const items = weightDiv.children && weightDiv.children.length > 0
          ? Array.from(weightDiv.children)
          : [weightDiv];
        for (const child of items) {
          const txt = cleanText(child.textContent);
          const colonIdx = txt.indexOf(':');
          if (colonIdx === -1) continue;
          const lbl = normalizeArabicText(txt.slice(0, colonIdx));
          const val = cleanText(txt.slice(colonIdx + 1));
          if (lbl.includes('الحاله') || lbl.includes('standing')) {
            standing = val;
          } else if (lbl.includes('المعدل الفصلي') || lbl.includes('semester gpa')) {
            semGpa = parseNumber(val, null);
          } else if (lbl.includes('المعدل التراكمي') || lbl.includes('cumulative')) {
            cumGpa = parseNumber(val, null);
          }
        }
      }

      const tbl = semEl.querySelector('table[id$="_grvCourses"], table');
      const semCourses = [];
      let allExempt = true;
      let hasRows = false;

      if (tbl) {
        const rows = Array.from(tbl.querySelectorAll('tr'));
        const headerRow = rows.find((r) => r.querySelectorAll('th').length > 0);
        const lineCol = findColumnIndex(headerRow, ['رقم السطر', 'line'], 0);
        const codeCol = findColumnIndex(headerRow, ['رمز المساق', 'course symbol', 'code'], 1);
        const nameCol = findColumnIndex(headerRow, ['اسم المساق', 'course name'], 2);
        const crCol = findColumnIndex(headerRow, ['عدد الساعات', 'ساعات', 'credit', 'hours'], 3);
        const gradeCol = findColumnIndex(headerRow, ['الرمز', 'grade', 'letter'], 5);
        const resCol = findColumnIndex(headerRow, ['النتيجة', 'result'], 6);

        for (const tr of rows) {
          if (isEmptyGridRow(tr)) continue;
          const tds = Array.from(tr.querySelectorAll('td'));
          if (tds.length < 6) continue;
          hasRows = true;

          const lineNo = cleanText(tds[lineCol]?.textContent);
          const code = cleanText(tds[codeCol]?.textContent);
          const name = cleanText(tds[nameCol]?.textContent);
          const credits = parseNumber(tds[crCol]?.textContent, 0) || 0;
          const grade = cleanText(tds[gradeCol]?.textContent).toUpperCase();
          const resultRaw = cleanText(tds[resCol]?.textContent);
          const resultNorm = normalizeArabicText(resultRaw);

          const isExempt = resultNorm === 'معفي' || resultNorm === 'exempted' || resultNorm === 'exempt';
          const isFailed =
            resultNorm === 'راسب' ||
            resultNorm === 'fail' ||
            resultNorm === 'failed' ||
            grade === 'F' ||
            grade === 'FA';
          const isWithdrawn = resultNorm.includes('منسحب') || resultNorm.includes('withdraw') || grade === 'W';
          const idCandidate = code || lineNo;
          const isRemedial = /0990$/.test(idCandidate) || /0990$/.test(lineNo);

          if (!isExempt) allExempt = false;

          const dedupeKey = idCandidate || normalizeArabicText(name);
          const courseObj = {
            key: dedupeKey,
            code: idCandidate,
            name,
            credits,
            grade,
            result: resultRaw,
            semName,
            isExempt,
            isFailed,
            isWithdrawn,
            isRemedial
          };
          semCourses.push(courseObj);

          if (isExempt || isRemedial) {
            if (isExempt && !isRemedial && dedupeKey) {
              exemptByKey.set(dedupeKey, credits);
            }
            continue;
          }
          if (dedupeKey && !isWithdrawn) {
            latestAttemptByKey.set(dedupeKey, courseObj);
          }
        }
      }

      const isExemptGroup = hasRows && allExempt && (semGpa === null || semGpa === 0);
      if (!isExemptGroup && (semGpa !== null || cumGpa !== null || semCourses.length > 0)) {
        gradedSemesters.push({
          name: semName,
          semGpa,
          cumGpa,
          standing,
          courses: semCourses
        });
      }
    }

    let completedCredits = 0;
    for (const c of latestAttemptByKey.values()) {
      if (!c.isFailed && !c.isExempt && !c.isRemedial && !c.isWithdrawn) {
        completedCredits += c.credits;
      }
    }

    let exemptCredits = 0;
    for (const cr of exemptByKey.values()) {
      exemptCredits += cr;
    }

    const latestSem = gradedSemesters[gradedSemesters.length - 1] || null;
    const prevSem = gradedSemesters.length > 1 ? gradedSemesters[gradedSemesters.length - 2] : null;

    const latestSemGpa = latestSem ? latestSem.semGpa : null;
    const prevSemGpa = prevSem ? prevSem.semGpa : null;
    const latestCumGpa = latestSem ? latestSem.cumGpa : null;
    const prevCumGpa = prevSem ? prevSem.cumGpa : null;

    const semDelta =
      latestSemGpa !== null && prevSemGpa !== null
        ? Number((latestSemGpa - prevSemGpa).toFixed(2))
        : null;
    const cumDelta =
      latestCumGpa !== null && prevCumGpa !== null
        ? Number((latestCumGpa - prevCumGpa).toFixed(2))
        : null;

    const latestCourses = latestSem
      ? latestSem.courses.filter((c) => !c.isExempt && !c.isWithdrawn && (c.grade || c.result)).slice(-4).reverse()
      : [];

    return {
      ok: true,
      completedCredits: Math.round(completedCredits * 100) / 100,
      exemptCredits: Math.round(exemptCredits * 100) / 100,
      latestSemGpa,
      prevSemGpa,
      latestCumGpa,
      prevCumGpa,
      semDelta,
      cumDelta,
      latestSemName: latestSem ? latestSem.name : '',
      latestCourses
    };
  }

  function classifyPlanCategory(rawType) {
    const norm = normalizeArabicText(rawType);
    if ((norm.includes('جامع') || norm.includes('univ')) && (norm.includes('اجبار') || norm.includes('compul') || norm.includes('oblig'))) {
      return 'univ_compulsory';
    }
    if ((norm.includes('جامع') || norm.includes('univ')) && (norm.includes('اختيار') || norm.includes('elect'))) {
      return 'univ_elective';
    }
    if ((norm.includes('كلي') || norm.includes('facul') || norm.includes('college')) && (norm.includes('اختيار') || norm.includes('elect'))) {
      return 'faculty_elective';
    }
    if (norm.includes('كلي') || norm.includes('facul') || norm.includes('college')) {
      return 'faculty_compulsory';
    }
    if ((norm.includes('قسم') || norm.includes('تخصص') || norm.includes('dept') || norm.includes('major')) && (norm.includes('اختيار') || norm.includes('elect'))) {
      return 'dept_elective';
    }
    if (norm.includes('قسم') || norm.includes('تخصص') || norm.includes('dept') || norm.includes('major')) {
      return 'dept_compulsory';
    }
    return 'other';
  }

  /**
   * Parses Reg/AcademicPlan.aspx (#ctl00_contentPH_gvPlanDesc)
   */
  function parseAcademicPlanSummary(input) {
    const doc = toDocument(input);
    if (!doc) return { ok: false, totalPlanHours: null, breakdown: [] };
    const table = doc.getElementById('ctl00_contentPH_gvPlanDesc');
    if (!table) return { ok: false, totalPlanHours: null, breakdown: [] };

    const rows = Array.from(table.querySelectorAll('tr'));
    const headerRow = rows.find((r) => r.querySelectorAll('th').length > 0);
    const typeCol = findColumnIndex(headerRow, ['المتطلب', 'requirement'], 0);
    const hrsCol = findColumnIndex(headerRow, ['عدد الساعات', 'الساعات', 'hours', 'credit'], 1);

    const breakdown = [];
    let totalPlanHours = 0;

    for (const tr of rows) {
      if (isEmptyGridRow(tr)) continue;
      const tds = Array.from(tr.querySelectorAll('td'));
      if (tds.length < 2) continue;
      const label = cleanText(tds[typeCol]?.textContent);
      const hours = parseNumber(tds[hrsCol]?.textContent, 0);
      if (!label || !Number.isFinite(hours) || hours <= 0) continue;
      if (normalizeArabicText(label).includes('مجموع') || normalizeArabicText(label) === 'total') {
        continue;
      }
      totalPlanHours += hours;
      breakdown.push({
        label,
        categoryKey: classifyPlanCategory(label),
        hours
      });
    }

    return {
      ok: breakdown.length > 0,
      totalPlanHours: breakdown.length > 0 ? Math.round(totalPlanHours * 100) / 100 : null,
      breakdown
    };
  }

  /**
   * Parses Reg/TracePlan.aspx (#ctl00_contentPH_gvRequiredCoursesToCompletePlan)
   */
  function parseTracePlan(input) {
    const doc = toDocument(input);
    if (!doc) return { ok: false, remainingCoursesCount: 0, compulsoryCount: 0, compulsoryHours: 0, electiveGroups: [], byCategory: {} };
    const table = doc.getElementById('ctl00_contentPH_gvRequiredCoursesToCompletePlan');
    if (!table) return { ok: false, remainingCoursesCount: 0, compulsoryCount: 0, compulsoryHours: 0, electiveGroups: [], byCategory: {} };

    const rows = Array.from(table.querySelectorAll('tr'));
    const headerRow = rows.find((r) => r.querySelectorAll('th').length > 0);
    const typeCol = findColumnIndex(headerRow, ['نوع المتطلب', 'requirement'], 1);
    const grpCol = findColumnIndex(headerRow, ['رقم المجموعة', 'group'], 2);
    const lineCol = findColumnIndex(headerRow, ['رقم السطر', 'line'], 3);
    const nameCol = findColumnIndex(headerRow, ['المساق', 'course'], 4);
    const hrsCol = findColumnIndex(headerRow, ['عدد الساعات', 'ساعات', 'hours'], 5);

    const byCategory = {};
    const electiveGroupSet = new Set();
    let compulsoryCount = 0;
    let compulsoryHours = 0;
    let totalRows = 0;

    for (const tr of rows) {
      if (isEmptyGridRow(tr)) continue;
      const tds = Array.from(tr.querySelectorAll('td'));
      if (tds.length < 5) continue;

      const reqType = cleanText(tds[typeCol]?.textContent);
      const groupNo = cleanText(tds[grpCol]?.textContent);
      const lineNo = cleanText(tds[lineCol]?.textContent);
      const name = cleanText(tds[nameCol]?.textContent);
      const hours = parseNumber(tds[hrsCol]?.textContent, 0) || 0;
      const catKey = classifyPlanCategory(reqType);
      const isElectivePool =
        catKey.endsWith('_elective') ||
        (Boolean(groupNo) && groupNo !== '0' && groupNo !== '-');

      totalRows += 1;
      if (!byCategory[catKey]) {
        byCategory[catKey] = {
          label: reqType,
          categoryKey: catKey,
          rowsCount: 0,
          compulsoryHours: 0,
          hasElectivePool: false,
          groups: []
        };
      }
      byCategory[catKey].rowsCount += 1;

      if (isElectivePool) {
        byCategory[catKey].hasElectivePool = true;
        if (groupNo) {
          electiveGroupSet.add(`${catKey}:${groupNo}`);
          if (!byCategory[catKey].groups.includes(groupNo)) {
            byCategory[catKey].groups.push(groupNo);
          }
        }
      } else {
        compulsoryCount += 1;
        compulsoryHours += hours;
        byCategory[catKey].compulsoryHours += hours;
      }

      // Keep lineNo/name reference count cleanly without caching whole huge lists
      void lineNo;
      void name;
    }

    return {
      ok: true,
      remainingCoursesCount: totalRows,
      compulsoryCount,
      compulsoryHours: Math.round(compulsoryHours * 100) / 100,
      electiveGroupCount: electiveGroupSet.size,
      byCategory
    };
  }

  /**
   * Maps Arabic or English weekday token string to JS getDay() weekday indices [0..6] (0=Sun..6=Sat).
   */
  function parseDaysToken(rawDays) {
    const days = new Set();
    const clean = cleanText(rawDays);
    if (!clean) return [];
    const norm = normalizeArabicText(clean);

    // Check asynchronous / TBA tokens
    if (
      norm.includes('غير متزامن') ||
      norm.includes('غير محدد') ||
      norm.includes('async') ||
      norm.includes('tba')
    ) {
      return [];
    }

    // Support full Arabic/English weekday words and JUST timetable abbreviations (e.g., حد ثل خميس، ثن ربع)
    const tokenMap = new Map([
      ['الاحد', 0], ['احد', 0], ['حد', 0], ['ح', 0], ['sun', 0], ['sunday', 0],
      ['الاثنين', 1], ['اثنين', 1], ['اثن', 1], ['ثن', 1], ['ن', 1], ['mon', 1], ['monday', 1],
      ['الثلاثاء', 2], ['ثلاثاء', 2], ['ثلاث', 2], ['ثل', 2], ['ث', 2], ['tue', 2], ['tues', 2], ['tuesday', 2],
      ['الاربعاء', 3], ['اربعاء', 3], ['اربع', 3], ['ربع', 3], ['ارب', 3], ['ر', 3], ['wed', 3], ['wednesday', 3],
      ['الخميس', 4], ['خميس', 4], ['خمي', 4], ['خ', 4], ['thu', 4], ['thur', 4], ['thurs', 4], ['thursday', 4],
      ['الجمعه', 5], ['جمعه', 5], ['جمع', 5], ['ج', 5], ['fri', 5], ['friday', 5],
      ['السبت', 6], ['سبت', 6], ['س', 6], ['sat', 6], ['saturday', 6]
    ]);

    const tokens = norm.split(/[\s,،/+_-]+/).filter(Boolean);
    let matchedToken = false;
    for (const tok of tokens) {
      if (tokenMap.has(tok)) {
        days.add(tokenMap.get(tok));
        matchedToken = true;
      }
    }
    if (matchedToken) return Array.from(days).sort((a, b) => a - b);

    // Compact Arabic single-letter codes without separators: e.g., "حنخ", "نر"
    const arCompact = norm.replace(/[\s,،/+_-]+/g, '');
    if (/^[حنثرخجس]+$/.test(arCompact)) {
      const arCharMap = { ح: 0, ن: 1, ث: 2, ر: 3, خ: 4, ج: 5, س: 6 };
      for (const ch of arCompact) {
        if (ch in arCharMap) days.add(arCharMap[ch]);
      }
      return Array.from(days).sort((a, b) => a - b);
    }

    // Compact English letter codes: U/S (Sun), M (Mon), T (Tue), W (Wed), R (Thu), F (Fri)
    // Special common JUST English patterns: STT = Sun Tue Thu, MW = Mon Wed, UTR = Sun Tue Thu
    const enCompact = clean.toUpperCase().replace(/[^A-Z]/g, '');
    if (enCompact === 'STT') return [0, 2, 4];
    if (/^[UMTWRFS]+$/.test(enCompact)) {
      const enCharMap = { U: 0, M: 1, T: 2, W: 3, R: 4, F: 5, S: 6 };
      for (const ch of enCompact) {
        if (ch in enCharMap) days.add(enCharMap[ch]);
      }
    }

    return Array.from(days).sort((a, b) => a - b);
  }

  /**
   * Parses "[START]**[END]" or "HH:MM - HH:MM" into minutes since midnight.
   */
  function parseTimeSlot(rawTime) {
    const txt = cleanText(rawTime).replace(/\*\*/g, '-').replace(/[–—]/g, '-');
    if (!txt || txt.includes('غير متزامن') || txt.includes('غير محدد')) return null;

    const toMins = (token) => {
      const m = token.trim().match(/(\d{1,2}):(\d{2})(?:\s*(am|pm|ص|م))?/i);
      if (!m) return null;
      let hh = Number.parseInt(m[1], 10);
      const mm = Number.parseInt(m[2], 10);
      const mer = (m[3] || '').toLowerCase();
      if (hh > 23 || mm > 59) return null;

      if (mer === 'pm' || mer === 'م') {
        if (hh < 12) hh += 12;
      } else if (mer === 'am' || mer === 'ص') {
        if (hh === 12) hh = 0;
      } else if (hh >= 1 && hh <= 6) {
        // JUST classes run during daytime 08:00..18:30; bare 01:00..06:59 indicates PM
        hh += 12;
      }
      return hh * 60 + mm;
    };

    const parts = txt.split('-').map((p) => p.trim()).filter(Boolean);
    if (parts.length < 2) return null;
    const startMinutes = toMins(parts[0]);
    let endMinutes = toMins(parts[1]);
    if (startMinutes === null || endMinutes === null) return null;
    if (endMinutes < startMinutes && endMinutes + 12 * 60 <= 23 * 60) {
      endMinutes += 12 * 60;
    }

    return {
      startMinutes,
      endMinutes,
      display: formatTime12hRange(startMinutes, endMinutes, ' - ')
    };
  }

  function formatTime12hRange(startMinutes, endMinutes, separator = ' - ') {
    const to12h = (mins) => {
      const h24 = Math.floor(mins / 60) % 24;
      const m = mins % 60;
      const mer = h24 >= 12 ? 'PM' : 'AM';
      const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
      return { time: `${h12}:${String(m).padStart(2, '0')}`, mer };
    };
    const s = to12h(startMinutes);
    const e = to12h(endMinutes);
    return s.mer === e.mer
      ? `${s.time}${separator}${e.time} ${e.mer}`
      : `${s.time} ${s.mer}${separator}${e.time} ${e.mer}`;
  }

  /**
   * Parses Reg/lastregisterdcourses.aspx (courses, registered hours, daily sessions, withdrawal forms)
   */
  function parseLastRegisteredCourses(input) {
    const doc = toDocument(input);
    if (!doc) {
      return {
        ok: false,
        semesterLabel: '',
        registeredHours: 0,
        coursesCount: 0,
        courses: [],
        sessions: [],
        asyncCourses: [],
        withdrawalForms: []
      };
    }

    const semEl = doc.getElementById('ctl00_contentPH_semLbl');
    const semesterLabel = semEl ? cleanText(semEl.textContent) : '';
    const coursesGV = doc.getElementById('ctl00_contentPH_coursesGV');

    const courses = [];
    const sessions = [];
    const asyncCourses = [];
    let registeredHours = 0;

    if (coursesGV) {
      const rows = Array.from(coursesGV.querySelectorAll('tr'));
      const headerRow = rows.find((r) => r.querySelectorAll('th').length > 0);
      const lineCol = findColumnIndex(headerRow, ['رقم السطر', 'line'], 0);
      const codeCol = findColumnIndex(headerRow, ['رمز المساق', 'course code', 'symbol'], 1);
      const secCol = findColumnIndex(headerRow, ['رقم الشعبة', 'الشعبة', 'section'], 2);
      const nameCol = findColumnIndex(headerRow, ['اسم المساق', 'course name'], 3);
      const hrsCol = findColumnIndex(headerRow, ['الساعات', 'hours', 'credit'], 4);
      const schedCol = findColumnIndex(headerRow, ['القاعة - الوقت', 'الوقت', 'room', 'time'], 5);
      const instCol = findColumnIndex(headerRow, ['المدرس', 'instructor'], 6);
      const delCol = findColumnIndex(headerRow, ['طريقة تدريس', 'delivery', 'teaching'], 10);

      for (const tr of rows) {
        if (isEmptyGridRow(tr)) continue;
        const tds = Array.from(tr.querySelectorAll('td'));
        if (tds.length < 7) continue;

        const code = cleanText(tds[codeCol]?.textContent) || cleanText(tds[lineCol]?.textContent);
        const section = cleanText(tds[secCol]?.textContent);
        const name = cleanText(tds[nameCol]?.textContent);
        const hours = parseNumber(tds[hrsCol]?.textContent, 0) || 0;
        const instructor = cleanText(tds[instCol]?.textContent);
        const delivery = cleanText(tds[delCol]?.textContent);

        registeredHours += hours;
        courses.push({ code, section, name, hours, instructor, delivery });

        const schedTd = tds[schedCol];
        if (!schedTd) continue;

        let rawLines = [];
        if (typeof schedTd.innerHTML === 'string' && schedTd.innerHTML.trim()) {
          const splitHtml = schedTd.innerHTML.replace(/<br\s*\/?>/gi, '\n');
          const holder = doc.createElement ? doc.createElement('div') : null;
          if (holder && 'innerHTML' in holder && !holder._listeners) {
            holder.innerHTML = splitHtml;
            rawLines = (holder.textContent || '').split('\n');
          } else {
            rawLines = splitHtml.replace(/&nbsp;/gi, ' ').replace(/<[^>]+>/g, '').split('\n');
          }
        } else {
          rawLines = [schedTd.textContent || ''];
        }

        let hasTimedSession = false;
        let isAsync = false;

        for (const rawLine of rawLines) {
          const line = cleanText(rawLine);
          if (!line || /^[-–\s]+$/.test(line)) continue;

          if (
            normalizeArabicText(line).includes('غير متزامن') ||
            normalizeArabicText(line).includes('asynchronous')
          ) {
            isAsync = true;
            continue;
          }

          // Expected format: "[DAYS] - [ROOM] - [START]**[END]" (room itself may contain hyphens e.g. G2-104)
          const segments = line.split(/\s+-\s+/).map((s) => s.trim()).filter(Boolean);
          const fallbackSegments = segments.length >= 2 ? segments : line.split(/\s*-\s*/).map((s) => s.trim()).filter(Boolean);
          const daysPart = fallbackSegments[0] || '';
          const timeIdx = fallbackSegments.findIndex((s, i) => i > 0 && /\d{1,2}:\d{2}/.test(s));
          const timePart =
            timeIdx !== -1
              ? fallbackSegments.slice(timeIdx).join(' - ')
              : (fallbackSegments.length >= 3 ? fallbackSegments[fallbackSegments.length - 1] : (fallbackSegments[1] || ''));
          const roomPart =
            timeIdx > 1
              ? cleanText(fallbackSegments.slice(1, timeIdx).join(' - '))
              : (fallbackSegments.length >= 3 ? cleanText(fallbackSegments.slice(1, -1).join(' - ')) : '');

          const days = parseDaysToken(daysPart);
          const slot = parseTimeSlot(timePart);

          if (days.length > 0 && slot) {
            hasTimedSession = true;
            sessions.push({
              code,
              section,
              name,
              instructor,
              delivery,
              room: roomPart,
              days,
              startMinutes: slot.startMinutes,
              endMinutes: slot.endMinutes,
              timeDisplay: slot.display
            });
          }
        }

        if (!hasTimedSession && isAsync) {
          asyncCourses.push({ code, section, name, instructor, delivery });
        }
      }
    }

    const withdrawalForms = [];
    const gvForms = doc.getElementById('ctl00_contentPH_gvForms');
    if (gvForms) {
      const rows = Array.from(gvForms.querySelectorAll('tr'));
      for (const tr of rows) {
        if (isEmptyGridRow(tr)) continue;
        const tds = Array.from(tr.querySelectorAll('td'));
        if (tds.length < 2) continue;
        withdrawalForms.push({
          source: 'course_withdrawal',
          title: cleanText(tds[0]?.textContent || '') + (tds[1] ? ` — ${cleanText(tds[1].textContent)}` : ''),
          status: cleanText(tds[tds.length - 1]?.textContent || ''),
          href: 'Reg/lastregisterdcourses.aspx'
        });
      }
    }

    return {
      ok: Boolean(coursesGV),
      semesterLabel,
      registeredHours: Math.round(registeredHours * 100) / 100,
      coursesCount: courses.length,
      courses,
      sessions,
      asyncCourses,
      withdrawalForms
    };
  }

  /**
   * Parses Finance/CreditDeposit.aspx and Finance/FeesPostponeStatus.aspx
   */
  function parseFinanceStatus(creditInput, postponeInput) {
    const creditDoc = toDocument(creditInput);
    const postponeDoc = toDocument(postponeInput);

    const creditEl = creditDoc ? creditDoc.getElementById('ctl00_contentPH_creditLbl') : null;
    const debitEl = creditDoc ? creditDoc.getElementById('ctl00_contentPH_debitLbl') : null;
    const currEl = creditDoc ? creditDoc.getElementById('ctl00_contentPH_lblCurrency') : null;
    const postEl = postponeDoc ? postponeDoc.getElementById('ctl00_contentPH_lblFeesPostponeStatus') : null;

    const ok = Boolean(creditEl || debitEl);
    const balance = creditEl ? parseNumber(creditEl.textContent, 0) : null;
    const dues = debitEl ? parseNumber(debitEl.textContent, 0) : null;
    const currency = currEl ? cleanText(currEl.textContent) : '';
    const postponeText = postEl ? cleanText(postEl.textContent) : '';

    const postNorm = normalizeArabicText(postponeText);
    const hasDeferment = Boolean(
      postponeText &&
        !postNorm.includes('ليس لديك') &&
        !postNorm.includes('لا يوجد') &&
        !postNorm.includes('no fee') &&
        !postNorm.includes('not ')
    );

    return {
      ok,
      balance,
      dues,
      currency,
      hasDues: dues !== null && dues > 0,
      postponeText,
      hasDeferment
    };
  }

  /**
   * Parses #ctl00_lblStudentLevelAndRegDate text for level and registration appointment timestamp.
   */
  function parseRegistrationAppointment(rawText, nowMs = Date.now()) {
    const text = cleanText(rawText);
    if (!text) return { ok: false, rawText: '', level: '', rawDate: '', timestampMs: null, state: 'unknown' };

    // Only split on slash bounded by whitespace so DD/MM/YYYY dates inside rawText are preserved intact
    const parts = text.split(/\s+\/\s+/).map((p) => p.trim()).filter(Boolean);
    const level = parts[0] || '';
    const datePart = parts.length > 1 ? parts.slice(1).join(' / ') : text;

    // Match DD/MM/YYYY [... HH:MM[:SS] [AM|PM|ص|م]] or YYYY-MM-DD against original text
    let timestampMs = null;
    const dmy = text.match(
      /(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[^\d\n]{0,16}(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(am|pm|ص|م))?)?/i
    );
    const ymd = text.match(
      /(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[^\d\n]{0,16}(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(am|pm|ص|م))?)?/i
    );

    const buildTimestamp = (yr, mo, dy, hrRaw, minRaw, secRaw, merRaw) => {
      let hh = hrRaw !== undefined ? Number.parseInt(hrRaw, 10) : 8;
      const mm = minRaw !== undefined ? Number.parseInt(minRaw, 10) : 0;
      const ss = secRaw !== undefined ? Number.parseInt(secRaw, 10) : 0;
      const mer = (merRaw || '').toLowerCase();
      if (mer === 'pm' || mer === 'م') {
        if (hh < 12) hh += 12;
      } else if (mer === 'am' || mer === 'ص') {
        if (hh === 12) hh = 0;
      }
      const d = new Date(Number(yr), Number(mo) - 1, Number(dy), hh, mm, ss, 0);
      return Number.isFinite(d.getTime()) ? d.getTime() : null;
    };

    if (dmy) {
      timestampMs = buildTimestamp(dmy[3], dmy[2], dmy[1], dmy[4], dmy[5], dmy[6], dmy[7]);
    } else if (ymd) {
      timestampMs = buildTimestamp(ymd[1], ymd[2], ymd[3], ymd[4], ymd[5], ymd[6], ymd[7]);
    }

    let state = 'unknown';
    if (timestampMs !== null) {
      const diff = timestampMs - nowMs;
      if (diff > 0) state = 'upcoming';
      else if (diff > -3600 * 1000) state = 'now';
      else state = 'passed';
    }

    return {
      ok: true,
      rawText: text,
      level,
      rawDate: datePart,
      timestampMs,
      state
    };
  }

  /**
   * Parses OnlineExams/OnlineExamSchedule.aspx (table[dir="rtl"] ONLY to prevent duplicate LTR table)
   * and Schedules/finalExam.aspx (#ctl00_contentPH_examsGV).
   */
  function parseExams(onlineInput, finalInput) {
    const onlineDoc = toDocument(onlineInput);
    const finalDoc = toDocument(finalInput);
    const exams = [];
    let okOnline = false;
    let okFinal = false;

    if (onlineDoc) {
      const pnl = onlineDoc.getElementById('ctl00_contentPH_pnlSchedule') || onlineDoc;
      const rtlTable =
        pnl.querySelector('table[dir="rtl"]') ||
        pnl.querySelector('table[border="1"]');

      if (rtlTable) {
        okOnline = true;
        const rows = Array.from(rtlTable.querySelectorAll('tr'));
        const headerRow = rows.find((r) => r.querySelectorAll('th').length > 0);
        const nameCol = findColumnIndex(headerRow, ['اسم المساق', 'course name'], 1);
        const codeCol = findColumnIndex(headerRow, ['رمز المساق', 'course symbol'], 2);
        const typeCol = findColumnIndex(headerRow, ['نوع الامتحان', 'نوع الإمتحان', 'exam type'], 3);
        const dateCol = findColumnIndex(headerRow, ['التاريخ', 'date'], 4);
        const timeCol = findColumnIndex(headerRow, ['الوقت', 'time'], 5);
        const labCol = findColumnIndex(headerRow, ['المختبر', 'lab'], 6);
        const statusCol = findColumnIndex(headerRow, ['حالة', 'status'], 9);

        for (const tr of rows) {
          if (isEmptyGridRow(tr)) continue;
          const tds = Array.from(tr.querySelectorAll('td'));
          if (tds.length < 8) continue;
          exams.push({
            kind: 'online',
            courseName: cleanText(tds[nameCol]?.textContent),
            courseCode: cleanText(tds[codeCol]?.textContent),
            examType: cleanText(tds[typeCol]?.textContent),
            date: cleanText(tds[dateCol]?.textContent),
            time: cleanText(tds[timeCol]?.textContent),
            location: cleanText(tds[labCol]?.textContent),
            status: cleanText(tds[statusCol]?.textContent),
            href: 'OnlineExams/OnlineExamSchedule.aspx'
          });
        }
      } else if (pnl !== onlineDoc) {
        okOnline = true;
      }
    }

    if (finalDoc) {
      const examsGV = finalDoc.getElementById('ctl00_contentPH_examsGV');
      if (examsGV) {
        okFinal = true;
        const rows = Array.from(examsGV.querySelectorAll('tr'));
        for (const tr of rows) {
          if (isEmptyGridRow(tr)) continue;
          const tds = Array.from(tr.querySelectorAll('td'));
          if (tds.length < 4) continue;
          exams.push({
            kind: 'final',
            courseName: cleanText(tds[1]?.textContent || tds[0]?.textContent),
            courseCode: cleanText(tds[0]?.textContent),
            examType: '',
            date: cleanText(tds[2]?.textContent || ''),
            time: cleanText(tds[3]?.textContent || ''),
            location: cleanText(tds[4]?.textContent || ''),
            status: '',
            href: 'Schedules/finalExam.aspx'
          });
        }
      }
    }

    return {
      ok: okOnline || okFinal,
      exams
    };
  }

  function classifyRequestStatusTier(rawStatus) {
    const norm = normalizeArabicText(rawStatus);
    if (!norm) return 'pending';
    if (norm.includes('مرفوض') || norm.includes('رفض') || norm.includes('reject') || norm.includes('denied')) {
      return 'rejected';
    }
    if (norm.includes('موافق') || norm.includes('مقبول') || norm.includes('معتمد') || norm.includes('approv') || norm.includes('accept')) {
      return 'approved';
    }
    return 'pending';
  }

  /**
   * Parses GET-accessible request status tables across Withdrawal.aspx, IncompleteExamForm.aspx,
   * lastregisterdcourses.aspx (#ctl00_contentPH_gvForms), and FeesPostponeStatus.aspx.
   */
  function parseRequestsStatus({ withdrawalDoc, incompleteDoc, lastRegData, postponeData }) {
    const items = [];
    let anySourceOk = false;

    const extractTableRows = (doc, tableId, typeAr, typeEn, href) => {
      if (!doc) return;
      const tbl = doc.getElementById(tableId);
      if (!tbl) return;
      anySourceOk = true;
      const rows = Array.from(tbl.querySelectorAll('tr'));
      const headerRow = rows.find((r) => r.querySelectorAll('th').length > 0);
      const statusCol = findColumnIndex(headerRow, ['الحالة', 'حالة الطلب', 'القرار', 'status', 'decision'], -1);

      for (const tr of rows) {
        if (isEmptyGridRow(tr)) continue;
        const tds = Array.from(tr.querySelectorAll('td'));
        if (tds.length === 0) continue;
        const statusCellIdx = statusCol >= 0 && statusCol < tds.length ? statusCol : tds.length - 1;
        const status = cleanText(tds[statusCellIdx]?.textContent);
        const summaryParts = tds
          .slice(0, Math.min(3, tds.length))
          .map((td) => cleanText(td.textContent))
          .filter(Boolean);
        items.push({
          typeAr,
          typeEn,
          title: summaryParts.join(' — ') || typeAr,
          status: status || typeAr,
          tier: classifyRequestStatusTier(status),
          href
        });
      }
    };

    const wDoc = toDocument(withdrawalDoc);
    if (wDoc) {
      extractTableRows(wDoc, 'ctl00_contentPH_gvStudentFormsList', 'طلب استثناء / تسجيل', 'Registration Exception', 'Reg/Exceptions/Withdrawal.aspx');
      extractTableRows(wDoc, 'ctl00_contentPH_gvExtraSemForms', 'طلب فصل إضافي', 'Extra Semester Request', 'Reg/Exceptions/Withdrawal.aspx');
      extractTableRows(wDoc, 'ctl00_contentPH_gvUniversityWithdrawForms', 'طلب انسحاب من الجامعة', 'University Withdrawal', 'Reg/Exceptions/Withdrawal.aspx');
    }

    const iDoc = toDocument(incompleteDoc);
    if (iDoc) {
      extractTableRows(iDoc, 'ctl00_contentPH_gvLastRequests', 'طلب امتحان تكميلي', 'Incomplete Exam Request', 'Incomplete/IncompleteExamForm.aspx');
      extractTableRows(iDoc, 'ctl00_contentPH_gvStudentMedicalExcuse', 'عذر طبي', 'Medical Excuse', 'Incomplete/IncompleteExamForm.aspx');
    }

    if (lastRegData && Array.isArray(lastRegData.withdrawalForms)) {
      anySourceOk = true;
      for (const f of lastRegData.withdrawalForms) {
        items.push({
          typeAr: 'طلب سحب مساق',
          typeEn: 'Course Drop Request',
          title: f.title,
          status: f.status,
          tier: classifyRequestStatusTier(f.status),
          href: 'Reg/lastregisterdcourses.aspx'
        });
      }
    }

    if (postponeData && postponeData.hasDeferment) {
      anySourceOk = true;
      items.push({
        typeAr: 'تأجيل دفع الرسوم',
        typeEn: 'Fee Deferment',
        title: postponeData.postponeText,
        status: postponeData.postponeText,
        tier: 'approved',
        href: 'Finance/FeesPostponeStatus.aspx'
      });
    } else if (postponeData && postponeData.postponeText) {
      anySourceOk = true;
    }

    return {
      ok: anySourceOk,
      items
    };
  }

  /**
   * Parses Info/GuidanceMsg.aspx (#ctl00_contentPH_gvAffairMsgs, #ctl00_contentPH_inboxGV).
   * Returns stable content hashes so the dashboard can honestly show "new since last visit".
   */
  function parseGuidanceMessages(input) {
    const doc = toDocument(input);
    if (!doc) return { ok: false, totalCount: 0, messages: [], combinedHash: '' };

    const affairGv = doc.getElementById('ctl00_contentPH_gvAffairMsgs');
    const inboxGv = doc.getElementById('ctl00_contentPH_inboxGV');
    if (!affairGv && !inboxGv) {
      return { ok: false, totalCount: 0, messages: [], combinedHash: '' };
    }

    const messages = [];
    const readTable = (tbl, source) => {
      if (!tbl) return;
      for (const tr of Array.from(tbl.querySelectorAll('tr'))) {
        if (isEmptyGridRow(tr)) continue;
        const tds = Array.from(tr.querySelectorAll('td'));
        if (tds.length === 0) continue;
        const rowText = tds.map((td) => cleanText(td.textContent)).filter(Boolean).join(' | ');
        if (!rowText) continue;
        messages.push({
          source,
          preview: rowText.slice(0, 120),
          hash: hashString(`${source}:${rowText}`)
        });
      }
    };

    readTable(affairGv, 'affairs');
    readTable(inboxGv, 'advisor');

    const combinedHash = messages.length > 0 ? hashString(messages.map((m) => m.hash).join(',')) : 'empty';
    return {
      ok: true,
      totalCount: messages.length,
      messages,
      combinedHash
    };
  }

  /**
   * Extracts real announcements from Default.aspx (.NotificationSpan / .NotificationSpan_En),
   * excluding the leftover template banner (#ctl00_contentPH_HyperLink1) and interactive controls.
   */
  function parseHomeNotices(doc) {
    if (!doc) return [];
    const mainContent = doc.querySelector('.mainContent, .mainContent_En') || doc;
    const spans = Array.from(mainContent.querySelectorAll('.NotificationSpan, .NotificationSpan_En'));
    const notices = [];

    for (const span of spans) {
      if (span.closest('.ui-dialog, .LoginLinks, .LoginLinks_En')) continue;
      if (span.querySelector('input, button, select, textarea')) continue;
      if (span.querySelector('#ctl00_contentPH_HyperLink1') || span.id === 'ctl00_contentPH_HyperLink1') continue;

      const hrefEl = span.querySelector('a[href]');
      const href = hrefEl ? hrefEl.getAttribute('href') : '';
      if (href && href.toLowerCase().includes('onlinecourses.com')) continue;

      const text = cleanText(span.textContent);
      if (!text) continue;

      const norm = normalizeArabicText(text);
      const isUrgent =
        norm.includes('هام') ||
        norm.includes('عاجل') ||
        norm.includes('تنبيه') ||
        norm.includes('تحذير') ||
        norm.includes('اخر موعد') ||
        norm.includes('انتهاء') ||
        norm.includes('غرامة') ||
        norm.includes('urgent') ||
        norm.includes('important') ||
        norm.includes('warning') ||
        norm.includes('deadline');

      const dateMatch = text.match(/(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}[/-]\d{1,2}[/-]\d{1,2})/);

      const links = Array.from(span.querySelectorAll('a[href]')).map((a) => ({
        text: cleanText(a.textContent),
        href: a.getAttribute('href') || ''
      })).filter((l) => l.href && l.text);

      notices.push({
        id: hashString(text),
        category: isUrgent ? 'urgent' : 'info',
        text,
        date: dateMatch ? dateMatch[1] : '',
        links
      });
    }

    return notices;
  }

  /**
   * Extracts notice title, text, links, and urgency category from an auto-opened
   * jQuery UI .ui-dialog popup on Default.aspx so it can move into the Notices card.
   */
  function parsePopupDialogNotice(dialogEl) {
    if (!dialogEl) return null;
    const titleEl = dialogEl.querySelector('.ui-dialog-titlebar .ui-dialog-title, .ui-dialog-title');
    const contentEl = dialogEl.querySelector('.ui-dialog-content');
    if (!contentEl) return null;

    const title = cleanText(titleEl ? titleEl.textContent : '');
    const rawLinks = Array.from(contentEl.querySelectorAll('a[href]')).map((a) => ({
      text: cleanText(a.textContent),
      href: a.getAttribute('href') || ''
    })).filter((l) => l.href && !l.href.toLowerCase().startsWith('javascript:'));

    const hasActionInput = Boolean(
      contentEl.querySelector('input[type="submit"], input[type="button"], button, a[href^="javascript:__doPostBack"]')
    );

    const text = cleanText(contentEl.textContent);
    if (!title && !text && rawLinks.length === 0) return null;

    const combinedNorm = normalizeArabicText(`${title} ${text} ${contentEl.id || ''}`);
    const isSurvey =
      combinedNorm.includes('استبان') ||
      combinedNorm.includes('استبيان') ||
      combinedNorm.includes('survey') ||
      (contentEl.id || '').toLowerCase().includes('survey');

    const isUrgent =
      hasActionInput ||
      combinedNorm.includes('تحديث') ||
      combinedNorm.includes('جواز') ||
      combinedNorm.includes('تعهد') ||
      combinedNorm.includes('هام') ||
      combinedNorm.includes('عاجل') ||
      combinedNorm.includes('urgent') ||
      combinedNorm.includes('update');

    const dateMatch = text.match(/(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}[/-]\d{1,2}[/-]\d{1,2})/);

    return {
      id: hashString(`popup:${contentEl.id || ''}:${title}:${text.slice(0, 80)}`),
      category: isUrgent ? 'urgent' : (isSurvey ? 'survey' : 'info'),
      isFromPopup: true,
      dialogContentId: contentEl.id || '',
      title,
      text,
      date: dateMatch ? dateMatch[1] : '',
      links: rawLinks,
      hasActionInput
    };
  }

  const JustUxPortalParsers = {
    cleanText,
    normalizeArabicText,
    parseNumber,
    hashString,
    validatePortalHtml,
    parseCurrentSemesterGpa,
    parseMarksHistory,
    parseAcademicPlanSummary,
    parseTracePlan,
    parseDaysToken,
    parseTimeSlot,
    formatTime12hRange,
    parseLastRegisteredCourses,
    parseFinanceStatus,
    parseRegistrationAppointment,
    parseExams,
    parseRequestsStatus,
    parseGuidanceMessages,
    parseHomeNotices,
    parsePopupDialogNotice
  };

  globalScope.JustUxPortalParsers = JustUxPortalParsers;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = JustUxPortalParsers;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
