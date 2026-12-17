/**
 * Non-destructive, reversible DOM enhancer for the JUST Student Services Portal.
 * Preserves all ASP.NET WebForms __doPostBack handlers, ViewState, forms, and the JUST logo.
 */
(function initDomEnhancer(globalScope) {
  'use strict';

  const INJECTED_ATTR = 'data-just-ux-injected';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  /**
   * Normalizes Arabic and Latin text for forgiving search matching.
   * @param {string} value
   * @returns {string}
   */
  function normalizeSearchText(value) {
    return (value || '')
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, '') // Strip Arabic diacritics
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Creates a crisp 16x16 inline SVG icon node.
   * @param {string} pathData
   * @param {string} className
   * @returns {SVGSVGElement}
   */
  function createSvgIcon(pathData, className) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.9');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute(INJECTED_ATTR, 'true');
    svg.classList.add(className || 'just-ux-icon');

    const paths = Array.isArray(pathData) ? pathData : [pathData];
    for (const d of paths) {
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', d);
      svg.appendChild(path);
    }
    return svg;
  }

  const ICON_PATHS = {
    home: ['M3 10.5L12 3l9 7.5', 'M5 9.5V20h14V9.5'],
    user: ['M20 21a8 8 0 1 0-16 0', 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
    registration: ['M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2', 'M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v0a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z', 'M9 12h6', 'M9 16h4'],
    grades: ['M12 20V10', 'M18 20V4', 'M6 20v-4'],
    schedule: ['M8 2v4', 'M16 2v4', 'M3 10h18', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z'],
    finance: ['M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z', 'M3 10h18'],
    exams: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z'],
    documents: ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'M14 2v6h6', 'M8 13h8', 'M8 17h5'],
    shield: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'],
    book: ['M4 19.5A2.5 2.5 0 0 1 6.5 17H20', 'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'],
    mail: ['M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z', 'm22 6-10 7L2 6'],
    lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4'],
    logout: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'M16 17l5-5-5-5', 'M21 12H9'],
    service: ['M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z'],
    chevron: ['m6 9 6 6 6-6'],
    search: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'm21 21-4.35-4.35'],
    menu: ['M3 6h18', 'M3 12h18', 'M3 18h18'],
    close: ['M18 6 6 18', 'm6 6 12 12'],
    clock: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 6v6l4 2'],
    star: ['M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z'],
    bell: ['M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9', 'M13.73 21a2 2 0 0 1-3.46 0'],
    refresh: ['M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', 'M3 3v5h5', 'M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16', 'M16 16h5v5'],
    trash: ['M3 6h18', 'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6', 'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2'],
    sun: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M12 2v2', 'M12 20v2', 'm4.93 4.93 1.41 1.41', 'm17.66 17.66 1.41 1.41', 'M2 12h2', 'M20 12h2', 'm6.34 17.66-1.41 1.41', 'm19.07 4.93-1.41 1.41'],
    moon: ['M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z'],
    alert: ['m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z', 'M12 9v4', 'M12 17h.01'],
    info: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 16v-4', 'M12 8h.01'],
    check: ['M22 11.08V12a10 10 0 1 1-5.93-9.14', 'm9 11 3 3L22 4'],
    help: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3', 'M12 17h.01'],
    trendUp: ['m22 7-8.5 8.5-5-5L2 17', 'M16 7h6v6'],
    trendDown: ['m22 17-8.5-8.5-5 5L2 7', 'M16 17h6v-6'],
    award: ['M12 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12z', 'M15.477 12.89 17 22l-5-3-5 3 1.523-9.11']
  };

  /**
   * Selects a semantic icon key from link URL and label text.
   * @param {HTMLAnchorElement} anchor
   * @param {HTMLLIElement} li
   * @returns {string}
   */
  function pickCategoryIconKey(anchor, li) {
    const href = (anchor.getAttribute('href') || '').toLowerCase();
    const text = normalizeSearchText(anchor.textContent || '');
    const subHref = li
      ? Array.from(li.querySelectorAll('.ContainerSubMenu a, .ContainerSubMenu_En a'))
          .map((a) => (a.getAttribute('href') || '').toLowerCase())
          .join(' ')
      : '';
    const combined = `${href} ${subHref} ${text}`;

    if (href.endsWith('default.aspx') || href.endsWith('default_en.aspx') || text.includes('الرئيسيه') || text.includes('homepage')) return 'home';
    if (combined.includes('logout')) return 'logout';
    if (combined.includes('password')) return 'lock';
    if (combined.includes('studentinfo') || combined.includes('معلومات الطالب') || combined.includes('student information')) return 'user';
    if (combined.includes('semresult') || combined.includes('نتائج') || combined.includes('marks')) return 'grades';
    if (combined.includes('schedules/') || combined.includes('الجداول') || combined.includes('schedule')) return 'schedule';
    if (combined.includes('finance/') || combined.includes('invoices') || combined.includes('ماليه') || combined.includes('فواتير')) return 'finance';
    if (combined.includes('onlineexams') || combined.includes('skillexams') || combined.includes('qualcerts') || combined.includes('امتحان')) return 'exams';
    if (combined.includes('orderdocuments') || combined.includes('وثائق') || combined.includes('certificate')) return 'documents';
    if (combined.includes('books') || combined.includes('مكتبه') || combined.includes('library')) return 'book';
    if (combined.includes('guidancemsg') || combined.includes('رسائل') || combined.includes('complaints')) return 'mail';
    if (combined.includes('reg/') || combined.includes('sturegistration') || combined.includes('تسجيل')) return 'registration';
    if (combined.includes('military') || combined.includes('violations') || combined.includes('unpolite') || combined.includes('ohda')) return 'shield';
    return 'service';
  }

  function isElementOriginallyHidden(el) {
    if (!el) return true;
    const inlineStyle = (el.getAttribute('style') || '').replace(/\s+/g, '').toLowerCase();
    return inlineStyle.includes('display:none');
  }

  function ensureViewportMeta(doc) {
    if (doc.querySelector('meta[name="viewport"]')) return;
    const meta = doc.createElement('meta');
    meta.name = 'viewport';
    meta.content = 'width=device-width, initial-scale=1.0';
    meta.setAttribute(INJECTED_ATTR, 'true');
    if (doc.head) doc.head.appendChild(meta);
  }

  function ensureSkipLink(doc, info) {
    if (!info.mainContent || doc.querySelector('.just-ux-skip-link')) return;

    let anchor = doc.getElementById('just-ux-main-anchor');
    if (!anchor) {
      anchor = doc.createElement('span');
      anchor.id = 'just-ux-main-anchor';
      anchor.className = 'just-ux-main-anchor';
      anchor.setAttribute(INJECTED_ATTR, 'true');
      anchor.setAttribute('tabindex', '-1');
      info.mainContent.insertBefore(anchor, info.mainContent.firstChild);
    }

    const skip = doc.createElement('a');
    skip.href = '#just-ux-main-anchor';
    skip.className = 'just-ux-skip-link';
    skip.setAttribute(INJECTED_ATTR, 'true');
    skip.textContent = info.language === 'en' ? 'Skip to main content' : 'تخطي إلى المحتوى الرئيسي';
    doc.body.insertBefore(skip, doc.body.firstChild);
  }

  /**
   * Normalizes URL paths for active menu item matching (handles Arabic and *_En routes).
   * @param {string} rawHref
   * @param {Location} loc
   * @returns {string}
   */
  function resolvePathname(rawHref, loc) {
    if (!rawHref || rawHref.startsWith('javascript:') || rawHref === '#') return '';
    try {
      const resolved = new URL(rawHref, loc.href);
      if (resolved.origin !== loc.origin) return '';
      return resolved.pathname.toLowerCase();
    } catch (_err) {
      return '';
    }
  }

  function canonicalRouteKey(rawPathname) {
    let path = (rawPathname || '').toLowerCase().trim();
    if (!path) return '';
    const idx = path.indexOf('/student/');
    if (idx !== -1) {
      path = path.slice(idx + '/student/'.length);
    }
    path = path.replace(/^\/+|\/+$/g, '');
    path = path.replace(/_en\.aspx$/, '').replace(/\.aspx$/, '');
    return path || 'default';
  }

  function getCleanAnchorText(anchor) {
    if (!anchor) return '';
    const text = Array.from(anchor.childNodes)
      .filter((n) => n.nodeType === Node.TEXT_NODE)
      .map((n) => n.textContent)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    return text || cleanCellText(anchor.textContent);
  }

  function getHomeHref(doc, info) {
    if (info.menuList) {
      const homeLink = Array.from(info.menuList.querySelectorAll('a[href]')).find((a) => {
        const key = canonicalRouteKey(resolvePathname(a.getAttribute('href'), doc.location));
        return key === 'default';
      });
      if (homeLink) return homeLink.getAttribute('href');
    }
    return info.language === 'en' ? '/stuservices/Student/Default_En.aspx' : '/stuservices/Student/Default.aspx';
  }

  function getLocalizedHrefForKey(menuList, key, fallbackHref, loc) {
    if (!menuList || !key) return fallbackHref;
    const match = Array.from(menuList.querySelectorAll('a[href]')).find((a) => {
      const li = a.closest('li');
      if (li && li.dataset.justUxHiddenOriginal === 'true') return false;
      const p = resolvePathname(a.getAttribute('href'), loc);
      return canonicalRouteKey(p) === key;
    });
    return match ? match.getAttribute('href') : fallbackHref;
  }

  async function loadPortalDataSafe() {
    if (globalScope.JustUxStorage && typeof globalScope.JustUxStorage.loadPortalData === 'function') {
      return globalScope.JustUxStorage.loadPortalData();
    }
    return { pinnedPages: [], recentPages: [], absences: {}, dismissedNotices: {} };
  }

  async function mutatePortalDataSafe(doc, updater) {
    if (globalScope.JustUxStorage && typeof globalScope.JustUxStorage.savePortalData === 'function') {
      const next = await globalScope.JustUxStorage.savePortalData(updater);
      try {
        doc.dispatchEvent(new globalScope.CustomEvent('just-ux-portal-data-changed', { detail: next }));
      } catch (_err) {
        // ignore environments without CustomEvent constructor
      }
      return next;
    }
    return null;
  }

  function togglePinnedPageData(portalData, item) {
    const pinned = Array.isArray(portalData.pinnedPages) ? [...portalData.pinnedPages] : [];
    const idx = pinned.findIndex((p) => p.key === item.key);
    if (idx !== -1) {
      pinned.splice(idx, 1);
    } else {
      pinned.unshift({ key: item.key, href: item.href, label: item.label });
    }
    return { ...portalData, pinnedPages: pinned.slice(0, 8) };
  }

  const UX_LABELS = {
    ar: {
      pinned: 'المفضلة',
      recent: 'آخر الزيارات',
      pinAria: 'تثبيت في المفضلة',
      unpinAria: 'إزالة من المفضلة',
      hubShortcutsTitle: 'آخر الزيارات',
      hubShortcutsEmpty: 'اضغط على النجمة ☆ بجانب أي صفحة لتثبيتها في القائمة الجانبية.',
      home: 'الرئيسية',
      backHome: 'العودة للرئيسية',
      pin: 'تثبيت',
      pinnedShort: 'مثبتة',
      noticeTitle: 'تنبيه البوابة',
      noticeExpand: 'عرض التفاصيل',
      noticeCollapse: 'تصغير',
      remindLater: 'تذكرني لاحقاً',
      noticeSnoozed: 'تم تأجيل الإعلان — اضغط للعرض',
      planSearchPh: 'ابحث برمز المساق أو اسمه أو مجموعته...',
      planAll: 'الكل',
      planRemaining: 'المتبقية',
      planCompleted: 'المنجزة',
      planRegistered: 'مسجل حالياً',
      planFailed: 'راسب',
      planSummary: (n, cr) => (cr > 0 ? `${n} مساق (${cr} ساعة)` : `${n} مساق`),
      planEmpty: 'لا توجد مساقات مطابقة للبحث أو التصفية الحالية.'
    },
    en: {
      pinned: 'Favorites',
      recent: 'Recent Pages',
      pinAria: 'Pin to favorites',
      unpinAria: 'Unpin from favorites',
      hubShortcutsTitle: 'Recent Pages',
      hubShortcutsEmpty: 'Click the ☆ star beside any sidebar link or page header to pin it to the sidebar.',
      home: 'Home',
      backHome: 'Back to Home',
      pin: 'Pin',
      pinnedShort: 'Pinned',
      noticeTitle: 'Portal Notice',
      noticeExpand: 'Show details',
      noticeCollapse: 'Minimize',
      remindLater: 'Remind me later',
      noticeSnoozed: 'Notice minimized — click to expand',
      planSearchPh: 'Search by course code, name, or group...',
      planAll: 'All',
      planRemaining: 'Remaining',
      planCompleted: 'Completed',
      planRegistered: 'Registered',
      planFailed: 'Failed',
      planSummary: (n, cr) => (cr > 0 ? `${n} courses (${cr} cr)` : `${n} courses`),
      planEmpty: 'No courses match your search or filter.'
    }
  };

  function getUxStrings(info) {
    return info && info.language === 'en' ? UX_LABELS.en : UX_LABELS.ar;
  }

  function enhanceSidebar(doc, info, settings) {
    if (!info.menuContainer || !info.menuList) return;

    info.menuContainer.classList.add('just-ux-sidebar');
    const currentPath = (doc.location && doc.location.pathname ? doc.location.pathname : '').toLowerCase();

    const topItems = Array.from(info.menuList.children).filter((el) => el.tagName === 'LI');

    const L = getUxStrings(info);
    const leafNavItems = [];
    let currentNavLabel = '';
    let currentCategoryLabel = '';

    for (const li of topItems) {
      if (isElementOriginallyHidden(li)) {
        li.dataset.justUxHiddenOriginal = 'true';
        continue;
      }

      const directAnchor = Array.from(li.children).find((c) => c.tagName === 'A');
      if (!directAnchor) continue;

      // Add category SVG icon once
      if (!directAnchor.querySelector('.just-ux-nav-icon')) {
        const iconKey = pickCategoryIconKey(directAnchor, li);
        const icon = createSvgIcon(ICON_PATHS[iconKey], 'just-ux-nav-icon');
        directAnchor.insertBefore(icon, directAnchor.firstChild);
      }

      const isParent = li.classList.contains('HasSubMenu');
      const subContainer = li.querySelector('.ContainerSubMenu, .ContainerSubMenu_En');

      if (isParent) {
        li.classList.add('just-ux-has-submenu');
      }

      if (isParent && directAnchor && !directAnchor.querySelector('.just-ux-chevron')) {
        const chevron = createSvgIcon(ICON_PATHS.chevron, 'just-ux-chevron');
        directAnchor.appendChild(chevron);
        directAnchor.setAttribute('role', 'button');
        directAnchor.setAttribute('tabindex', '0');
      }

      // Highlight direct link match (including /student/ vs Default.aspx and *_En variants)
      const directHref = directAnchor.getAttribute('href') || '';
      const directPath = resolvePathname(directHref, doc.location);
      const directKey = canonicalRouteKey(directPath);
      const activeRouteKey = canonicalRouteKey(currentPath);
      if (directPath && (directPath === currentPath || (directKey && directKey === activeRouteKey))) {
        directAnchor.classList.add('just-ux-nav-active');
        directAnchor.setAttribute('aria-current', 'page');
        currentNavLabel = getCleanAnchorText(directAnchor);
      }
      if (!isParent && directPath && directKey && directKey !== 'default' && !directPath.includes('logout')) {
        leafNavItems.push({ li, anchor: directAnchor, key: directKey, href: directHref, label: getCleanAnchorText(directAnchor) });
      }

      // Enhance submenu items: collapse inactive sections by default, expand active category
      if (subContainer) {
        if (typeof subContainer.dataset.justUxOrigDisplay === 'undefined') {
          subContainer.dataset.justUxOrigDisplay = subContainer.style.display || '';
        }

        const subLinks = Array.from(subContainer.querySelectorAll('a'));
        let hasActiveChild = false;

        for (const subLink of subLinks) {
          const subLi = subLink.closest('li');
          if (subLi && isElementOriginallyHidden(subLi)) {
            subLi.dataset.justUxHiddenOriginal = 'true';
            continue;
          }
          const subHref = subLink.getAttribute('href') || '';
          const subPath = resolvePathname(subHref, doc.location);
          const subKey = canonicalRouteKey(subPath);
          if (subPath && (subPath === currentPath || (subKey && subKey === activeRouteKey))) {
            subLink.classList.add('just-ux-nav-active');
            subLink.setAttribute('aria-current', 'page');
            hasActiveChild = true;
            currentNavLabel = getCleanAnchorText(subLink);
            currentCategoryLabel = getCleanAnchorText(directAnchor);
          }

          if (subLi && subPath && subKey && !subPath.includes('logout')) {
            leafNavItems.push({ li: subLi, anchor: subLink, key: subKey, href: subHref, label: getCleanAnchorText(subLink) });
          }

          if (!subLink.dataset.justUxBound) {
            subLink.dataset.justUxBound = 'true';
            subLink.addEventListener('click', (event) => {
              // Prevent parent .HasSubMenu click handler from collapsing while navigating
              event.stopPropagation();
            });
          }
        }

        if (hasActiveChild) {
          li.classList.add('just-ux-parent-active');
          subContainer.style.display = 'block';
        } else {
          li.classList.remove('just-ux-parent-active');
          subContainer.style.display = 'none';
        }

        // Sync expanded class with JUST's jQuery toggle
        const syncExpanded = () => {
          const open = subContainer.style.display === 'block';
          li.classList.toggle('just-ux-open', open);
          if (directAnchor) directAnchor.setAttribute('aria-expanded', String(open));
        };
        syncExpanded();

        if (!li.dataset.justUxObserved) {
          li.dataset.justUxObserved = 'true';
          li.addEventListener('click', () => {
            globalScope.setTimeout(syncExpanded, 0);
          });
          if (directAnchor) {
            directAnchor.addEventListener('keydown', (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                li.click();
              }
            });
          }
        }
      }
    }

    // Store nav context on root element for breadcrumb header & recent-pages recording
    info.currentRouteKey = canonicalRouteKey(currentPath);
    info.currentNavLabel = currentNavLabel;
    info.currentCategoryLabel = currentCategoryLabel;

    // Attach Star Pin Buttons on visible leaf nav rows
    const starBtnsByKey = new Map();
    for (const item of leafNavItems) {
      item.li.classList.add('just-ux-nav-leaf-row');
      let starBtn = item.li.querySelector('.just-ux-pin-star-btn');
      if (!starBtn) {
        starBtn = doc.createElement('button');
        starBtn.type = 'button';
        starBtn.className = 'just-ux-pin-star-btn';
        starBtn.setAttribute(INJECTED_ATTR, 'true');
        starBtn.setAttribute('aria-label', L.pinAria);
        starBtn.title = L.pinAria;
        starBtn.appendChild(createSvgIcon(ICON_PATHS.star, 'just-ux-pin-svg'));
        starBtn.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          mutatePortalDataSafe(doc, (curr) => togglePinnedPageData(curr, item));
        });
        item.li.appendChild(starBtn);
      }
      if (!starBtnsByKey.has(item.key)) starBtnsByKey.set(item.key, []);
      starBtnsByKey.get(item.key).push(starBtn);
    }

    // Sidebar Quick Search
    const existingSearch = info.menuContainer.querySelector('.just-ux-nav-search-wrap');
    if (settings.sidebarSearch && !existingSearch) {
      const searchWrap = doc.createElement('div');
      searchWrap.className = 'just-ux-nav-search-wrap';
      searchWrap.setAttribute(INJECTED_ATTR, 'true');

      const searchIcon = createSvgIcon(ICON_PATHS.search, 'just-ux-search-icon');
      const input = doc.createElement('input');
      input.type = 'search';
      input.id = 'just-ux-nav-search';
      input.className = 'just-ux-nav-search';
      input.setAttribute('autocomplete', 'off');
      input.placeholder =
        info.language === 'en' ? 'Search services...' : 'ابحث في الخدمات...';
      input.setAttribute(
        'aria-label',
        info.language === 'en' ? 'Search navigation services' : 'ابحث في قائمة الخدمات'
      );

      searchWrap.appendChild(searchIcon);
      searchWrap.appendChild(input);
      info.menuContainer.insertBefore(searchWrap, info.menuContainer.firstChild);

      input.addEventListener('input', () => {
        filterSidebarMenu(info.menuList, input.value);
      });
    } else if (!settings.sidebarSearch && existingSearch) {
      filterSidebarMenu(info.menuList, '');
      existingSearch.remove();
    }

    // Sidebar Pinned & Recent Shortcuts Panel
    let shortcutsPanel = info.menuContainer.querySelector('.just-ux-nav-shortcuts');
    if (!shortcutsPanel) {
      shortcutsPanel = doc.createElement('div');
      shortcutsPanel.className = 'just-ux-nav-shortcuts';
      shortcutsPanel.setAttribute(INJECTED_ATTR, 'true');
      shortcutsPanel.style.display = 'none';
      info.menuContainer.insertBefore(shortcutsPanel, info.menuList);
    }

    const renderSidebarShortcuts = (portalData) => {
      const pinned = (portalData && portalData.pinnedPages) || [];
      const pinnedKeys = new Set(pinned.map((p) => p.key));

      for (const [k, btns] of starBtnsByKey.entries()) {
        const isPinned = pinnedKeys.has(k);
        for (const btn of btns) {
          btn.classList.toggle('is-pinned', isPinned);
          btn.setAttribute('aria-pressed', String(isPinned));
          btn.setAttribute('aria-label', isPinned ? L.unpinAria : L.pinAria);
          btn.title = isPinned ? L.unpinAria : L.pinAria;
        }
      }

      shortcutsPanel.replaceChildren();
      // On Home page, pinned items are merged directly into the Quick Access grid to avoid duplication
      if (pinned.length === 0 || info.pageType === 'dashboard') {
        shortcutsPanel.style.display = 'none';
        return;
      }
      shortcutsPanel.style.display = 'flex';

      const head = doc.createElement('div');
      head.className = 'just-ux-nav-shortcut-title';
      head.textContent = L.pinned;
      shortcutsPanel.appendChild(head);

      const list = doc.createElement('ul');
      list.className = 'just-ux-nav-fav-list';

      for (const it of pinned.slice(0, 8)) {
        const href = getLocalizedHrefForKey(info.menuList, it.key, it.href, doc.location);
        const li = doc.createElement('li');
        li.className = `just-ux-nav-fav-row${it.key === info.currentRouteKey ? ' is-active' : ''}`;

        const a = doc.createElement('a');
        a.className = 'just-ux-nav-fav-link';
        a.href = href || '#';
        a.appendChild(createSvgIcon(ICON_PATHS.star, 'just-ux-nav-fav-star'));
        const span = doc.createElement('span');
        span.textContent = it.label;
        a.appendChild(span);

        const rmBtn = doc.createElement('button');
        rmBtn.type = 'button';
        rmBtn.className = 'just-ux-nav-fav-unpin';
        rmBtn.setAttribute('aria-label', L.unpinAria);
        rmBtn.title = L.unpinAria;
        rmBtn.textContent = '×';
        rmBtn.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          mutatePortalDataSafe(doc, (curr) => togglePinnedPageData(curr, it));
        });

        li.appendChild(a);
        li.appendChild(rmBtn);
        list.appendChild(li);
      }

      shortcutsPanel.appendChild(list);
    };

    if (!doc.documentElement.dataset.justUxSidebarSynced) {
      doc.documentElement.dataset.justUxSidebarSynced = 'true';
      doc.addEventListener('just-ux-portal-data-changed', (ev) => {
        renderSidebarShortcuts(ev.detail);
      });
    }

    // Record visit to recentPages for subpages once per page load
    const legendText = info.mainContent
      ? cleanCellText((info.mainContent.querySelector('legend') || {}).textContent)
      : '';
    const pageTitle = currentNavLabel || legendText || cleanCellText((doc.title || '').split('-')[0]);
    if (
      info.pageType === 'subpage' &&
      info.currentRouteKey &&
      info.currentRouteKey !== 'default' &&
      pageTitle &&
      !doc.documentElement.dataset.justUxRecentRecorded
    ) {
      doc.documentElement.dataset.justUxRecentRecorded = 'true';
      mutatePortalDataSafe(doc, (curr) => {
        const list = (curr.recentPages || []).filter((r) => r.key !== info.currentRouteKey);
        list.unshift({
          key: info.currentRouteKey,
          href: currentPath || '',
          label: pageTitle,
          ts: Date.now()
        });
        return { ...curr, recentPages: list.slice(0, 6) };
      });
    } else {
      loadPortalDataSafe().then(renderSidebarShortcuts);
    }
  }

  function filterSidebarMenu(menuList, rawQuery) {
    const query = normalizeSearchText(rawQuery);
    const topItems = Array.from(menuList.children).filter((el) => el.tagName === 'LI');

    for (const li of topItems) {
      if (li.dataset.justUxHiddenOriginal === 'true') continue;

      const directAnchor = Array.from(li.children).find((c) => c.tagName === 'A');
      const parentText = normalizeSearchText(directAnchor ? directAnchor.textContent : '');
      const subContainer = li.querySelector('.ContainerSubMenu, .ContainerSubMenu_En');
      const subItems = subContainer ? Array.from(subContainer.querySelectorAll('li')) : [];

      if (!query) {
        li.classList.remove('just-ux-search-hidden');
        for (const subLi of subItems) {
          subLi.classList.remove('just-ux-search-hidden');
        }
        if (subContainer) {
          if (li.classList.contains('just-ux-parent-active')) {
            subContainer.style.display = 'block';
            li.classList.add('just-ux-open');
          } else {
            subContainer.style.display = 'none';
            li.classList.remove('just-ux-open');
          }
        }
        continue;
      }

      const parentMatches = parentText.includes(query);
      let anyChildMatches = false;

      for (const subLi of subItems) {
        if (subLi.dataset.justUxHiddenOriginal === 'true') continue;
        const subText = normalizeSearchText(subLi.textContent || '');
        const matches = parentMatches || subText.includes(query);
        subLi.classList.toggle('just-ux-search-hidden', !matches);
        if (matches) anyChildMatches = true;
      }

      const showParent = parentMatches || anyChildMatches;
      li.classList.toggle('just-ux-search-hidden', !showParent);

      if (subContainer) {
        if (anyChildMatches || (parentMatches && subItems.length > 0)) {
          subContainer.style.display = 'block';
          li.classList.add('just-ux-open');
        } else {
          subContainer.style.display = 'none';
          li.classList.remove('just-ux-open');
        }
      }
    }
  }

  function enhanceMobileDrawer(doc, info) {
    if (!info.menuContainer || !info.infoBar) return;

    if (!doc.querySelector('.just-ux-mobile-toggle')) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'just-ux-mobile-toggle';
      btn.setAttribute(INJECTED_ATTR, 'true');
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute(
        'aria-label',
        info.language === 'en' ? 'Open navigation menu' : 'فتح قائمة الخدمات'
      );

      const icon = createSvgIcon(ICON_PATHS.menu, 'just-ux-mobile-toggle-icon');
      const label = doc.createElement('span');
      label.textContent = info.language === 'en' ? 'Menu' : 'القائمة';
      btn.appendChild(icon);
      btn.appendChild(label);

      btn.addEventListener('click', () => {
        const isOpen = doc.documentElement.classList.toggle('just-ux-drawer-open');
        btn.setAttribute('aria-expanded', String(isOpen));
      });

      info.infoBar.insertBefore(btn, info.infoBar.firstChild);
    }

    if (!doc.querySelector('.just-ux-drawer-backdrop')) {
      const backdrop = doc.createElement('div');
      backdrop.className = 'just-ux-drawer-backdrop';
      backdrop.setAttribute(INJECTED_ATTR, 'true');
      backdrop.addEventListener('click', () => {
        doc.documentElement.classList.remove('just-ux-drawer-open');
        const toggle = doc.querySelector('.just-ux-mobile-toggle');
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
      });
      doc.body.appendChild(backdrop);
    }

    if (!info.menuContainer.querySelector('.just-ux-drawer-header')) {
      const drawerHeader = doc.createElement('div');
      drawerHeader.className = 'just-ux-drawer-header';
      drawerHeader.setAttribute(INJECTED_ATTR, 'true');

      const title = doc.createElement('span');
      title.textContent = info.language === 'en' ? 'Portal Navigation' : 'قائمة الخدمات';

      const closeBtn = doc.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'just-ux-drawer-close';
      closeBtn.setAttribute('aria-label', info.language === 'en' ? 'Close menu' : 'إغلاق القائمة');
      closeBtn.appendChild(createSvgIcon(ICON_PATHS.close, 'just-ux-close-icon'));
      closeBtn.addEventListener('click', () => {
        doc.documentElement.classList.remove('just-ux-drawer-open');
        const toggle = doc.querySelector('.just-ux-mobile-toggle');
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
      });

      drawerHeader.appendChild(title);
      drawerHeader.appendChild(closeBtn);
      info.menuContainer.insertBefore(drawerHeader, info.menuContainer.firstChild);
    }
  }

  /**
   * Hides the leftover template banner (#ctl00_contentPH_HyperLink1) safely via CSS without deleting DOM nodes.
   */
  function hideLeftoverHomeTemplateBanner(doc, info) {
    if (info.pageType !== 'dashboard' || !info.mainContent) return;
    const extBannerLink = doc.getElementById('ctl00_contentPH_HyperLink1');
    if (extBannerLink) {
      const spanWrap = extBannerLink.closest('.NotificationSpan, .NotificationSpan_En') || extBannerLink;
      spanWrap.classList.add('just-ux-template-link-hidden');
    }
  }

  /**
   * Builds dashboard hub (delegating to JustUxDashboard when available, with legacy fallback).
   */
  function enhanceDashboardHub(doc, info, settings) {
    hideLeftoverHomeTemplateBanner(doc, info);
    if (globalScope.JustUxDashboard && typeof globalScope.JustUxDashboard.enhanceDashboardHome === 'function') {
      const helpers = {
        INJECTED_ATTR,
        ICON_PATHS,
        createSvgIcon,
        cleanCellText,
        normalizeSearchText,
        canonicalRouteKey,
        resolvePathname,
        getLocalizedHrefForKey,
        pickCategoryIconKey,
        loadPortalDataSafe,
        mutatePortalDataSafe,
        togglePinnedPageData
      };
      globalScope.JustUxDashboard.enhanceDashboardHome(doc, info, settings, helpers);
      return;
    }

    const existingHub = doc.querySelector('.just-ux-dashboard-hub');
    if (info.pageType !== 'dashboard' || !info.mainContent || !info.menuList) {
      if (existingHub) existingHub.remove();
      return;
    }

    if (!settings.showQuickServices) {
      if (existingHub) existingHub.remove();
      return;
    }

    if (existingHub) return;

    const candidateMatchers = [
      { match: 'sturegistration', icon: 'registration', hintAr: 'السحب والإضافة', hintEn: 'Add & Drop Courses' },
      { match: 'reg/marks', icon: 'grades', hintAr: 'العلامات والمعدل', hintEn: 'Grades & GPA' },
      { match: 'schedules/finalexam', icon: 'schedule', hintAr: 'مواعيد الفصل', hintEn: 'Semester Schedule' },
      { match: 'reg/academicplan', icon: 'book', hintAr: 'متطلبات التخرج', hintEn: 'Degree Plan' },
      { match: 'finance/studentfine', icon: 'finance', hintAr: 'الرسوم والذمم', hintEn: 'Balance & Fees' },
      { match: 'orderdocuments', icon: 'documents', hintAr: 'كشوفات ووثائق', hintEn: 'Official Documents' },
      { match: 'info/studentinfo', icon: 'user', hintAr: 'الملف الأكاديمي', hintEn: 'Academic Profile' },
      { match: 'onlineexamschedule', icon: 'exams', hintAr: 'مواعيد الاختبارات', hintEn: 'Online Exam Times' }
    ];

    const allMenuLinks = Array.from(info.menuList.querySelectorAll('a[href]')).filter((a) => {
      const li = a.closest('li');
      return li && li.dataset.justUxHiddenOriginal !== 'true';
    });

    const selectedCards = [];
    const seenHrefs = new Set();

    for (const candidate of candidateMatchers) {
      const found = allMenuLinks.find((a) => {
        const href = (a.getAttribute('href') || '').toLowerCase();
        return href.includes(candidate.match) && !seenHrefs.has(href);
      });
      if (found) {
        const href = found.getAttribute('href');
        seenHrefs.add(href.toLowerCase());
        // Extract label text excluding injected SVG
        const label = Array.from(found.childNodes)
          .filter((n) => n.nodeType === Node.TEXT_NODE)
          .map((n) => n.textContent)
          .join(' ')
          .trim() || found.textContent.trim();

        selectedCards.push({
          href,
          target: found.getAttribute('target') || '',
          label,
          icon: candidate.icon,
          hint: info.language === 'en' ? candidate.hintEn : candidate.hintAr
        });
      }
    }

    if (selectedCards.length === 0) return;

    const hub = doc.createElement('section');
    hub.className = 'just-ux-dashboard-hub';
    hub.setAttribute(INJECTED_ATTR, 'true');
    hub.setAttribute('aria-label', info.language === 'en' ? 'Quick Services' : 'الخدمات السريعة');

    const headerRow = doc.createElement('div');
    headerRow.className = 'just-ux-hub-header';

    const titleWrap = doc.createElement('div');
    const title = doc.createElement('h2');
    title.className = 'just-ux-hub-title';
    title.textContent = info.language === 'en' ? 'Quick Student Services' : 'الوصول السريع للخدمات';

    const subtitle = doc.createElement('p');
    subtitle.className = 'just-ux-hub-subtitle';
    subtitle.textContent =
      info.language === 'en'
        ? 'Direct shortcuts to your active portal sections'
        : 'اختصارات مباشرة لأكثر الخدمات الأكاديمية استخداماً';

    titleWrap.appendChild(title);
    titleWrap.appendChild(subtitle);
    headerRow.appendChild(titleWrap);
    hub.appendChild(headerRow);

    const L = getUxStrings(info);
    const shortcutsRow = doc.createElement('div');
    shortcutsRow.className = 'just-ux-hub-shortcuts';

    const renderHubShortcuts = (portalData) => {
      const pinned = (portalData && portalData.pinnedPages) || [];
      const recent = ((portalData && portalData.recentPages) || []).filter(
        (r) => !pinned.some((p) => p.key === r.key)
      );
      shortcutsRow.replaceChildren();
      // Pinned pages live in the sidebar; Dashboard shows only non-pinned recent visits so nothing duplicates
      if (recent.length === 0) {
        shortcutsRow.style.display = 'none';
        return;
      }
      shortcutsRow.style.display = 'block';

      const titleBar = doc.createElement('div');
      titleBar.className = 'just-ux-hub-shortcuts-title';
      titleBar.textContent = L.hubShortcutsTitle;
      shortcutsRow.appendChild(titleBar);

      const strip = doc.createElement('div');
      strip.className = 'just-ux-hub-shortcuts-strip';

      for (const it of recent.slice(0, 6)) {
        const href = getLocalizedHrefForKey(info.menuList, it.key, it.href, doc.location);
        const link = doc.createElement('a');
        link.className = 'just-ux-hub-shortcut-pill';
        link.href = href || '#';
        link.appendChild(createSvgIcon(ICON_PATHS.clock, 'just-ux-chip-svg'));
        const span = doc.createElement('span');
        span.textContent = it.label;
        link.appendChild(span);
        strip.appendChild(link);
      }

      shortcutsRow.appendChild(strip);
    };

    shortcutsRow.style.display = 'none';
    loadPortalDataSafe().then(renderHubShortcuts);
    doc.addEventListener('just-ux-portal-data-changed', (ev) => {
      renderHubShortcuts(ev.detail);
    });

    hub.appendChild(shortcutsRow);

    const grid = doc.createElement('div');
    grid.className = 'just-ux-quick-grid';

    for (const item of selectedCards) {
      const card = doc.createElement('a');
      card.className = 'just-ux-quick-card';
      card.href = item.href;
      if (item.target) card.target = item.target;

      const iconBox = doc.createElement('span');
      iconBox.className = 'just-ux-quick-icon';
      iconBox.appendChild(createSvgIcon(ICON_PATHS[item.icon], 'just-ux-quick-svg'));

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

      card.appendChild(iconBox);
      card.appendChild(textBox);
      grid.appendChild(card);
    }

    hub.appendChild(grid);

    const anchor = info.mainContent.querySelector('#just-ux-main-anchor');
    if (anchor && anchor.nextSibling) {
      info.mainContent.insertBefore(hub, anchor.nextSibling);
    } else {
      info.mainContent.insertBefore(hub, info.mainContent.firstChild);
    }
  }

  /**
   * UI #1: Standardizes subpage titles, semester badges, breadcrumb path, and quick pin action.
   */
  function enhanceSubpageHeader(doc, info) {
    if (info.pageType !== 'subpage' || !info.mainContent) return;
    if (info.mainContent.querySelector('.just-ux-subpage-header')) return;

    const L = getUxStrings(info);
    const primaryFieldset = info.mainContent.querySelector('fieldset');
    const primaryLegend = primaryFieldset ? primaryFieldset.querySelector('legend') : null;
    const rawTitle =
      cleanCellText(primaryLegend ? primaryLegend.textContent : '') ||
      info.currentNavLabel ||
      cleanCellText((doc.title || '').split('-')[0]);
    if (!rawTitle) return;

    const semLabel = info.mainContent.querySelector('#ctl00_contentPH_semLbl');
    const semText = cleanCellText(semLabel ? semLabel.textContent : '');

    if (primaryLegend) {
      primaryLegend.classList.add('just-ux-promoted-hidden');
    }
    if (semLabel) {
      semLabel.classList.add('just-ux-promoted-hidden');
      const semParent = semLabel.parentElement;
      if (
        semParent &&
        semParent !== info.mainContent &&
        semParent !== primaryFieldset &&
        !semParent.querySelector('input, select, button, table, a') &&
        cleanCellText(semParent.textContent) === semText
      ) {
        semParent.classList.add('just-ux-promoted-hidden');
      }
    }

    const headerBar = doc.createElement('header');
    headerBar.className = 'just-ux-subpage-header';
    headerBar.setAttribute(INJECTED_ATTR, 'true');

    const leftCol = doc.createElement('div');
    leftCol.className = 'just-ux-subpage-main';

    const breadcrumb = doc.createElement('nav');
    breadcrumb.className = 'just-ux-breadcrumb';
    breadcrumb.setAttribute('aria-label', 'Breadcrumb');

    const homeHref = getHomeHref(doc, info);
    const homeCrumb = doc.createElement('a');
    homeCrumb.href = homeHref;
    homeCrumb.className = 'just-ux-breadcrumb-link';
    homeCrumb.textContent = L.home;
    breadcrumb.appendChild(homeCrumb);

    if (info.currentCategoryLabel && info.currentCategoryLabel !== rawTitle) {
      const sep1 = doc.createElement('span');
      sep1.className = 'just-ux-breadcrumb-sep';
      sep1.textContent = '/';
      const catEl = doc.createElement('span');
      catEl.className = 'just-ux-breadcrumb-cat';
      catEl.textContent = info.currentCategoryLabel;
      breadcrumb.appendChild(sep1);
      breadcrumb.appendChild(catEl);
    }

    const sep2 = doc.createElement('span');
    sep2.className = 'just-ux-breadcrumb-sep';
    sep2.textContent = '/';
    const curEl = doc.createElement('span');
    curEl.className = 'just-ux-breadcrumb-current';
    curEl.textContent = rawTitle;
    breadcrumb.appendChild(sep2);
    breadcrumb.appendChild(curEl);

    const titleRow = doc.createElement('div');
    titleRow.className = 'just-ux-subpage-title-row';
    const h1 = doc.createElement('h1');
    h1.className = 'just-ux-subpage-title';
    h1.textContent = rawTitle;
    titleRow.appendChild(h1);

    if (semText) {
      const semPill = doc.createElement('span');
      semPill.className = 'just-ux-subpage-sem-pill';
      semPill.textContent = semText;
      titleRow.appendChild(semPill);
    }

    leftCol.appendChild(breadcrumb);
    leftCol.appendChild(titleRow);

    const actionsCol = doc.createElement('div');
    actionsCol.className = 'just-ux-subpage-actions';

    const routeKey = info.currentRouteKey || canonicalRouteKey(doc.location && doc.location.pathname);
    if (routeKey && routeKey !== 'default') {
      const pinBtn = doc.createElement('button');
      pinBtn.type = 'button';
      pinBtn.className = 'just-ux-subpage-pin-btn';
      pinBtn.appendChild(createSvgIcon(ICON_PATHS.star, 'just-ux-action-icon'));
      const pinLabelSpan = doc.createElement('span');
      pinLabelSpan.textContent = L.pin;
      pinBtn.appendChild(pinLabelSpan);

      const syncPinUi = (portalData) => {
        const isPinned = Boolean(
          portalData &&
            Array.isArray(portalData.pinnedPages) &&
            portalData.pinnedPages.some((p) => p.key === routeKey)
        );
        pinBtn.classList.toggle('is-pinned', isPinned);
        pinBtn.setAttribute('aria-pressed', String(isPinned));
        pinLabelSpan.textContent = isPinned ? L.pinnedShort : L.pin;
      };

      pinBtn.addEventListener('click', () => {
        mutatePortalDataSafe(doc, (curr) =>
          togglePinnedPageData(curr, {
            key: routeKey,
            href: (doc.location && doc.location.pathname) || '',
            label: info.currentNavLabel || rawTitle
          })
        );
      });

      loadPortalDataSafe().then(syncPinUi);
      doc.addEventListener('just-ux-portal-data-changed', (ev) => syncPinUi(ev.detail));
      actionsCol.appendChild(pinBtn);
    }

    const backHome = doc.createElement('a');
    backHome.href = homeHref;
    backHome.className = 'just-ux-subpage-home-btn';
    backHome.appendChild(createSvgIcon(ICON_PATHS.home, 'just-ux-action-icon'));
    backHome.appendChild(doc.createTextNode(L.backHome));
    actionsCol.appendChild(backHome);

    headerBar.appendChild(leftCol);
    headerBar.appendChild(actionsCol);

    const anchor = info.mainContent.querySelector('#just-ux-main-anchor');
    if (anchor && anchor.nextSibling) {
      info.mainContent.insertBefore(headerBar, anchor.nextSibling);
    } else {
      info.mainContent.insertBefore(headerBar, info.mainContent.firstChild);
    }
  }

  /**
   * UI #2: Converts informational .NotificationSpan blocks into compact, collapsible pills
   * with "Remind me later" / "تذكرني لاحقاً" persistence. Skips spans with form inputs/buttons!
   */
  function enhanceCollapsibleNotices(doc, info) {
    if ((info.pageType !== 'subpage') || !info.mainContent) return;
    // Note: Home page announcements are rendered cleanly inside JustUxDashboard's compact Notices list.

    const L = getUxStrings(info);
    const routeKey = info.currentRouteKey || canonicalRouteKey(doc.location && doc.location.pathname);
    const candidates = Array.from(
      info.mainContent.querySelectorAll('.NotificationSpan, .NotificationSpan_En')
    );

    const activeBanners = [];
    candidates.forEach((banner, idx) => {
      if (banner.closest('.LoginLinks, .LoginLinks_En, #just-ux-marks-app')) return;
      if (banner.querySelector('input, button, select, textarea')) return; // e.g., OrderDocuments.aspx
      const text = cleanCellText(banner.textContent);
      if (!text) return;
      if (banner.previousElementSibling && banner.previousElementSibling.classList.contains('just-ux-notice-pill')) {
        return;
      }

      const noticeKey = `${routeKey || 'portal'}:notice:${idx}`;
      banner.classList.add('just-ux-notice-banner');

      const pill = doc.createElement('div');
      pill.className = 'just-ux-notice-pill';
      pill.setAttribute(INJECTED_ATTR, 'true');

      const headInfo = doc.createElement('div');
      headInfo.className = 'just-ux-notice-pill-info';
      headInfo.appendChild(createSvgIcon(ICON_PATHS.bell, 'just-ux-notice-icon'));
      const titleEl = doc.createElement('strong');
      titleEl.className = 'just-ux-notice-title';
      titleEl.textContent = L.noticeTitle;
      const previewEl = doc.createElement('span');
      previewEl.className = 'just-ux-notice-preview';
      previewEl.textContent = text;
      headInfo.appendChild(titleEl);
      headInfo.appendChild(previewEl);

      const btnsWrap = doc.createElement('div');
      btnsWrap.className = 'just-ux-notice-actions';

      const toggleBtn = doc.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'just-ux-notice-btn';

      const remindBtn = doc.createElement('button');
      remindBtn.type = 'button';
      remindBtn.className = 'just-ux-notice-btn is-snooze';
      remindBtn.textContent = L.remindLater;

      let isMinimized = false;
      const applyState = (minimized, isSnoozed) => {
        isMinimized = Boolean(minimized);
        banner.classList.toggle('just-ux-notice-minimized', isMinimized);
        pill.classList.toggle('is-minimized', isMinimized);
        toggleBtn.textContent = isMinimized ? L.noticeExpand : L.noticeCollapse;
        toggleBtn.setAttribute('aria-expanded', String(!isMinimized));
        remindBtn.style.display = isMinimized ? 'none' : 'inline-flex';
        titleEl.textContent = isSnoozed && isMinimized ? L.noticeSnoozed : L.noticeTitle;
      };

      toggleBtn.addEventListener('click', () => {
        const nextMin = !isMinimized;
        applyState(nextMin, false);
        mutatePortalDataSafe(doc, (curr) => {
          const map = { ...(curr.dismissedNotices || {}) };
          map[noticeKey] = { minimized: nextMin, untilTs: 0 };
          return { ...curr, dismissedNotices: map };
        });
      });

      remindBtn.addEventListener('click', () => {
        const untilTs = Date.now() + 24 * 60 * 60 * 1000;
        applyState(true, true);
        mutatePortalDataSafe(doc, (curr) => {
          const map = { ...(curr.dismissedNotices || {}) };
          map[noticeKey] = { minimized: true, untilTs };
          return { ...curr, dismissedNotices: map };
        });
      });

      btnsWrap.appendChild(toggleBtn);
      btnsWrap.appendChild(remindBtn);
      pill.appendChild(headInfo);
      pill.appendChild(btnsWrap);
      banner.parentNode.insertBefore(pill, banner);

      applyState(false, false);
      activeBanners.push({ noticeKey, applyState });
    });

    if (activeBanners.length > 0) {
      loadPortalDataSafe().then((data) => {
        const map = (data && data.dismissedNotices) || {};
        const now = Date.now();
        for (const item of activeBanners) {
          const rec = map[item.noticeKey];
          if (!rec) continue;
          const snoozeActive = rec.untilTs > now;
          const shouldMin = rec.untilTs > 0 ? snoozeActive : Boolean(rec.minimized);
          item.applyState(shouldMin, snoozeActive);
        }
      });
    }
  }

  function enhanceLoginPage(doc, info) {
    if (info.pageType !== 'login') return;

    const contentDiv = doc.querySelector('#ContentDiv, .ContentDiv, .ContentDiv_En');
    if (contentDiv) {
      contentDiv.classList.add('just-ux-login-page');
      const rtlWrapper = contentDiv.parentElement;
      const outerMarginWrapper = rtlWrapper && rtlWrapper.parentElement;
      if (outerMarginWrapper && outerMarginWrapper.tagName === 'DIV') {
        outerMarginWrapper.classList.add('just-ux-login-outer');
      }
      const appBar = contentDiv.querySelector('center > div:first-child');
      if (appBar && appBar.querySelector('img[src*="AppStore"], img[src*="GooglePlay"], img[src*="AppGallery"]')) {
        appBar.classList.add('just-ux-login-app-bar');
      }
    }
  }

  function cleanCellText(raw) {
    return (raw || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function format12hRangeHelper(startMins, endMins, sep = ' – ') {
    const to12 = (mins) => {
      const h24 = Math.floor(mins / 60) % 24;
      const m = mins % 60;
      const mer = h24 >= 12 ? 'PM' : 'AM';
      const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
      return { time: `${h12}:${String(m).padStart(2, '0')}`, mer };
    };
    const s = to12(startMins);
    const e = to12(endMins);
    return s.mer === e.mer
      ? `${s.time}${sep}${e.time} ${e.mer}`
      : `${s.time} ${s.mer}${sep}${e.time} ${e.mer}`;
  }

  function formatScheduleCell(td) {
    if (!td) return [];
    const rawHtml = (td.innerHTML || '').replace(/<br\s*\/?>/gi, '\n');
    const temp = td.ownerDocument.createElement('div');
    temp.innerHTML = rawHtml;
    const lines = (temp.textContent || '')
      .split('\n')
      .map((line) => {
        const cleaned = cleanCellText(line);
        if (!cleaned) return '';
        return cleaned.replace(/(\d{1,2}):(\d{2})\s*\*\*\s*(\d{1,2}):(\d{2})/, (_m, h1, m1, h2, m2) => {
          const s = Number.parseInt(h1, 10) * 60 + Number.parseInt(m1, 10);
          const e = Number.parseInt(h2, 10) * 60 + Number.parseInt(m2, 10);
          return format12hRangeHelper(s, e, ' – ');
        }).replace(/\*\*/g, ' – ');
      })
      .filter((line) => line && !/^[-–\s]+$/.test(line));
    return lines;
  }

  function enhanceLastRegisteredCourses(doc, info) {
    const pathname = (doc.location && doc.location.pathname ? doc.location.pathname : '').toLowerCase();
    if (!pathname.includes('lastregisterdcourses') || !info.mainContent) return;
    info.mainContent.classList.add('just-ux-last-reg');

    const coursesGV = doc.getElementById('ctl00_contentPH_coursesGV');
    const layoutTable = info.mainContent.querySelector('table#table1');
    const fieldset = (coursesGV && coursesGV.closest('fieldset')) || info.mainContent.querySelector('fieldset');
    if (!coursesGV || !fieldset) return;
    if (fieldset.querySelector('#just-ux-lastreg-app')) return;

    const dataRows = Array.from(coursesGV.querySelectorAll('tr')).filter(
      (tr) => tr.querySelectorAll('td').length >= 10
    );
    if (dataRows.length === 0) return;

    const isEn = info.language === 'en';
    const L = isEn
      ? {
          coursesCount: (n) => `${n} Courses`,
          creditsTotal: (n) => `${n} Registered Hours`,
          feesAllPaid: 'All Fees Paid',
          feesUnpaid: (n) => `${n} Pending Fee`,
          showTable: 'Table View',
          showGrid: 'Grid View',
          sectionPrefix: 'Sec',
          creditsUnit: (h) => `${h} Cr`,
          scheduleLabel: 'Time & Room',
          instructorLabel: 'Instructor',
          officePrefix: 'Office',
          notesLabel: 'Notes',
          noSchedule: 'TBA / Online',
          absencesBtn: 'Absences',
          officeHoursBtn: 'Office Hours'
        }
      : {
          coursesCount: (n) => `${n} مساقات`,
          creditsTotal: (n) => `${n} ساعة مسجلة`,
          feesAllPaid: 'الرسوم مدفوعة',
          feesUnpaid: (n) => `${n} رسوم غير مدفوعة`,
          showTable: 'عرض الجدول',
          showGrid: 'عرض البطاقات',
          sectionPrefix: 'شعبة',
          creditsUnit: (h) => `${h} ساعات`,
          scheduleLabel: 'الوقت والقاعة',
          instructorLabel: 'المدرس',
          officePrefix: 'مكتب',
          notesLabel: 'ملاحظات',
          noSchedule: 'غير محدد / إلكتروني',
          absencesBtn: 'الغياب',
          officeHoursBtn: 'الساعات المكتبية'
        };

    const courses = dataRows.map((tr) => {
      const tds = Array.from(tr.querySelectorAll('td'));
      const creditsStr = cleanCellText(tds[4]?.textContent);
      const creditsNum = Number.parseFloat(creditsStr);
      const delivery = cleanCellText(tds[10]?.textContent);
      const dlNorm = delivery.toLowerCase();
      let deliveryTier = 'inperson';
      if (dlNorm.includes('إلكتروني') || dlNorm.includes('عن بعد') || dlNorm.includes('online')) {
        deliveryTier = 'online';
      } else if (dlNorm.includes('مدمج') || dlNorm.includes('blended')) {
        deliveryTier = 'blended';
      }

      return {
        lineNo: cleanCellText(tds[0]?.textContent),
        code: cleanCellText(tds[1]?.textContent),
        section: cleanCellText(tds[2]?.textContent),
        name: cleanCellText(tds[3]?.textContent),
        creditsStr: creditsStr || '0',
        creditsNum: Number.isFinite(creditsNum) ? creditsNum : 0,
        scheduleLines: formatScheduleCell(tds[5]),
        instructor: cleanCellText(tds[6]?.textContent),
        office: cleanCellText(tds[7]?.textContent),
        fees: cleanCellText(tds[8]?.textContent),
        status: cleanCellText(tds[9]?.textContent),
        delivery,
        deliveryTier,
        attendanceLink: tds[11] ? tds[11].querySelector('a') : null,
        notes: cleanCellText(tds[12]?.textContent),
        officeHoursBtn: tds[13] ? tds[13].querySelector('input[type="submit"], button') : null
      };
    });

    const totalCredits = courses.reduce((sum, c) => sum + c.creditsNum, 0);
    const unpaidCount = courses.filter(
      (c) => c.fees && !c.fees.includes('مدفوعة') && !c.fees.toLowerCase().includes('paid')
    ).length;

    const rawContainer = coursesGV.closest('.just-ux-table-scroll') || coursesGV.parentElement || coursesGV;
    const rawRow = layoutTable ? layoutTable.querySelector('tbody > tr:first-child') : null;

    const app = doc.createElement('section');
    app.id = 'just-ux-lastreg-app';
    app.className = 'just-ux-lastreg-app';
    app.setAttribute(INJECTED_ATTR, 'true');

    const topBar = doc.createElement('div');
    topBar.className = 'just-ux-lastreg-bar';

    const statsWrap = doc.createElement('div');
    statsWrap.className = 'just-ux-lastreg-stats';

    const addStatPill = (text, extraClass) => {
      const span = doc.createElement('span');
      span.className = `just-ux-lastreg-stat-pill${extraClass ? ` ${extraClass}` : ''}`;
      span.textContent = text;
      statsWrap.appendChild(span);
    };
    addStatPill(L.coursesCount(courses.length));
    addStatPill(L.creditsTotal(totalCredits), 'is-accent');
    addStatPill(unpaidCount === 0 ? L.feesAllPaid : L.feesUnpaid(unpaidCount), unpaidCount === 0 ? 'is-ok' : 'is-warn');

    const viewToggleBtn = doc.createElement('button');
    viewToggleBtn.type = 'button';
    viewToggleBtn.className = 'just-ux-lastreg-toggle-btn';
    viewToggleBtn.textContent = L.showTable;

    topBar.appendChild(statsWrap);
    topBar.appendChild(viewToggleBtn);
    app.appendChild(topBar);

    const grid = doc.createElement('div');
    grid.className = 'just-ux-lastreg-grid';

    for (const course of courses) {
      const card = doc.createElement('article');
      card.className = `just-ux-lastreg-card is-${course.deliveryTier}`;

      // Top badge strip
      const cardTop = doc.createElement('div');
      cardTop.className = 'just-ux-lastreg-card-top';

      const idChips = doc.createElement('div');
      idChips.className = 'just-ux-lastreg-chips';
      if (course.code) {
        const codeSpan = doc.createElement('span');
        codeSpan.className = 'just-ux-lastreg-code';
        codeSpan.textContent = course.code;
        idChips.appendChild(codeSpan);
      }
      if (course.lineNo) {
        const lineSpan = doc.createElement('span');
        lineSpan.className = 'just-ux-lastreg-line';
        lineSpan.textContent = course.lineNo;
        idChips.appendChild(lineSpan);
      }
      if (course.section) {
        const secSpan = doc.createElement('span');
        secSpan.className = 'just-ux-lastreg-sec';
        secSpan.textContent = `${L.sectionPrefix} ${course.section}`;
        idChips.appendChild(secSpan);
      }

      const rightChips = doc.createElement('div');
      rightChips.className = 'just-ux-lastreg-chips';
      const credSpan = doc.createElement('span');
      credSpan.className = 'just-ux-lastreg-credits';
      credSpan.textContent = L.creditsUnit(course.creditsStr);
      rightChips.appendChild(credSpan);
      if (course.delivery) {
        const delSpan = doc.createElement('span');
        delSpan.className = `just-ux-lastreg-delivery is-${course.deliveryTier}`;
        delSpan.textContent = course.delivery;
        rightChips.appendChild(delSpan);
      }

      cardTop.appendChild(idChips);
      cardTop.appendChild(rightChips);
      card.appendChild(cardTop);

      // Course Name
      const titleEl = doc.createElement('h3');
      titleEl.className = 'just-ux-lastreg-card-title';
      titleEl.textContent = course.name;
      card.appendChild(titleEl);

      // Meta details
      const metaBox = doc.createElement('div');
      metaBox.className = 'just-ux-lastreg-meta';

      const schedRow = doc.createElement('div');
      schedRow.className = 'just-ux-lastreg-meta-row';
      const schedLabel = doc.createElement('span');
      schedLabel.className = 'just-ux-lastreg-meta-label';
      schedLabel.textContent = L.scheduleLabel;
      const schedVal = doc.createElement('div');
      schedVal.className = 'just-ux-lastreg-meta-val';
      if (course.scheduleLines.length > 0) {
        for (const line of course.scheduleLines) {
          const lineEl = doc.createElement('div');
          lineEl.className = 'just-ux-lastreg-sched-line';
          lineEl.textContent = line;
          schedVal.appendChild(lineEl);
        }
      } else {
        schedVal.textContent = L.noSchedule;
      }
      schedRow.appendChild(schedLabel);
      schedRow.appendChild(schedVal);
      metaBox.appendChild(schedRow);

      if (course.instructor || course.office) {
        const instRow = doc.createElement('div');
        instRow.className = 'just-ux-lastreg-meta-row';
        const instLabel = doc.createElement('span');
        instLabel.className = 'just-ux-lastreg-meta-label';
        instLabel.textContent = L.instructorLabel;
        const instVal = doc.createElement('div');
        instVal.className = 'just-ux-lastreg-meta-val is-inline';
        instVal.textContent = course.instructor || '—';
        if (course.office) {
          const offPill = doc.createElement('span');
          offPill.className = 'just-ux-lastreg-office';
          offPill.textContent = `${L.officePrefix}: ${course.office}`;
          instVal.appendChild(offPill);
        }
        instRow.appendChild(instLabel);
        instRow.appendChild(instVal);
        metaBox.appendChild(instRow);
      }

      if (course.notes) {
        const noteRow = doc.createElement('div');
        noteRow.className = 'just-ux-lastreg-meta-row';
        const noteLabel = doc.createElement('span');
        noteLabel.className = 'just-ux-lastreg-meta-label';
        noteLabel.textContent = L.notesLabel;
        const noteVal = doc.createElement('div');
        noteVal.className = 'just-ux-lastreg-meta-val';
        noteVal.textContent = course.notes;
        noteRow.appendChild(noteLabel);
        noteRow.appendChild(noteVal);
        metaBox.appendChild(noteRow);
      }
      card.appendChild(metaBox);

      // Footer Status & Safe Action Delegation Buttons
      const footer = doc.createElement('div');
      footer.className = 'just-ux-lastreg-card-footer';

      const statusGroup = doc.createElement('div');
      statusGroup.className = 'just-ux-lastreg-chips';
      if (course.status) {
        const stPill = doc.createElement('span');
        stPill.className = 'just-ux-lastreg-status';
        stPill.textContent = course.status;
        statusGroup.appendChild(stPill);
      }
      if (course.fees) {
        const feePill = doc.createElement('span');
        feePill.className = 'just-ux-lastreg-fee';
        feePill.textContent = course.fees;
        statusGroup.appendChild(feePill);
      }

      const btnGroup = doc.createElement('div');
      btnGroup.className = 'just-ux-lastreg-actions';

      if (course.attendanceLink) {
        const attBtn = doc.createElement('button');
        attBtn.type = 'button';
        attBtn.className = 'just-ux-lastreg-action-btn';
        attBtn.appendChild(createSvgIcon(ICON_PATHS.schedule, 'just-ux-action-icon'));
        attBtn.appendChild(doc.createTextNode(L.absencesBtn));
        attBtn.addEventListener('click', () => {
          course.attendanceLink.click();
        });
        btnGroup.appendChild(attBtn);
      }

      if (course.officeHoursBtn) {
        const ohBtn = doc.createElement('button');
        ohBtn.type = 'button';
        ohBtn.className = 'just-ux-lastreg-action-btn is-office-hours';
        ohBtn.appendChild(createSvgIcon(ICON_PATHS.clock, 'just-ux-action-icon'));
        ohBtn.appendChild(doc.createTextNode(L.officeHoursBtn));
        ohBtn.addEventListener('click', () => {
          course.officeHoursBtn.click();
        });
        btnGroup.appendChild(ohBtn);
      }

      footer.appendChild(statusGroup);
      footer.appendChild(btnGroup);
      card.appendChild(footer);
      grid.appendChild(card);
    }

    app.appendChild(grid);

    let isTableMode = false;
    const syncViewMode = () => {
      rawContainer.classList.toggle('just-ux-lastreg-raw-hidden', !isTableMode);
      if (rawRow) rawRow.classList.toggle('just-ux-lastreg-row-hidden', !isTableMode);
      grid.style.display = isTableMode ? 'none' : 'grid';
      viewToggleBtn.textContent = isTableMode ? L.showGrid : L.showTable;
      viewToggleBtn.classList.toggle('is-active', isTableMode);
    };

    viewToggleBtn.addEventListener('click', () => {
      isTableMode = !isTableMode;
      syncViewMode();
    });

    syncViewMode();
    if (layoutTable && layoutTable.parentElement === fieldset) {
      fieldset.insertBefore(app, layoutTable);
    } else {
      fieldset.insertBefore(app, coursesGV.closest('div') || coursesGV);
    }
  }

  function enhancePopupPage(doc, info) {
    if (info.pageType !== 'popup' || !doc.body) return;
    doc.body.classList.add('just-ux-popup-page');
  }

  function enhanceOnlineExamSchedule(doc, info) {
    const pathname = (doc.location && doc.location.pathname ? doc.location.pathname : '').toLowerCase();
    const pnl = doc.getElementById('ctl00_contentPH_pnlSchedule');
    if (!pathname.includes('onlineexamschedule') || !pnl) return;

    pnl.classList.add('just-ux-exam-schedule');
    if (pnl.querySelector('.just-ux-exam-cards')) return;

    const preferredDir = info.language === 'en' ? 'ltr' : 'rtl';
    const examTable =
      pnl.querySelector(`table[border="1"][dir="${preferredDir}"]`) ||
      pnl.querySelector('table[border="1"]');
    if (!examTable) return;

    const dataRows = Array.from(examTable.querySelectorAll('tr')).filter(
      (tr) => tr.querySelectorAll('td').length >= 8
    );
    if (dataRows.length === 0) return;

    const labels =
      info.language === 'en'
        ? {
            heading: 'Scheduled Online Exams',
            sub: 'Summary of your upcoming computer-based exams',
            date: 'Date',
            time: 'Time',
            lab: 'Lab',
            location: 'Location',
            pc: 'PC #',
            semester: 'Semester'
          }
        : {
            heading: 'ملخص الامتحانات الإلكترونية المجدولة',
            sub: 'نظرة سريعة على المواعيد والمختبرات وأرقام الأجهزة من الجدول أدناه',
            date: 'التاريخ',
            time: 'الوقت',
            lab: 'المختبر',
            location: 'موقع المختبر',
            pc: 'رقم الجهاز',
            semester: 'الفصل الدراسي'
          };

    const section = doc.createElement('section');
    section.className = 'just-ux-exam-cards';
    section.setAttribute(INJECTED_ATTR, 'true');

    const header = doc.createElement('div');
    header.className = 'just-ux-exam-cards-header';
    const h3 = doc.createElement('h3');
    h3.className = 'just-ux-exam-cards-title';
    h3.textContent = labels.heading;
    const p = doc.createElement('p');
    p.className = 'just-ux-exam-cards-sub';
    p.textContent = labels.sub;
    header.appendChild(h3);
    header.appendChild(p);
    section.appendChild(header);

    const grid = doc.createElement('div');
    grid.className = 'just-ux-exam-grid';

    for (const row of dataRows) {
      const cells = Array.from(row.querySelectorAll('td')).map((td) => td.textContent.trim());
      const [semester, courseName, courseCode, examType, date, time, lab, location, pcNo, status] = cells;

      const card = doc.createElement('article');
      card.className = 'just-ux-exam-card';

      const top = doc.createElement('div');
      top.className = 'just-ux-exam-card-top';

      const courseWrap = doc.createElement('div');
      const codeEl = doc.createElement('span');
      codeEl.className = 'just-ux-exam-code';
      codeEl.textContent = courseCode || '';
      const nameEl = doc.createElement('div');
      nameEl.className = 'just-ux-exam-name';
      nameEl.textContent = courseName || '';
      courseWrap.appendChild(codeEl);
      courseWrap.appendChild(nameEl);

      const badges = doc.createElement('div');
      badges.className = 'just-ux-exam-badges';
      if (examType) {
        const typeBadge = doc.createElement('span');
        typeBadge.className = 'just-ux-exam-type-badge';
        typeBadge.textContent = examType;
        badges.appendChild(typeBadge);
      }
      if (status) {
        const statusBadge = doc.createElement('span');
        const isActive = /^(فعال|active)$/i.test(status);
        statusBadge.className = `just-ux-exam-status-badge ${isActive ? 'is-active' : 'is-neutral'}`;
        statusBadge.textContent = status;
        badges.appendChild(statusBadge);
      }

      top.appendChild(courseWrap);
      top.appendChild(badges);
      card.appendChild(top);

      const metaGrid = doc.createElement('div');
      metaGrid.className = 'just-ux-exam-meta-grid';

      const metaItems = [
        [labels.date, date, true],
        [labels.time, time, true],
        [labels.lab, lab, true],
        [labels.pc, pcNo, true],
        [labels.location, location, false],
        [labels.semester, semester, false]
      ];

      for (const [k, v, ltrValue] of metaItems) {
        if (!v) continue;
        const item = doc.createElement('div');
        item.className = 'just-ux-exam-meta-item';
        const keyEl = doc.createElement('span');
        keyEl.className = 'just-ux-exam-meta-key';
        keyEl.textContent = k;
        const valEl = doc.createElement('span');
        valEl.className = 'just-ux-exam-meta-val';
        if (ltrValue) valEl.setAttribute('dir', 'ltr');
        valEl.textContent = v;
        item.appendChild(keyEl);
        item.appendChild(valEl);
        metaGrid.appendChild(item);
      }

      card.appendChild(metaGrid);
      grid.appendChild(card);
    }

    section.appendChild(grid);
    pnl.insertBefore(section, pnl.firstChild);
  }

  /**
   * Parses messy hall/lab walls of text like:
   * "ONLINE LAB N2L-1 (السعة: 64) (الموقع: Online Labs (المباني الطبية)) NG76 (السعة: 420) (الموقع: ...)"
   */
  function parseExamHalls(rawText) {
    const txt = cleanCellText(rawText);
    if (!txt) return [];

    const capRe = /\(\s*(?:السعة|capacity)\s*:\s*([^)]+)\)/gi;
    const halls = [];
    let cursor = 0;
    let match;

    while ((match = capRe.exec(txt)) !== null) {
      const hallName = cleanCellText(txt.slice(cursor, match.index));
      const capacity = cleanCellText(match[1]);
      let afterCapIdx = capRe.lastIndex;
      let location = '';

      while (afterCapIdx < txt.length && /\s/.test(txt[afterCapIdx])) {
        afterCapIdx += 1;
      }

      if (txt[afterCapIdx] === '(') {
        let depth = 0;
        let endParenIdx = -1;
        for (let i = afterCapIdx; i < txt.length; i += 1) {
          if (txt[i] === '(') depth += 1;
          else if (txt[i] === ')') {
            depth -= 1;
            if (depth === 0) {
              endParenIdx = i;
              break;
            }
          }
        }
        if (endParenIdx !== -1) {
          const innerLoc = txt.slice(afterCapIdx + 1, endParenIdx).trim();
          location = cleanCellText(innerLoc.replace(/^(?:الموقع|location)\s*:\s*/i, ''));
          cursor = endParenIdx + 1;
          capRe.lastIndex = cursor;
        } else {
          cursor = afterCapIdx;
        }
      } else {
        cursor = afterCapIdx;
      }

      if (hallName || location || capacity) {
        halls.push({ name: hallName, capacity, location });
      }
    }

    if (halls.length === 0) {
      return [{ name: txt, capacity: '', location: '' }];
    }
    const trailing = cleanCellText(txt.slice(cursor));
    if (trailing) {
      halls.push({ name: trailing, capacity: '', location: '' });
    }
    return halls;
  }

  /**
   * Formats JUST exam times like "1100 - 1000" or "10:00-11:00" into chronological "10:00 – 11:00".
   */
  function formatExamTimeRange(rawTime) {
    const txt = cleanCellText(rawTime);
    if (!txt) return '';

    const parseTokenToMins = (tok) => {
      const cleanTok = tok.trim();
      const colon = cleanTok.match(/^(\d{1,2}):(\d{2})(?:\s*(am|pm|ص|م))?$/i);
      if (colon) {
        let hh = Number.parseInt(colon[1], 10);
        const mm = Number.parseInt(colon[2], 10);
        const mer = (colon[3] || '').toLowerCase();
        if (mer === 'pm' || mer === 'م') {
          if (hh < 12) hh += 12;
        } else if (mer === 'am' || mer === 'ص') {
          if (hh === 12) hh = 0;
        }
        return hh <= 23 && mm <= 59 ? hh * 60 + mm : null;
      }
      const compact = cleanTok.match(/^(\d{3,4})$/);
      if (compact) {
        const padded = compact[1].padStart(4, '0');
        const hh = Number.parseInt(padded.slice(0, 2), 10);
        const mm = Number.parseInt(padded.slice(2, 4), 10);
        return hh <= 23 && mm <= 59 ? hh * 60 + mm : null;
      }
      return null;
    };

    const parts = txt
      .replace(/\*\*/g, '-')
      .replace(/[–—]/g, '-')
      .split('-')
      .map((p) => p.trim())
      .filter(Boolean);

    if (parts.length === 2) {
      const t1 = parseTokenToMins(parts[0]);
      const t2 = parseTokenToMins(parts[1]);
      if (t1 !== null && t2 !== null) {
        const start = Math.min(t1, t2);
        const end = Math.max(t1, t2);
        return format12hRangeHelper(start, end, ' – ');
      }
    }
    return txt;
  }

  /**
   * Parses exam row fields cleanly from Schedules/RealFinalExams.aspx (#ctl00_contentPH_gvExamSchedules).
   */
  function parseFinalExamScheduleRow(cells, nowMs = Date.now()) {
    const [lineNo, courseCode, rawCourseName, examType, rawDate, rawTime, rawHalls] = cells.map(cleanCellText);

    let courseName = rawCourseName;
    let deliveryMode = 'other';
    let deliveryLabel = '';
    const modeMatch = rawCourseName.match(/\(([^)]*(?:محوسب|ورقي|computer|online|paper)[^)]*)\)\s*$/i);
    if (modeMatch) {
      const inner = cleanCellText(modeMatch[1]);
      courseName = cleanCellText(rawCourseName.slice(0, modeMatch.index));
      const low = inner.toLowerCase();
      if (low.includes('محوسب') || low.includes('computer') || low.includes('online')) {
        deliveryMode = 'cbt';
        deliveryLabel = inner;
      } else if (low.includes('ورقي') || low.includes('paper')) {
        deliveryMode = 'paper';
        deliveryLabel = inner;
      }
    }

    let dateMs = null;
    let dateIsoDay = null;
    let dayIndex = null;
    let diffDays = null;
    const dmyMatch = rawDate.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
    if (dmyMatch) {
      const dd = Number.parseInt(dmyMatch[1], 10);
      const mm = Number.parseInt(dmyMatch[2], 10);
      const yyyy = Number.parseInt(dmyMatch[3], 10);
      const d = new Date(yyyy, mm - 1, dd, 0, 0, 0, 0);
      if (Number.isFinite(d.getTime())) {
        dateMs = d.getTime();
        dayIndex = d.getDay();
        dateIsoDay = `${String(dd).padStart(2, '0')}/${String(mm).padStart(2, '0')}/${yyyy}`;
        const nowD = new Date(nowMs);
        const todayMidnight = new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate(), 0, 0, 0, 0).getTime();
        diffDays = Math.round((dateMs - todayMidnight) / (24 * 60 * 60 * 1000));
      }
    }

    let statusTier = 'unknown';
    if (diffDays !== null) {
      if (diffDays === 0) statusTier = 'today';
      else if (diffDays === 1) statusTier = 'tomorrow';
      else if (diffDays > 1) statusTier = 'upcoming';
      else statusTier = 'past';
    }

    return {
      lineNo,
      courseCode,
      courseName: courseName || rawCourseName,
      rawCourseName,
      examType,
      deliveryMode,
      deliveryLabel,
      rawDate,
      dateIsoDay: dateIsoDay || rawDate,
      dayIndex,
      dateMs,
      diffDays,
      statusTier,
      timeFormatted: formatExamTimeRange(rawTime),
      halls: parseExamHalls(rawHalls)
    };
  }

  /**
   * Enhances Schedules/RealFinalExams.aspx once user selects an exam type dropdown option (#ctl00_contentPH_gvExamSchedules).
   */
  function enhanceRealFinalExams(doc, info) {
    const pathname = (doc.location && doc.location.pathname ? doc.location.pathname : '').toLowerCase();
    if (!pathname.includes('realfinalexams') || !info.mainContent) return;

    info.mainContent.classList.add('just-ux-finalexam');

    const gv = doc.getElementById('ctl00_contentPH_gvExamSchedules');
    if (!gv) return;

    const fieldset = gv.closest('fieldset') || info.mainContent.querySelector('fieldset') || info.mainContent;
    if (fieldset.querySelector('#just-ux-finalexam-app')) return;

    const dataRows = Array.from(gv.querySelectorAll('tr')).filter((tr) => {
      const tds = Array.from(tr.querySelectorAll('td'));
      return tds.length >= 6 && !tds[0].getAttribute('colspan');
    });
    if (dataRows.length === 0) return;

    const isEn = info.language === 'en';
    const DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    const L = isEn
      ? {
          totalExams: (n) => `${n} Exams`,
          cbtCount: (n) => `${n} Computerized`,
          paperCount: (n) => `${n} Paper`,
          upcomingCount: (n) => `${n} Upcoming`,
          searchPh: 'Search by course, hall, or location...',
          filterAll: 'All',
          filterUpcoming: 'Upcoming',
          filterCbt: 'Computerized',
          filterPaper: 'Paper',
          showTable: 'Table View',
          showCards: 'Cards View',
          hallsTitle: 'Halls & Labs',
          capacityLabel: (c) => `Capacity: ${c}`,
          today: 'Today',
          tomorrow: 'Tomorrow',
          inDays: (d) => `in ${d} days`,
          past: 'Completed',
          nextExamBadge: 'Next Exam',
          emptyFilter: 'No exams match the selected filter.'
        }
      : {
          totalExams: (n) => `${n} امتحانات`,
          cbtCount: (n) => `${n} محوسب`,
          paperCount: (n) => `${n} ورقي`,
          upcomingCount: (n) => `${n} قادمة`,
          searchPh: 'ابحث باسم المساق، الرمز، القاعة، أو الموقع...',
          filterAll: 'الكل',
          filterUpcoming: 'القادمة',
          filterCbt: 'محوسب',
          filterPaper: 'ورقي',
          showTable: 'عرض الجدول',
          showCards: 'عرض البطاقات',
          hallsTitle: 'القاعات والمختبرات',
          capacityLabel: (c) => `السعة: ${c}`,
          today: 'اليوم',
          tomorrow: 'غداً',
          inDays: (d) => `بعد ${d} أيام`,
          past: 'انتهى',
          nextExamBadge: 'الامتحان القادم',
          emptyFilter: 'لا توجد امتحانات مطابقة للبحث أو التصفية.'
        };

    const parsed = dataRows.map((tr) =>
      parseFinalExamScheduleRow(Array.from(tr.querySelectorAll('td')).map((td) => td.textContent))
    );

    // Sort chronologically when dates parse cleanly
    parsed.sort((a, b) => (a.dateMs ?? Infinity) - (b.dateMs ?? Infinity));

    const firstUpcomingIdx = parsed.findIndex((p) => p.diffDays !== null && p.diffDays >= 0);
    const upcomingTotal = parsed.filter((p) => p.diffDays !== null && p.diffDays >= 0).length;
    const cbtTotal = parsed.filter((p) => p.deliveryMode === 'cbt').length;
    const paperTotal = parsed.filter((p) => p.deliveryMode === 'paper').length;
    const examTypeLabel = parsed[0] && parsed[0].examType ? parsed[0].examType : '';

    const rawContainer = gv.closest('.just-ux-table-scroll') || gv;

    const app = doc.createElement('section');
    app.id = 'just-ux-finalexam-app';
    app.className = 'just-ux-finalexam-app';
    app.setAttribute(INJECTED_ATTR, 'true');

    // Summary & View-Mode Bar
    const bar = doc.createElement('div');
    bar.className = 'just-ux-finalexam-bar';

    const stats = doc.createElement('div');
    stats.className = 'just-ux-finalexam-stats';

    const addStat = (text, cls = '') => {
      const s = doc.createElement('span');
      s.className = `just-ux-lastreg-stat-pill${cls ? ` ${cls}` : ''}`;
      s.textContent = text;
      stats.appendChild(s);
    };

    if (examTypeLabel) addStat(examTypeLabel, 'is-accent');
    addStat(L.totalExams(parsed.length));
    if (upcomingTotal > 0) addStat(L.upcomingCount(upcomingTotal), 'is-ok');
    if (cbtTotal > 0) addStat(L.cbtCount(cbtTotal));
    if (paperTotal > 0) addStat(L.paperCount(paperTotal));

    const viewBtn = doc.createElement('button');
    viewBtn.type = 'button';
    viewBtn.className = 'just-ux-lastreg-toggle-btn';
    viewBtn.textContent = L.showTable;

    bar.appendChild(stats);
    bar.appendChild(viewBtn);
    app.appendChild(bar);

    // Filter & Search Row
    const controls = doc.createElement('div');
    controls.className = 'just-ux-plan-top just-ux-finalexam-controls';

    const searchWrap = doc.createElement('div');
    searchWrap.className = 'just-ux-plan-search-wrap';
    searchWrap.appendChild(createSvgIcon(ICON_PATHS.search, 'just-ux-plan-search-icon'));
    const searchInput = doc.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'just-ux-plan-search';
    searchInput.placeholder = L.searchPh;
    searchInput.setAttribute('aria-label', L.searchPh);
    searchWrap.appendChild(searchInput);

    const pillsWrap = doc.createElement('div');
    pillsWrap.className = 'just-ux-plan-pills';
    const filterDefs = [{ id: 'all', label: L.filterAll }];
    if (upcomingTotal > 0 && upcomingTotal < parsed.length) {
      filterDefs.push({ id: 'upcoming', label: L.filterUpcoming });
    }
    if (cbtTotal > 0) filterDefs.push({ id: 'cbt', label: L.filterCbt });
    if (paperTotal > 0) filterDefs.push({ id: 'paper', label: L.filterPaper });

    let activeFilter = 'all';
    const pillButtons = [];
    for (const fd of filterDefs) {
      const b = doc.createElement('button');
      b.type = 'button';
      b.className = `just-ux-plan-pill${fd.id === 'all' ? ' is-active' : ''}`;
      b.textContent = fd.label;
      b.addEventListener('click', () => {
        activeFilter = fd.id;
        for (const pb of pillButtons) pb.classList.toggle('is-active', pb === b);
        applyCardFilter();
      });
      pillButtons.push(b);
      pillsWrap.appendChild(b);
    }

    controls.appendChild(searchWrap);
    if (filterDefs.length > 1) controls.appendChild(pillsWrap);
    app.appendChild(controls);

    // Cards Grid
    const grid = doc.createElement('div');
    grid.className = 'just-ux-finalexam-grid';

    const cardEntries = [];
    parsed.forEach((ex, idx) => {
      const isNextUpcoming = idx === firstUpcomingIdx;
      const card = doc.createElement('article');
      card.className = `just-ux-finalexam-card is-${ex.statusTier}${isNextUpcoming ? ' is-next-exam' : ''}`;

      const cardTop = doc.createElement('div');
      cardTop.className = 'just-ux-finalexam-card-top';

      const idChips = doc.createElement('div');
      idChips.className = 'just-ux-lastreg-chips';
      if (ex.courseCode) {
        const codeSpan = doc.createElement('span');
        codeSpan.className = 'just-ux-lastreg-code';
        codeSpan.textContent = ex.courseCode;
        idChips.appendChild(codeSpan);
      }
      if (ex.lineNo) {
        const lineSpan = doc.createElement('span');
        lineSpan.className = 'just-ux-lastreg-line';
        lineSpan.textContent = ex.lineNo;
        idChips.appendChild(lineSpan);
      }
      if (ex.deliveryLabel) {
        const modePill = doc.createElement('span');
        modePill.className = `just-ux-finalexam-mode is-${ex.deliveryMode}`;
        modePill.textContent = ex.deliveryLabel;
        idChips.appendChild(modePill);
      }

      const statusWrap = doc.createElement('div');
      statusWrap.className = 'just-ux-lastreg-chips';
      if (isNextUpcoming) {
        const nextBadge = doc.createElement('span');
        nextBadge.className = 'just-ux-finalexam-next-badge';
        nextBadge.textContent = L.nextExamBadge;
        statusWrap.appendChild(nextBadge);
      }
      if (ex.statusTier !== 'unknown') {
        const relBadge = doc.createElement('span');
        relBadge.className = `just-ux-finalexam-status is-${ex.statusTier}`;
        relBadge.textContent =
          ex.statusTier === 'today'
            ? L.today
            : ex.statusTier === 'tomorrow'
              ? L.tomorrow
              : ex.statusTier === 'upcoming'
                ? L.inDays(ex.diffDays)
                : L.past;
        statusWrap.appendChild(relBadge);
      }

      cardTop.appendChild(idChips);
      cardTop.appendChild(statusWrap);
      card.appendChild(cardTop);

      const titleEl = doc.createElement('h3');
      titleEl.className = 'just-ux-finalexam-title';
      titleEl.textContent = ex.courseName;
      card.appendChild(titleEl);

      // Clean Date & Chronological LTR Time Strip
      const slotStrip = doc.createElement('div');
      slotStrip.className = 'just-ux-finalexam-slot';

      const dateBox = doc.createElement('div');
      dateBox.className = 'just-ux-finalexam-slot-item';
      dateBox.appendChild(createSvgIcon(ICON_PATHS.schedule, 'just-ux-finalexam-slot-icon'));
      const dayLabel =
        ex.dayIndex !== null
          ? `${(isEn ? DAYS_EN : DAYS_AR)[ex.dayIndex]} • ${ex.dateIsoDay}`
          : ex.rawDate;
      const dateTxt = doc.createElement('span');
      dateTxt.textContent = dayLabel;
      dateBox.appendChild(dateTxt);

      const timeBox = doc.createElement('div');
      timeBox.className = 'just-ux-finalexam-slot-item is-time';
      timeBox.appendChild(createSvgIcon(ICON_PATHS.clock, 'just-ux-finalexam-slot-icon'));
      const timeTxt = doc.createElement('span');
      timeTxt.setAttribute('dir', 'ltr');
      timeTxt.textContent = ex.timeFormatted;
      timeBox.appendChild(timeTxt);

      slotStrip.appendChild(dateBox);
      slotStrip.appendChild(timeBox);
      card.appendChild(slotStrip);

      // Untangled Halls & Labs List
      if (ex.halls.length > 0) {
        const hallsWrap = doc.createElement('div');
        hallsWrap.className = 'just-ux-finalexam-halls';

        const hallsHead = doc.createElement('div');
        hallsHead.className = 'just-ux-finalexam-halls-title';
        hallsHead.textContent = L.hallsTitle;
        hallsWrap.appendChild(hallsHead);

        const hallsList = doc.createElement('div');
        hallsList.className = 'just-ux-finalexam-halls-list';

        for (const h of ex.halls) {
          const chip = doc.createElement('div');
          chip.className = 'just-ux-finalexam-hall-chip';

          const hTop = doc.createElement('div');
          hTop.className = 'just-ux-finalexam-hall-top';
          const hName = doc.createElement('strong');
          hName.className = 'just-ux-finalexam-hall-name';
          hName.setAttribute('dir', 'ltr');
          hName.textContent = h.name;
          hTop.appendChild(hName);

          if (h.capacity) {
            const hCap = doc.createElement('span');
            hCap.className = 'just-ux-finalexam-hall-cap';
            hCap.textContent = L.capacityLabel(h.capacity);
            hTop.appendChild(hCap);
          }

          chip.appendChild(hTop);
          if (h.location) {
            const hLoc = doc.createElement('div');
            hLoc.className = 'just-ux-finalexam-hall-loc';
            hLoc.textContent = h.location;
            chip.appendChild(hLoc);
          }
          hallsList.appendChild(chip);
        }

        hallsWrap.appendChild(hallsList);
        card.appendChild(hallsWrap);
      }

      const hay = normalizeSearchText(
        [ex.lineNo, ex.courseCode, ex.rawCourseName, ex.rawDate, ex.timeFormatted, ...ex.halls.map((h) => `${h.name} ${h.location}`)].join(' ')
      );
      cardEntries.push({ card, ex, hay });
      grid.appendChild(card);
    });

    const emptyNotice = doc.createElement('div');
    emptyNotice.className = 'just-ux-plan-empty';
    emptyNotice.textContent = L.emptyFilter;
    emptyNotice.style.display = 'none';

    app.appendChild(grid);
    app.appendChild(emptyNotice);

    const applyCardFilter = () => {
      const q = normalizeSearchText(searchInput.value);
      let shown = 0;
      for (const entry of cardEntries) {
        const matchesFilter =
          activeFilter === 'all' ||
          (activeFilter === 'upcoming' && entry.ex.diffDays !== null && entry.ex.diffDays >= 0) ||
          (activeFilter === 'cbt' && entry.ex.deliveryMode === 'cbt') ||
          (activeFilter === 'paper' && entry.ex.deliveryMode === 'paper');
        const matchesSearch = !q || entry.hay.includes(q);
        const visible = matchesFilter && matchesSearch;
        entry.card.style.display = visible ? 'flex' : 'none';
        if (visible) shown += 1;
      }
      emptyNotice.style.display = shown === 0 ? 'block' : 'none';
    };

    searchInput.addEventListener('input', applyCardFilter);

    let isTableMode = false;
    const syncViewMode = () => {
      gv.classList.toggle('just-ux-finalexam-raw-hidden', !isTableMode);
      if (rawContainer !== gv) {
        rawContainer.classList.toggle('just-ux-finalexam-raw-hidden', !isTableMode);
      }
      controls.style.display = isTableMode ? 'none' : 'flex';
      grid.style.display = isTableMode ? 'none' : 'grid';
      if (isTableMode) emptyNotice.style.display = 'none';
      else applyCardFilter();
      viewBtn.textContent = isTableMode ? L.showCards : L.showTable;
      viewBtn.classList.toggle('is-active', isTableMode);
    };

    viewBtn.addEventListener('click', () => {
      isTableMode = !isTableMode;
      syncViewMode();
    });

    syncViewMode();
    rawContainer.parentNode.insertBefore(app, rawContainer);
  }

  /**
   * Adds live Search & Category/Status Filtering to Remaining Courses & Study Plan pages:
   * - Reg/TracePlan.aspx (#ctl00_contentPH_gvRequiredCoursesToCompletePlan)
   * - Reg/StudentCard.aspx (table[id$="gvOriginalPlanCourses"])
   * - Reg/AcademicPlan.aspx (#ctl00_contentPH_schedualGV / #coursesTbl)
   */
  function enhancePlanProgressPages(doc, info) {
    if (info.pageType !== 'subpage' || !info.mainContent) return;
    if (info.mainContent.querySelector('.just-ux-plan-bar')) return;

    const pathname = (doc.location && doc.location.pathname ? doc.location.pathname : '').toLowerCase();
    const L = getUxStrings(info);

    const buildPlanToolbar = (filters, onChange, options = {}) => {
      const showSummary = options.showSummary !== false;
      const bar = doc.createElement('section');
      bar.className = 'just-ux-plan-bar';
      bar.setAttribute(INJECTED_ATTR, 'true');

      const topRow = doc.createElement('div');
      topRow.className = 'just-ux-plan-top';

      const searchWrap = doc.createElement('div');
      searchWrap.className = 'just-ux-plan-search-wrap';
      searchWrap.appendChild(createSvgIcon(ICON_PATHS.search, 'just-ux-plan-search-icon'));

      const searchIn = doc.createElement('input');
      searchIn.type = 'search';
      searchIn.className = 'just-ux-plan-search';
      searchIn.placeholder = L.planSearchPh;
      searchIn.setAttribute('aria-label', L.planSearchPh);
      searchWrap.appendChild(searchIn);

      topRow.appendChild(searchWrap);

      const summaryBadge = doc.createElement('span');
      summaryBadge.className = 'just-ux-plan-summary';
      if (showSummary) {
        topRow.appendChild(summaryBadge);
      }
      bar.appendChild(topRow);

      let activeFilter = 'all';
      const pillsWrap = doc.createElement('div');
      pillsWrap.className = 'just-ux-plan-pills';
      const pillButtons = [];

      for (const f of filters) {
        const btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = `just-ux-plan-pill${f.id === activeFilter ? ' is-active' : ''}`;
        btn.textContent = f.label;
        btn.addEventListener('click', () => {
          activeFilter = f.id;
          for (const b of pillButtons) b.classList.toggle('is-active', b === btn);
          onChange(searchIn.value, activeFilter, summaryBadge);
        });
        pillButtons.push(btn);
        pillsWrap.appendChild(btn);
      }
      if (filters.length > 0) {
        bar.appendChild(pillsWrap);
      }

      searchIn.addEventListener('input', () => {
        onChange(searchIn.value, activeFilter, summaryBadge);
      });

      const emptyMsg = doc.createElement('div');
      emptyMsg.className = 'just-ux-plan-empty';
      emptyMsg.textContent = L.planEmpty;
      emptyMsg.style.display = 'none';
      bar.appendChild(emptyMsg);

      return { bar, summaryBadge, emptyMsg };
    };

    // 1. TracePlan.aspx (#ctl00_contentPH_gvRequiredCoursesToCompletePlan)
    const traceTable = doc.getElementById('ctl00_contentPH_gvRequiredCoursesToCompletePlan');
    if (pathname.includes('traceplan') && traceTable) {
      const rows = Array.from(traceTable.querySelectorAll('tr')).filter(
        (tr) => tr.querySelectorAll('td').length >= 6
      );
      if (rows.length === 0) return;

      const rowMeta = rows.map((tr) => {
        const tds = Array.from(tr.querySelectorAll('td'));
        const reqType = cleanCellText(tds[1]?.textContent);
        const cr = Number.parseFloat(cleanCellText(tds[5]?.textContent));
        return {
          tr,
          reqType,
          credits: Number.isFinite(cr) ? cr : 0,
          hay: normalizeSearchText(tr.textContent)
        };
      });

      const categories = Array.from(new Set(rowMeta.map((m) => m.reqType).filter(Boolean)));
      const filters = [
        { id: 'all', label: L.planAll },
        ...categories.map((cat) => ({ id: cat, label: cat }))
      ];

      let emptyNode = null;
      const applyFilter = (query, catId, summaryEl) => {
        const q = normalizeSearchText(query);
        let count = 0;
        let creditsSum = 0;
        for (const m of rowMeta) {
          const matchCat = catId === 'all' || m.reqType === catId;
          const matchQ = !q || m.hay.includes(q);
          const visible = matchCat && matchQ;
          m.tr.classList.toggle('just-ux-plan-hidden', !visible);
          if (visible) {
            count += 1;
            creditsSum += m.credits;
          }
        }
        summaryEl.textContent = L.planSummary(count, Math.round(creditsSum * 100) / 100);
        if (emptyNode) emptyNode.style.display = count === 0 ? 'block' : 'none';
      };

      const ui = buildPlanToolbar(filters, applyFilter, { showSummary: true });
      emptyNode = ui.emptyMsg;
      applyFilter('', 'all', ui.summaryBadge);

      const anchor = traceTable.closest('.just-ux-table-scroll') || traceTable;
      anchor.parentNode.insertBefore(ui.bar, anchor);
      return;
    }

    // 2. StudentCard.aspx (table[id$="gvOriginalPlanCourses"])
    const cardTables = Array.from(
      info.mainContent.querySelectorAll('table[id$="gvOriginalPlanCourses"]')
    );
    if (pathname.includes('studentcard') && cardTables.length > 0) {
      const detectRowStatus = (tr) => {
        const tds = Array.from(tr.querySelectorAll('td'));
        const styleBlob = [tr, ...tds]
          .map((el) => `${el.getAttribute('style') || ''} ${el.getAttribute('bgcolor') || ''}`)
          .join(' ')
          .toLowerCase();

        if (styleBlob.includes('red') || styleBlob.includes('#ff0000') || styleBlob.includes('255, 0, 0')) {
          return 'failed';
        }
        if (
          styleBlob.includes('skyblue') ||
          styleBlob.includes('lightblue') ||
          styleBlob.includes('87cefa') ||
          styleBlob.includes('135, 206, 250')
        ) {
          return 'registered';
        }
        const equivText = cleanCellText(tds[1]?.textContent);
        const gradeText = cleanCellText(tds[3]?.textContent);
        if ((equivText && equivText !== '-') || (gradeText && gradeText !== '-')) {
          return 'completed';
        }
        return 'remaining';
      };

      const rowMeta = [];
      for (const tbl of cardTables) {
        const dataRows = Array.from(tbl.querySelectorAll('tr')).filter(
          (tr) => tr.querySelectorAll('td').length >= 4
        );
        for (const tr of dataRows) {
          const tds = Array.from(tr.querySelectorAll('td'));
          const cr = Number.parseFloat(cleanCellText(tds[2]?.textContent));
          rowMeta.push({
            tr,
            tbl,
            status: detectRowStatus(tr),
            credits: Number.isFinite(cr) && cr <= 12 ? cr : 0,
            hay: normalizeSearchText(tr.textContent)
          });
        }
      }
      if (rowMeta.length === 0) return;

      const filters = [
        { id: 'all', label: L.planAll },
        { id: 'remaining', label: L.planRemaining },
        { id: 'completed', label: L.planCompleted },
        { id: 'registered', label: L.planRegistered },
        { id: 'failed', label: L.planFailed }
      ];

      let emptyNode = null;
      const applyFilter = (query, statusId, summaryEl) => {
        const q = normalizeSearchText(query);
        const isFiltering = Boolean(q) || statusId !== 'all';
        let count = 0;
        let creditsSum = 0;
        const tableHasMatch = new Map();

        for (const m of rowMeta) {
          const matchStatus = statusId === 'all' || m.status === statusId;
          const matchQ = !q || m.hay.includes(q);
          const visible = matchStatus && matchQ;
          m.tr.classList.toggle('just-ux-plan-hidden', !visible);
          if (visible) {
            count += 1;
            creditsSum += m.credits;
            tableHasMatch.set(m.tbl, true);
          }
        }

        // Expand hidden accordion sections with matches while filtering, restore cleanly otherwise
        for (const tbl of cardTables) {
          const sectionDiv = tbl.closest('div[style]');
          if (sectionDiv) {
            if (typeof sectionDiv.dataset.justUxOrigDisplay === 'undefined') {
              sectionDiv.dataset.justUxOrigDisplay = sectionDiv.style.display || '';
            }
            if (isFiltering) {
              sectionDiv.style.display = tableHasMatch.get(tbl) ? 'block' : 'none';
            } else {
              sectionDiv.style.display = sectionDiv.dataset.justUxOrigDisplay;
            }
          }
        }

        summaryEl.textContent = L.planSummary(count, creditsSum);
        if (emptyNode) emptyNode.style.display = count === 0 ? 'block' : 'none';
      };

      const ui = buildPlanToolbar(filters, applyFilter, { showSummary: false });
      emptyNode = ui.emptyMsg;
      applyFilter('', 'all', ui.summaryBadge);

      const firstAnchor = cardTables[0].closest('.just-ux-table-scroll') || cardTables[0];
      const hostFieldset = firstAnchor.closest('fieldset') || firstAnchor.parentNode;
      if (hostFieldset) {
        hostFieldset.insertBefore(ui.bar, hostFieldset.querySelector('table, div'));
      }
      return;
    }

    // 3. AcademicPlan.aspx handled separately by enhanceAcademicPlan(doc, info)
  }

  /**
   * Parses #ctl00_contentPH_gvPlanDesc and 4-level nested #ctl00_contentPH_schedualGV on AcademicPlan.aspx.
   */
  function parseAcademicPlanTree(doc) {
    const gvPlanDesc = doc.getElementById('ctl00_contentPH_gvPlanDesc');
    const schedualGv = doc.getElementById('ctl00_contentPH_schedualGV');
    if (!schedualGv) return null;

    const summary = [];
    if (gvPlanDesc) {
      for (const tr of Array.from(gvPlanDesc.querySelectorAll('tr'))) {
        if (tr.querySelector('th')) continue;
        const tds = Array.from(tr.querySelectorAll('td'));
        if (tds.length < 2) continue;
        const label = cleanCellText(tds[0].textContent);
        const hoursNum = Number.parseFloat(cleanCellText(tds[1].textContent));
        if (label && Number.isFinite(hoursNum) && hoursNum > 0) {
          summary.push({ label, hours: hoursNum });
        }
      }
    }

    const extractLabelVal = (rawText) => {
      const txt = cleanCellText(rawText);
      const colonIdx = txt.indexOf(':');
      if (colonIdx === -1) return { label: '', value: txt };
      return {
        label: normalizeSearchText(txt.slice(0, colonIdx)),
        value: cleanCellText(txt.slice(colonIdx + 1))
      };
    };

    const classifyRelationTier = (relType) => {
      const norm = normalizeSearchText(relType);
      if (norm.includes('مكافئ') || norm.includes('مكافي') || norm.includes('equiv')) return 'equivalent';
      if (norm.includes('متزامن') && !norm.includes('سابق')) return 'coreq';
      if (norm.includes('سابق') || norm.includes('pre') || norm.includes('concur')) return 'prereq';
      return 'other';
    };

    const topRows = Array.from(schedualGv.querySelectorAll('tr')).filter((tr) => {
      if (tr.closest('table') !== schedualGv) return false;
      if (tr.querySelectorAll('th').length > 0 && !tr.querySelector('table#tableDDL, table[id*="tableDDL"]')) {
        return false;
      }
      return Boolean(tr.querySelector('table#coursesTbl, table[id*="coursesTbl"], table#tableDDL, table[id*="tableDDL"]'));
    });

    const categories = [];
    for (const topTr of topRows) {
      const ddlTable = topTr.querySelector('table#tableDDL, table[id*="tableDDL"]');
      let catName = '';
      let catHours = null;

      if (ddlTable) {
        const thEl = ddlTable.querySelector('th');
        catName = cleanCellText(thEl ? thEl.textContent : '');
        const ddlTds = Array.from(ddlTable.querySelectorAll('td'));
        for (let i = 0; i < ddlTds.length; i += 1) {
          const num = Number.parseFloat(cleanCellText(ddlTds[i].textContent));
          if (Number.isFinite(num) && num > 0 && (!catHours || i > 0)) {
            catHours = num;
          }
        }
      } else {
        const firstTd = topTr.querySelector('td');
        catName = cleanCellText(firstTd ? firstTd.textContent : '');
      }

      const courseTables = Array.from(topTr.querySelectorAll('table#coursesTbl, table[id*="coursesTbl"]'));
      if (courseTables.length === 0) continue;

      const courses = [];
      for (const cTbl of courseTables) {
        const infoRow = Array.from(cTbl.querySelectorAll('tr')).find(
          (r) => r.closest('table') === cTbl && r.querySelectorAll('td').length >= 3
        );
        if (!infoRow) continue;

        const tds = Array.from(infoRow.querySelectorAll('td'));
        let lineNo = '';
        let name = '';
        let hours = '';
        let minHours = '';

        tds.forEach((td, idx) => {
          const { label, value } = extractLabelVal(td.textContent);
          if (label.includes('رقم السطر') || label.includes('line') || label.includes('course no') || (!label && idx === 0)) {
            lineNo = value;
          } else if (label.includes('المساق') || label.includes('course') || (!label && idx === 1)) {
            name = value;
          } else if (
            (label.includes('الحد الادني') || label.includes('minimum') || label.includes('min.')) ||
            (!label && idx === 3)
          ) {
            minHours = value;
          } else if (label.includes('الساعات') || label.includes('hour') || label.includes('credit') || (!label && idx === 2)) {
            hours = value;
          }
        });

        const relations = [];
        const preRows = Array.from(
          cTbl.querySelectorAll('table[id$="_PreGV"] tr, table[id*="PreGV"] tr')
        ).filter((r) => r.querySelectorAll('td').length >= 3 && !r.querySelector('th'));

        for (const pTr of preRows) {
          const pTds = Array.from(pTr.querySelectorAll('td'));
          const relCode = cleanCellText(pTds[0]?.textContent);
          const relType = cleanCellText(pTds[1]?.textContent);
          const relName = cleanCellText(pTds[2]?.textContent);
          const relHours = cleanCellText(pTds[3]?.textContent);
          if (!relName && !relCode) continue;
          relations.push({
            code: relCode,
            type: relType,
            tier: classifyRelationTier(relType),
            name: relName,
            hours: relHours
          });
        }

        const minHoursNum = Number.parseFloat(minHours);
        const hoursNum = Number.parseFloat(hours);
        courses.push({
          lineNo,
          name,
          hoursStr: hours,
          hoursNum: Number.isFinite(hoursNum) ? hoursNum : 0,
          minHoursStr: minHours,
          minHoursNum: Number.isFinite(minHoursNum) ? minHoursNum : 0,
          relations
        });
      }

      if (courses.length > 0) {
        categories.push({
          id: `cat-${categories.length}`,
          name: catName || `#${categories.length + 1}`,
          hours: catHours,
          courses
        });
      }
    }

    if (categories.length === 0) return null;

    const totalCourses = categories.reduce((sum, c) => sum + c.courses.length, 0);
    const totalHours =
      summary.reduce((sum, s) => sum + s.hours, 0) ||
      categories.reduce((sum, c) => sum + (c.hours || 0), 0);

    return { summary, categories, totalCourses, totalHours };
  }

  /**
   * Transforms Reg/AcademicPlan.aspx nested curriculum tables (#gvPlanDesc + #schedualGV)
   * into a crisp summary strip + searchable, collapsible requirement explorer.
   */
  function enhanceAcademicPlan(doc, info) {
    const pathname = (doc.location && doc.location.pathname ? doc.location.pathname : '').toLowerCase();
    if (!pathname.includes('academicplan') || !info.mainContent) return;

    info.mainContent.classList.add('just-ux-acadplan');
    const hostPanel = doc.getElementById('ctl00_contentPH_pnlAcademicPlan') || info.mainContent;
    if (hostPanel.querySelector('#just-ux-acadplan-app')) return;

    const data = parseAcademicPlanTree(doc);
    if (!data) return;

    const isEn = info.language === 'en';
    const L = isEn
      ? {
          totalPlanHours: (h) => `${h} Plan Hours`,
          totalCourses: (n) => `${n} Courses`,
          categoriesCount: (n) => `${n} Categories`,
          searchPh: 'Search courses by number, name, or prerequisite/equivalent...',
          allCategories: 'All Requirements',
          hasPrereq: 'Has Prerequisites',
          hasEquiv: 'Has Equivalents',
          expandAll: 'Expand All',
          collapseAll: 'Collapse All',
          showTable: 'Table View',
          showModern: 'Plan View',
          creditsUnit: (h) => `${h} Cr`,
          minStanding: (m) => `Min standing: ${m} cr`,
          reqHoursBadge: (h) => `${h} Required Hrs`,
          catCoursesCount: (n) => `${n} courses`,
          relTitle: 'Prerequisites & Equivalents',
          emptyMsg: 'No courses in your academic plan match your current search or filter.'
        }
      : {
          totalPlanHours: (h) => `إجمالي الخطة: ${h} ساعة`,
          totalCourses: (n) => `${n} مساق`,
          categoriesCount: (n) => `${n} متطلبات`,
          searchPh: 'ابحث باسم المساق، رقم السطر، المتطلب السابق، أو المساق المكافئ...',
          allCategories: 'كل المتطلبات',
          hasPrereq: 'لها متطلب سابق',
          hasEquiv: 'لها مساق مكافئ',
          expandAll: 'توسيع الكل',
          collapseAll: 'طي الكل',
          showTable: 'عرض الجدول الأصلي',
          showModern: 'عرض الخطة المرتب',
          creditsUnit: (h) => `${h} ساعات`,
          minStanding: (m) => `الحد الأدنى: ${m} س مقطوعة`,
          reqHoursBadge: (h) => `${h} ساعة مطلوبة`,
          catCoursesCount: (n) => `${n} مساق`,
          relTitle: 'المتطلبات والمساقات المكافئة',
          emptyMsg: 'لا توجد مساقات مطابقة للبحث أو التصفية الحالية.'
        };

    const gvPlanDesc = doc.getElementById('ctl00_contentPH_gvPlanDesc');
    const schedualGv = doc.getElementById('ctl00_contentPH_schedualGV');
    const rawTargets = [];
    if (gvPlanDesc) rawTargets.push(gvPlanDesc.closest('.just-ux-table-scroll') || gvPlanDesc);
    if (schedualGv) {
      const parentTable1 = schedualGv.closest('table#table1');
      rawTargets.push(parentTable1 || schedualGv.closest('.just-ux-table-scroll') || schedualGv);
    }

    const app = doc.createElement('section');
    app.id = 'just-ux-acadplan-app';
    app.className = 'just-ux-acadplan-app';
    app.setAttribute(INJECTED_ATTR, 'true');

    // Top Summary Card + Stacked Requirement Bar
    const summaryCard = doc.createElement('div');
    summaryCard.className = 'just-ux-acadplan-summary-card';

    const topRow = doc.createElement('div');
    topRow.className = 'just-ux-finalexam-bar';

    const statsWrap = doc.createElement('div');
    statsWrap.className = 'just-ux-finalexam-stats';
    const addStat = (text, cls = '') => {
      const sp = doc.createElement('span');
      sp.className = `just-ux-lastreg-stat-pill${cls ? ` ${cls}` : ''}`;
      sp.textContent = text;
      statsWrap.appendChild(sp);
    };
    if (data.totalHours > 0) addStat(L.totalPlanHours(data.totalHours), 'is-accent');
    addStat(L.totalCourses(data.totalCourses));
    addStat(L.categoriesCount(data.categories.length), 'is-ok');

    const btnGroup = doc.createElement('div');
    btnGroup.className = 'just-ux-acadplan-top-btns';

    const expandToggleBtn = doc.createElement('button');
    expandToggleBtn.type = 'button';
    expandToggleBtn.className = 'just-ux-acadplan-btn';
    expandToggleBtn.textContent = L.collapseAll;

    const viewToggleBtn = doc.createElement('button');
    viewToggleBtn.type = 'button';
    viewToggleBtn.className = 'just-ux-lastreg-toggle-btn';
    viewToggleBtn.textContent = L.showTable;

    btnGroup.appendChild(expandToggleBtn);
    btnGroup.appendChild(viewToggleBtn);

    topRow.appendChild(statsWrap);
    topRow.appendChild(btnGroup);
    summaryCard.appendChild(topRow);

    // Segmented visual hours bar if summary rows exist
    const barItems = data.summary.length > 0
      ? data.summary
      : data.categories.filter((c) => c.hours > 0).map((c) => ({ label: c.name, hours: c.hours }));

    if (barItems.length > 0 && data.totalHours > 0) {
      const stacked = doc.createElement('div');
      stacked.className = 'just-ux-plan-stacked-bar';
      const legend = doc.createElement('div');
      legend.className = 'just-ux-plan-legend';

      barItems.forEach((seg, idx) => {
        const segCls = `is-seg-${idx % 6}`;
        const pct = Math.max(4, (seg.hours / data.totalHours) * 100);
        const sBlock = doc.createElement('div');
        sBlock.className = `just-ux-plan-seg ${segCls}`;
        sBlock.style.width = `${pct.toFixed(2)}%`;
        sBlock.title = `${seg.label}: ${seg.hours}`;
        stacked.appendChild(sBlock);

        const leg = doc.createElement('div');
        leg.className = 'just-ux-plan-leg-item';
        const dot = doc.createElement('span');
        dot.className = `just-ux-plan-leg-dot ${segCls}`;
        const lbl = doc.createElement('span');
        lbl.className = 'just-ux-plan-leg-label';
        lbl.textContent = seg.label;
        const hrs = doc.createElement('span');
        hrs.className = 'just-ux-plan-leg-hrs';
        hrs.textContent = `${seg.hours}`;
        leg.appendChild(dot);
        leg.appendChild(lbl);
        leg.appendChild(hrs);
        legend.appendChild(leg);
      });

      summaryCard.appendChild(stacked);
      summaryCard.appendChild(legend);
    }

    app.appendChild(summaryCard);

    // Search & Filter Controls
    const filterBar = doc.createElement('div');
    filterBar.className = 'just-ux-plan-bar just-ux-acadplan-filters';

    const searchRow = doc.createElement('div');
    searchRow.className = 'just-ux-plan-top';
    const searchWrap = doc.createElement('div');
    searchWrap.className = 'just-ux-plan-search-wrap';
    searchWrap.appendChild(createSvgIcon(ICON_PATHS.search, 'just-ux-plan-search-icon'));

    const searchInput = doc.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'just-ux-plan-search';
    searchInput.placeholder = L.searchPh;
    searchInput.setAttribute('aria-label', L.searchPh);
    searchWrap.appendChild(searchInput);

    const visibleCounter = doc.createElement('span');
    visibleCounter.className = 'just-ux-plan-summary';

    searchRow.appendChild(searchWrap);
    searchRow.appendChild(visibleCounter);
    filterBar.appendChild(searchRow);

    let selectedCatId = 'all';
    let relationFilter = 'all'; // 'all' | 'prereq' | 'equiv'

    const catPillsWrap = doc.createElement('div');
    catPillsWrap.className = 'just-ux-plan-pills';
    const catPillButtons = [];

    const addCatPill = (id, labelText) => {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = `just-ux-plan-pill${id === 'all' ? ' is-active' : ''}`;
      btn.textContent = labelText;
      btn.addEventListener('click', () => {
        selectedCatId = id;
        for (const pb of catPillButtons) pb.classList.toggle('is-active', pb === btn);
        applyFilters();
      });
      catPillButtons.push(btn);
      catPillsWrap.appendChild(btn);
    };

    addCatPill('all', L.allCategories);
    for (const cat of data.categories) {
      addCatPill(cat.id, `${cat.name} (${cat.courses.length})`);
    }

    // Secondary toggle chips for Prerequisites & Equivalents
    const hasAnyPrereq = data.categories.some((c) => c.courses.some((co) => co.relations.some((r) => r.tier === 'prereq' || r.tier === 'coreq')));
    const hasAnyEquiv = data.categories.some((c) => c.courses.some((co) => co.relations.some((r) => r.tier === 'equivalent')));

    if (hasAnyPrereq) {
      const pBtn = doc.createElement('button');
      pBtn.type = 'button';
      pBtn.className = 'just-ux-plan-pill is-rel-filter';
      pBtn.textContent = L.hasPrereq;
      pBtn.addEventListener('click', () => {
        relationFilter = relationFilter === 'prereq' ? 'all' : 'prereq';
        pBtn.classList.toggle('is-active', relationFilter === 'prereq');
        const eq = catPillsWrap.querySelector('.just-ux-plan-pill.is-equiv-filter');
        if (eq) eq.classList.remove('is-active');
        applyFilters();
      });
      catPillsWrap.appendChild(pBtn);
    }

    if (hasAnyEquiv) {
      const eBtn = doc.createElement('button');
      eBtn.type = 'button';
      eBtn.className = 'just-ux-plan-pill is-equiv-filter';
      eBtn.textContent = L.hasEquiv;
      eBtn.addEventListener('click', () => {
        relationFilter = relationFilter === 'equiv' ? 'all' : 'equiv';
        eBtn.classList.toggle('is-active', relationFilter === 'equiv');
        const pr = catPillsWrap.querySelector('.just-ux-plan-pill.is-rel-filter');
        if (pr) pr.classList.remove('is-active');
        applyFilters();
      });
      catPillsWrap.appendChild(eBtn);
    }

    filterBar.appendChild(catPillsWrap);
    app.appendChild(filterBar);

    // Collapsible Category Accordion Sections
    const sectionsWrap = doc.createElement('div');
    sectionsWrap.className = 'just-ux-acadplan-sections';

    const categoryMeta = [];
    let allExpanded = true;

    for (const cat of data.categories) {
      const sec = doc.createElement('section');
      sec.className = 'just-ux-acadplan-cat is-open';

      const secHeader = doc.createElement('button');
      secHeader.type = 'button';
      secHeader.className = 'just-ux-acadplan-cat-head';
      secHeader.setAttribute('aria-expanded', 'true');

      const titleGroup = doc.createElement('div');
      titleGroup.className = 'just-ux-acadplan-cat-title-wrap';
      const titleEl = doc.createElement('h3');
      titleEl.className = 'just-ux-acadplan-cat-title';
      titleEl.textContent = cat.name;
      titleGroup.appendChild(titleEl);

      if (cat.hours) {
        const hrsPill = doc.createElement('span');
        hrsPill.className = 'just-ux-acadplan-req-hrs';
        hrsPill.textContent = L.reqHoursBadge(cat.hours);
        titleGroup.appendChild(hrsPill);
      }

      const rightMeta = doc.createElement('div');
      rightMeta.className = 'just-ux-acadplan-cat-meta';
      const cntBadge = doc.createElement('span');
      cntBadge.className = 'just-ux-acadplan-cat-count';
      cntBadge.textContent = L.catCoursesCount(cat.courses.length);
      rightMeta.appendChild(cntBadge);
      rightMeta.appendChild(createSvgIcon(ICON_PATHS.chevron, 'just-ux-acadplan-chevron'));

      secHeader.appendChild(titleGroup);
      secHeader.appendChild(rightMeta);
      sec.appendChild(secHeader);

      const grid = doc.createElement('div');
      grid.className = 'just-ux-acadplan-grid';

      const courseMeta = [];
      for (const course of cat.courses) {
        const card = doc.createElement('article');
        card.className = 'just-ux-acadplan-card';

        const cardTop = doc.createElement('div');
        cardTop.className = 'just-ux-acadplan-card-top';

        const leftChips = doc.createElement('div');
        leftChips.className = 'just-ux-lastreg-chips';
        if (course.lineNo) {
          const ln = doc.createElement('span');
          ln.className = 'just-ux-lastreg-code';
          ln.setAttribute('dir', 'ltr');
          ln.textContent = course.lineNo;
          leftChips.appendChild(ln);
        }
        if (course.hoursStr) {
          const cr = doc.createElement('span');
          cr.className = 'just-ux-lastreg-credits';
          cr.textContent = L.creditsUnit(course.hoursStr);
          leftChips.appendChild(cr);
        }

        cardTop.appendChild(leftChips);

        if (course.minHoursNum > 0) {
          const minBadge = doc.createElement('span');
          minBadge.className = 'just-ux-acadplan-min-badge';
          minBadge.textContent = L.minStanding(course.minHoursNum);
          cardTop.appendChild(minBadge);
        }

        card.appendChild(cardTop);

        const cTitle = doc.createElement('h4');
        cTitle.className = 'just-ux-acadplan-course-name';
        cTitle.textContent = course.name;
        card.appendChild(cTitle);

        if (course.relations.length > 0) {
          const relBox = doc.createElement('div');
          relBox.className = 'just-ux-acadplan-rels';
          const relHead = doc.createElement('div');
          relHead.className = 'just-ux-acadplan-rels-title';
          relHead.textContent = L.relTitle;
          relBox.appendChild(relHead);

          const relList = doc.createElement('div');
          relList.className = 'just-ux-acadplan-rels-list';

          for (const rel of course.relations) {
            const pill = doc.createElement('div');
            pill.className = `just-ux-acadplan-rel-item is-${rel.tier}`;

            if (rel.type) {
              const tBadge = doc.createElement('span');
              tBadge.className = `just-ux-acadplan-rel-type is-${rel.tier}`;
              tBadge.textContent = rel.type;
              pill.appendChild(tBadge);
            }

            const rName = doc.createElement('span');
            rName.className = 'just-ux-acadplan-rel-name';
            rName.textContent = rel.name || rel.code;
            pill.appendChild(rName);

            if (rel.code) {
              const rCode = doc.createElement('span');
              rCode.className = 'just-ux-acadplan-rel-code';
              rCode.setAttribute('dir', 'ltr');
              rCode.textContent = rel.code;
              pill.appendChild(rCode);
            }

            relList.appendChild(pill);
          }

          relBox.appendChild(relList);
          card.appendChild(relBox);
        }

        const hasPrereq = course.relations.some((r) => r.tier === 'prereq' || r.tier === 'coreq');
        const hasEquiv = course.relations.some((r) => r.tier === 'equivalent');
        const hay = normalizeSearchText(
          [
            course.lineNo,
            course.name,
            cat.name,
            ...course.relations.map((r) => `${r.code} ${r.type} ${r.name}`)
          ].join(' ')
        );

        courseMeta.push({ card, course, hasPrereq, hasEquiv, hay });
        grid.appendChild(card);
      }

      sec.appendChild(grid);
      sectionsWrap.appendChild(sec);

      const toggleSection = (forceOpen) => {
        const isOpen = typeof forceOpen === 'boolean' ? forceOpen : !sec.classList.contains('is-open');
        sec.classList.toggle('is-open', isOpen);
        secHeader.setAttribute('aria-expanded', String(isOpen));
        grid.style.display = isOpen ? 'grid' : 'none';
      };

      secHeader.addEventListener('click', () => toggleSection());
      categoryMeta.push({ id: cat.id, sec, cntBadge, courseMeta, toggleSection });
    }

    const emptyNotice = doc.createElement('div');
    emptyNotice.className = 'just-ux-plan-empty';
    emptyNotice.textContent = L.emptyMsg;
    emptyNotice.style.display = 'none';

    app.appendChild(sectionsWrap);
    app.appendChild(emptyNotice);

    const applyFilters = () => {
      const q = normalizeSearchText(searchInput.value);
      let shownCourses = 0;

      for (const cm of categoryMeta) {
        const matchCat = selectedCatId === 'all' || cm.id === selectedCatId;
        let catVisible = 0;

        for (const item of cm.courseMeta) {
          const matchRel =
            relationFilter === 'all' ||
            (relationFilter === 'prereq' && item.hasPrereq) ||
            (relationFilter === 'equiv' && item.hasEquiv);
          const matchQ = !q || item.hay.includes(q);
          const vis = matchCat && matchRel && matchQ;
          item.card.style.display = vis ? 'flex' : 'none';
          if (vis) {
            catVisible += 1;
            shownCourses += 1;
          }
        }

        cm.sec.style.display = catVisible > 0 ? 'block' : 'none';
        cm.cntBadge.textContent = L.catCoursesCount(catVisible);
        if ((q || relationFilter !== 'all' || selectedCatId !== 'all') && catVisible > 0) {
          cm.toggleSection(true);
        }
      }

      visibleCounter.textContent = L.totalCourses(shownCourses);
      emptyNotice.style.display = shownCourses === 0 ? 'block' : 'none';
    };

    searchInput.addEventListener('input', applyFilters);

    expandToggleBtn.addEventListener('click', () => {
      allExpanded = !allExpanded;
      for (const cm of categoryMeta) {
        cm.toggleSection(allExpanded);
      }
      expandToggleBtn.textContent = allExpanded ? L.collapseAll : L.expandAll;
    });

    let isTableMode = false;
    const syncViewMode = () => {
      for (const el of rawTargets) {
        el.classList.toggle('just-ux-acadplan-raw-hidden', !isTableMode);
      }
      filterBar.style.display = isTableMode ? 'none' : 'flex';
      sectionsWrap.style.display = isTableMode ? 'none' : 'flex';
      expandToggleBtn.style.display = isTableMode ? 'none' : 'inline-flex';
      if (isTableMode) emptyNotice.style.display = 'none';
      else applyFilters();
      viewToggleBtn.textContent = isTableMode ? L.showModern : L.showTable;
      viewToggleBtn.classList.toggle('is-active', isTableMode);
    };

    viewToggleBtn.addEventListener('click', () => {
      isTableMode = !isTableMode;
      syncViewMode();
    });

    syncViewMode();
    hostPanel.insertBefore(app, hostPanel.firstChild);
  }

  function enhanceTables(doc, info, settings) {
    if (!info.mainContent) return;

    if (!settings.enhancedTables) {
      unwrapTables(doc);
      return;
    }

    const tables = Array.from(
      info.mainContent.querySelectorAll('table[id^="ctl00_"], #ctl00_contentPH_pnlSchedule table[border="1"]')
    );
    for (const table of tables) {
      // Only wrap top-level data tables (never nested tables inside GridViews like AcademicPlan)
      if (table.parentElement && table.parentElement.closest('table[id^="ctl00_"]')) {
        continue;
      }
      if (table.parentElement && table.parentElement.classList.contains('just-ux-table-scroll')) {
        continue;
      }
      const wrapper = doc.createElement('div');
      wrapper.className = 'just-ux-table-scroll';
      wrapper.setAttribute(INJECTED_ATTR, 'true');
      table.parentNode.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    }
  }

  function unwrapTables(doc) {
    const wrappers = Array.from(doc.querySelectorAll('.just-ux-table-scroll'));
    for (const wrapper of wrappers) {
      const parent = wrapper.parentNode;
      if (!parent) continue;
      while (wrapper.firstChild) {
        parent.insertBefore(wrapper.firstChild, wrapper);
      }
      wrapper.remove();
    }
  }

  /**
   * Applies all safe UI enhancements for the current portal page.
   * @param {Document} doc
   * @param {object} settings
   */
  function applyEnhancements(doc, settings) {
    const detector = globalScope.JustUxDetector;
    if (!detector || !doc.body) return;

    const info = detector.inspectPortal(doc);
    if (info.pageType === 'unknown') return;

    ensureViewportMeta(doc);

    if (info.columnsWrapper) {
      info.columnsWrapper.classList.add('just-ux-columns');
    }
    if (info.header) {
      info.header.classList.add('just-ux-header');
      if (info.header.parentElement && info.header.parentElement.tagName === 'DIV') {
        info.header.parentElement.classList.add('just-ux-shell');
      }
    }
    if (info.infoBar) {
      info.infoBar.classList.add('just-ux-infobar');
    }
    if (info.mainContent) {
      info.mainContent.classList.add('just-ux-main');
    }
    if (info.footer) {
      info.footer.classList.add('just-ux-footer');
    }

    // Explicitly mark logos with protective class (no visual mutations!)
    for (const logo of info.logos) {
      logo.classList.add('just-ux-protected-logo');
    }

    ensureSkipLink(doc, info);
    if (
      info.pageType === 'subpage' &&
      !doc.documentElement.dataset.justUxSubpageIngested &&
      globalScope.JustUxPortalData &&
      typeof globalScope.JustUxPortalData.ingestSubpageDocument === 'function'
    ) {
      doc.documentElement.dataset.justUxSubpageIngested = 'true';
      globalScope.JustUxPortalData.ingestSubpageDocument(doc).catch(() => null);
    }
    enhanceSidebar(doc, info, settings);
    enhanceMobileDrawer(doc, info);
    enhanceDashboardHub(doc, info, settings);
    enhanceSubpageHeader(doc, info);
    enhanceCollapsibleNotices(doc, info);
    enhanceLoginPage(doc, info);
    enhanceLastRegisteredCourses(doc, info);
    enhancePopupPage(doc, info);
    enhanceOnlineExamSchedule(doc, info);
    if (globalScope.JustUxMarks) {
      globalScope.JustUxMarks.enhanceMarksPage(doc, info);
    }
    enhancePlanProgressPages(doc, info);
    enhanceTables(doc, info, settings);
    enhanceRealFinalExams(doc, info);
    enhanceAcademicPlan(doc, info);
  }

  /**
   * Completely removes injected elements and restores original DOM appearance.
   * @param {Document} doc
   */
  function destroyEnhancements(doc) {
    doc.documentElement.classList.remove('just-ux-drawer-open');
    unwrapTables(doc);

    if (doc._justUxPopupObserver && typeof doc._justUxPopupObserver.disconnect === 'function') {
      doc._justUxPopupObserver.disconnect();
      doc._justUxPopupObserver = null;
    }

    const injected = Array.from(doc.querySelectorAll(`[${INJECTED_ATTR}="true"]`));
    for (const el of injected) {
      el.remove();
    }

    const hiddenItems = Array.from(doc.querySelectorAll('.just-ux-search-hidden'));
    for (const item of hiddenItems) {
      item.classList.remove('just-ux-search-hidden');
    }

    const displayRestorables = Array.from(doc.querySelectorAll('[data-just-ux-orig-display]'));
    for (const container of displayRestorables) {
      container.style.display = container.dataset.justUxOrigDisplay;
      delete container.dataset.justUxOrigDisplay;
    }

    const taggedClasses = [
      'just-ux-shell',
      'just-ux-columns',
      'just-ux-header',
      'just-ux-infobar',
      'just-ux-main',
      'just-ux-footer',
      'just-ux-sidebar',
      'just-ux-nav-leaf-row',
      'just-ux-promoted-hidden',
      'just-ux-notice-banner',
      'just-ux-notice-minimized',
      'just-ux-template-link-hidden',
      'just-ux-home-native-notices-hidden',
      'just-ux-home-modal-hidden',
      'just-ux-plan-hidden',
      'just-ux-plan-dim',
      'just-ux-exam-schedule',
      'just-ux-last-reg',
      'just-ux-lastreg-raw-hidden',
      'just-ux-lastreg-row-hidden',
      'just-ux-finalexam',
      'just-ux-finalexam-raw-hidden',
      'just-ux-acadplan',
      'just-ux-acadplan-raw-hidden',
      'just-ux-popup-page',
      'just-ux-marks-fieldset',
      'just-ux-marks-raw-hidden',
      'just-ux-login-page',
      'just-ux-login-outer',
      'just-ux-login-app-bar',
      'just-ux-has-submenu',
      'just-ux-nav-active',
      'just-ux-parent-active',
      'just-ux-open',
      'just-ux-protected-logo'
    ];
    for (const cls of taggedClasses) {
      for (const el of Array.from(doc.querySelectorAll(`.${cls}`))) {
        el.classList.remove(cls);
      }
    }
  }

  const JustUxEnhancer = {
    normalizeSearchText,
    parseExamHalls,
    formatExamTimeRange,
    parseFinalExamScheduleRow,
    parseAcademicPlanTree,
    applyEnhancements,
    destroyEnhancements
  };

  globalScope.JustUxEnhancer = JustUxEnhancer;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = JustUxEnhancer;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
