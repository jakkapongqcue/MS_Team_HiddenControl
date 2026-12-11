(() => {
  const DEFAULT_LANGUAGE = 'en';
  const SUPPORTED_LANGUAGES = ['en', 'th'];

  const translations = {
    en: {
      brandTitle: 'Teams Hidden Control',
      brandSub: 'Hide Microsoft Teams UI controls',
      optionsBrandTitle: 'Hidden Control for Microsoft Teams',
      optionsBrandSub: 'Extension Options & Preferences',
      toggleMainTitle: 'Enable / Disable extension',
      openOptionsTitle: 'Open Extension Options',
      statusChecking: 'Checking active tab...',
      statusNotTeams: 'Not on Microsoft Teams',
      statusConnected: 'Connected to MS Teams',
      statusWaiting: 'Waiting for Teams to load...',
      statusRefreshNeeded: 'Please refresh the MS Teams tab',
      rescanBtn: 'Refresh',
      rescanTitle: 'Re-scan bars on this page',
      pillMeeting: 'Meeting Bar',
      pillTop: 'Top Bar',
      pillLeft: 'Left Bar',
      presetAll: 'Hide All',
      presetMeeting: 'Meeting Only',
      presetShow: 'Show All',
      barMeetingTitle: 'Meeting Control Bar',
      barMeetingDesc: 'Meeting toolbar (Mic, Camera, Share, Leave)',
      barTopTitle: 'Top Search / Header Bar',
      barTopDesc: 'Top search input and header bar',
      barLeftTitle: 'Left Navigation Bar',
      barLeftDesc: 'Left sidebar (Activity, Chat, Teams...)',
      optFocusTitle: 'Focus on Content: Edge-to-Edge',
      optFocusDesc: 'Remove white borders and rounded corners in Focus on content mode',
      optFullscreenHideTitle: 'Auto-Hide Meeting Bar in Full Screen',
      optFullscreenHideDesc: 'Immediately hide Meeting Control Bar when entering full screen mode (Teams or F11)',
      optHoverTitle: 'Hover to Reveal',
      optHoverDesc: 'Hover top edge to show Meeting Bar (auto-hides in 0.45s or click content to hide immediately)',
      optCursorTitle: 'Auto-Hide Cursor',
      optCursorDesc: 'Hide mouse cursor after 0.45s of inactivity in meetings',
      optFloatingTitle: 'Floating Quick Button',
      optFloatingDesc: 'Show draggable quick toggle button on screen',
      shortcutAllLabel: 'Toggle all',
      shortcutMeetingLabel: 'Meeting Bar',
      floatingHidden: 'Controls Hidden',
      floatingVisible: 'Show Controls',
      floatingTitleHidden: 'Hidden Control: Bars hidden (click to show / drag to move)',
      floatingTitleVisible: 'Hidden Control: Bars visible (click to hide / drag to move)',
      savedBadge: 'Saved',
      sectionLanguageTitle: 'Language',
      sectionLanguageDesc: 'Choose the display language for Popup, Options, and floating controls',
      langEnglishName: 'English (Default)',
      langEnglishDesc: 'Use English across the extension interface',
      langThaiName: 'ไทย (Thai)',
      langThaiDesc: 'ใช้ภาษาไทยในหน้าตั้งค่า ป๊อปอัป และปุ่มลอย',
      sectionGeneralTitle: 'General & Hidden Bars',
      sectionGeneralDesc: 'Enable the extension and select which Microsoft Teams bars to hide',
      optMasterTitle: 'Enable Extension',
      optMasterDesc: 'Master switch to apply all hiding and focus rules on Microsoft Teams',
      sectionBehaviorTitle: 'Behavior & Experience',
      sectionBehaviorDesc: 'Customize edge-to-edge focus view, hover reveal, cursor hiding, and floating button',
      sectionActionsTitle: 'Actions & Shortcuts',
      sectionActionsDesc: 'Reset saved position or restore default extension settings',
      btnResetPos: 'Reset Floating Button Position',
      btnResetAll: 'Reset All to Default',
      shortcutsNote: 'You can customize keyboard shortcuts at chrome://extensions/shortcuts',
      resetPosDone: 'Floating button position reset',
      resetAllDone: 'Restored default settings'
    },
    th: {
      brandTitle: 'Teams Hidden Control',
      brandSub: 'ซ่อนแถบควบคุม MS Teams',
      optionsBrandTitle: 'Hidden Control for Microsoft Teams',
      optionsBrandSub: 'การตั้งค่าและตัวเลือกส่วนขยาย',
      toggleMainTitle: 'เปิด/ปิดการทำงานหลัก',
      openOptionsTitle: 'เปิดหน้าตั้งค่าส่วนขยาย (Options)',
      statusChecking: 'กำลังตรวจสอบหน้าเว็บ...',
      statusNotTeams: 'ไม่ได้เปิดหน้า MS Teams',
      statusConnected: 'เชื่อมต่อ MS Teams แล้ว',
      statusWaiting: 'กำลังรอหน้า Teams โหลด...',
      statusRefreshNeeded: 'กรุณารีเฟรชแท็บ MS Teams',
      rescanBtn: 'รีเฟรช',
      rescanTitle: 'ค้นหาแถบในหน้านี้ใหม่',
      pillMeeting: 'Meeting Bar',
      pillTop: 'Top Bar',
      pillLeft: 'Left Bar',
      presetAll: 'ซ่อนทั้งหมด',
      presetMeeting: 'เฉพาะ Meeting',
      presetShow: 'แสดงทั้งหมด',
      barMeetingTitle: 'Meeting Control Bar',
      barMeetingDesc: 'แถบควบคุมการประชุม (Mic, Camera, Share, Leave)',
      barTopTitle: 'Top Search / Header Bar',
      barTopDesc: 'แถบค้นหาและหัวด้านบน',
      barLeftTitle: 'Left Navigation Bar',
      barLeftDesc: 'แถบเมนูด้านซ้าย (Activity, Chat, Teams...)',
      optFocusTitle: 'Focus on Content: ไร้ขอบขาว',
      optFocusDesc: 'ลบขอบขาวและมุมมนรอบหน้าจอเมื่ออยู่ในโหมด Focus on content',
      optFullscreenHideTitle: 'ซ่อน Meeting Bar อัตโนมัติเมื่อ Full Screen',
      optFullscreenHideDesc: 'ซ่อนแถบควบคุมการประชุมทันทีเมื่อเข้าสู่โหมดเต็มหน้าจอ (Teams หรือ F11)',
      optHoverTitle: 'Hover to Reveal',
      optHoverDesc: 'ชี้เมาส์ขอบบนเพื่อแสดง Meeting Bar (ซ่อนใน 0.45 วินาที หรือคลิกบนหน้าจอเพื่อซ่อนทันที)',
      optCursorTitle: 'Auto-Hide Cursor (ซ่อนเมาส์อัตโนมัติ)',
      optCursorDesc: 'ซ่อนเคอร์เซอร์เมื่อไม่มีการขยับเมาส์เกิน 0.45 วินาที',
      optFloatingTitle: 'Floating Quick Button',
      optFloatingDesc: 'แสดงปุ่มลอยเปิด/ปิดแบบลากย้ายตำแหน่งได้',
      shortcutAllLabel: 'ซ่อน/แสดงทั้งหมด',
      shortcutMeetingLabel: 'Meeting Bar',
      floatingHidden: 'ซ่อนแถบอยู่',
      floatingVisible: 'แสดงแถบอยู่',
      floatingTitleHidden: 'Hidden Control: กำลังซ่อนแถบ (คลิกเพื่อแสดง / ลากเพื่อย้าย)',
      floatingTitleVisible: 'Hidden Control: แสดงปกติ (คลิกเพื่อซ่อน / ลากเพื่อย้าย)',
      savedBadge: 'บันทึกแล้ว',
      sectionLanguageTitle: 'ภาษา (Language)',
      sectionLanguageDesc: 'เลือกภาษาที่แสดงในหน้า Popup, Options และปุ่มลอยบนหน้าจอ',
      langEnglishName: 'English (Default)',
      langEnglishDesc: 'แสดงผลเมนูทั้งหมดเป็นภาษาอังกฤษ (ค่าเริ่มต้น)',
      langThaiName: 'ไทย (Thai)',
      langThaiDesc: 'แสดงผลเมนูทั้งหมดเป็นภาษาไทย',
      sectionGeneralTitle: 'การตั้งค่าทั่วไปและแถบที่ต้องการซ่อน',
      sectionGeneralDesc: 'เปิด/ปิดการทำงานหลักและเลือกแถบของ Microsoft Teams ที่ต้องการซ่อน',
      optMasterTitle: 'เปิดใช้งานส่วนขยาย (Enable Extension)',
      optMasterDesc: 'สวิตช์หลักสำหรับควบคุมการซ่อนแถบและฟีเจอร์ทั้งหมดบน Microsoft Teams',
      sectionBehaviorTitle: 'พฤติกรรมและการแสดงผลเพิ่มเติม',
      sectionBehaviorDesc: 'ปรับแต่งโหมดไร้ขอบขาว, การเลื่อนแสดงแถบ, ซ่อนเมาส์อัตโนมัติ และปุ่มลอย',
      sectionActionsTitle: 'รีเซ็ตและคีย์ลัด',
      sectionActionsDesc: 'รีเซ็ตตำแหน่งปุ่มลอยหรือคืนค่าการตั้งค่าทั้งหมดเป็นค่าเริ่มต้น',
      btnResetPos: 'รีเซ็ตตำแหน่งปุ่มลอย',
      btnResetAll: 'คืนค่าเริ่มต้นทั้งหมด',
      shortcutsNote: 'สามารถปรับแต่งคีย์ลัดได้ที่หน้า chrome://extensions/shortcuts',
      resetPosDone: 'รีเซ็ตตำแหน่งปุ่มลอยแล้ว',
      resetAllDone: 'คืนค่าเริ่มต้นทั้งหมดแล้ว'
    }
  };

  function normalizeLanguage(lang) {
    return lang === 'th' ? 'th' : DEFAULT_LANGUAGE;
  }

  function t(lang, key) {
    const normalized = normalizeLanguage(lang);
    const dict = translations[normalized] || translations[DEFAULT_LANGUAGE];
    if (Object.prototype.hasOwnProperty.call(dict, key)) {
      return dict[key];
    }
    if (Object.prototype.hasOwnProperty.call(translations[DEFAULT_LANGUAGE], key)) {
      return translations[DEFAULT_LANGUAGE][key];
    }
    return key;
  }

  function applyTranslations(lang, root) {
    const normalized = normalizeLanguage(lang);
    const scope = root || (typeof document !== 'undefined' ? document : null);
    if (!scope) return;

    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = normalized;
    }

    const textNodes = scope.querySelectorAll('[data-i18n]');
    for (const node of textNodes) {
      const key = node.getAttribute('data-i18n');
      if (key) {
        node.textContent = t(normalized, key);
      }
    }

    const titleNodes = scope.querySelectorAll('[data-i18n-title]');
    for (const node of titleNodes) {
      const key = node.getAttribute('data-i18n-title');
      if (key) {
        node.title = t(normalized, key);
      }
    }
  }

  globalThis.MTHC_I18N = {
    DEFAULT_LANGUAGE,
    SUPPORTED_LANGUAGES,
    translations,
    normalizeLanguage,
    t,
    applyTranslations
  };
})();
