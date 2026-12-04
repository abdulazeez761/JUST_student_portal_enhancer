/**
 * Transcript / Marks Page (Reg/marks.aspx) UX Enhancer.
 * Parses the real DOM inside #ctl00_contentPH_pnlTranscript (read-only, zero server edits)
 * and renders KPI cards, an SVG GPA progression chart, filtering, collapsible semester
 * accordions, retake detection, and an in-memory What-If GPA simulator.
 */
(function initMarksEnhancer(globalScope) {
  'use strict';

  const INJECTED_ATTR = 'data-just-ux-injected';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  /**
   * Official JUST 4.20 grading scale verified from live portal transcripts.
   */
  const JUST_GRADE_POINTS = Object.freeze({
    'A+': 4.2,
    A: 4.0,
    'A-': 3.75,
    'B+': 3.5,
    B: 3.25,
    'B-': 3.0,
    'C+': 2.75,
    C: 2.5,
    'C-': 2.25,
    'D+': 2.0,
    D: 1.75,
    'D-': 1.5,
    F: 0.5
  });

  const GRADE_OPTIONS = Object.keys(JUST_GRADE_POINTS);

  function cleanText(raw) {
    return (raw || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function isHonorStanding(standing) {
    const low = cleanText(standing).toLowerCase();
    return low.includes('الشرف') || low.includes('honor') || low.includes('honour') || low.includes("dean's");
  }

  function isBlankStanding(standing) {
    const low = cleanText(standing).toLowerCase();
    return !low || low === 'بلا' || low === 'none' || low === '-';
  }

  function normalizeArabic(raw) {
    return cleanText(raw)
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه');
  }

  function parseNumber(raw, fallback = 0) {
    const cleaned = cleanText(raw);
    const num = Number.parseFloat(cleaned);
    return Number.isFinite(num) ? num : fallback;
  }

  /**
   * Extracts label:value pairs from `.sem-details` div children.
   * @param {Element|null} weightDiv
   */
  function parseSemDetails(weightDiv) {
    const details = { semGpa: 0, cumGpa: 0, rating: '', standing: '' };
    if (!weightDiv) return details;

    for (const child of Array.from(weightDiv.children)) {
      const text = cleanText(child.textContent);
      const colonIdx = text.indexOf(':');
      if (colonIdx === -1) continue;
      const label = text.slice(0, colonIdx).trim();
      const val = text.slice(colonIdx + 1).trim();

      if (label.includes('الحالة') || label.toLowerCase().includes('standing')) {
        details.standing = val;
      } else if (label.includes('المعدل الفصلي') || label.toLowerCase().includes('semester gpa')) {
        details.semGpa = parseNumber(val, 0);
      } else if (label.includes('المعدل التراكمي') || label.toLowerCase().includes('cumulative')) {
        details.cumGpa = parseNumber(val, 0);
      } else if (label.includes('التقدير') || label.toLowerCase().includes('rating')) {
        details.rating = val;
      }
    }
    return details;
  }

  /**
   * Parses all `.sem` blocks from `#ctl00_contentPH_pnlTranscript` without mutating them.
   * @param {Element} pnl
   */
  function parseTranscript(pnl) {
    const semNodes = Array.from(pnl.querySelectorAll('.sem'));
    const semesters = [];
    const courseOccurrences = new Map();

    semNodes.forEach((semEl, idx) => {
      const nameEl = semEl.querySelector('.sem-name');
      const semName = cleanText(nameEl ? nameEl.textContent : '');
      const weightDiv = semEl.querySelector('.sem-details');
      const details = parseSemDetails(weightDiv);
      const table = semEl.querySelector('table');
      const courses = [];

      if (table) {
        const rows = Array.from(table.querySelectorAll('tr')).filter(
          (tr) => tr.querySelectorAll('td').length >= 6
        );
        rows.forEach((tr, rowIdx) => {
          const tds = Array.from(tr.querySelectorAll('td'));
          const courseId = cleanText(tds[0]?.textContent);
          const courseCode = cleanText(tds[1]?.textContent);
          const courseName = cleanText(tds[2]?.textContent);
          const credits = parseNumber(tds[3]?.textContent, 0);
          const pointsRaw = cleanText(tds[4]?.textContent);
          const points = pointsRaw ? parseNumber(pointsRaw, null) : null;
          const grade = cleanText(tds[5]?.textContent).toUpperCase();
          const result = cleanText(tds[6]?.textContent);

          const isExempt = result === 'معفى' || result.toLowerCase() === 'exempted';
          const isFailed = result === 'راسب' || grade === 'F' || result.toLowerCase() === 'fail';
          const isHighGrade = grade === 'A+' || grade === 'A' || grade === 'A-';

          const courseObj = {
            uid: `s${idx}-r${rowIdx}-${courseId}`,
            semIndex: idx,
            id: courseId,
            code: courseCode,
            name: courseName,
            credits,
            points,
            grade,
            result,
            isExempt,
            isFailed,
            isHighGrade,
            isRetakenOlder: false,
            hasLaterAttempt: false
          };

          if (courseId) {
            if (!courseOccurrences.has(courseId)) {
              courseOccurrences.set(courseId, []);
            }
            courseOccurrences.get(courseId).push(courseObj);
          }

          courses.push(courseObj);
        });
      }

      const isExemptGroup =
        courses.length > 0 && courses.every((c) => c.isExempt) && details.semGpa === 0 && details.cumGpa === 0;
      const totalCredits = courses.reduce((sum, c) => sum + c.credits, 0);

      semesters.push({
        index: idx,
        name: semName,
        semGpa: details.semGpa,
        cumGpa: details.cumGpa,
        rating: details.rating,
        standing: details.standing,
        isExemptGroup,
        totalCredits,
        courses
      });
    });

    // Detect duplicate course IDs across semesters (older attempts excluded from GPA)
    for (const attempts of courseOccurrences.values()) {
      if (attempts.length > 1) {
        for (let i = 0; i < attempts.length - 1; i += 1) {
          attempts[i].isRetakenOlder = true;
          attempts[i].hasLaterAttempt = true;
        }
        attempts[attempts.length - 1].hasLaterAttempt = true;
      }
    }

    return semesters;
  }

  /**
   * Computes grade tier for semantic pill styling.
   * @param {string} grade
   * @param {boolean} isExempt
   * @param {boolean} isFailed
   */
  function getGradeTier(grade, isExempt, isFailed) {
    if (isExempt) return 'exempt';
    if (isFailed || grade === 'F') return 'fail';
    if (grade === 'A+' || grade === 'A' || grade === 'A-') return 'excellent';
    if (grade === 'B+' || grade === 'B' || grade === 'B-') return 'good';
    return 'pass';
  }

  /**
   * Computes GPA & credits summary from transcript data (supports simulated overrides + hypothetical courses).
   */
  function computeStats(semesters, simOverrides, hypotheticalCourses) {
    const gradedSemesters = semesters.filter((s) => !s.isExemptGroup);
    const latestSem = gradedSemesters[gradedSemesters.length - 1] || null;
    const prevSem = gradedSemesters.length > 1 ? gradedSemesters[gradedSemesters.length - 2] : null;

    // Official values directly from JUST DOM
    const officialCumGpa = latestSem ? latestSem.cumGpa : 0;
    const prevCumGpa = prevSem ? prevSem.cumGpa : null;
    const officialDelta = prevCumGpa !== null ? Number((officialCumGpa - prevCumGpa).toFixed(2)) : null;

    // Earned credits (unique non-exempt passed courses) + exempted credits
    const latestPassedById = new Map();
    let exemptedCredits = 0;
    let honorCount = 0;

    for (const sem of semesters) {
      if (isHonorStanding(sem.standing)) {
        honorCount += 1;
      }
      for (const c of sem.courses) {
        if (c.isExempt) {
          exemptedCredits += c.credits;
          continue;
        }
        if (c.id) {
          latestPassedById.set(c.id, c);
        }
      }
    }

    let earnedCredits = 0;
    let totalGradedCreditsForGpa = 0;
    let totalQualityPoints = 0;

    for (const c of latestPassedById.values()) {
      const overrideGrade = simOverrides && simOverrides[c.uid];
      const activeGrade = overrideGrade || c.grade;
      const pts = overrideGrade ? JUST_GRADE_POINTS[overrideGrade] : c.points;
      const isPass = overrideGrade ? overrideGrade !== 'F' : !c.isFailed;

      if (isPass) {
        earnedCredits += c.credits;
      }
      if (Number.isFinite(pts) && c.credits > 0) {
        totalGradedCreditsForGpa += c.credits;
        totalQualityPoints += pts * c.credits;
      }
    }

    for (const hc of hypotheticalCourses || []) {
      const pts = JUST_GRADE_POINTS[hc.grade];
      if (Number.isFinite(pts) && hc.credits > 0) {
        totalGradedCreditsForGpa += hc.credits;
        totalQualityPoints += pts * hc.credits;
        if (hc.grade !== 'F') {
          earnedCredits += hc.credits;
        }
      }
    }

    const simulatedCumGpa =
      totalGradedCreditsForGpa > 0
        ? Number((totalQualityPoints / totalGradedCreditsForGpa).toFixed(2))
        : officialCumGpa;

    return {
      gradedSemesters,
      latestSem,
      prevSem,
      officialCumGpa,
      officialDelta,
      simulatedCumGpa,
      earnedCredits,
      exemptedCredits,
      honorCount,
      totalGradedCreditsForGpa,
      totalQualityPoints
    };
  }

  /**
   * Computes the required Semester GPA over `nextCredits` to reach `targetCumGpa`
   * on JUST's 4.20 scale.
   */
  function calculateTargetSemesterGpa({ targetCumGpa, nextCredits, currentPoints, currentCredits }) {
    const target = Number(targetCumGpa);
    const addCredits = Number(nextCredits);
    const pts = Number(currentPoints) || 0;
    const credits = Math.max(0, Number(currentCredits) || 0);

    if (!Number.isFinite(target) || target <= 0 || target > 4.2 || !Number.isFinite(addCredits) || addCredits <= 0) {
      return {
        status: 'invalid',
        requiredGpa: 0,
        achievable: false,
        maxReachableCumGpa: credits + addCredits > 0
          ? Number(((pts + 4.2 * Math.max(0, addCredits)) / (credits + Math.max(0, addCredits))).toFixed(2))
          : 4.2
      };
    }

    const totalCredits = credits + addCredits;
    const rawRequired = (target * totalCredits - pts) / addCredits;
    const maxReachable = (pts + 4.2 * addCredits) / totalCredits;
    const maxReachableCumGpa = Number(maxReachable.toFixed(2));

    if (rawRequired > 4.2 + 1e-4) {
      return {
        status: 'unreachable',
        requiredGpa: Number(rawRequired.toFixed(2)),
        achievable: false,
        maxReachableCumGpa
      };
    }

    if (rawRequired < 0.5 - 1e-4) {
      return {
        status: 'already_achieved',
        requiredGpa: 0,
        achievable: true,
        maxReachableCumGpa
      };
    }

    return {
      status: 'achievable',
      requiredGpa: Number(rawRequired.toFixed(2)),
      achievable: true,
      maxReachableCumGpa
    };
  }

  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (typeof text === 'string') el.textContent = text;
    return el;
  }

  const MARKS_STRINGS = {
    ar: {
      chartEmpty: 'لا توجد بيانات فصول لعرض الرسم البياني',
      chartAria: 'مخطط تطور المعدل الفصلي والتراكمي',
      chartHint: 'مرّر على النقاط لعرض التفاصيل',
      semShort: 'فصلي',
      cumShort: 'تراكمي',
      cumLegend: 'التراكمي',
      semLegend: 'الفصلي',
      alertText:
        'ملاحظة: يتم تمييز المساقات المُعادة تلقائياً (تُحتسب أحدث محاولة في المعدل التراكمي)، وتُستثنى المساقات المعفاة من احتساب المعدل.',
      alertCloseAria: 'إغلاق الملاحظة',
      kpiAria: 'ملخص الأداء الأكاديمي',
      searchPlaceholder: 'ابحث باسم المساق أو رقمه (مثال: فيزياء أو 821024)...',
      searchAria: 'بحث في المساقات',
      filterAria: 'تصفية المساقات حسب التقدير أو الحالة',
      filterAll: 'التصفية: الكل',
      filterRangeA: 'ممتاز (A+ إلى A-)',
      filterRangeB: 'جيد جداً / جيد (B+ إلى B-)',
      filterRangeC: 'متوسط (C+ إلى C-)',
      filterImprove: 'للرفع والتحسين (C إلى F)',
      filterLow: 'مقبول وأقل (D+ إلى F)',
      filterCustom: 'تحديد نطاق مخصص (من - إلى)...',
      filterRetaken: 'مساقات معادة / راسبة',
      filterExempt: 'مساقات معفاة',
      fromLabel: 'من',
      toLabel: 'إلى',
      fromAria: 'من تقدير',
      toAria: 'إلى تقدير',
      viewAll: 'عرض الكل',
      compactView: 'وضع مضغوط',
      expandAll: 'فتح الكل',
      collapseAll: 'طي الكل',
      simToggle: 'محاكي المعدل والهدف',
      kpiSimCum: 'المعدل المتوقع (محاكاة)',
      kpiCum: 'المعدل التراكمي',
      vsCurrent: 'مقارنة بالحالي:',
      vsPrevSem: 'عن الفصل السابق',
      kpiStanding: 'التقدير والحالة',
      statusPrefix: 'الحالة:',
      noStanding: 'بلا',
      honorPrefix: 'لائحة الشرف',
      kpiCredits: 'الساعات المنجزة',
      crUnit: 'ساعة',
      ofPlan: 'من الخطة',
      exemptWord: 'معفاة',
      editPlan: 'تعديل ساعات الخطة',
      editPlanPrompt: 'أدخل إجمالي ساعات خطتك الدراسية (مثلاً 132 أو 160):',
      gpaTrend: 'تطور المعدل',
      simTitlePrefix: 'وضع المحاكاة مفعّل — عدّل أي تقدير بالأسفل أو أضف مساقات مستقبلية (المعدل المتوقع:',
      resetBtn: 'إعادة ضبط',
      hypPlaceholder: 'اسم مساق افتراضي (مثلاً: ذكاء اصطناعي)',
      hypDefaultPrefix: 'مساق افتراضي #',
      hoursLabel: 'ساعات',
      hrShort: 'س',
      addCourseBtn: '+ إضافة مساق',
      removeHypAria: 'حذف المساق الافتراضي',
      targetHeading: 'حاسبة المعدل المطلوب للفصل القادم',
      targetGpaLabel: 'التراكمي المستهدف',
      targetCreditsLabel: 'ساعات الفصل القادم',
      targetInvalid: 'أدخل معدلاً مستهدفاً صحيحاً بين 0.50 و 4.20',
      targetAlready: 'معدلك الحالي سيبقى أعلى من هذا الهدف حتى بأقل تقدير (0.50).',
      targetResult: (req, credits, maxCum) =>
        `المعدل الفصلي المطلوب: ${req} / 4.20 (${credits} ساعة) — أقصى تراكمي ممكن: ${maxCum}`,
      targetUnreachable: (req, maxCum) =>
        `يتطلب فصلي ${req} (يتجاوز 4.20) — أقصى تراكمي ممكن بهذه الساعات: ${maxCum}`,
      cols: ['المساق', 'الساعات', 'النقاط', 'الرمز', 'النتيجة'],
      resultFail: 'راسب',
      resultPass: 'ناجح',
      retakeTag: 'مُعاد / مستبدل',
      retakeTitle: 'تمت إعادة هذا المساق في فصل لاحق — لا تدخل هذه المحاولة في المعدل التراكمي',
      editGradeAria: 'تعديل تقدير',
      courseWord: 'مساق',
      emptyFilter: 'لا توجد مساقات مطابقة للبحث أو التصفية الحالية.',
      pickerAria: 'اختيار الفصل الدراسي',
      simBadge: 'محاكاة',
      exemptBadge: 'امتحان مستوى / معفى'
    },
    en: {
      chartEmpty: 'No semester data available to plot',
      chartAria: 'Semester & Cumulative GPA Progression Chart',
      chartHint: 'Hover over points for semester details',
      semShort: 'Sem',
      cumShort: 'Cum',
      cumLegend: 'Cumulative',
      semLegend: 'Semester',
      alertText:
        'Note: Retaken courses are automatically flagged (the latest attempt counts toward cumulative GPA), and exempted courses are excluded from GPA.',
      alertCloseAria: 'Dismiss notice',
      kpiAria: 'Academic Performance Summary',
      searchPlaceholder: 'Search by course name or code (e.g. Physics or 821024)...',
      searchAria: 'Search courses',
      filterAria: 'Filter courses by grade or status',
      filterAll: 'Filter: All',
      filterRangeA: 'Excellent (A+ to A-)',
      filterRangeB: 'Very Good / Good (B+ to B-)',
      filterRangeC: 'Average (C+ to C-)',
      filterImprove: 'Needs Improvement (C to F)',
      filterLow: 'Pass & Below (D+ to F)',
      filterCustom: 'Custom Grade Range (From - To)...',
      filterRetaken: 'Retaken / Failed',
      filterExempt: 'Exempted Courses',
      fromLabel: 'From',
      toLabel: 'To',
      fromAria: 'From grade',
      toAria: 'To grade',
      viewAll: 'View All',
      compactView: 'Compact View',
      expandAll: 'Expand All',
      collapseAll: 'Collapse All',
      simToggle: 'GPA Simulator & Target',
      kpiSimCum: 'Projected GPA (Sim)',
      kpiCum: 'Cumulative GPA',
      vsCurrent: 'vs Current:',
      vsPrevSem: 'vs previous semester',
      kpiStanding: 'Rating & Standing',
      statusPrefix: 'Standing:',
      noStanding: 'None',
      honorPrefix: 'Honor Roll',
      kpiCredits: 'Completed Credits',
      crUnit: 'cr',
      ofPlan: 'of plan',
      exemptWord: 'exempted',
      editPlan: 'Edit plan hours',
      editPlanPrompt: 'Enter total credit hours in your degree plan (e.g., 132 or 160):',
      gpaTrend: 'GPA Trend',
      simTitlePrefix: 'Simulation active — adjust any grade below or add planned courses (Projected GPA:',
      resetBtn: 'Reset',
      hypPlaceholder: 'Planned course name (e.g. Artificial Intelligence)',
      hypDefaultPrefix: 'Planned Course #',
      hoursLabel: 'credits',
      hrShort: 'cr',
      addCourseBtn: '+ Add Course',
      removeHypAria: 'Remove planned course',
      targetHeading: 'Next-Semester Target GPA Calculator',
      targetGpaLabel: 'Target Cum GPA',
      targetCreditsLabel: 'Next Semester Credits',
      targetInvalid: 'Enter a valid target GPA between 0.50 and 4.20',
      targetAlready: 'Your current cumulative GPA stays above this target even at minimum grades (0.50).',
      targetResult: (req, credits, maxCum) =>
        `Required Semester GPA: ${req} / 4.20 (${credits} cr) — Max possible Cum GPA: ${maxCum}`,
      targetUnreachable: (req, maxCum) =>
        `Requires Sem GPA ${req} (above 4.20) — Max reachable Cum GPA with these credits: ${maxCum}`,
      cols: ['Course', 'Credits', 'Points', 'Grade', 'Result'],
      resultFail: 'Fail',
      resultPass: 'Pass',
      retakeTag: 'Retaken / Replaced',
      retakeTitle: 'Course was retaken in a later semester — excluded from cumulative GPA',
      editGradeAria: 'Edit grade for',
      courseWord: 'courses',
      emptyFilter: 'No courses match the current search or filter.',
      pickerAria: 'Select semester',
      simBadge: 'Sim',
      exemptBadge: 'Placement / Exempted'
    }
  };

  /**
   * Builds a crisp interactive SVG sparkline showing Semester GPA & Cumulative GPA progression.
   */
  function buildTrendSvg(gradedSemesters, legendContainer, t) {
    const str = t || MARKS_STRINGS.ar;
    const wrapper = createEl('div', 'just-ux-marks-chart-wrap');
    if (gradedSemesters.length === 0) {
      wrapper.textContent = str.chartEmpty;
      return wrapper;
    }

    const width = 260;
    const height = 54;
    const padX = 12;
    const padY = 8;
    const minGpa = 0;
    const maxGpa = 4.2;

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('class', 'just-ux-marks-chart-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', str.chartAria);

    const count = gradedSemesters.length;
    const getX = (i) =>
      count === 1 ? width / 2 : padX + (i / (count - 1)) * (width - padX * 2);
    const getY = (val) => {
      const clamped = Math.max(minGpa, Math.min(maxGpa, val));
      const ratio = (clamped - minGpa) / (maxGpa - minGpa);
      return height - padY - ratio * (height - padY * 2);
    };

    // Subtle reference lines (2.0 and 3.5)
    for (const refVal of [2.0, 3.5]) {
      const line = document.createElementNS(SVG_NS, 'line');
      const y = getY(refVal);
      line.setAttribute('x1', String(padX));
      line.setAttribute('x2', String(width - padX));
      line.setAttribute('y1', y.toFixed(1));
      line.setAttribute('y2', y.toFixed(1));
      line.setAttribute('class', 'just-ux-chart-gridline');
      svg.appendChild(line);
    }

    const cumPoints = gradedSemesters.map((s, i) => `${getX(i).toFixed(1)},${getY(s.cumGpa).toFixed(1)}`);
    const semPoints = gradedSemesters.map((s, i) => `${getX(i).toFixed(1)},${getY(s.semGpa).toFixed(1)}`);

    if (gradedSemesters.length > 1) {
      const semPath = document.createElementNS(SVG_NS, 'polyline');
      semPath.setAttribute('points', semPoints.join(' '));
      semPath.setAttribute('class', 'just-ux-chart-line-sem');
      svg.appendChild(semPath);

      const cumPath = document.createElementNS(SVG_NS, 'polyline');
      cumPath.setAttribute('points', cumPoints.join(' '));
      cumPath.setAttribute('class', 'just-ux-chart-line-cum');
      svg.appendChild(cumPath);
    }

    const tooltip = createEl('div', 'just-ux-chart-tooltip', str.chartHint);

    gradedSemesters.forEach((sem, i) => {
      const cx = getX(i).toFixed(1);
      const cyCum = getY(sem.cumGpa).toFixed(1);
      const cySem = getY(sem.semGpa).toFixed(1);

      const dotSem = document.createElementNS(SVG_NS, 'circle');
      dotSem.setAttribute('cx', cx);
      dotSem.setAttribute('cy', cySem);
      dotSem.setAttribute('r', '3');
      dotSem.setAttribute('class', 'just-ux-chart-dot-sem');

      const dotCum = document.createElementNS(SVG_NS, 'circle');
      dotCum.setAttribute('cx', cx);
      dotCum.setAttribute('cy', cyCum);
      dotCum.setAttribute('r', '4');
      dotCum.setAttribute('class', 'just-ux-chart-dot-cum');

      const showInfo = () => {
        tooltip.textContent = `${sem.name} • ${str.semShort} ${sem.semGpa.toFixed(2)} | ${str.cumShort} ${sem.cumGpa.toFixed(2)}`;
      };
      dotCum.addEventListener('mouseenter', showInfo);
      dotSem.addEventListener('mouseenter', showInfo);

      const title = document.createElementNS(SVG_NS, 'title');
      title.textContent = `${sem.name}: ${str.semShort} ${sem.semGpa.toFixed(2)} — ${str.cumShort} ${sem.cumGpa.toFixed(2)}`;
      dotCum.appendChild(title);

      svg.appendChild(dotSem);
      svg.appendChild(dotCum);
    });

    const legend = createEl('div', 'just-ux-chart-legend');
    const lCum = createEl('span', 'just-ux-chart-legend-item is-cum', str.cumLegend);
    const lSem = createEl('span', 'just-ux-chart-legend-item is-sem', str.semLegend);
    legend.appendChild(lCum);
    legend.appendChild(lSem);

    if (legendContainer) {
      legendContainer.appendChild(legend);
    } else {
      wrapper.appendChild(legend);
    }
    wrapper.appendChild(svg);
    wrapper.appendChild(tooltip);
    return wrapper;
  }

  /**
   * Enhances `Reg/marks.aspx` and `Reg/marks_en.aspx` by rendering the full interactive
   * transcript workspace while hiding `#ctl00_contentPH_pnlTranscript` non-destructively.
   * @param {Document} doc
   * @param {{ language?: string }|undefined} info
   */
  function enhanceMarksPage(doc, info) {
    const pathname = (doc.location && doc.location.pathname ? doc.location.pathname : '').toLowerCase();
    const pnl = doc.getElementById('ctl00_contentPH_pnlTranscript');
    if (!pathname.includes('marks') || !pnl) return;

    const isEn = Boolean(
      (info && info.language === 'en') ||
        pathname.includes('_en.aspx') ||
        (doc.documentElement && (doc.documentElement.getAttribute('dir') || '').toLowerCase() === 'ltr')
    );
    const t = isEn ? MARKS_STRINGS.en : MARKS_STRINGS.ar;

    const fieldset = pnl.closest('fieldset') || pnl.parentElement;
    if (!fieldset) return;

    fieldset.classList.add('just-ux-marks-fieldset');
    pnl.classList.add('just-ux-marks-raw-hidden');

    if (fieldset.querySelector('#just-ux-marks-app')) return;

    const semesters = parseTranscript(pnl);
    if (semesters.length === 0) {
      pnl.classList.remove('just-ux-marks-raw-hidden');
      return;
    }

    // Order newest graded semester first, with exempted courses block at the bottom
    const orderedSemesters = [
      ...semesters.filter((s) => !s.isExemptGroup).reverse(),
      ...semesters.filter((s) => s.isExemptGroup)
    ];

    const compactMq =
      typeof globalScope.matchMedia === 'function'
        ? globalScope.matchMedia('(max-width: 1024px)')
        : null;
    const isCompactViewport = () => Boolean(compactMq && compactMq.matches);

    const initialStats = computeStats(semesters, null, null);
    const defaultTargetGpa = Math.min(4.2, Number(((initialStats.officialCumGpa || 3.0) + 0.1).toFixed(2)));

    const state = {
      search: '',
      filter: 'all', // 'all' | 'range:MIN:MAX' | 'custom' | 'retaken' | 'exempt'
      rangeMin: 'C',
      rangeMax: 'A+',
      viewAll: false,
      selectedSemIndex: orderedSemesters.length > 0 ? orderedSemesters[0].index : 0,
      expanded: new Set(orderedSemesters.length > 0 ? [orderedSemesters[0].index] : []),
      simMode: false,
      planTargetCredits: 132,
      simOverrides: {},
      hypotheticalCourses: [],
      targetGpaInput: defaultTargetGpa.toFixed(2),
      targetNextCredits: 15,
      alertDismissed: false
    };

    try {
      const savedPlan = Number.parseInt(globalScope.localStorage.getItem('justUxPlanCredits') || '', 10);
      if (Number.isFinite(savedPlan) && savedPlan >= 60 && savedPlan <= 300) {
        state.planTargetCredits = savedPlan;
      }
      const savedTargetCr = Number.parseInt(globalScope.localStorage.getItem('justUxTargetCredits') || '', 10);
      if (Number.isFinite(savedTargetCr) && savedTargetCr >= 3 && savedTargetCr <= 21) {
        state.targetNextCredits = savedTargetCr;
      }
    } catch (_err) {
      // ignore storage restriction
    }

    const app = createEl('div', 'just-ux-marks-app');
    app.id = 'just-ux-marks-app';
    app.setAttribute(INJECTED_ATTR, 'true');
    app.setAttribute('dir', isEn ? 'ltr' : 'rtl');

    // Dismissible info pill
    const alertBar = createEl('div', 'just-ux-marks-alert');
    const alertText = createEl('span', 'just-ux-marks-alert-text', t.alertText);
    const alertClose = createEl('button', 'just-ux-marks-alert-close', '×');
    alertClose.type = 'button';
    alertClose.setAttribute('aria-label', t.alertCloseAria);
    alertClose.addEventListener('click', () => {
      state.alertDismissed = true;
      alertBar.remove();
    });
    alertBar.appendChild(alertText);
    alertBar.appendChild(alertClose);
    app.appendChild(alertBar);

    const kpiContainer = createEl('section', 'just-ux-marks-kpis');
    kpiContainer.setAttribute('aria-label', t.kpiAria);
    app.appendChild(kpiContainer);

    // Interactive Controls & Filtering Bar
    const toolbar = createEl('section', 'just-ux-marks-toolbar');
    const searchWrap = createEl('div', 'just-ux-marks-search-wrap');
    const searchInput = createEl('input', 'just-ux-marks-search');
    searchInput.type = 'search';
    searchInput.placeholder = t.searchPlaceholder;
    searchInput.setAttribute('aria-label', t.searchAria);
    searchWrap.appendChild(searchInput);

    const filterGroup = createEl('div', 'just-ux-marks-filters');
    const filterSelect = createEl('select', 'just-ux-filter-select');
    filterSelect.setAttribute('aria-label', t.filterAria);
    const filterOptions = [
      { value: 'all', label: t.filterAll },
      { value: 'range:A-:A+', label: t.filterRangeA },
      { value: 'range:B-:B+', label: t.filterRangeB },
      { value: 'range:C-:C+', label: t.filterRangeC },
      { value: 'range:F:C', label: t.filterImprove },
      { value: 'range:F:D+', label: t.filterLow },
      { value: 'custom', label: t.filterCustom },
      { value: 'retaken', label: t.filterRetaken },
      { value: 'exempt', label: t.filterExempt }
    ];
    for (const optDef of filterOptions) {
      const opt = document.createElement('option');
      opt.value = optDef.value;
      opt.textContent = optDef.label;
      filterSelect.appendChild(opt);
    }

    const rangeWrap = createEl('div', 'just-ux-range-controls');
    rangeWrap.style.display = 'none';
    const buildGradeSelect = (ariaLabel, defaultGrade) => {
      const sel = createEl('select', 'just-ux-range-select');
      sel.setAttribute('aria-label', ariaLabel);
      for (const g of GRADE_OPTIONS) {
        const opt = document.createElement('option');
        opt.value = g;
        opt.textContent = g;
        if (g === defaultGrade) opt.selected = true;
        sel.appendChild(opt);
      }
      return sel;
    };
    const minGradeSel = buildGradeSelect(t.fromAria, state.rangeMin);
    const maxGradeSel = buildGradeSelect(t.toAria, state.rangeMax);

    rangeWrap.appendChild(createEl('span', 'just-ux-range-label', t.fromLabel));
    rangeWrap.appendChild(minGradeSel);
    rangeWrap.appendChild(createEl('span', 'just-ux-range-label', t.toLabel));
    rangeWrap.appendChild(maxGradeSel);

    filterSelect.addEventListener('change', () => {
      state.filter = filterSelect.value;
      renderSemesters();
    });
    minGradeSel.addEventListener('change', () => {
      state.rangeMin = minGradeSel.value;
      renderSemesters();
    });
    maxGradeSel.addEventListener('change', () => {
      state.rangeMax = maxGradeSel.value;
      renderSemesters();
    });

    filterGroup.appendChild(filterSelect);
    filterGroup.appendChild(rangeWrap);

    const actionsWrap = createEl('div', 'just-ux-marks-actions');

    const viewAllBtn = createEl('button', 'just-ux-marks-btn', t.viewAll);
    viewAllBtn.type = 'button';
    viewAllBtn.addEventListener('click', () => {
      if (isCompactViewport()) {
        const allOpen = orderedSemesters.every((s) => state.expanded.has(s.index));
        if (allOpen) {
          state.expanded.clear();
        } else {
          orderedSemesters.forEach((s) => state.expanded.add(s.index));
        }
      } else {
        state.viewAll = !state.viewAll;
      }
      renderSemesters();
    });

    const simLabel = createEl('label', 'just-ux-sim-toggle');
    const simCheck = document.createElement('input');
    simCheck.type = 'checkbox';
    simCheck.className = 'just-ux-sim-checkbox';
    const simText = createEl('span', '', t.simToggle);
    simLabel.appendChild(simCheck);
    simLabel.appendChild(simText);
    simCheck.addEventListener('change', () => {
      state.simMode = simCheck.checked;
      renderAll();
    });

    actionsWrap.appendChild(viewAllBtn);
    actionsWrap.appendChild(simLabel);

    toolbar.appendChild(searchWrap);
    toolbar.appendChild(filterGroup);
    toolbar.appendChild(actionsWrap);
    app.appendChild(toolbar);

    const simPanel = createEl('section', 'just-ux-sim-panel');
    app.appendChild(simPanel);

    const semestersContainer = createEl('section', 'just-ux-marks-semesters');
    app.appendChild(semestersContainer);

    function renderKpis() {
      kpiContainer.replaceChildren();
      const stats = computeStats(
        semesters,
        state.simMode ? state.simOverrides : null,
        state.simMode ? state.hypotheticalCourses : null
      );
      const displayGpa = state.simMode ? stats.simulatedCumGpa : stats.officialCumGpa;

      // 1. Cumulative GPA Card
      const gpaCard = createEl('article', 'just-ux-kpi-card');
      gpaCard.appendChild(createEl('span', 'just-ux-kpi-label', state.simMode ? t.kpiSimCum : t.kpiCum));
      const gpaMain = createEl('div', 'just-ux-kpi-value-row');
      gpaMain.appendChild(createEl('span', 'just-ux-kpi-value', displayGpa.toFixed(2)));
      gpaMain.appendChild(createEl('span', 'just-ux-kpi-scale', '/ 4.20'));
      gpaCard.appendChild(gpaMain);

      if (state.simMode) {
        const simDiff = Number((stats.simulatedCumGpa - stats.officialCumGpa).toFixed(2));
        const sign = simDiff >= 0 ? '+' : '';
        const cls = simDiff > 0 ? 'is-up' : simDiff < 0 ? 'is-down' : 'is-flat';
        gpaCard.appendChild(
          createEl('span', `just-ux-kpi-delta ${cls}`, `${t.vsCurrent} ${sign}${simDiff.toFixed(2)}`)
        );
      } else if (stats.officialDelta !== null) {
        const arrow = stats.officialDelta > 0 ? '↑ +' : stats.officialDelta < 0 ? '↓ ' : '— ';
        const cls = stats.officialDelta > 0 ? 'is-up' : stats.officialDelta < 0 ? 'is-down' : 'is-flat';
        gpaCard.appendChild(
          createEl('span', `just-ux-kpi-delta ${cls}`, `${arrow}${stats.officialDelta.toFixed(2)} ${t.vsPrevSem}`)
        );
      }
      kpiContainer.appendChild(gpaCard);

      // 2. Academic Standing Card
      const standCard = createEl('article', 'just-ux-kpi-card');
      standCard.appendChild(createEl('span', 'just-ux-kpi-label', t.kpiStanding));
      const ratingVal = stats.latestSem && stats.latestSem.rating ? stats.latestSem.rating : '—';
      standCard.appendChild(createEl('div', 'just-ux-kpi-value is-text', ratingVal));

      const badgesRow = createEl('div', 'just-ux-kpi-badges');
      const latestStanding =
        stats.latestSem && !isBlankStanding(stats.latestSem.standing)
          ? stats.latestSem.standing
          : t.noStanding;
      if (isHonorStanding(latestStanding)) {
        badgesRow.appendChild(createEl('span', 'just-ux-standing-pill is-honor', latestStanding));
      } else {
        badgesRow.appendChild(
          createEl('span', 'just-ux-standing-pill', `${t.statusPrefix} ${latestStanding}`)
        );
      }
      if (stats.honorCount > 0 && !isHonorStanding(latestStanding)) {
        badgesRow.appendChild(
          createEl('span', 'just-ux-standing-pill is-honor', `${t.honorPrefix} (${stats.honorCount}×)`)
        );
      }
      standCard.appendChild(badgesRow);
      kpiContainer.appendChild(standCard);

      // 3. Completed Credits Card
      const credCard = createEl('article', 'just-ux-kpi-card');
      credCard.appendChild(createEl('span', 'just-ux-kpi-label', t.kpiCredits));
      const credRow = createEl('div', 'just-ux-kpi-value-row');
      credRow.appendChild(createEl('span', 'just-ux-kpi-value', String(stats.earnedCredits)));
      credRow.appendChild(createEl('span', 'just-ux-kpi-scale', `/ ${state.planTargetCredits} ${t.crUnit}`));
      credCard.appendChild(credRow);

      const pct = Math.min(100, Math.round((stats.earnedCredits / state.planTargetCredits) * 100));
      const barWrap = createEl('div', 'just-ux-progress-track');
      const barFill = createEl('div', 'just-ux-progress-fill');
      barFill.style.width = `${pct}%`;
      barWrap.appendChild(barFill);
      credCard.appendChild(barWrap);

      const credFoot = createEl('div', 'just-ux-cred-foot');
      credFoot.appendChild(
        createEl(
          'span',
          'just-ux-cred-pct',
          `${pct}% ${t.ofPlan}${stats.exemptedCredits > 0 ? ` (+${stats.exemptedCredits} ${t.exemptWord})` : ''}`
        )
      );
      const editPlanBtn = createEl('button', 'just-ux-edit-plan-btn', t.editPlan);
      editPlanBtn.type = 'button';
      editPlanBtn.addEventListener('click', () => {
        const inputVal = globalScope.prompt(t.editPlanPrompt, String(state.planTargetCredits));
        if (!inputVal) return;
        const parsed = Number.parseInt(inputVal, 10);
        if (Number.isFinite(parsed) && parsed >= 60 && parsed <= 300) {
          state.planTargetCredits = parsed;
          try {
            globalScope.localStorage.setItem('justUxPlanCredits', String(parsed));
          } catch (_err) {
            // ignore
          }
          renderKpis();
        }
      });
      credFoot.appendChild(editPlanBtn);
      credCard.appendChild(credFoot);
      kpiContainer.appendChild(credCard);

      // 4. GPA Trend Chart Card
      const chartCard = createEl('article', 'just-ux-kpi-card just-ux-kpi-chart-card');
      const chartHead = createEl('div', 'just-ux-chart-head');
      chartHead.appendChild(createEl('span', 'just-ux-kpi-label', t.gpaTrend));
      chartCard.appendChild(chartHead);
      chartCard.appendChild(buildTrendSvg(stats.gradedSemesters, chartHead, t));
      kpiContainer.appendChild(chartCard);
    }

    function renderSimPanel() {
      simPanel.replaceChildren();
      if (!state.simMode) {
        simPanel.style.display = 'none';
        return;
      }
      simPanel.style.display = 'block';

      const stats = computeStats(semesters, state.simOverrides, state.hypotheticalCourses);
      const topRow = createEl('div', 'just-ux-sim-top');
      topRow.appendChild(
        createEl(
          'div',
          'just-ux-sim-title',
          `${t.simTitlePrefix} ${stats.simulatedCumGpa.toFixed(2)})`
        )
      );

      const resetBtn = createEl('button', 'just-ux-marks-btn', t.resetBtn);
      resetBtn.type = 'button';
      resetBtn.addEventListener('click', () => {
        state.simOverrides = {};
        state.hypotheticalCourses = [];
        renderAll();
      });
      topRow.appendChild(resetBtn);
      simPanel.appendChild(topRow);

      // Add hypothetical course form
      const addForm = createEl('div', 'just-ux-sim-add-row');
      const nameIn = createEl('input', 'just-ux-sim-input');
      nameIn.type = 'text';
      nameIn.placeholder = t.hypPlaceholder;

      const credSel = createEl('select', 'just-ux-sim-select');
      for (const h of [1, 2, 3, 4, 6]) {
        const opt = document.createElement('option');
        opt.value = String(h);
        opt.textContent = `${h} ${t.hoursLabel}`;
        if (h === 3) opt.selected = true;
        credSel.appendChild(opt);
      }

      const gradeSel = createEl('select', 'just-ux-sim-select');
      for (const g of GRADE_OPTIONS) {
        const opt = document.createElement('option');
        opt.value = g;
        opt.textContent = `${g} (${JUST_GRADE_POINTS[g].toFixed(2)})`;
        if (g === 'A') opt.selected = true;
        gradeSel.appendChild(opt);
      }

      const addBtn = createEl('button', 'just-ux-sim-add-btn', t.addCourseBtn);
      addBtn.type = 'button';
      addBtn.addEventListener('click', () => {
        state.hypotheticalCourses.push({
          uid: `hyp-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
          name: cleanText(nameIn.value) || `${t.hypDefaultPrefix}${state.hypotheticalCourses.length + 1}`,
          credits: Number.parseInt(credSel.value, 10) || 3,
          grade: gradeSel.value
        });
        nameIn.value = '';
        renderAll();
      });

      addForm.appendChild(nameIn);
      addForm.appendChild(credSel);
      addForm.appendChild(gradeSel);
      addForm.appendChild(addBtn);
      simPanel.appendChild(addForm);

      if (state.hypotheticalCourses.length > 0) {
        const hypList = createEl('div', 'just-ux-sim-hyp-list');
        for (const hc of state.hypotheticalCourses) {
          const pill = createEl('span', 'just-ux-sim-hyp-pill');
          pill.textContent = `${hc.name} • ${hc.credits}${t.hrShort} • ${hc.grade}`;
          const rm = createEl('button', 'just-ux-sim-hyp-rm', '×');
          rm.type = 'button';
          rm.setAttribute('aria-label', t.removeHypAria);
          rm.addEventListener('click', () => {
            state.hypotheticalCourses = state.hypotheticalCourses.filter((item) => item.uid !== hc.uid);
            renderAll();
          });
          pill.appendChild(rm);
          hypList.appendChild(pill);
        }
        simPanel.appendChild(hypList);
      }

      // Per-Semester GPA Target Calculator
      const targetBox = createEl('div', 'just-ux-target-calc');
      const targetTitle = createEl('div', 'just-ux-target-title', t.targetHeading);
      const targetControls = createEl('div', 'just-ux-target-controls');

      const gpaField = createEl('label', 'just-ux-target-field');
      gpaField.appendChild(createEl('span', '', t.targetGpaLabel));
      const gpaIn = createEl('input', 'just-ux-sim-input just-ux-target-gpa-in');
      gpaIn.type = 'number';
      gpaIn.min = '0.50';
      gpaIn.max = '4.20';
      gpaIn.step = '0.01';
      gpaIn.value = state.targetGpaInput;
      gpaField.appendChild(gpaIn);

      const nextCredField = createEl('label', 'just-ux-target-field');
      nextCredField.appendChild(createEl('span', '', t.targetCreditsLabel));
      const nextCredSel = createEl('select', 'just-ux-sim-select just-ux-target-cred-sel');
      nextCredSel.setAttribute('aria-label', t.targetCreditsLabel);
      for (let h = 3; h <= 21; h += 1) {
        const opt = document.createElement('option');
        opt.value = String(h);
        opt.textContent = isEn ? `${h} ${t.hoursLabel}` : `${h} ${h <= 10 ? t.hoursLabel : t.crUnit}`;
        if (h === state.targetNextCredits) opt.selected = true;
        nextCredSel.appendChild(opt);
      }
      nextCredField.appendChild(nextCredSel);

      const targetResult = createEl('div', 'just-ux-target-result');
      const updateTargetResult = () => {
        const calc = calculateTargetSemesterGpa({
          targetCumGpa: Number.parseFloat(state.targetGpaInput),
          nextCredits: state.targetNextCredits,
          currentPoints: stats.totalQualityPoints,
          currentCredits: stats.totalGradedCreditsForGpa
        });
        targetResult.className = `just-ux-target-result is-${calc.status}`;
        if (calc.status === 'invalid') {
          targetResult.textContent = t.targetInvalid;
        } else if (calc.status === 'already_achieved') {
          targetResult.textContent = t.targetAlready;
        } else if (calc.status === 'unreachable') {
          targetResult.textContent = t.targetUnreachable(
            calc.requiredGpa.toFixed(2),
            calc.maxReachableCumGpa.toFixed(2)
          );
        } else {
          targetResult.textContent = t.targetResult(
            calc.requiredGpa.toFixed(2),
            state.targetNextCredits,
            calc.maxReachableCumGpa.toFixed(2)
          );
        }
      };

      gpaIn.addEventListener('input', () => {
        state.targetGpaInput = gpaIn.value;
        updateTargetResult();
      });
      nextCredSel.addEventListener('change', () => {
        const chosen = Number.parseInt(nextCredSel.value, 10);
        state.targetNextCredits = Number.isFinite(chosen) && chosen >= 3 && chosen <= 21 ? chosen : 15;
        try {
          globalScope.localStorage.setItem('justUxTargetCredits', String(state.targetNextCredits));
        } catch (_err) {
          // ignore
        }
        updateTargetResult();
      });

      targetControls.appendChild(gpaField);
      targetControls.appendChild(nextCredField);
      targetBox.appendChild(targetTitle);
      targetBox.appendChild(targetControls);
      targetBox.appendChild(targetResult);
      updateTargetResult();
      simPanel.appendChild(targetBox);
    }

    function courseMatchesFilters(course) {
      return courseMatchesFilter(
        course,
        { filter: state.filter, rangeMin: state.rangeMin, rangeMax: state.rangeMax },
        state.search
      );
    }

    /**
     * Renders the simple, scannable course table used in both split-view and full-grid modes.
     */
    function buildSemesterTable(courses) {
      const scrollWrap = createEl('div', 'just-ux-marks-table-wrap');
      const table = createEl('table', 'just-ux-marks-table');

      const thead = document.createElement('thead');
      const headTr = document.createElement('tr');
      for (const colTitle of t.cols) {
        headTr.appendChild(createEl('th', '', colTitle));
      }
      thead.appendChild(headTr);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      for (const course of courses) {
        const overrideGrade = state.simMode ? state.simOverrides[course.uid] : null;
        const activeGrade = overrideGrade || course.grade;
        const activePoints = overrideGrade ? JUST_GRADE_POINTS[overrideGrade] : course.points;
        const ptsStr = Number.isFinite(activePoints) ? activePoints.toFixed(2) : '—';
        const isActiveFail = overrideGrade ? overrideGrade === 'F' : course.isFailed;
        const activeResult = overrideGrade
          ? overrideGrade === 'F'
            ? t.resultFail
            : t.resultPass
          : course.result;
        const resTier = course.isExempt
          ? 'exempt'
          : isActiveFail
            ? 'fail'
            : 'pass';
        const gradeTier = getGradeTier(activeGrade, course.isExempt, isActiveFail);

        const tr = document.createElement('tr');
        if (course.isRetakenOlder) tr.classList.add('is-retaken-older');

        const courseTd = createEl('td', 'just-ux-col-course');
        courseTd.appendChild(createEl('div', 'just-ux-course-name', course.name));
        const subLine = createEl('div', 'just-ux-course-sub');
        subLine.appendChild(createEl('span', 'just-ux-course-id', course.id));
        if (course.isRetakenOlder) {
          const retakeTag = createEl('span', 'just-ux-retake-tag', t.retakeTag);
          retakeTag.title = t.retakeTitle;
          subLine.appendChild(retakeTag);
        }
        courseTd.appendChild(subLine);
        tr.appendChild(courseTd);

        const credTd = createEl('td', 'just-ux-col-num', String(course.credits));
        credTd.setAttribute('data-label', t.cols[1]);
        tr.appendChild(credTd);

        const ptsTd = createEl('td', 'just-ux-col-num', ptsStr);
        ptsTd.setAttribute('data-label', t.cols[2]);
        tr.appendChild(ptsTd);

        const gradeTd = createEl('td', 'just-ux-col-grade');
        gradeTd.setAttribute('data-label', t.cols[3]);
        if (state.simMode && !course.isExempt && !course.isRetakenOlder) {
          const sel = createEl('select', 'just-ux-sim-grade-sel');
          sel.setAttribute('aria-label', `${t.editGradeAria} ${course.name}`);
          for (const g of GRADE_OPTIONS) {
            const opt = document.createElement('option');
            opt.value = g;
            opt.textContent = g;
            if (g === activeGrade) opt.selected = true;
            sel.appendChild(opt);
          }
          sel.addEventListener('change', () => {
            if (sel.value === course.grade) {
              delete state.simOverrides[course.uid];
            } else {
              state.simOverrides[course.uid] = sel.value;
            }
            renderKpis();
            renderSimPanel();
            renderSemesters();
          });
          gradeTd.appendChild(sel);
        } else {
          gradeTd.appendChild(
            createEl('span', `just-ux-grade-pill is-${gradeTier}`, activeGrade || '—')
          );
        }
        tr.appendChild(gradeTd);

        const resTd = createEl('td', 'just-ux-col-result');
        resTd.setAttribute('data-label', t.cols[4]);
        resTd.appendChild(createEl('span', `just-ux-status-pill is-${resTier}`, activeResult));
        tr.appendChild(resTd);

        tbody.appendChild(tr);
      }

      table.appendChild(tbody);
      scrollWrap.appendChild(table);
      return scrollWrap;
    }

    /**
     * Populates a semester summary header bar (shared between Split Detail and 2-Col All Grid).
     */
    function buildSemSummaryHeader(sem, courseCount) {
      const header = createEl('div', 'just-ux-sem-detail-header');
      const titleSide = createEl('div', 'just-ux-sem-title-side');
      titleSide.appendChild(createEl('span', 'just-ux-sem-name-text', sem.name));
      titleSide.appendChild(
        createEl('span', 'just-ux-sem-credits-pill', `${sem.totalCredits} ${t.crUnit} • ${courseCount} ${t.courseWord}`)
      );

      const metaSide = createEl('div', 'just-ux-sem-meta-side');
      if (!sem.isExemptGroup) {
        metaSide.appendChild(
          createEl('span', 'just-ux-sem-gpa-chip', `${t.semShort}: ${sem.semGpa.toFixed(2)}`)
        );
        metaSide.appendChild(
          createEl('span', 'just-ux-sem-gpa-chip is-cum', `${t.cumShort}: ${sem.cumGpa.toFixed(2)}`)
        );
      }
      if (sem.rating) {
        metaSide.appendChild(createEl('span', 'just-ux-sem-rating-pill', sem.rating));
      }
      if (!isBlankStanding(sem.standing)) {
        const isHonor = isHonorStanding(sem.standing);
        metaSide.appendChild(
          createEl('span', `just-ux-standing-pill ${isHonor ? 'is-honor' : ''}`, sem.standing)
        );
      }

      header.appendChild(titleSide);
      header.appendChild(metaSide);
      return header;
    }

    function renderSemesters() {
      semestersContainer.replaceChildren();

      filterSelect.value = state.filter;
      filterSelect.classList.toggle('is-active', state.filter !== 'all');
      rangeWrap.style.display = state.filter === 'custom' ? 'inline-flex' : 'none';

      const hasActiveFilter = Boolean(cleanText(state.search)) || state.filter !== 'all';
      const compact = isCompactViewport();

      // Mode 0 (Mobile / Laptop <= 1024px): Clean vertical accordion stack (NO grid)
      if (compact) {
        semestersContainer.className = 'just-ux-marks-semesters is-accordion';
        const allOpen = orderedSemesters.every((s) => state.expanded.has(s.index));
        viewAllBtn.textContent = allOpen ? t.collapseAll : t.expandAll;
        viewAllBtn.classList.toggle('is-active', allOpen);

        let visibleSemCount = 0;
        for (const sem of orderedSemesters) {
          const matchedCourses = sem.courses.filter(courseMatchesFilters);
          if (hasActiveFilter && matchedCourses.length === 0) {
            continue;
          }
          visibleSemCount += 1;

          const isExpanded = hasActiveFilter || state.expanded.has(sem.index);
          const card = createEl('article', `just-ux-sem-card ${isExpanded ? 'is-open' : ''}`);
          const headerBtn = createEl('button', 'just-ux-sem-header');
          headerBtn.type = 'button';
          headerBtn.setAttribute('aria-expanded', String(isExpanded));

          const summaryHeader = buildSemSummaryHeader(sem, matchedCourses.length);
          summaryHeader.className = 'just-ux-sem-header-inner';
          const chevron = createEl('span', 'just-ux-sem-chevron');
          chevron.setAttribute('aria-hidden', 'true');
          const chevronSvg = document.createElementNS(SVG_NS, 'svg');
          chevronSvg.setAttribute('viewBox', '0 0 24 24');
          chevronSvg.setAttribute('width', '16');
          chevronSvg.setAttribute('height', '16');
          chevronSvg.setAttribute('fill', 'none');
          chevronSvg.setAttribute('stroke', 'currentColor');
          chevronSvg.setAttribute('stroke-width', '2.2');
          chevronSvg.setAttribute('stroke-linecap', 'round');
          chevronSvg.setAttribute('stroke-linejoin', 'round');
          const chevronPath = document.createElementNS(SVG_NS, 'path');
          chevronPath.setAttribute('d', 'M6 9l6 6 6-6');
          chevronSvg.appendChild(chevronPath);
          chevron.appendChild(chevronSvg);
          const metaEl = summaryHeader.querySelector('.just-ux-sem-meta-side');
          if (metaEl) metaEl.appendChild(chevron);

          headerBtn.appendChild(summaryHeader);
          headerBtn.addEventListener('click', () => {
            if (state.expanded.has(sem.index)) {
              state.expanded.delete(sem.index);
            } else {
              state.expanded.add(sem.index);
              state.selectedSemIndex = sem.index;
            }
            renderSemesters();
          });
          card.appendChild(headerBtn);

          if (isExpanded) {
            card.appendChild(buildSemesterTable(matchedCourses));
          }
          semestersContainer.appendChild(card);
        }

        if (visibleSemCount === 0) {
          semestersContainer.appendChild(
            createEl('div', 'just-ux-marks-empty', t.emptyFilter)
          );
        }
        return;
      }

      const showAllGrid = state.viewAll || hasActiveFilter;
      viewAllBtn.textContent = showAllGrid && state.viewAll ? t.compactView : t.viewAll;
      viewAllBtn.classList.toggle('is-active', state.viewAll);

      // Mode 1 (Desktop > 1024px): Expand-All or Search/Filter -> 2-Column Grid of clean simple semester tables
      if (showAllGrid) {
        semestersContainer.className = 'just-ux-marks-semesters is-all-grid';
        let visibleSemCount = 0;

        for (const sem of orderedSemesters) {
          const matchedCourses = sem.courses.filter(courseMatchesFilters);
          if (hasActiveFilter && matchedCourses.length === 0) {
            continue;
          }
          visibleSemCount += 1;

          const card = createEl('article', 'just-ux-sem-card');
          card.appendChild(buildSemSummaryHeader(sem, matchedCourses.length));
          card.appendChild(buildSemesterTable(matchedCourses));
          semestersContainer.appendChild(card);
        }

        if (visibleSemCount === 0) {
          semestersContainer.appendChild(
            createEl('div', 'just-ux-marks-empty', t.emptyFilter)
          );
        }
        return;
      }

      // Mode 2 (Desktop > 1024px Default): Zero-Scroll Split Workspace Grid (2-col Semesters Grid + Active Simple Table)
      semestersContainer.className = 'just-ux-marks-semesters is-split';

      const workspace = createEl('div', 'just-ux-marks-workspace');
      const pickerWrap = createEl('div', 'just-ux-sem-grid');
      pickerWrap.setAttribute('aria-label', t.pickerAria);

      let activeSem =
        orderedSemesters.find((s) => s.index === state.selectedSemIndex) || orderedSemesters[0];

      for (const sem of orderedSemesters) {
        const isSelected = activeSem && sem.index === activeSem.index;
        const hasSimEdit =
          state.simMode && sem.courses.some((c) => Boolean(state.simOverrides[c.uid]));

        const tile = createEl(
          'button',
          `just-ux-sem-tile${isSelected ? ' is-selected' : ''}${sem.isExemptGroup ? ' is-exempt' : ''}`
        );
        tile.type = 'button';
        tile.title = sem.name;
        tile.setAttribute('aria-pressed', String(isSelected));

        const topRow = createEl('div', 'just-ux-sem-tile-top');
        topRow.appendChild(createEl('span', 'just-ux-sem-tile-name', sem.name));
        if (isHonorStanding(sem.standing)) {
          const star = createEl('span', 'just-ux-tile-honor-dot', '★');
          star.title = sem.standing;
          topRow.appendChild(star);
        } else if (hasSimEdit) {
          const dot = createEl('span', 'just-ux-tile-sim-dot', t.simBadge);
          topRow.appendChild(dot);
        }
        tile.appendChild(topRow);

        tile.appendChild(
          createEl(
            'div',
            'just-ux-sem-tile-sub',
            `${sem.totalCredits} ${t.crUnit} • ${sem.courses.length} ${t.courseWord}`
          )
        );

        const chipsRow = createEl('div', 'just-ux-sem-tile-chips');
        if (!sem.isExemptGroup) {
          chipsRow.appendChild(
            createEl('span', 'just-ux-sem-gpa-chip', `${t.semShort}: ${sem.semGpa.toFixed(2)}`)
          );
          chipsRow.appendChild(
            createEl('span', 'just-ux-sem-gpa-chip is-cum', `${t.cumShort}: ${sem.cumGpa.toFixed(2)}`)
          );
        } else {
          chipsRow.appendChild(createEl('span', 'just-ux-standing-pill', t.exemptBadge));
        }
        tile.appendChild(chipsRow);

        tile.addEventListener('click', () => {
          state.selectedSemIndex = sem.index;
          state.expanded.add(sem.index);
          renderSemesters();
        });
        pickerWrap.appendChild(tile);
      }

      const detailCard = createEl('article', 'just-ux-sem-card just-ux-sem-detail');
      if (activeSem) {
        detailCard.appendChild(buildSemSummaryHeader(activeSem, activeSem.courses.length));
        detailCard.appendChild(buildSemesterTable(activeSem.courses));
      }

      workspace.appendChild(pickerWrap);
      workspace.appendChild(detailCard);
      semestersContainer.appendChild(workspace);
    }

    function renderAll() {
      renderKpis();
      renderSimPanel();
      renderSemesters();
    }

    searchInput.addEventListener('input', () => {
      state.search = searchInput.value;
      renderSemesters();
    });

    if (compactMq && typeof compactMq.addEventListener === 'function') {
      compactMq.addEventListener('change', () => renderSemesters());
    }

    renderAll();
    fieldset.insertBefore(app, pnl);
  }

  /**
   * Matches a single parsed course against the unified toolbar filter/range and search query.
   */
  function courseMatchesFilter(course, filterSpec, searchQuery) {
    const q = normalizeArabic(searchQuery);
    if (q) {
      const hay = `${normalizeArabic(course.name)} ${normalizeArabic(course.id)} ${normalizeArabic(course.code)}`;
      if (!hay.includes(q)) return false;
    }

    const filterId =
      typeof filterSpec === 'string'
        ? filterSpec
        : filterSpec && filterSpec.filter
          ? filterSpec.filter
          : 'all';

    if (filterId === 'high') return Boolean(course.isHighGrade);
    if (filterId === 'retaken') return Boolean(course.isFailed || course.hasLaterAttempt);
    if (filterId === 'exempt') return Boolean(course.isExempt);
    if (filterId === 'improvable') {
      return (
        !course.isExempt &&
        !course.isRetakenOlder &&
        Number.isFinite(course.points) &&
        course.points <= 2.5
      );
    }
    if (filterId === 'custom' || filterId.startsWith('range:')) {
      if (course.isExempt) return false;
      let minG = filterSpec && filterSpec.rangeMin;
      let maxG = filterSpec && filterSpec.rangeMax;
      if (filterId.startsWith('range:')) {
        const parts = filterId.split(':');
        minG = parts[1];
        maxG = parts[2];
      }
      const p1 = JUST_GRADE_POINTS[minG];
      const p2 = JUST_GRADE_POINTS[maxG];
      const coursePts = Number.isFinite(JUST_GRADE_POINTS[course.grade])
        ? JUST_GRADE_POINTS[course.grade]
        : course.points;
      if (!Number.isFinite(coursePts)) return false;
      if (!Number.isFinite(p1) || !Number.isFinite(p2)) return true;
      const lo = Math.min(p1, p2);
      const hi = Math.max(p1, p2);
      return coursePts >= lo - 1e-6 && coursePts <= hi + 1e-6;
    }
    return true;
  }

  const JustUxMarks = {
    JUST_GRADE_POINTS,
    parseSemDetails,
    parseTranscript,
    computeStats,
    calculateTargetSemesterGpa,
    getGradeTier,
    courseMatchesFilter,
    enhanceMarksPage
  };

  globalScope.JustUxMarks = JustUxMarks;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = JustUxMarks;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
