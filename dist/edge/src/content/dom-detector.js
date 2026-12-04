/**
 * Read-only DOM detector for the JUST Student Services Portal.
 * Identifies page type, language/direction, and safe target containers without mutating the DOM.
 */
(function initDomDetector(globalScope) {
  'use strict';

  /**
   * Determines whether an image element is an official JUST University logo.
   * CRITICAL: University logos must NEVER be modified, replaced, resized disproportionately, or filtered.
   * @param {Element|null} img
   * @returns {boolean}
   */
  function isUniversityLogo(img) {
    if (!img || img.tagName !== 'IMG') return false;
    const src = (img.getAttribute('src') || '').toLowerCase();
    const alt = (img.getAttribute('alt') || '').toLowerCase();
    return (
      src.includes('just_logo') ||
      alt.includes('just logo') ||
      img.classList.contains('HeaderLogo') ||
      img.classList.contains('HeaderLogo_En')
    );
  }

  /**
   * Detects portal direction ('rtl' for Arabic, 'ltr' for English).
   * @param {Document} doc
   * @returns {'rtl'|'ltr'}
   */
  function detectDirection(doc) {
    const pathname = (doc.location && doc.location.pathname ? doc.location.pathname : '').toLowerCase();
    if (
      doc.querySelector('.mainContent_En, .menuDiv_En, .InfoDiv_En, .ContentDiv_En, .Header_En') ||
      pathname.endsWith('_en.aspx')
    ) {
      return 'ltr';
    }

    const topHeader = doc.querySelector('.top-header');
    if (topHeader && (topHeader.getAttribute('style') || '').toLowerCase().includes('direction: ltr')) {
      return 'ltr';
    }

    return 'rtl';
  }

  /**
   * Detects which kind of JUST portal page is loaded.
   * @param {Document} doc
   * @returns {'login'|'dashboard'|'subpage'|'unknown'}
   */
  function detectPageType(doc) {
    const pathname = (doc.location && doc.location.pathname ? doc.location.pathname : '').toLowerCase();

    if (doc.querySelector('.LoginDiv') || pathname.includes('login.aspx')) {
      return 'login';
    }

    if (pathname.includes('/student/popup/') && doc.querySelector('form#form1, form#aspnetForm')) {
      return 'popup';
    }

    const hasPortalShell = Boolean(
      doc.querySelector('#ctl00_MainMenuOnSeat') &&
        doc.querySelector('.mainContent, .mainContent_En')
    );

    if (!hasPortalShell) {
      if (doc.querySelector('.top-header, .Header, .Header_En') && doc.querySelector('#aspnetForm')) {
        return 'subpage';
      }
      return 'unknown';
    }

    if (
      pathname.endsWith('/student/default.aspx') ||
      pathname.endsWith('/student/default_en.aspx') ||
      pathname.endsWith('/student/') ||
      pathname.endsWith('/student')
    ) {
      return 'dashboard';
    }

    return 'subpage';
  }

  /**
   * Collects safe structural references for the current page.
   * @param {Document} doc
   * @returns {object}
   */
  function inspectPortal(doc) {
    const direction = detectDirection(doc);
    const pageType = detectPageType(doc);

    const header = doc.querySelector('.top-header, .Header, .Header_En');
    const infoBar = doc.querySelector('.InfoDiv, .InfoDiv_En');
    const menuContainer = doc.querySelector('.menuDiv, .menuDiv_En');
    const menuList = doc.querySelector('#ctl00_MainMenuOnSeat');
    const mainContent = doc.querySelector('.mainContent, .mainContent_En');
    const footer = doc.querySelector('#FooterDiv, .Footer, .Footer_En');
    const columnsWrapper =
      menuContainer && mainContent && menuContainer.parentElement === mainContent.parentElement
        ? menuContainer.parentElement
        : null;

    const logos = Array.from(doc.querySelectorAll('img')).filter(isUniversityLogo);

    return {
      direction,
      language: direction === 'ltr' ? 'en' : 'ar',
      pageType,
      header,
      infoBar,
      menuContainer,
      menuList,
      mainContent,
      columnsWrapper,
      footer,
      logos,
      studentInfo: {
        nameEl: doc.querySelector('#ctl00_nameLbl'),
        idEl: doc.querySelector('#ctl00_lblStuNo'),
        regEl: doc.querySelector('#ctl00_lblStudentLevelAndRegDate'),
        msgEl: doc.querySelector('#ctl00_msg2Lbl')
      },
      loginBox: doc.querySelector('.LoginDiv')
    };
  }

  const JustUxDetector = {
    isUniversityLogo,
    detectDirection,
    detectPageType,
    inspectPortal
  };

  globalScope.JustUxDetector = JustUxDetector;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = JustUxDetector;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
