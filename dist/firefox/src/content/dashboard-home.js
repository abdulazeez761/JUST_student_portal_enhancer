/**
 * Home Page (Default.aspx) Student Dashboard & Footer Help Renderer.
 * Replaces empty layout gaps with an isolated, skeleton-first dashboard
 * combining KPI cards, Today's Classes, Upcoming Deadlines/Exams, Requests Status,
 * Messages "new" indicator, Categorized Notices, Merged Quick Access + Favorites Grid,
 * Study Plan stacked breakdown, and Footer Help links.
 */
(function initDashboardHome(globalScope) {
  'use strict';

  const COPY = {
    ar: {
      dashTitle: 'لوحة الطالب اليومية',
      dashSub: 'ملخصك الأكاديمي والمالي وجدول محاضرات اليوم',
      refreshBtn: 'تحديث',
      refreshing: 'جاري التحديث...',
      lastUpdatedPrefix: 'آخر تحديث:',
      neverUpdated: 'جاري المزامنة...',
      notCachedYet: 'لم تُحفظ بيانات بعد',
      pausedStatusShort: 'التحديث التلقائي متوقف مؤقتاً',
      toggleThemeDark: 'الوضع الداكن',
      toggleThemeLight: 'الوضع الفاتح',
      pausedTspd: 'تم إيقاف التحديث بالخلفية مؤقتاً بسبب حماية البوابة (TSPD) — افتح أي صفحة مرة واحدة وسيتحدث الملخص تلقائياً:',
      pausedLogin: 'انتهت جلسة البوابة — يرجى إعادة تسجيل الدخول لتحديث البيانات.',
      couldNotRefresh: 'تعذر التحديث الآن — يتم عرض آخر بيانات محفوظة.',
      openToRefresh: 'افتح الصفحة للتحديث',
      quickOpenLastReg: 'آخر المواد المسجلة',
      quickOpenMarks: 'كشف العلامات',
      quickOpenGpa: 'نتائج الفصل',
      quickOpenFinance: 'الرصيد والذمم',

      kpiGpaTitle: 'المعدل التراكمي',
      kpiSemGpaPrefix: 'الفصلي:',
      kpiOutOf: 'من 4.20',
      kpiCreditsTitle: 'الساعات المنجزة',
      kpiCreditsUnit: 'ساعة',
      kpiCreditsRemaining: (h) => `متبقي ${h} ساعة`,
      kpiCreditsExempt: (h) => `تشمل ${h} س معفاة خارج المجموع`,
      kpiRegTitle: 'الساعات المسجلة',
      kpiCoursesCount: (n) => `${n} مساقات`,
      kpiFinanceTitle: 'الوضع المالي',
      kpiDuesLabel: 'ذمم مستحقة',
      kpiBalanceLabel: 'الرصيد:',
      kpiCleared: 'لا توجد ذمم مالية',
      kpiDeferment: 'تأجيل رسوم فعال',

      todayTitle: 'محاضرات اليوم',
      todayFullSchedule: 'الجدول الكامل',
      todayEmpty: 'لا توجد محاضرات مجدولة اليوم',
      todayEmptySub: 'يوم دراسي خالٍ من المحاضرات المجدولة.',
      todayNextBadge: 'المحاضرة القادمة',
      todayNowBadge: 'جارية الآن',
      todayDoneBadge: 'انتهت',
      todayAsyncLabel: 'مساقات غير متزامنة:',
      inMinutes: (m) => (m <= 1 ? 'خلال دقيقة' : `بعد ${m} دقيقة`),
      inHoursMinutes: (h, m) => (m > 0 ? `بعد ${h} س و${m} د` : `بعد ${h} ساعة`),

      upcomingTitle: 'القادم والمواعيد',
      regCountdownTitle: 'موعد التسجيل',
      regUpcoming: (txt) => `المتبقي: ${txt}`,
      regNow: 'موعد التسجيل مفتوح الآن',
      regPassed: 'موعد سابق / مسجل',
      regRawFallback: 'الموعد المسجل بالشريط العلوي',
      examsHeading: 'الامتحانات المجدولة',
      examsOnlineBadge: 'إلكتروني',
      examsFinalBadge: 'نهائي',
      examsEmpty: 'لا توجد امتحانات مجدولة حالياً',
      examsFinalLink: 'جدول الامتحانات النهائية (استعلام يدوي)',
      noCalendarNote: 'يعرض هذا القسم المواعيد الفعلية المتوفرة في البوابة فقط.',

      requestsTitle: 'حالة الطلبات',
      requestsEmpty: 'لا توجد طلبات قيد المتابعة حالياً',
      requestsDocLink: 'طلب الوثائق',
      requestsReviewLink: 'مراجعة علامة',
      reqStatusPending: 'قيد المتابعة',
      reqStatusApproved: 'معتمد',
      reqStatusRejected: 'مرفوض',

      messagesTitle: 'الرسائل الإرشادية',
      messagesOpen: 'فتح الرسائل',
      messagesMarkSeen: 'تمت المشاهدة',
      messagesNewBadge: 'جديد منذ آخر زيارة',
      messagesTotal: (n) => `${n} رسالة متوفرة`,
      messagesEmpty: 'لا توجد رسائل إرشادية حالياً',
      messagesHonestNote: 'ملاحظة: البوابة لا توفر عداد قراءة رسمي؛ يعتمد الوسم على تغيّر الرسائل محلياً.',
      latestGradeTitle: 'آخر علامة مرصودة',
      latestGradeNone: 'لا توجد علامات مرصودة للفصل الحالي بعد',
      latestGradeViewAll: 'عرض النتائج',

      noticesTitle: 'التنبيهات والإعلانات',
      noticesEmpty: 'لا توجد إعلانات نشطة حالياً',
      noticeUrgent: 'تنبيه هام',
      noticeSurvey: 'استبانة / إشعار',
      noticeInfo: 'إعلان',
      noticeShowMore: 'عرض التفاصيل',
      noticeShowLess: 'إخفاء التفاصيل',

      quickTitle: 'الوصول السريع والمفضلة',
      quickSub: 'الخدمات المثبتة تظهر أولاً، متبوعة بالاختصارات الأساسية بدون تكرار',
      quickPinnedBadge: 'مثبتة',
      quickUnpinAria: 'إزالة من المفضلة',

      planTitle: 'تقدم الخطة الدراسية',
      planRemainingLink: 'المساقات المتبقية',
      planFullLink: 'الخطة الأكاديمية',
      planRemainingCount: (n) => `${n} مساق متبقي  `,
      planElectiveNote: (n) => `تتضمن ${n} مجموعة اختيارية (تعرض مساقات الاختيار المرشحة وليس الساعات المتبقية مباشرة)`,
      planEmpty: 'لم يتم تحميل تفاصيل الخطة بعد',

      helpTitle: 'مساعدة ودعم الطالب',
      helpComplaints: 'الشكاوى والاقتراحات',
      helpAdPass: 'كلمة سر البريد والواي فاي',
      helpRegPass: 'كلمة سر التسجيل',
      helpEmail: 'البريد الجامعي والأدلة',

      days: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
    },
    en: {
      dashTitle: 'Student Dashboard',
      dashSub: 'Academic & financial standing and today\'s classes',
      refreshBtn: 'Refresh',
      refreshing: 'Refreshing...',
      lastUpdatedPrefix: 'Last updated:',
      neverUpdated: 'Syncing...',
      notCachedYet: 'Not synced yet',
      pausedStatusShort: 'Auto-refresh paused',
      toggleThemeDark: 'Dark mode',
      toggleThemeLight: 'Light mode',
      pausedTspd: 'Background fetch paused by portal bot defense (/TSPD/) — open any page once to populate it automatically:',
      pausedLogin: 'Portal session expired — please sign in again to refresh live data.',
      couldNotRefresh: 'Could not refresh right now — showing saved data.',
      openToRefresh: 'Open page to refresh',
      quickOpenLastReg: 'Registered Courses',
      quickOpenMarks: 'Transcript / Marks',
      quickOpenGpa: 'Semester Results',
      quickOpenFinance: 'Finance & Balance',

      kpiGpaTitle: 'Cumulative GPA',
      kpiSemGpaPrefix: 'Semester:',
      kpiOutOf: 'out of 4.20',
      kpiCreditsTitle: 'Completed Hours',
      kpiCreditsUnit: 'cr',
      kpiCreditsRemaining: (h) => `${h} cr remaining`,
      kpiCreditsExempt: (h) => `Includes ${h} exempted cr`,
      kpiRegTitle: 'Registered Hours',
      kpiCoursesCount: (n) => `${n} courses`,
      kpiFinanceTitle: 'Financial Status',
      kpiDuesLabel: 'Balance due',
      kpiBalanceLabel: 'Credit:',
      kpiCleared: 'No outstanding dues',
      kpiDeferment: 'Fee deferment active',

      todayTitle: 'Today\'s Classes',
      todayFullSchedule: 'Full Schedule',
      todayEmpty: 'No classes scheduled today',
      todayEmptySub: 'You have no timed lectures today.',
      todayNextBadge: 'Next Class',
      todayNowBadge: 'In Progress',
      todayDoneBadge: 'Ended',
      todayAsyncLabel: 'Asynchronous courses:',
      inMinutes: (m) => (m <= 1 ? 'in 1 min' : `in ${m} min`),
      inHoursMinutes: (h, m) => (m > 0 ? `in ${h}h ${m}m` : `in ${h}h`),

      upcomingTitle: 'Upcoming & Exams',
      regCountdownTitle: 'Registration Appointment',
      regUpcoming: (txt) => `Starts in ${txt}`,
      regNow: 'Registration window open',
      regPassed: 'Recorded appointment',
      regRawFallback: 'From top status bar',
      examsHeading: 'Scheduled Exams',
      examsOnlineBadge: 'Online',
      examsFinalBadge: 'Final',
      examsEmpty: 'No upcoming exams scheduled yet',
      examsFinalLink: 'Final Exams Schedule (manual lookup)',
      noCalendarNote: 'Displays verified portal dates only.',

      requestsTitle: 'Requests Status',
      requestsEmpty: 'No active requests on record',
      requestsDocLink: 'Order Documents',
      requestsReviewLink: 'Grade Review',
      reqStatusPending: 'In Review',
      reqStatusApproved: 'Approved',
      reqStatusRejected: 'Rejected',

      messagesTitle: 'Guidance Messages',
      messagesOpen: 'Open Inbox',
      messagesMarkSeen: 'Mark seen',
      messagesNewBadge: 'New since last visit',
      messagesTotal: (n) => `${n} message(s)`,
      messagesEmpty: 'No guidance messages',
      messagesHonestNote: 'Portal provides no unread count; indicator tracks changes locally.',
      latestGradeTitle: 'Latest Grade Posted',
      latestGradeNone: 'No current-semester grades posted yet',
      latestGradeViewAll: 'View results',

      noticesTitle: 'Portal Notices',
      noticesEmpty: 'No active notices right now',
      noticeUrgent: 'Urgent',
      noticeSurvey: 'Survey / Notice',
      noticeInfo: 'Notice',
      noticeShowMore: 'Show details',
      noticeShowLess: 'Hide details',

      quickTitle: 'Quick Access & Favorites',
      quickSub: 'Pinned services appear first, followed by core shortcuts without duplicates',
      quickPinnedBadge: 'Pinned',
      quickUnpinAria: 'Unpin favorite',

      planTitle: 'Study Plan Progress',
      planRemainingLink: 'Remaining Courses',
      planFullLink: 'Academic Plan',
      planRemainingCount: (n) => `${n} remaining entries in plan trace`,
      planElectiveNote: (n) => `Includes ${n} elective pool(s) listing candidate options, not exact remaining hours`,
      planEmpty: 'Study plan breakdown not loaded yet',

      helpTitle: 'Student Help & Support',
      helpComplaints: 'Complaints & Suggestions',
      helpAdPass: 'Email & Wi-Fi Password',
      helpRegPass: 'Registration Password',
      helpEmail: 'Student Email & Guides',

      days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    }
  };

  function getCopy(info) {
    return info && info.language === 'en' ? COPY.en : COPY.ar;
  }

  function formatRelativeTime(ts, lang) {
    if (!ts) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return lang === 'en' ? 'just now' : 'الآن';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return lang === 'en' ? `${diffMin}m ago` : `منذ ${diffMin} د`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return lang === 'en' ? `${diffHr}h ago` : `منذ ${diffHr} س`;
    const diffDays = Math.floor(diffHr / 24);
    return lang === 'en' ? `${diffDays}d ago` : `منذ ${diffDays} يوم`;
  }

  function formatDurationCountdown(ms, lang) {
    if (!Number.isFinite(ms) || ms <= 0) return '';
    const totalMin = Math.floor(ms / 60000);
    const days = Math.floor(totalMin / (60 * 24));
    const hours = Math.floor((totalMin % (60 * 24)) / 60);
    const mins = totalMin % 60;
    if (lang === 'en') {
      if (days > 0) return `${days}d ${hours}h ${mins}m`;
      if (hours > 0) return `${hours}h ${mins}m`;
      return `${mins}m`;
    }
    if (days > 0) return `${days} يوم و${hours} س و${mins} د`;
    if (hours > 0) return `${hours} س و${mins} د`;
    return `${mins} دقيقة`;
  }

  function makeIcon(helpers, key, cls) {
    if (helpers && typeof helpers.createSvgIcon === 'function' && helpers.ICON_PATHS && helpers.ICON_PATHS[key]) {
      return helpers.createSvgIcon(helpers.ICON_PATHS[key], cls);
    }
    const span = document.createElement('span');
    span.className = cls || 'just-ux-icon';
    return span;
  }

  function createSkeletonLines(doc, count = 2) {
    const wrap = doc.createElement('div');
    wrap.className = 'just-ux-skeleton-wrap';
    wrap.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < count; i += 1) {
      const line = doc.createElement('span');
      line.className = `just-ux-skeleton-line${i === count - 1 ? ' is-short' : ''}`;
      wrap.appendChild(line);
    }
    return wrap;
  }

  function getScopeId(doc) {
    const stuEl = doc.getElementById('ctl00_lblStuNo');
    const P = globalScope.JustUxPortalParsers;
    const raw = stuEl ? stuEl.textContent : '';
    if (P && typeof P.hashString === 'function') {
      return P.hashString(P.cleanText(raw) || 'student');
    }
    return 'student';
  }

  /**
   * Captures visible auto-opened jQuery UI .ui-dialog modals on Default.aspx,
   * extracts them as structured notice entries, and closes them cleanly without deleting DOM nodes.
   */
  function captureAutoPopups(doc, capturedMap) {
    const P = globalScope.JustUxPortalParsers;
    if (!P || typeof P.parsePopupDialogNotice !== 'function') return false;

    const dialogs = Array.from(doc.querySelectorAll('.ui-dialog'));
    let added = false;

    for (const dialog of dialogs) {
      if (dialog.dataset.justUxCapturedModal === 'true') continue;
      if (dialog.style && dialog.style.display === 'none') continue;
      if (dialog.classList.contains('just-ux-home-modal-hidden')) continue;

      const notice = P.parsePopupDialogNotice(dialog);
      dialog.dataset.justUxCapturedModal = 'true';

      if (notice) {
        if (
          notice.dialogContentId === 'DivUpdatePhoneAndEmailInfo' &&
          (!notice.links || notice.links.length === 0)
        ) {
          notice.links = [{ text: 'تحديث الهاتف والبريد الإلكتروني', href: 'Info/UpdatePhoneAndEmail.aspx' }];
        }
        if (!capturedMap.has(notice.id)) {
          capturedMap.set(notice.id, notice);
          added = true;
        }
      }

      // Close cleanly via jQuery UI close button [×] or explicit Close button
      const closeBtn =
        dialog.querySelector('.ui-dialog-titlebar-close') ||
        Array.from(dialog.querySelectorAll('.ui-dialog-buttonpane button')).find((btn) => {
          const t = P.normalizeArabicText(btn.textContent);
          return t === 'اغلاق' || t === 'close';
        });

      if (closeBtn && typeof closeBtn.click === 'function') {
        closeBtn.click();
      }

      if (!dialog.style || dialog.style.display !== 'none') {
        dialog.classList.add('just-ux-home-modal-hidden');
      }
    }

    // If no uncaptured modal remains visible, hide leftover jQuery UI overlays reversibly
    const stillOpen = dialogs.some(
      (d) => d.style.display !== 'none' && !d.classList.contains('just-ux-home-modal-hidden')
    );
    if (!stillOpen) {
      for (const overlay of Array.from(doc.querySelectorAll('.ui-widget-overlay'))) {
        overlay.classList.add('just-ux-home-modal-hidden');
      }
    }

    return added;
  }

  /**
   * Builds and updates the compact categorized notices widget inside the dashboard side column
   * (combining auto-opened portal popups and native .NotificationSpan announcements),
   * and hides the large native table#table1 announcement gap cleanly via CSS class.
   */
  function renderNoticesCard(doc, info, helpers, container, extraPopupNotices = []) {
    const L = getCopy(info);
    const P = globalScope.JustUxPortalParsers;
    const bannerNotices = P && typeof P.parseHomeNotices === 'function' ? P.parseHomeNotices(doc) : [];

    // Hide oversized native table#table1 gap on Default.aspx cleanly via reversible CSS class
    const nativeTable = info.mainContent ? info.mainContent.querySelector('table#table1') : null;
    if (nativeTable) {
      nativeTable.classList.add('just-ux-home-native-notices-hidden');
    }

    // Merge moved popup notices first, deduplicated against static banners
    const seenIds = new Set();
    const notices = [];
    for (const item of [...extraPopupNotices, ...bannerNotices]) {
      if (!item || seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      notices.push(item);
    }

    container.replaceChildren();
    const head = doc.createElement('div');
    head.className = 'just-ux-dash-card-head';
    const h3 = doc.createElement('h3');
    h3.className = 'just-ux-dash-card-title';
    h3.appendChild(makeIcon(helpers, 'bell', 'just-ux-dash-head-icon'));
    h3.appendChild(doc.createTextNode(L.noticesTitle));
    head.appendChild(h3);
    if (notices.length > 0) {
      const cnt = doc.createElement('span');
      cnt.className = 'just-ux-dash-day-pill';
      cnt.textContent = String(notices.length);
      head.appendChild(cnt);
    }
    container.appendChild(head);

    if (notices.length === 0) {
      const empty = doc.createElement('div');
      empty.className = 'just-ux-dash-empty';
      empty.textContent = L.noticesEmpty;
      container.appendChild(empty);
      return;
    }

    const list = doc.createElement('ul');
    list.className = 'just-ux-dash-notice-list';

    for (const notice of notices) {
      const li = doc.createElement('li');
      li.className = `just-ux-dash-notice-item is-${notice.category}`;

      const topRow = doc.createElement('div');
      topRow.className = 'just-ux-dash-notice-meta';

      const badge = doc.createElement('span');
      badge.className = `just-ux-dash-notice-badge is-${notice.category}`;
      badge.appendChild(makeIcon(helpers, notice.category === 'urgent' ? 'alert' : (notice.category === 'survey' ? 'bell' : 'info'), 'just-ux-badge-icon'));
      badge.appendChild(
        doc.createTextNode(
          notice.category === 'urgent'
            ? L.noticeUrgent
            : (notice.category === 'survey' ? L.noticeSurvey : L.noticeInfo)
        )
      );
      topRow.appendChild(badge);

      if (notice.date) {
        const datePill = doc.createElement('span');
        datePill.className = 'just-ux-dash-notice-date';
        datePill.setAttribute('dir', 'ltr');
        datePill.textContent = notice.date;
        topRow.appendChild(datePill);
      }

      li.appendChild(topRow);

      if (notice.title) {
        const titleEl = doc.createElement('h4');
        titleEl.className = 'just-ux-dash-notice-title';
        titleEl.textContent = notice.title;
        li.appendChild(titleEl);
      }

      const body = doc.createElement('p');
      const isLongText = (notice.text || '').length > 150;
      body.className = `just-ux-dash-notice-text${isLongText ? ' is-clamped' : ''}`;
      body.textContent = notice.text;
      li.appendChild(body);

      const footActions = doc.createElement('div');
      footActions.className = 'just-ux-dash-notice-links';

      if (notice.links && notice.links.length > 0) {
        for (const lnk of notice.links) {
          const a = doc.createElement('a');
          a.className = 'just-ux-dash-inline-link';
          a.setAttribute('href', lnk.href);
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = lnk.text;
          footActions.appendChild(a);
        }
      }

      if (isLongText) {
        const expandBtn = doc.createElement('button');
        expandBtn.type = 'button';
        expandBtn.className = 'just-ux-dash-mini-btn';
        expandBtn.textContent = L.noticeShowMore;
        expandBtn.addEventListener('click', () => {
          const nowClamped = body.classList.toggle('is-clamped');
          expandBtn.textContent = nowClamped ? L.noticeShowMore : L.noticeShowLess;
        });
        footActions.appendChild(expandBtn);
      }

      if (footActions.childNodes.length > 0) {
        li.appendChild(footActions);
      }

      list.appendChild(li);
    }

    container.appendChild(list);
  }

  /**
   * Renders the merged Quick Access + Favorites grid (pinned items first, zero duplicates).
   */
  function renderMergedQuickGrid(doc, info, settings, helpers, container) {
    const L = getCopy(info);
    if (!settings.showQuickServices || !info.menuList) {
      container.style.display = 'none';
      container.replaceChildren();
      return;
    }
    container.style.display = 'block';

    const candidateMatchers = [
      { match: 'sturegistration', icon: 'registration', hintAr: 'السحب والإضافة', hintEn: 'Add & Drop Courses' },
      { match: 'reg/marks', icon: 'grades', hintAr: 'العلامات والمعدل', hintEn: 'Grades & GPA' },
      { match: 'reg/lastregisterdcourses', icon: 'schedule', hintAr: 'جدول المحاضرات', hintEn: 'Class Timetable' },
      { match: 'reg/academicplan', icon: 'book', hintAr: 'متطلبات التخرج', hintEn: 'Degree Plan' },
      { match: 'finance/creditdeposit', icon: 'finance', hintAr: 'الرصيد والذمم', hintEn: 'Balance & Dues' },
      { match: 'orderdocuments', icon: 'documents', hintAr: 'كشوفات ووثائق', hintEn: 'Official Documents' },
      { match: 'info/studentinfo', icon: 'user', hintAr: 'الملف الأكاديمي', hintEn: 'Academic Profile' },
      { match: 'onlineexamschedule', icon: 'exams', hintAr: 'مواعيد الاختبارات', hintEn: 'Online Exam Times' }
    ];

    const allMenuLinks = Array.from(info.menuList.querySelectorAll('a[href]')).filter((a) => {
      const li = a.closest('li');
      return li && li.dataset.justUxHiddenOriginal !== 'true';
    });

    const paint = (portalData) => {
      container.replaceChildren();

      const headerRow = doc.createElement('div');
      headerRow.className = 'just-ux-hub-header';
      const titleWrap = doc.createElement('div');
      const title = doc.createElement('h2');
      title.className = 'just-ux-hub-title';
      title.textContent = L.quickTitle;
      const subtitle = doc.createElement('p');
      subtitle.className = 'just-ux-hub-subtitle';
      subtitle.textContent = L.quickSub;
      titleWrap.appendChild(title);
      titleWrap.appendChild(subtitle);
      headerRow.appendChild(titleWrap);
      container.appendChild(headerRow);

      const pinned = (portalData && Array.isArray(portalData.pinnedPages) ? portalData.pinnedPages : []);
      const seenKeys = new Set();
      const cards = [];

      // 1. Pinned favorites first
      for (const p of pinned) {
        const key = (p.key || '').toLowerCase();
        if (!key || seenKeys.has(key)) continue;
        seenKeys.add(key);

        const href = helpers.getLocalizedHrefForKey(info.menuList, p.key, p.href, doc.location);
        const matchMenuLink = allMenuLinks.find((a) => {
          const pk = helpers.canonicalRouteKey(helpers.resolvePathname(a.getAttribute('href'), doc.location));
          return pk === p.key;
        });
        const iconKey = matchMenuLink ? helpers.pickCategoryIconKey(matchMenuLink, matchMenuLink.closest('li')) : 'star';

        cards.push({
          key: p.key,
          href: href || p.href || '#',
          target: matchMenuLink ? (matchMenuLink.getAttribute('target') || '') : '',
          label: p.label,
          hint: L.quickPinnedBadge,
          icon: iconKey,
          isPinned: true,
          rawItem: p
        });
      }

      // 2. Core shortcuts deduplicated against pinned items
      for (const candidate of candidateMatchers) {
        const found = allMenuLinks.find((a) => {
          const href = (a.getAttribute('href') || '').toLowerCase();
          return href.includes(candidate.match);
        });
        if (!found) continue;

        const href = found.getAttribute('href') || '';
        const routePath = helpers.resolvePathname(href, doc.location);
        const routeKey = helpers.canonicalRouteKey(routePath) || href.toLowerCase();
        if (seenKeys.has(routeKey)) continue;
        seenKeys.add(routeKey);

        const label = Array.from(found.childNodes)
          .filter((n) => n.nodeType === Node.TEXT_NODE)
          .map((n) => n.textContent)
          .join(' ')
          .trim() || helpers.cleanCellText(found.textContent);

        cards.push({
          key: routeKey,
          href,
          target: found.getAttribute('target') || '',
          label,
          hint: info.language === 'en' ? candidate.hintEn : candidate.hintAr,
          icon: candidate.icon,
          isPinned: false
        });
      }

      const grid = doc.createElement('div');
      grid.className = 'just-ux-quick-grid';

      for (const item of cards) {
        const card = doc.createElement('div');
        card.className = `just-ux-quick-card-wrap${item.isPinned ? ' is-pinned' : ''}`;

        const link = doc.createElement('a');
        link.className = 'just-ux-quick-card';
        link.setAttribute('href', item.href);
        if (item.target) link.target = item.target;

        const iconBox = doc.createElement('span');
        iconBox.className = 'just-ux-quick-icon';
        iconBox.appendChild(makeIcon(helpers, item.icon, 'just-ux-quick-svg'));

        const textBox = doc.createElement('span');
        textBox.className = 'just-ux-quick-text';

        const cardTitle = doc.createElement('span');
        cardTitle.className = 'just-ux-quick-label';
        cardTitle.textContent = item.label;

        const cardHint = doc.createElement('span');
        cardHint.className = 'just-ux-quick-hint';
        cardHint.textContent = item.hint;

        textBox.appendChild(cardTitle);
        textBox.appendChild(cardHint);
        link.appendChild(iconBox);
        link.appendChild(textBox);
        card.appendChild(link);

        if (item.isPinned && item.rawItem) {
          const unpinBtn = doc.createElement('button');
          unpinBtn.type = 'button';
          unpinBtn.className = 'just-ux-quick-unpin';
          unpinBtn.setAttribute('aria-label', `${L.quickUnpinAria}: ${item.label}`);
          unpinBtn.title = L.quickUnpinAria;
          unpinBtn.appendChild(makeIcon(helpers, 'star', 'just-ux-quick-star-svg'));
          unpinBtn.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            helpers.mutatePortalDataSafe(doc, (curr) => helpers.togglePinnedPageData(curr, item.rawItem));
          });
          card.appendChild(unpinBtn);
        }

        grid.appendChild(card);
      }

      container.appendChild(grid);
    };

    helpers.loadPortalDataSafe().then(paint);
    if (!container.dataset.justUxQuickSynced) {
      container.dataset.justUxQuickSynced = 'true';
      doc.addEventListener('just-ux-portal-data-changed', (ev) => {
        if (doc.body.contains(container)) paint(ev.detail);
      });
    }
  }

  /**
   * Renders Footer Help links sourced directly from the portal's navigation/modals.
   */
  function renderFooterHelp(doc, info, helpers) {
    if (!info.footer || info.pageType !== 'dashboard') return;
    if (info.footer.querySelector('.just-ux-footer-help')) return;

    const L = getCopy(info);
    const links = [];

    const findMenuHref = (needle) => {
      if (!info.menuList) return '';
      const a = Array.from(info.menuList.querySelectorAll('a[href]')).find((el) =>
        (el.getAttribute('href') || '').toLowerCase().includes(needle.toLowerCase())
      );
      return a ? a.getAttribute('href') : '';
    };

    const complaintsHref = findMenuHref('complaintsandsuggestions') || 'https://services.just.edu.jo/complaintsandsuggestions';
    const adPassHref = findMenuHref('changeadpass') || 'Passwords/ChangeADpass.aspx';
    const regPassHref = findMenuHref('changepass.aspx') || 'Passwords/changePass.aspx';
    const emailHref = findMenuHref('stuemail.aspx') || 'Info/StuEmail.aspx';

    links.push({ label: L.helpComplaints, href: complaintsHref, external: true });
    links.push({ label: L.helpAdPass, href: adPassHref, external: false });
    links.push({ label: L.helpRegPass, href: regPassHref, external: false });
    links.push({ label: L.helpEmail, href: emailHref, external: false });

    const nav = doc.createElement('nav');
    nav.className = 'just-ux-footer-help';
    nav.setAttribute(helpers.INJECTED_ATTR, 'true');
    nav.setAttribute('aria-label', L.helpTitle);

    const title = doc.createElement('span');
    title.className = 'just-ux-footer-help-title';
    title.appendChild(makeIcon(helpers, 'help', 'just-ux-footer-help-icon'));
    title.appendChild(doc.createTextNode(L.helpTitle));
    nav.appendChild(title);

    const list = doc.createElement('div');
    list.className = 'just-ux-footer-help-links';
    for (const item of links) {
      const a = doc.createElement('a');
      a.className = 'just-ux-footer-help-link';
      a.href = item.href;
      if (item.external) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      a.textContent = item.label;
      list.appendChild(a);
    }
    nav.appendChild(list);

    info.footer.insertBefore(nav, info.footer.firstChild);
  }

  /* ======================== WIDGET POPULATION HELPERS ======================== */

  function renderKpiStrip(doc, info, helpers, snapshot, fetchingState, kpiWrap) {
    const L = getCopy(info);
    const isEn = info.language === 'en';
    kpiWrap.replaceChildren();

    const makeKpiCard = ({ id, label, valueText, subNodes, statusClass = '', href = '' }) => {
      const card = doc.createElement('article');
      card.className = `just-ux-kpi-card${statusClass ? ` ${statusClass}` : ''}`;
      card.setAttribute('data-kpi-id', id);

      const top = doc.createElement('div');
      top.className = 'just-ux-kpi-label';
      top.textContent = label;
      card.appendChild(top);

      if (valueText === null && fetchingState.fetching) {
        card.appendChild(createSkeletonLines(doc, 2));
        return card;
      }

      const valRow = doc.createElement('div');
      valRow.className = 'just-ux-kpi-value';
      valRow.setAttribute('dir', 'ltr');
      valRow.textContent = valueText || '—';
      card.appendChild(valRow);

      if (subNodes && subNodes.length > 0) {
        const sub = doc.createElement('div');
        sub.className = 'just-ux-kpi-sub';
        for (const node of subNodes) sub.appendChild(node);
        card.appendChild(sub);
      } else if ((!valueText || valueText === '—') && !fetchingState.fetching && href) {
        const sub = doc.createElement('div');
        sub.className = 'just-ux-kpi-sub';
        const hintLink = doc.createElement('a');
        hintLink.className = 'just-ux-dash-inline-link';
        hintLink.href = href;
        hintLink.textContent = L.openToRefresh;
        sub.appendChild(hintLink);
        card.appendChild(sub);
      }

      if (href) {
        const link = doc.createElement('a');
        link.className = 'just-ux-kpi-link';
        link.href = href;
        link.setAttribute('aria-label', label);
        link.appendChild(makeIcon(helpers, 'chevron', 'just-ux-kpi-arrow'));
        card.appendChild(link);
      }

      return card;
    };

    // 1. Cumulative GPA + Semester GPA + Trend vs previous semester
    try {
      const gpa = snapshot.gpa;
      const marks = snapshot.marks;
      const cumVal = (gpa && gpa.cumGpa !== null) ? gpa.cumGpa : (marks && marks.latestCumGpa !== null ? marks.latestCumGpa : null);
      const semVal = (gpa && gpa.semGpa !== null) ? gpa.semGpa : (marks && marks.latestSemGpa !== null ? marks.latestSemGpa : null);
      const subNodes = [];

      if (cumVal !== null || semVal !== null || !fetchingState.fetching) {
        if (semVal !== null) {
          const semSpan = doc.createElement('span');
          semSpan.textContent = `${L.kpiSemGpaPrefix} ${semVal.toFixed(2)}`;
          subNodes.push(semSpan);
        }
        if (marks && marks.semDelta !== null) {
          const delta = marks.semDelta;
          const trend = doc.createElement('span');
          const dirCls = delta > 0 ? 'is-up' : delta < 0 ? 'is-down' : 'is-flat';
          trend.className = `just-ux-trend-pill ${dirCls}`;
          trend.appendChild(makeIcon(helpers, delta < 0 ? 'trendDown' : 'trendUp', 'just-ux-trend-icon'));
          const sign = delta > 0 ? '+' : '';
          trend.appendChild(doc.createTextNode(`${sign}${delta.toFixed(2)}`));
          subNodes.push(trend);
        }
        if (gpa && gpa.cumRank) {
          const rk = doc.createElement('span');
          rk.className = 'just-ux-kpi-muted';
          rk.textContent = gpa.cumRank;
          subNodes.push(rk);
        }
      }

      kpiWrap.appendChild(
        makeKpiCard({
          id: 'gpa',
          label: L.kpiGpaTitle,
          valueText: cumVal !== null ? `${cumVal.toFixed(2)} / 4.20` : (fetchingState.fetching && !gpa && !marks ? null : '—'),
          subNodes,
          href: 'SemResult/CurrentSemesterResult.aspx'
        })
      );
    } catch (_err) {
      kpiWrap.appendChild(makeKpiCard({ id: 'gpa', label: L.kpiGpaTitle, valueText: '—', subNodes: [], href: 'SemResult/CurrentSemesterResult.aspx' }));
    }

    // 2. Completed Credit Hours / Total Plan Hours + Progress bar
    try {
      const marks = snapshot.marks;
      const plan = snapshot.academicPlan;
      const completed = marks ? marks.completedCredits : null;
      const totalPlan = plan ? plan.totalPlanHours : null;
      const subNodes = [];
      let valText = null;

      if (completed !== null && totalPlan) {
        valText = `${completed} / ${totalPlan}`;
        const pct = Math.max(0, Math.min(100, Math.round((completed / totalPlan) * 100)));
        const barOuter = doc.createElement('div');
        barOuter.className = 'just-ux-kpi-progress';
        barOuter.setAttribute('role', 'progressbar');
        barOuter.setAttribute('aria-valuemin', '0');
        barOuter.setAttribute('aria-valuemax', String(totalPlan));
        barOuter.setAttribute('aria-valuenow', String(completed));
        const barFill = doc.createElement('div');
        barFill.className = 'just-ux-kpi-progress-fill';
        barFill.style.width = `${pct}%`;
        barOuter.appendChild(barFill);
        subNodes.push(barOuter);

        const remHours = Math.max(0, Math.round((totalPlan - completed) * 100) / 100);
        const infoRow = doc.createElement('span');
        infoRow.className = 'just-ux-kpi-muted';
        infoRow.textContent = `${pct}% • ${L.kpiCreditsRemaining(remHours)}`;
        subNodes.push(infoRow);
      } else if (completed !== null) {
        valText = `${completed} ${L.kpiCreditsUnit}`;
      } else if (!fetchingState.fetching) {
        valText = '—';
      }

      if (marks && marks.exemptCredits > 0) {
        const ex = doc.createElement('span');
        ex.className = 'just-ux-kpi-muted';
        ex.textContent = L.kpiCreditsExempt(marks.exemptCredits);
        subNodes.push(ex);
      }

      kpiWrap.appendChild(
        makeKpiCard({
          id: 'credits',
          label: L.kpiCreditsTitle,
          valueText: valText,
          subNodes,
          href: 'Reg/marks.aspx'
        })
      );
    } catch (_err) {
      kpiWrap.appendChild(makeKpiCard({ id: 'credits', label: L.kpiCreditsTitle, valueText: '—', subNodes: [], href: 'Reg/marks.aspx' }));
    }

    // 3. Registered Hours This Semester
    try {
      const reg = snapshot.lastReg;
      const subNodes = [];
      let valText = null;
      if (reg && reg.ok) {
        valText = `${reg.registeredHours} ${L.kpiCreditsUnit}`;
        const cntSpan = doc.createElement('span');
        cntSpan.className = 'just-ux-kpi-chip';
        cntSpan.textContent = L.kpiCoursesCount(reg.coursesCount);
        subNodes.push(cntSpan);
        if (reg.semesterLabel) {
          const semS = doc.createElement('span');
          semS.className = 'just-ux-kpi-muted';
          semS.textContent = reg.semesterLabel;
          subNodes.push(semS);
        }
      } else if (!fetchingState.fetching) {
        valText = '—';
      }

      kpiWrap.appendChild(
        makeKpiCard({
          id: 'registered',
          label: L.kpiRegTitle,
          valueText: valText,
          subNodes,
          href: 'Reg/lastregisterdcourses.aspx'
        })
      );
    } catch (_err) {
      kpiWrap.appendChild(makeKpiCard({ id: 'registered', label: L.kpiRegTitle, valueText: '—', subNodes: [], href: 'Reg/lastregisterdcourses.aspx' }));
    }

    // 4. Financial Status (Balance, Outstanding Dues, Green/Red semantic + icon/text)
    try {
      const fin = snapshot.finance;
      const subNodes = [];
      let valText = null;
      let statusCls = '';

      if (fin && fin.ok) {
        const dues = fin.dues !== null ? fin.dues : 0;
        const bal = fin.balance !== null ? fin.balance : 0;
        const cur = fin.currency || (isEn ? 'JOD' : 'د.أ');
        valText = dues > 0 ? `${dues} ${cur}` : `${bal} ${cur}`;
        statusCls = dues > 0 ? 'is-danger' : 'is-ok';

        const statusBadge = doc.createElement('span');
        statusBadge.className = `just-ux-finance-pill ${dues > 0 ? 'is-danger' : 'is-ok'}`;
        statusBadge.appendChild(makeIcon(helpers, dues > 0 ? 'alert' : 'check', 'just-ux-badge-icon'));
        statusBadge.appendChild(doc.createTextNode(dues > 0 ? L.kpiDuesLabel : L.kpiCleared));
        subNodes.push(statusBadge);

        if (dues > 0) {
          const balSpan = doc.createElement('span');
          balSpan.className = 'just-ux-kpi-muted';
          balSpan.textContent = `${L.kpiBalanceLabel} ${bal} ${cur}`;
          subNodes.push(balSpan);
        }

        if (fin.hasDeferment) {
          const defPill = doc.createElement('span');
          defPill.className = 'just-ux-kpi-chip';
          defPill.textContent = L.kpiDeferment;
          subNodes.push(defPill);
        }
      } else if (!fetchingState.fetching) {
        valText = '—';
      }

      kpiWrap.appendChild(
        makeKpiCard({
          id: 'finance',
          label: L.kpiFinanceTitle,
          valueText: valText,
          subNodes,
          statusClass: statusCls,
          href: 'Finance/CreditDeposit.aspx'
        })
      );
    } catch (_err) {
      kpiWrap.appendChild(makeKpiCard({ id: 'finance', label: L.kpiFinanceTitle, valueText: '—', subNodes: [], href: 'Finance/CreditDeposit.aspx' }));
    }
  }

  function formatRelativeMinutes(diffMin, L) {
    if (diffMin <= 0) return L.todayNowBadge;
    if (diffMin < 60) return L.inMinutes(diffMin);
    const hrs = Math.floor(diffMin / 60);
    const rem = diffMin % 60;
    return L.inHoursMinutes(hrs, rem);
  }

  function renderTodayClassesCard(doc, info, helpers, snapshot, fetchingState, container) {
    const L = getCopy(info);
    container.replaceChildren();

    const now = new Date();
    const todayIdx = now.getDay();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();

    const head = doc.createElement('div');
    head.className = 'just-ux-dash-card-head';
    const titleWrap = doc.createElement('div');
    titleWrap.className = 'just-ux-dash-title-group';
    const h3 = doc.createElement('h3');
    h3.className = 'just-ux-dash-card-title';
    h3.appendChild(makeIcon(helpers, 'schedule', 'just-ux-dash-head-icon'));
    h3.appendChild(doc.createTextNode(L.todayTitle));
    const dayPill = doc.createElement('span');
    dayPill.className = 'just-ux-dash-day-pill';
    dayPill.textContent = L.days[todayIdx] || '';
    titleWrap.appendChild(h3);
    titleWrap.appendChild(dayPill);

    const fullLink = doc.createElement('a');
    fullLink.className = 'just-ux-dash-head-link';
    fullLink.href = 'Reg/lastregisterdcourses.aspx';
    fullLink.textContent = L.todayFullSchedule;

    head.appendChild(titleWrap);
    head.appendChild(fullLink);
    container.appendChild(head);

    const reg = snapshot.lastReg;
    if (!reg && fetchingState.fetching) {
      container.appendChild(createSkeletonLines(doc, 4));
      return;
    }

    const sessions = reg && Array.isArray(reg.sessions) ? reg.sessions : [];
    const todaySessions = sessions
      .filter((s) => Array.isArray(s.days) && s.days.includes(todayIdx))
      .sort((a, b) => a.startMinutes - b.startMinutes);

    let nextIndex = todaySessions.findIndex((s) => s.startMinutes > nowMinutes);
    const activeIndex = todaySessions.findIndex((s) => nowMinutes >= s.startMinutes && nowMinutes < s.endMinutes);
    if (activeIndex !== -1) nextIndex = -1; // Highlight ongoing class prominently instead if one is currently live

    if (todaySessions.length === 0) {
      const empty = doc.createElement('div');
      empty.className = 'just-ux-dash-empty-box';
      const msg = doc.createElement('strong');
      msg.textContent = L.todayEmpty;
      const sub = doc.createElement('span');
      sub.textContent = L.todayEmptySub;
      empty.appendChild(msg);
      empty.appendChild(sub);
      container.appendChild(empty);
    } else {
      const list = doc.createElement('div');
      list.className = 'just-ux-class-list';

      todaySessions.forEach((cls, idx) => {
        const isNow = nowMinutes >= cls.startMinutes && nowMinutes < cls.endMinutes;
        const isNext = idx === nextIndex || (activeIndex === idx);
        const isPast = nowMinutes >= cls.endMinutes;

        const row = doc.createElement('article');
        row.className = `just-ux-class-item${isNow ? ' is-now' : ''}${isNext && !isNow ? ' is-next' : ''}${isPast ? ' is-past' : ''}`;

        const timeCol = doc.createElement('div');
        timeCol.className = 'just-ux-class-time';
        timeCol.setAttribute('dir', 'ltr');
        const P = globalScope.JustUxPortalParsers;
        timeCol.textContent =
          P && typeof P.formatTime12hRange === 'function' && Number.isFinite(cls.startMinutes) && Number.isFinite(cls.endMinutes)
            ? P.formatTime12hRange(cls.startMinutes, cls.endMinutes, ' - ')
            : cls.timeDisplay;

        const bodyCol = doc.createElement('div');
        bodyCol.className = 'just-ux-class-body';

        const topLine = doc.createElement('div');
        topLine.className = 'just-ux-class-top';

        const titleEl = doc.createElement('span');
        titleEl.className = 'just-ux-class-name';
        titleEl.textContent = cls.name || cls.code;
        topLine.appendChild(titleEl);

        if (isNow) {
          const badge = doc.createElement('span');
          badge.className = 'just-ux-class-badge is-now';
          badge.textContent = L.todayNowBadge;
          topLine.appendChild(badge);
        } else if (idx === nextIndex) {
          const badge = doc.createElement('span');
          badge.className = 'just-ux-class-badge is-next';
          const rel = formatRelativeMinutes(cls.startMinutes - nowMinutes, L);
          badge.textContent = `${L.todayNextBadge} • ${rel}`;
          topLine.appendChild(badge);
        } else if (isPast) {
          const badge = doc.createElement('span');
          badge.className = 'just-ux-class-badge is-done';
          badge.textContent = L.todayDoneBadge;
          topLine.appendChild(badge);
        }

        const metaLine = doc.createElement('div');
        metaLine.className = 'just-ux-class-meta';
        const parts = [cls.code ? `${cls.code}${cls.section ? ` (${cls.section})` : ''}` : '', cls.room, cls.instructor].filter(Boolean);
        const textSpan = doc.createElement('span');
        textSpan.textContent = parts.join(' • ');
        metaLine.appendChild(textSpan);

        if (cls.delivery) {
          const delNorm = cls.delivery.toLowerCase();
          const delTier =
            delNorm.includes('إلكتروني') || delNorm.includes('عن بعد') || delNorm.includes('online')
              ? 'is-online'
              : delNorm.includes('مدمج') || delNorm.includes('blended')
                ? 'is-blended'
                : 'is-inperson';
          const delPill = doc.createElement('span');
          delPill.className = `just-ux-delivery-pill ${delTier}`;
          delPill.textContent = cls.delivery;
          metaLine.appendChild(delPill);
        }

        bodyCol.appendChild(topLine);
        bodyCol.appendChild(metaLine);
        row.appendChild(timeCol);
        row.appendChild(bodyCol);
        list.appendChild(row);
      });

      container.appendChild(list);
    }

    const asyncList = reg && Array.isArray(reg.asyncCourses) ? reg.asyncCourses : [];
    if (asyncList.length > 0) {
      const asyncBox = doc.createElement('div');
      asyncBox.className = 'just-ux-async-note';
      asyncBox.textContent = `${L.todayAsyncLabel} ${asyncList.map((a) => a.name || a.code).join('، ')}`;
      container.appendChild(asyncBox);
    }
  }

  function renderUpcomingCard(doc, info, helpers, snapshot, fetchingState, container) {
    const L = getCopy(info);
    const P = globalScope.JustUxPortalParsers;
    container.replaceChildren();

    const head = doc.createElement('div');
    head.className = 'just-ux-dash-card-head';
    const h3 = doc.createElement('h3');
    h3.className = 'just-ux-dash-card-title';
    h3.appendChild(makeIcon(helpers, 'clock', 'just-ux-dash-head-icon'));
    h3.appendChild(doc.createTextNode(L.upcomingTitle));
    head.appendChild(h3);
    container.appendChild(head);

    // 1. Live Registration Appointment Countdown from #ctl00_lblStudentLevelAndRegDate
    const regEl = doc.getElementById('ctl00_lblStudentLevelAndRegDate');
    const regInfo = P && regEl ? P.parseRegistrationAppointment(regEl.textContent, Date.now()) : null;
    if (regInfo && regInfo.ok) {
      const regCard = doc.createElement('div');
      regCard.className = 'just-ux-upcoming-reg';

      const regTop = doc.createElement('div');
      regTop.className = 'just-ux-upcoming-reg-top';
      const lbl = doc.createElement('span');
      lbl.className = 'just-ux-upcoming-sublabel';
      lbl.textContent = L.regCountdownTitle;
      regTop.appendChild(lbl);

      const countdownPill = doc.createElement('span');
      countdownPill.className = `just-ux-countdown-pill is-${regInfo.state}`;
      if (regInfo.state === 'upcoming' && regInfo.timestampMs) {
        countdownPill.textContent = L.regUpcoming(formatDurationCountdown(regInfo.timestampMs - Date.now(), info.language));
      } else if (regInfo.state === 'now') {
        countdownPill.textContent = L.regNow;
      } else {
        countdownPill.textContent = L.regPassed;
      }
      regTop.appendChild(countdownPill);

      const rawVal = doc.createElement('div');
      rawVal.className = 'just-ux-upcoming-reg-raw';
      rawVal.textContent = regInfo.rawDate || regInfo.rawText;

      regCard.appendChild(regTop);
      regCard.appendChild(rawVal);
      container.appendChild(regCard);
    }

    // 2. Scheduled Exams (Online table[dir="rtl"] + finalExam.aspx)
    const examSectionTitle = doc.createElement('div');
    examSectionTitle.className = 'just-ux-upcoming-subhead';
    examSectionTitle.textContent = L.examsHeading;
    container.appendChild(examSectionTitle);

    const examsData = snapshot.exams;
    if (!examsData && fetchingState.fetching) {
      container.appendChild(createSkeletonLines(doc, 2));
    } else if (!examsData || !examsData.list || examsData.list.length === 0) {
      const empty = doc.createElement('div');
      empty.className = 'just-ux-dash-empty';
      empty.textContent = L.examsEmpty;
      container.appendChild(empty);
    } else {
      const list = doc.createElement('ul');
      list.className = 'just-ux-exam-mini-list';
      for (const ex of examsData.list.slice(0, 6)) {
        const li = doc.createElement('li');
        li.className = 'just-ux-exam-mini-item';

        const left = doc.createElement('div');
        left.className = 'just-ux-exam-mini-main';
        const nm = doc.createElement('strong');
        nm.textContent = ex.courseName || ex.courseCode;
        const badge = doc.createElement('span');
        badge.className = 'just-ux-exam-mini-badge';
        badge.textContent = ex.examType || (ex.kind === 'online' ? L.examsOnlineBadge : L.examsFinalBadge);
        left.appendChild(nm);
        left.appendChild(badge);

        const right = doc.createElement('div');
        right.className = 'just-ux-exam-mini-meta';
        right.setAttribute('dir', 'ltr');
        right.textContent = [ex.date, ex.time, ex.location].filter(Boolean).join(' • ');

        li.appendChild(left);
        li.appendChild(right);
        list.appendChild(li);
      }
      container.appendChild(list);
    }

    const footRow = doc.createElement('div');
    footRow.className = 'just-ux-upcoming-foot';
    const finalLink = doc.createElement('a');
    finalLink.className = 'just-ux-dash-inline-link';
    finalLink.href = 'Schedules/RealFinalExams.aspx';
    finalLink.textContent = L.examsFinalLink;
    footRow.appendChild(finalLink);
    container.appendChild(footRow);
  }

  function renderRequestsCard(doc, info, helpers, snapshot, fetchingState, container) {
    const L = getCopy(info);
    const isEn = info.language === 'en';
    container.replaceChildren();

    const head = doc.createElement('div');
    head.className = 'just-ux-dash-card-head';
    const h3 = doc.createElement('h3');
    h3.className = 'just-ux-dash-card-title';
    h3.appendChild(makeIcon(helpers, 'documents', 'just-ux-dash-head-icon'));
    h3.appendChild(doc.createTextNode(L.requestsTitle));
    head.appendChild(h3);
    container.appendChild(head);

    const req = snapshot.requests;
    if (!req && fetchingState.fetching) {
      container.appendChild(createSkeletonLines(doc, 2));
    } else if (!req || !req.items || req.items.length === 0) {
      const empty = doc.createElement('div');
      empty.className = 'just-ux-dash-empty';
      empty.textContent = L.requestsEmpty;
      container.appendChild(empty);
    } else {
      const list = doc.createElement('ul');
      list.className = 'just-ux-req-list';
      for (const item of req.items.slice(0, 6)) {
        const li = doc.createElement('li');
        li.className = 'just-ux-req-item';
        const link = doc.createElement('a');
        link.className = 'just-ux-req-link';
        link.href = item.href || '#';

        const txtWrap = doc.createElement('div');
        txtWrap.className = 'just-ux-req-info';
        const typeEl = doc.createElement('span');
        typeEl.className = 'just-ux-req-type';
        typeEl.textContent = isEn ? item.typeEn : item.typeAr;
        const titleEl = doc.createElement('span');
        titleEl.className = 'just-ux-req-title';
        titleEl.textContent = item.title;
        txtWrap.appendChild(typeEl);
        txtWrap.appendChild(titleEl);

        const st = doc.createElement('span');
        st.className = `just-ux-req-status is-${item.tier || 'pending'}`;
        st.textContent = item.status || (item.tier === 'approved' ? L.reqStatusApproved : L.reqStatusPending);

        link.appendChild(txtWrap);
        link.appendChild(st);
        li.appendChild(link);
        list.appendChild(li);
      }
      container.appendChild(list);
    }

    const linksRow = doc.createElement('div');
    linksRow.className = 'just-ux-req-footer-links';
    const docLink = doc.createElement('a');
    docLink.className = 'just-ux-dash-pill-link';
    docLink.href = 'Reg/Documents/OrderDocuments.aspx';
    docLink.textContent = L.requestsDocLink;
    const revLink = doc.createElement('a');
    revLink.className = 'just-ux-dash-pill-link';
    revLink.href = 'Reg/ReviewMark.aspx';
    revLink.textContent = L.requestsReviewLink;
    linksRow.appendChild(docLink);
    linksRow.appendChild(revLink);
    container.appendChild(linksRow);
  }

  function renderMessagesCard(doc, info, helpers, snapshot, fetchingState, scopeId, container, onMarkSeen) {
    const L = getCopy(info);
    container.replaceChildren();

    const head = doc.createElement('div');
    head.className = 'just-ux-dash-card-head';
    const h3 = doc.createElement('h3');
    h3.className = 'just-ux-dash-card-title';
    h3.appendChild(makeIcon(helpers, 'mail', 'just-ux-dash-head-icon'));
    h3.appendChild(doc.createTextNode(L.messagesTitle));

    const openLink = doc.createElement('a');
    openLink.className = 'just-ux-dash-head-link';
    openLink.href = 'Info/GuidanceMsg.aspx';
    openLink.textContent = L.messagesOpen;

    head.appendChild(h3);
    head.appendChild(openLink);
    container.appendChild(head);

    const msgData = snapshot.messages;
    if (!msgData && fetchingState.fetching) {
      container.appendChild(createSkeletonLines(doc, 2));
      return;
    }

    if (!msgData || msgData.totalCount === 0) {
      const empty = doc.createElement('div');
      empty.className = 'just-ux-dash-empty';
      empty.textContent = L.messagesEmpty;
      container.appendChild(empty);
    } else {
      const row = doc.createElement('div');
      row.className = 'just-ux-msg-summary-row';
      const cnt = doc.createElement('span');
      cnt.className = 'just-ux-msg-count';
      cnt.textContent = L.messagesTotal(msgData.totalCount);
      row.appendChild(cnt);

      if (msgData.hasNewSinceVisit) {
        const newBadge = doc.createElement('span');
        newBadge.className = 'just-ux-msg-new-badge';
        newBadge.textContent = L.messagesNewBadge;
        row.appendChild(newBadge);

        const seenBtn = doc.createElement('button');
        seenBtn.type = 'button';
        seenBtn.className = 'just-ux-dash-mini-btn';
        seenBtn.textContent = L.messagesMarkSeen;
        seenBtn.addEventListener('click', () => {
          if (onMarkSeen) onMarkSeen(scopeId, msgData.combinedHash);
        });
        row.appendChild(seenBtn);
      }

      container.appendChild(row);

      const note = doc.createElement('p');
      note.className = 'just-ux-dash-muted-note';
      note.textContent = L.messagesHonestNote;
      container.appendChild(note);

      openLink.addEventListener('click', () => {
        if (onMarkSeen && msgData.combinedHash) {
          onMarkSeen(scopeId, msgData.combinedHash);
        }
      });
    }

    // Latest Grade Posted (from CurrentSemesterResult.aspx or fallback latest graded term in marks.aspx)
    const gpaData = snapshot.gpa;
    const marksData = snapshot.marks;
    const latestPosted =
      (gpaData && gpaData.releasedGrades && gpaData.releasedGrades[0]) ||
      (marksData && marksData.latestCourses && marksData.latestCourses[0]) ||
      null;

    const gradeBox = doc.createElement('div');
    gradeBox.className = 'just-ux-latest-grade-box';
    const gradeHead = doc.createElement('div');
    gradeHead.className = 'just-ux-latest-grade-head';
    const gradeLbl = doc.createElement('span');
    gradeLbl.className = 'just-ux-upcoming-sublabel';
    gradeLbl.textContent = L.latestGradeTitle;
    const gradeLink = doc.createElement('a');
    gradeLink.className = 'just-ux-dash-inline-link';
    gradeLink.href = (gpaData && gpaData.releasedGrades && gpaData.releasedGrades.length > 0)
      ? 'SemResult/CurrentSemesterResult.aspx'
      : 'Reg/marks.aspx';
    gradeLink.textContent = L.latestGradeViewAll;
    gradeHead.appendChild(gradeLbl);
    gradeHead.appendChild(gradeLink);
    gradeBox.appendChild(gradeHead);

    if (latestPosted) {
      const gradeRow = doc.createElement('div');
      gradeRow.className = 'just-ux-latest-grade-row';
      const cname = doc.createElement('span');
      cname.className = 'just-ux-latest-grade-course';
      cname.textContent = `${latestPosted.name}${latestPosted.semName || latestPosted.termName ? ` (${latestPosted.semName || latestPosted.termName})` : ''}`;
      const gbadge = doc.createElement('span');
      gbadge.className = 'just-ux-latest-grade-pill';
      gbadge.setAttribute('dir', 'ltr');
      gbadge.textContent = latestPosted.grade || latestPosted.mark || latestPosted.result;
      gradeRow.appendChild(cname);
      gradeRow.appendChild(gbadge);
      gradeBox.appendChild(gradeRow);
    } else if (!fetchingState.fetching) {
      const noneEl = doc.createElement('div');
      noneEl.className = 'just-ux-dash-muted-note';
      noneEl.textContent = L.latestGradeNone;
      gradeBox.appendChild(noneEl);
    }
    container.appendChild(gradeBox);
  }

  function renderPlanProgressCard(doc, info, helpers, snapshot, fetchingState, container) {
    const L = getCopy(info);
    container.replaceChildren();

    const head = doc.createElement('div');
    head.className = 'just-ux-dash-card-head';
    const h3 = doc.createElement('h3');
    h3.className = 'just-ux-dash-card-title';
    h3.appendChild(makeIcon(helpers, 'book', 'just-ux-dash-head-icon'));
    h3.appendChild(doc.createTextNode(L.planTitle));

    const actions = doc.createElement('div');
    actions.className = 'just-ux-plan-links';
    const traceLink = doc.createElement('a');
    traceLink.className = 'just-ux-dash-pill-link is-primary';
    traceLink.href = 'Reg/TracePlan.aspx';
    traceLink.textContent = L.planRemainingLink;
    const planLink = doc.createElement('a');
    planLink.className = 'just-ux-dash-pill-link';
    planLink.href = 'Reg/AcademicPlan.aspx';
    planLink.textContent = L.planFullLink;
    actions.appendChild(traceLink);
    actions.appendChild(planLink);

    head.appendChild(h3);
    head.appendChild(actions);
    container.appendChild(head);

    const plan = snapshot.academicPlan;
    const trace = snapshot.tracePlan;
    const marks = snapshot.marks;

    if (!plan && !trace && fetchingState.fetching) {
      container.appendChild(createSkeletonLines(doc, 3));
      return;
    }

    if (!plan || !plan.breakdown || plan.breakdown.length === 0) {
      const empty = doc.createElement('div');
      empty.className = 'just-ux-dash-empty';
      empty.textContent = L.planEmpty;
      container.appendChild(empty);
      return;
    }

    const totalHours = plan.totalPlanHours || plan.breakdown.reduce((s, b) => s + b.hours, 0);
    const completedTotal = marks ? marks.completedCredits : 0;

    // Stacked segmented bar representing degree requirement weights
    const bar = doc.createElement('div');
    bar.className = 'just-ux-plan-stacked-bar';
    bar.setAttribute('role', 'img');
    bar.setAttribute('aria-label', L.planTitle);

    const legend = doc.createElement('div');
    legend.className = 'just-ux-plan-legend';

    const PALETTE_CLASSES = [
      'is-seg-0',
      'is-seg-1',
      'is-seg-2',
      'is-seg-3',
      'is-seg-4',
      'is-seg-5'
    ];

    plan.breakdown.forEach((seg, idx) => {
      const segCls = PALETTE_CLASSES[idx % PALETTE_CLASSES.length];
      const widthPct = totalHours > 0 ? Math.max(4, (seg.hours / totalHours) * 100) : 0;

      const block = doc.createElement('div');
      block.className = `just-ux-plan-seg ${segCls}`;
      block.style.width = `${widthPct.toFixed(2)}%`;
      block.title = `${seg.label}: ${seg.hours}`;
      bar.appendChild(block);

      const legItem = doc.createElement('div');
      legItem.className = 'just-ux-plan-leg-item';
      const dot = doc.createElement('span');
      dot.className = `just-ux-plan-leg-dot ${segCls}`;
      const lbl = doc.createElement('span');
      lbl.className = 'just-ux-plan-leg-label';
      lbl.textContent = seg.label;
      const hrs = doc.createElement('span');
      hrs.className = 'just-ux-plan-leg-hrs';
      hrs.textContent = `${seg.hours} ${L.kpiCreditsUnit}`;
      legItem.appendChild(dot);
      legItem.appendChild(lbl);
      legItem.appendChild(hrs);
      legend.appendChild(legItem);
    });

    container.appendChild(bar);
    container.appendChild(legend);

    // Summary footer with remaining courses count + elective pool honesty note
    const summaryRow = doc.createElement('div');
    summaryRow.className = 'just-ux-plan-foot';

    if (totalHours > 0 && marks) {
      const pct = Math.max(0, Math.min(100, Math.round((completedTotal / totalHours) * 100)));
      const compPill = doc.createElement('span');
      compPill.className = 'just-ux-dash-stat-chip';
      compPill.textContent = `${completedTotal} / ${totalHours} ${L.kpiCreditsUnit} (${pct}%)`;
      summaryRow.appendChild(compPill);
    }

    if (trace && trace.ok) {
      const remPill = doc.createElement('span');
      remPill.className = 'just-ux-dash-stat-chip is-accent';
      remPill.textContent = L.planRemainingCount(trace.remainingCoursesCount);
      summaryRow.appendChild(remPill);

      if (trace.electiveGroupCount > 0) {
        const note = doc.createElement('p');
        note.className = 'just-ux-dash-muted-note';
        note.textContent = L.planElectiveNote(trace.electiveGroupCount);
        container.appendChild(summaryRow);
        container.appendChild(note);
        return;
      }
    }

    container.appendChild(summaryRow);
  }

  /**
   * Main Home Dashboard entry point called from dom-enhancer.js.
   */
  function enhanceDashboardHome(doc, info, settings, helpers) {
    const existing = doc.querySelector('.just-ux-dash-root');
    if (info.pageType !== 'dashboard' || !info.mainContent) {
      if (existing) existing.remove();
      return;
    }

    renderFooterHelp(doc, info, helpers);

    if (existing) {
      const LExisting = getCopy(info);
      const isDark = doc.documentElement.classList.contains('just-ux-theme-dark');
      const existingThemeBtn = existing.querySelector('.just-ux-dash-theme-btn');
      if (existingThemeBtn) {
        existingThemeBtn.replaceChildren(
          makeIcon(helpers, isDark ? 'sun' : 'moon', 'just-ux-ctrl-icon'),
          doc.createTextNode(isDark ? LExisting.toggleThemeLight : LExisting.toggleThemeDark)
        );
      }
      // Update quick-grid visibility dynamically if popup toggle changes
      const quickContainer = existing.querySelector('.just-ux-dashboard-hub');
      if (quickContainer) {
        renderMergedQuickGrid(doc, info, settings, helpers, quickContainer);
      }
      return;
    }

    const L = getCopy(info);
    const scopeId = getScopeId(doc);
    const Data = globalScope.JustUxPortalData;

    const root = doc.createElement('div');
    root.className = 'just-ux-dash-root';
    root.setAttribute(helpers.INJECTED_ATTR, 'true');

    // Top Utility Header Bar
    const topBar = doc.createElement('div');
    topBar.className = 'just-ux-dash-toolbar';

    const titleCol = doc.createElement('div');
    titleCol.className = 'just-ux-dash-heading';
    const h1 = doc.createElement('h2');
    h1.className = 'just-ux-dash-title';
    h1.textContent = L.dashTitle;
    const sub = doc.createElement('p');
    sub.className = 'just-ux-dash-subtitle';
    sub.textContent = L.dashSub;
    titleCol.appendChild(h1);
    titleCol.appendChild(sub);

    const controlsCol = doc.createElement('div');
    controlsCol.className = 'just-ux-dash-controls';

    const updatedLabel = doc.createElement('span');
    updatedLabel.className = 'just-ux-dash-updated';
    updatedLabel.textContent = L.neverUpdated;

    const refreshBtn = doc.createElement('button');
    refreshBtn.type = 'button';
    refreshBtn.className = 'just-ux-dash-ctrl-btn';
    refreshBtn.appendChild(makeIcon(helpers, 'refresh', 'just-ux-ctrl-icon'));
    const refreshLabel = doc.createElement('span');
    refreshLabel.textContent = L.refreshBtn;
    refreshBtn.appendChild(refreshLabel);

    const themeBtn = doc.createElement('button');
    themeBtn.type = 'button';
    themeBtn.className = 'just-ux-dash-ctrl-btn just-ux-dash-theme-btn';
    const isDarkNow = doc.documentElement.classList.contains('just-ux-theme-dark');
    themeBtn.appendChild(makeIcon(helpers, isDarkNow ? 'sun' : 'moon', 'just-ux-ctrl-icon'));
    const themeLabel = doc.createElement('span');
    themeLabel.textContent = isDarkNow ? L.toggleThemeLight : L.toggleThemeDark;
    themeBtn.appendChild(themeLabel);
    themeBtn.addEventListener('click', () => {
      if (globalScope.JustUxStorage && typeof globalScope.JustUxStorage.saveSettings === 'function') {
        const nextTheme = doc.documentElement.classList.contains('just-ux-theme-dark') ? 'light' : 'dark';
        globalScope.JustUxStorage.saveSettings({ theme: nextTheme });
      }
    });

    controlsCol.appendChild(updatedLabel);
    controlsCol.appendChild(refreshBtn);
    controlsCol.appendChild(themeBtn);

    topBar.appendChild(titleCol);
    topBar.appendChild(controlsCol);
    root.appendChild(topBar);

    const statusAlert = doc.createElement('div');
    statusAlert.className = 'just-ux-dash-alert';
    statusAlert.setAttribute('role', 'status');
    statusAlert.style.display = 'none';
    root.appendChild(statusAlert);

    // 1. Summary KPI Strip
    const kpiSection = doc.createElement('section');
    kpiSection.className = 'just-ux-kpi-strip';
    kpiSection.setAttribute('aria-label', info.language === 'en' ? 'Academic & Financial Summary' : 'ملخص الحالة الأكاديمية والمالية');
    root.appendChild(kpiSection);

    // 2. Two-Column Dashboard Grid
    const twoCol = doc.createElement('div');
    twoCol.className = 'just-ux-dash-columns';

    const mainCol = doc.createElement('div');
    mainCol.className = 'just-ux-dash-col-main';

    const todayCard = doc.createElement('section');
    todayCard.className = 'just-ux-dash-card just-ux-today-card';
    todayCard.setAttribute('aria-label', L.todayTitle);

    const upcomingCard = doc.createElement('section');
    upcomingCard.className = 'just-ux-dash-card just-ux-upcoming-card';
    upcomingCard.setAttribute('aria-label', L.upcomingTitle);

    mainCol.appendChild(todayCard);
    mainCol.appendChild(upcomingCard);

    const sideCol = doc.createElement('div');
    sideCol.className = 'just-ux-dash-col-side';

    const requestsCard = doc.createElement('section');
    requestsCard.className = 'just-ux-dash-card just-ux-requests-card';
    requestsCard.setAttribute('aria-label', L.requestsTitle);

    const messagesCard = doc.createElement('section');
    messagesCard.className = 'just-ux-dash-card just-ux-messages-card';
    messagesCard.setAttribute('aria-label', L.messagesTitle);

    const noticesCard = doc.createElement('section');
    noticesCard.className = 'just-ux-dash-card just-ux-notices-card';
    noticesCard.setAttribute('aria-label', L.noticesTitle);

    sideCol.appendChild(requestsCard);
    sideCol.appendChild(messagesCard);
    sideCol.appendChild(noticesCard);

    twoCol.appendChild(mainCol);
    twoCol.appendChild(sideCol);
    root.appendChild(twoCol);

    // 3. Merged Quick Access + Favorites Grid
    const quickCard = doc.createElement('section');
    quickCard.className = 'just-ux-dashboard-hub';
    quickCard.setAttribute('aria-label', L.quickTitle);
    root.appendChild(quickCard);

    // 4. Study Plan Progress Card
    const planCard = doc.createElement('section');
    planCard.className = 'just-ux-dash-card just-ux-plan-card';
    planCard.setAttribute('aria-label', L.planTitle);
    root.appendChild(planCard);

    // Capture any auto-opened jQuery UI popups immediately and during initial page ready window
    const capturedPopups = new Map();
    const syncNoticesWithPopups = () => {
      captureAutoPopups(doc, capturedPopups);
      renderNoticesCard(doc, info, helpers, noticesCard, Array.from(capturedPopups.values()));
    };

    syncNoticesWithPopups();
    renderMergedQuickGrid(doc, info, settings, helpers, quickCard);

    if (typeof globalScope.MutationObserver === 'function' && !doc._justUxPopupObserver) {
      const obs = new globalScope.MutationObserver(() => {
        if (!doc.body || !doc.body.contains(root)) {
          obs.disconnect();
          return;
        }
        if (captureAutoPopups(doc, capturedPopups)) {
          renderNoticesCard(doc, info, helpers, noticesCard, Array.from(capturedPopups.values()));
        }
      });
      obs.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
      doc._justUxPopupObserver = obs;

      for (const delay of [120, 450, 1200]) {
        const tid = globalScope.setTimeout(() => {
          if (doc.body && doc.body.contains(root) && captureAutoPopups(doc, capturedPopups)) {
            renderNoticesCard(doc, info, helpers, noticesCard, Array.from(capturedPopups.values()));
          }
        }, delay);
        if (tid && typeof tid.unref === 'function') tid.unref();
      }
      const stopTid = globalScope.setTimeout(() => {
        obs.disconnect();
        if (doc._justUxPopupObserver === obs) doc._justUxPopupObserver = null;
      }, 4000);
      if (stopTid && typeof stopTid.unref === 'function') stopTid.unref();
    }

    const anchor = info.mainContent.querySelector('#just-ux-main-anchor');
    if (anchor && anchor.nextSibling) {
      info.mainContent.insertBefore(root, anchor.nextSibling);
    } else {
      info.mainContent.insertBefore(root, info.mainContent.firstChild);
    }

    let latestSnapshot = {
      lastUpdatedAt: 0,
      blocked: false,
      blockReason: '',
      lastReg: null,
      finance: null,
      gpa: null,
      marks: null,
      requests: null,
      exams: null,
      academicPlan: null,
      tracePlan: null,
      messages: null
    };
    let latestState = { fetching: Boolean(Data) };

    const paintAllDynamic = (snap, state) => {
      latestSnapshot = snap || latestSnapshot;
      latestState = state || latestState;

      statusAlert.replaceChildren();
      if (latestSnapshot.blocked) {
        statusAlert.style.display = 'flex';
        const msgSpan = doc.createElement('span');
        msgSpan.className = 'just-ux-dash-alert-text';
        msgSpan.textContent =
          latestSnapshot.blockReason === 'login' ? L.pausedLogin : L.pausedTspd;
        statusAlert.appendChild(msgSpan);

        if (latestSnapshot.blockReason !== 'login') {
          const quickWrap = doc.createElement('div');
          quickWrap.className = 'just-ux-dash-alert-links';
          const shortcuts = [
            [L.quickOpenLastReg, 'Reg/lastregisterdcourses.aspx'],
            [L.quickOpenMarks, 'Reg/marks.aspx'],
            [L.quickOpenGpa, 'SemResult/CurrentSemesterResult.aspx'],
            [L.quickOpenFinance, 'Finance/CreditDeposit.aspx']
          ];
          for (const [label, href] of shortcuts) {
            const a = doc.createElement('a');
            a.className = 'just-ux-dash-alert-pill';
            a.href = href;
            a.textContent = label;
            quickWrap.appendChild(a);
          }
          statusAlert.appendChild(quickWrap);
        }
      } else {
        statusAlert.style.display = 'none';
      }

      if (latestState.fetching) {
        updatedLabel.textContent = L.refreshing;
        refreshBtn.disabled = true;
        refreshBtn.classList.add('is-busy');
      } else {
        refreshBtn.disabled = false;
        refreshBtn.classList.remove('is-busy');
        if (latestSnapshot.lastUpdatedAt) {
          updatedLabel.textContent = `${L.lastUpdatedPrefix} ${formatRelativeTime(latestSnapshot.lastUpdatedAt, info.language)}`;
        } else if (latestSnapshot.blocked) {
          updatedLabel.textContent = L.pausedStatusShort;
        } else {
          updatedLabel.textContent = L.notCachedYet;
        }
      }

      renderKpiStrip(doc, info, helpers, latestSnapshot, latestState, kpiSection);
      renderTodayClassesCard(doc, info, helpers, latestSnapshot, latestState, todayCard);
      renderUpcomingCard(doc, info, helpers, latestSnapshot, latestState, upcomingCard);
      renderRequestsCard(doc, info, helpers, latestSnapshot, latestState, requestsCard);
      renderMessagesCard(doc, info, helpers, latestSnapshot, latestState, scopeId, messagesCard, async (sid, hash) => {
        if (Data && typeof Data.markMessagesSeen === 'function') {
          await Data.markMessagesSeen(sid, hash);
          const refreshedCache = await Data.loadDashboardCache(sid);
          paintAllDynamic(Data.buildDashboardSnapshot(refreshedCache), { fetching: false });
        }
      });
      renderPlanProgressCard(doc, info, helpers, latestSnapshot, latestState, planCard);
    };

    // Initial skeleton paint
    paintAllDynamic(latestSnapshot, latestState);

    if (Data && typeof Data.syncDashboardData === 'function') {
      Data.syncDashboardData({
        scopeId,
        force: false,
        location: doc.location,
        onProgress: paintAllDynamic
      }).catch(() => {
        paintAllDynamic(latestSnapshot, { fetching: false });
      });

      refreshBtn.addEventListener('click', () => {
        Data.syncDashboardData({
          scopeId,
          force: true,
          location: doc.location,
          onProgress: paintAllDynamic
        }).catch(() => {
          paintAllDynamic(latestSnapshot, { fetching: false });
        });
      });
    }

    // Live 60s ticker to keep Today's Classes & Registration Countdown accurate
    if (typeof globalScope.setInterval === 'function' && !doc.documentElement.dataset.justUxDashTicker) {
      doc.documentElement.dataset.justUxDashTicker = 'true';
      const timerId = globalScope.setInterval(() => {
        if (!doc.body || !doc.body.contains(root)) {
          globalScope.clearInterval(timerId);
          delete doc.documentElement.dataset.justUxDashTicker;
          return;
        }
        renderTodayClassesCard(doc, info, helpers, latestSnapshot, latestState, todayCard);
        renderUpcomingCard(doc, info, helpers, latestSnapshot, latestState, upcomingCard);
        if (latestSnapshot.lastUpdatedAt && !latestState.fetching) {
          updatedLabel.textContent = `${L.lastUpdatedPrefix} ${formatRelativeTime(latestSnapshot.lastUpdatedAt, info.language)}`;
        }
      }, 60 * 1000);
      if (timerId && typeof timerId.unref === 'function') {
        timerId.unref();
      }
    }
  }

  const JustUxDashboard = {
    enhanceDashboardHome,
    renderNoticesCard,
    renderMergedQuickGrid,
    renderFooterHelp
  };

  globalScope.JustUxDashboard = JustUxDashboard;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = JustUxDashboard;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
