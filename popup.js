const STORAGE_KEY = 'mthcSettings';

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

const TEAMS_HOSTS = ['teams.microsoft.com', 'teams.cloud.microsoft', 'teams.live.com'];

let currentSettings = { ...DEFAULT_SETTINGS };
let activeTabId = null;
let lastTabStatusKey = 'statusChecking';
let lastTabStatusClass = 'status-badge';

const el = {
  enabled: document.getElementById('toggle-enabled'),
  meeting: document.getElementById('toggle-meeting'),
  top: document.getElementById('toggle-top'),
  left: document.getElementById('toggle-left'),
  hover: document.getElementById('toggle-hover'),
  floating: document.getElementById('toggle-floating'),
  focusEdge: document.getElementById('toggle-focus-edge'),
  fullscreenHide: document.getElementById('toggle-fullscreen-hide'),
  autoCursor: document.getElementById('toggle-auto-cursor'),
  controlsList: document.getElementById('controls-list'),
  tabStatus: document.getElementById('tab-status'),
  btnRescan: document.getElementById('btn-rescan'),
  btnOptions: document.getElementById('btn-options'),
  pillMeeting: document.getElementById('pill-meeting'),
  pillTop: document.getElementById('pill-top'),
  pillLeft: document.getElementById('pill-left'),
  presetAll: document.getElementById('preset-all'),
  presetMeeting: document.getElementById('preset-meeting'),
  presetShow: document.getElementById('preset-show')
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
    if (area !== chrome.storage.local && chrome.storage.local) {
      const fallback = await chrome.storage.local.get(STORAGE_KEY);
      return { ...DEFAULT_SETTINGS, ...(fallback && fallback[STORAGE_KEY] ? fallback[STORAGE_KEY] : {}) };
    }
    return { ...DEFAULT_SETTINGS };
  }
}

async function updateSettings(patch) {
  currentSettings = { ...currentSettings, ...patch };
  renderSettings();

  const area = getStorageArea();
  try {
    await area.set({ [STORAGE_KEY]: currentSettings });
  } catch (err) {
    if (area !== chrome.storage.local && chrome.storage.local) {
      await chrome.storage.local.set({ [STORAGE_KEY]: currentSettings });
    }
  }
}

function renderSettings() {
  el.enabled.checked = Boolean(currentSettings.enabled);
  el.meeting.checked = Boolean(currentSettings.hideMeetingBar);
  el.top.checked = Boolean(currentSettings.hideTopBar);
  el.left.checked = Boolean(currentSettings.hideLeftBar);
  el.hover.checked = Boolean(currentSettings.hoverReveal);
  el.floating.checked = Boolean(currentSettings.showFloatingBtn);
  el.focusEdge.checked = Boolean(currentSettings.focusEdgeToEdge);
  el.fullscreenHide.checked = Boolean(currentSettings.hideMeetingInFullscreen);
  el.autoCursor.checked = Boolean(currentSettings.autoHideCursor);

  el.controlsList.classList.toggle('disabled', !currentSettings.enabled);

  const isAllPreset =
    currentSettings.enabled &&
    currentSettings.hideMeetingBar &&
    currentSettings.hideTopBar &&
    currentSettings.hideLeftBar;
  const isMeetingPreset =
    currentSettings.enabled &&
    currentSettings.hideMeetingBar &&
    !currentSettings.hideTopBar &&
    !currentSettings.hideLeftBar;
  const isShowPreset =
    !currentSettings.enabled ||
    (!currentSettings.hideMeetingBar && !currentSettings.hideTopBar && !currentSettings.hideLeftBar);

  el.presetAll.classList.toggle('active', isAllPreset);
  el.presetMeeting.classList.toggle('active', isMeetingPreset);
  el.presetShow.classList.toggle('active', isShowPreset);

  const i18n = globalThis.MTHC_I18N;
  if (i18n) {
    const lang = i18n.normalizeLanguage(currentSettings.language);
    i18n.applyTranslations(lang, document);
    el.tabStatus.textContent = i18n.t(lang, lastTabStatusKey);
    el.tabStatus.className = lastTabStatusClass;
  }
}

