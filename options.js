const STORAGE_KEY = 'mthcSettings';
const POS_STORAGE_KEY = 'mthcFloatingPos';

const DEFAULT_SETTINGS = {
  enabled: true,
  hideMeetingBar: true,
  hideTopBar: true,
  hideLeftBar: true,
  hoverReveal: true,
  showFloatingBtn: true,
  focusEdgeToEdge: true,
  hideMeetingInFullscreen: true,
  autoHideCursor: true,
  language: 'en'
};

let currentSettings = { ...DEFAULT_SETTINGS };
let savedTimer = null;

const el = {
  langEn: document.getElementById('lang-en'),
  langTh: document.getElementById('lang-th'),
  langCardEn: document.getElementById('lang-card-en'),
  langCardTh: document.getElementById('lang-card-th'),
  enabled: document.getElementById('opt-enabled'),
  meeting: document.getElementById('opt-meeting'),
  top: document.getElementById('opt-top'),
  left: document.getElementById('opt-left'),
  focusEdge: document.getElementById('opt-focus-edge'),
  fullscreenHide: document.getElementById('opt-fullscreen-hide'),
  hover: document.getElementById('opt-hover'),
  autoCursor: document.getElementById('opt-auto-cursor'),
  floating: document.getElementById('opt-floating'),
  btnResetPos: document.getElementById('btn-reset-pos'),
  btnResetAll: document.getElementById('btn-reset-all'),
  savedBadge: document.getElementById('saved-badge')
};

function getStorageArea() {
  return chrome.storage && chrome.storage.sync ? chrome.storage.sync : chrome.storage.local;
}

async function loadSettings() {
  const area = getStorageArea();
  try {
    const data = await area.get(STORAGE_KEY);
    return { ...DEFAULT_SETTINGS, ...(data && data[STORAGE_KEY] ? data[STORAGE_KEY] : {}) };
  } catch (err) {
    if (area !== chrome.storage.local && chrome.storage && chrome.storage.local) {
      const fallback = await chrome.storage.local.get(STORAGE_KEY);
      return { ...DEFAULT_SETTINGS, ...(fallback && fallback[STORAGE_KEY] ? fallback[STORAGE_KEY] : {}) };
    }
    return { ...DEFAULT_SETTINGS };
  }
}

function showSavedFeedback(key = 'savedBadge') {
  const i18n = globalThis.MTHC_I18N;
  const lang = i18n ? i18n.normalizeLanguage(currentSettings.language) : 'en';
  el.savedBadge.textContent = i18n ? i18n.t(lang, key) : 'Saved';
  el.savedBadge.classList.add('visible');

  if (savedTimer) clearTimeout(savedTimer);
  savedTimer = setTimeout(() => {
    savedTimer = null;
    el.savedBadge.classList.remove('visible');
  }, 1800);
}

async function updateSettings(patch) {
  currentSettings = { ...currentSettings, ...patch };
  render();

  const area = getStorageArea();
  try {
    await area.set({ [STORAGE_KEY]: currentSettings });
  } catch (err) {
    if (area !== chrome.storage.local && chrome.storage && chrome.storage.local) {
      await chrome.storage.local.set({ [STORAGE_KEY]: currentSettings });
    }
  }
  showSavedFeedback('savedBadge');
}

function render() {
  const i18n = globalThis.MTHC_I18N;
  const lang = i18n ? i18n.normalizeLanguage(currentSettings.language) : 'en';

  el.langEn.checked = lang === 'en';
  el.langTh.checked = lang === 'th';
  el.langCardEn.classList.toggle('selected', lang === 'en');
  el.langCardTh.classList.toggle('selected', lang === 'th');

  el.enabled.checked = Boolean(currentSettings.enabled);
  el.meeting.checked = Boolean(currentSettings.hideMeetingBar);
  el.top.checked = Boolean(currentSettings.hideTopBar);
  el.left.checked = Boolean(currentSettings.hideLeftBar);
  el.focusEdge.checked = Boolean(currentSettings.focusEdgeToEdge);
  el.fullscreenHide.checked = Boolean(currentSettings.hideMeetingInFullscreen);
  el.hover.checked = Boolean(currentSettings.hoverReveal);
  el.autoCursor.checked = Boolean(currentSettings.autoHideCursor);
  el.floating.checked = Boolean(currentSettings.showFloatingBtn);

  if (i18n) {
    i18n.applyTranslations(lang, document);
  }
}

function bindEvents() {
  el.langEn.addEventListener('change', () => {
    if (el.langEn.checked) updateSettings({ language: 'en' });
  });
  el.langTh.addEventListener('change', () => {
    if (el.langTh.checked) updateSettings({ language: 'th' });
  });

  el.enabled.addEventListener('change', () => {
    updateSettings({ enabled: el.enabled.checked });
  });
  el.meeting.addEventListener('change', () => {
    updateSettings({ hideMeetingBar: el.meeting.checked });
  });
  el.top.addEventListener('change', () => {
    updateSettings({ hideTopBar: el.top.checked });
  });
  el.left.addEventListener('change', () => {
    updateSettings({ hideLeftBar: el.left.checked });
  });
  el.focusEdge.addEventListener('change', () => {
    updateSettings({ focusEdgeToEdge: el.focusEdge.checked });
  });
  el.fullscreenHide.addEventListener('change', () => {
    updateSettings({ hideMeetingInFullscreen: el.fullscreenHide.checked });
  });
  el.hover.addEventListener('change', () => {
    updateSettings({ hoverReveal: el.hover.checked });
  });
  el.autoCursor.addEventListener('change', () => {
    updateSettings({ autoHideCursor: el.autoCursor.checked });
  });
  el.floating.addEventListener('change', () => {
    updateSettings({ showFloatingBtn: el.floating.checked });
  });

  el.btnResetPos.addEventListener('click', async () => {
    try {
      if (chrome.storage && chrome.storage.local) {
        await chrome.storage.local.remove(POS_STORAGE_KEY);
      }
    } catch (_) {
      // Ignore storage error
    }
    showSavedFeedback('resetPosDone');
  });

  el.btnResetAll.addEventListener('click', async () => {
    await updateSettings({ ...DEFAULT_SETTINGS });
    showSavedFeedback('resetAllDone');
  });

  chrome.storage.onChanged.addListener((changes) => {
    if (changes && changes[STORAGE_KEY] && changes[STORAGE_KEY].newValue) {
      currentSettings = { ...DEFAULT_SETTINGS, ...changes[STORAGE_KEY].newValue };
      render();
    }
  });
}

async function init() {
  currentSettings = await loadSettings();
  render();
  bindEvents();
}

init();
