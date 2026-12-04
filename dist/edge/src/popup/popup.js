(function initPopup() {
  'use strict';

  const compat = window.JustUxCompat;
  const storage = window.JustUxStorage;

  const I18N = {
    en: {
      brandTitle: 'JUST Portal Enhancer',
      brandSubtitle: 'Modern Student Services UI',
      langSwitch: 'عربي',
      statusActive: 'Active',
      statusDisabled: 'Disabled',
      enableTitle: 'Enable Portal Redesign',
      enableDesc: 'Applies modern layout & styles without altering JUST data or logo',
      themeLabel: 'Appearance Theme',
      themeLight: 'Light',
      themeDark: 'Dark',
      themeSystem: 'System',
      optionsLabel: 'Interface Options',
      searchTitle: 'Sidebar Quick Search',
      searchDesc: 'Filter portal menu items & submenus',
      quickTitle: 'Dashboard Quick Access',
      quickDesc: 'Show shortcut cards on Home page',
      tablesTitle: 'Modern Table Styling',
      tablesDesc: 'Calm rows, spacing & responsive scroll',
      openPortal: 'Open JUST Student Portal',
      duaReminder: 'Pray for mercy for me and my parents',
      ctxConnected: 'Connected to JUST Portal',
      ctxOpen: 'Open JUST Portal to preview',
      ctxReady: 'Ready'
    },
    ar: {
      brandTitle: 'محسّن بوابة التكنو',
      brandSubtitle: 'شكل أرتب وأسهل لخدمات الطالب',
      langSwitch: 'EN',
      statusActive: 'شغّال',
      statusDisabled: 'مطفّي',
      enableTitle: 'شغّل التصميم الجديد',
      enableDesc: 'برتبلك شكل البوابة بدون ما يغيّر الشعار أو أي بيانات',
      themeLabel: 'ثيم البوابة',
      themeLight: 'فاتح',
      themeDark: 'غامق',
      themeSystem: 'حسب الجهاز',
      optionsLabel: 'خيارات الواجهة',
      searchTitle: 'بحث سريع بالقائمة',
      searchDesc: 'دوّر على أي خدمة بالبوابة بسرعة',
      quickTitle: 'اختصارات الصفحة الرئيسية',
      quickDesc: 'بطاقات سريعة لأهم الأشياء بالرئيسية',
      tablesTitle: 'ترتيب الجداول',
      tablesDesc: 'جداول أهدى ومرتبة ومريحة عالعين',
      openPortal: 'افتح بوابة الطالب',
      duaReminder: 'ادعولي ولوالداي بالرحمة',
      ctxConnected: 'شابك على بوابة التكنو',
      ctxOpen: 'افتح بوابة الطالب عشان تشوف التغيير',
      ctxReady: 'جاهز'
    }
  };

  const toggleEnabled = document.getElementById('toggleEnabled');
  const toggleSidebarSearch = document.getElementById('toggleSidebarSearch');
  const toggleQuickServices = document.getElementById('toggleQuickServices');
  const toggleEnhancedTables = document.getElementById('toggleEnhancedTables');
  const themeButtons = Array.from(document.querySelectorAll('.theme-btn'));
  const statusBadge = document.getElementById('statusBadge');
  const themeSection = document.getElementById('themeSection');
  const optionsSection = document.getElementById('optionsSection');
  const pageContextLabel = document.getElementById('pageContextLabel');
  const versionLabel = document.getElementById('versionLabel');
  const langToggleBtn = document.getElementById('langToggleBtn');
  const openPortalBtn = document.getElementById('openPortalBtn');

  let activePortalLang = null; // 'ar' | 'en' | null
  let isPortalConnected = false;
  let tabInspected = false;
  let currentLang = 'en';
  let currentSettings = { ...storage.DEFAULT_SETTINGS };

  function resolvePopupLang(settings) {
    if (settings.popupLang === 'ar' || settings.popupLang === 'en') {
      return settings.popupLang;
    }
    if (activePortalLang) return activePortalLang;
    if (typeof navigator !== 'undefined' && navigator.language && navigator.language.toLowerCase().startsWith('ar')) {
      return 'ar';
    }
    return 'en';
  }

  function applyTranslations(settings) {
    currentLang = resolvePopupLang(settings);
    const dict = I18N[currentLang];

    document.documentElement.lang = currentLang;
    document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
    document.title = dict.brandTitle;

    for (const el of document.querySelectorAll('[data-i18n]')) {
      const key = el.getAttribute('data-i18n');
      if (key && dict[key]) {
        el.textContent = dict[key];
      }
    }

    langToggleBtn.textContent = dict.langSwitch;
    statusBadge.textContent = settings.enabled ? dict.statusActive : dict.statusDisabled;
    openPortalBtn.href =
      currentLang === 'ar'
        ? 'https://services.just.edu.jo/stuservices/Student/Default.aspx'
        : 'https://services.just.edu.jo/stuservices/Student/default_en.aspx';

    if (!tabInspected) {
      pageContextLabel.textContent = dict.ctxReady;
    } else {
      pageContextLabel.textContent = isPortalConnected ? dict.ctxConnected : dict.ctxOpen;
    }
  }

  function renderSettings(settings) {
    currentSettings = settings;
    toggleEnabled.checked = settings.enabled;
    toggleSidebarSearch.checked = settings.sidebarSearch;
    toggleQuickServices.checked = settings.showQuickServices;
    toggleEnhancedTables.checked = settings.enhancedTables;

    statusBadge.className = `status-badge ${settings.enabled ? 'status-active' : 'status-paused'}`;
    themeSection.classList.toggle('is-disabled', !settings.enabled);
    optionsSection.classList.toggle('is-disabled', !settings.enabled);

    for (const btn of themeButtons) {
      const isSelected = btn.dataset.theme === settings.theme;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    }

    applyTranslations(settings);
  }

  async function notifyActivePortalTabs(settings) {
    try {
      const tabs = await compat.tabs.query({
        url: ['https://services.just.edu.jo/stuservices/*', 'https://services.just.edu.jo/sturegistration/*']
      });
      await Promise.all(
        tabs.map((tab) =>
          compat.tabs
            .sendMessage(tab.id, { type: 'JUST_UX_SETTINGS_UPDATED', settings })
            .catch(() => null)
        )
      );
    } catch (_err) {
      // Storage onChanged also syncs tabs automatically
    }
  }

  async function updatePreference(patch) {
    const next = await storage.saveSettings(patch);
    renderSettings(next);
    await notifyActivePortalTabs(next);
  }

  async function inspectActiveTab() {
    try {
      const tabs = await compat.tabs.query({ active: true, currentWindow: true });
      const active = tabs && tabs[0];
      tabInspected = true;
      if (active && active.url && active.url.includes('services.just.edu.jo/stuservices')) {
        isPortalConnected = true;
        activePortalLang = active.url.toLowerCase().includes('_en.aspx') ? 'en' : 'ar';
      } else {
        isPortalConnected = false;
      }
    } catch (_err) {
      tabInspected = false;
    }
  }

  async function bootstrap() {
    const manifest = compat.runtime.getManifest();
    if (manifest && manifest.version) {
      versionLabel.textContent = `v${manifest.version}`;
    }

    await inspectActiveTab();
    const settings = await storage.loadSettings();
    renderSettings(settings);

    langToggleBtn.addEventListener('click', () => {
      const nextLang = currentLang === 'ar' ? 'en' : 'ar';
      updatePreference({ popupLang: nextLang });
    });

    toggleEnabled.addEventListener('change', () => {
      updatePreference({ enabled: toggleEnabled.checked });
    });

    toggleSidebarSearch.addEventListener('change', () => {
      updatePreference({ sidebarSearch: toggleSidebarSearch.checked });
    });

    toggleQuickServices.addEventListener('change', () => {
      updatePreference({ showQuickServices: toggleQuickServices.checked });
    });

    toggleEnhancedTables.addEventListener('change', () => {
      updatePreference({ enhancedTables: toggleEnhancedTables.checked });
    });

    for (const btn of themeButtons) {
      btn.addEventListener('click', () => {
        updatePreference({ theme: btn.dataset.theme });
      });
    }
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})();