function setTabStatus(key, badgeClass) {
  lastTabStatusKey = key;
  lastTabStatusClass = badgeClass;
  const i18n = globalThis.MTHC_I18N;
  const lang = i18n ? i18n.normalizeLanguage(currentSettings.language) : 'en';
  el.tabStatus.textContent = i18n ? i18n.t(lang, key) : key;
  el.tabStatus.className = badgeClass;
}

function renderDetected(detected) {
  el.pillMeeting.classList.toggle('found', Boolean(detected && detected.meetingBar));
  el.pillTop.classList.toggle('found', Boolean(detected && detected.topBar));
  el.pillLeft.classList.toggle('found', Boolean(detected && detected.leftBar));
}

function isTeamsUrl(url) {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return TEAMS_HOSTS.some((h) => host === h || host.endsWith('.' + h));
  } catch (e) {
    return false;
  }
}

async function queryActiveTab(messageType) {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs && tabs[0];
    if (!tab || !tab.id || !isTeamsUrl(tab.url)) {
      activeTabId = null;
      setTabStatus('statusNotTeams', 'status-badge inactive');
      el.btnRescan.disabled = true;
      renderDetected(null);
      return;
    }

    activeTabId = tab.id;
    el.btnRescan.disabled = false;

    const response = await chrome.tabs.sendMessage(tab.id, { type: messageType });
    if (response && response.detected) {
      setTabStatus('statusConnected', 'status-badge connected');
      renderDetected(response.detected);
    } else {
      setTabStatus('statusWaiting', 'status-badge inactive');
      renderDetected(null);
    }
  } catch (err) {
    setTabStatus('statusRefreshNeeded', 'status-badge inactive');
    renderDetected(null);
  }
}

function bindEvents() {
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
  el.hover.addEventListener('change', () => {
    updateSettings({ hoverReveal: el.hover.checked });
  });
  el.floating.addEventListener('change', () => {
    updateSettings({ showFloatingBtn: el.floating.checked });
  });
  el.focusEdge.addEventListener('change', () => {
    updateSettings({ focusEdgeToEdge: el.focusEdge.checked });
  });
  el.fullscreenHide.addEventListener('change', () => {
    updateSettings({ hideMeetingInFullscreen: el.fullscreenHide.checked });
  });
  el.autoCursor.addEventListener('change', () => {
    updateSettings({ autoHideCursor: el.autoCursor.checked });
  });

  el.presetAll.addEventListener('click', () => {
    updateSettings({
      enabled: true,
      hideMeetingBar: true,
      hideTopBar: true,
      hideLeftBar: true
    });
  });

  el.presetMeeting.addEventListener('click', () => {
    updateSettings({
      enabled: true,
      hideMeetingBar: true,
      hideTopBar: false,
      hideLeftBar: false
    });
  });

  el.presetShow.addEventListener('click', () => {
    updateSettings({ enabled: false });
  });

  el.btnRescan.addEventListener('click', () => {
    if (activeTabId !== null) {
      queryActiveTab('MTHC_RESCAN');
    }
  });

  if (el.btnOptions) {
    el.btnOptions.addEventListener('click', () => {
      if (chrome.runtime && typeof chrome.runtime.openOptionsPage === 'function') {
        chrome.runtime.openOptionsPage();
      }
    });
  }

  chrome.storage.onChanged.addListener((changes) => {
    if (changes && changes[STORAGE_KEY] && changes[STORAGE_KEY].newValue) {
      currentSettings = { ...DEFAULT_SETTINGS, ...changes[STORAGE_KEY].newValue };
      renderSettings();
    }
  });
}

async function init() {
  currentSettings = await loadSettings();
  renderSettings();
  bindEvents();
  await queryActiveTab('MTHC_GET_STATUS');
}

init();
