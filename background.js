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

function getStorageArea() {
  return chrome.storage && chrome.storage.sync ? chrome.storage.sync : chrome.storage.local;
}

async function getSettings() {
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

async function saveSettings(partial) {
  const current = await getSettings();
  const next = { ...current, ...partial };
  const area = getStorageArea();
  try {
    await area.set({ [STORAGE_KEY]: next });
  } catch (err) {
    if (area !== chrome.storage.local && chrome.storage && chrome.storage.local) {
      await chrome.storage.local.set({ [STORAGE_KEY]: next });
    }
  }
  await updateBadge(next);
  return next;
}

async function updateBadge(settings) {
  const s = settings || (await getSettings());
  const hasAnyFeature = Boolean(
    s.hideMeetingBar || s.hideTopBar || s.hideLeftBar || s.focusEdgeToEdge || s.hideMeetingInFullscreen || s.autoHideCursor
  );
  const isActive = Boolean(s.enabled && hasAnyFeature);

  try {
    await chrome.action.setBadgeText({ text: isActive ? 'ON' : '' });
    if (isActive) {
      await chrome.action.setBadgeBackgroundColor({ color: '#5B5FC7' });
      if (chrome.action.setBadgeTextColor) {
        await chrome.action.setBadgeTextColor({ color: '#FFFFFF' });
      }
    }
  } catch (err) {
    // Ignore badge API errors during transient service worker states
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  const area = getStorageArea();
  try {
    const existing = await area.get(STORAGE_KEY);
    if (!existing || !existing[STORAGE_KEY]) {
      await area.set({ [STORAGE_KEY]: { ...DEFAULT_SETTINGS } });
    }
  } catch (err) {
    // Fallback handled by getSettings
  }
  const settings = await getSettings();
  await updateBadge(settings);
});

chrome.runtime.onStartup.addListener(async () => {
  const settings = await getSettings();
  await updateBadge(settings);
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes && changes[STORAGE_KEY] && changes[STORAGE_KEY].newValue) {
    updateBadge({ ...DEFAULT_SETTINGS, ...changes[STORAGE_KEY].newValue });
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  const current = await getSettings();

  if (command === 'toggle-all') {
    const nextEnabled = !current.enabled;
    const patch = { enabled: nextEnabled };
    if (nextEnabled && !current.hideMeetingBar && !current.hideTopBar && !current.hideLeftBar) {
      patch.hideMeetingBar = true;
    }
    await saveSettings(patch);
  } else if (command === 'toggle-meeting-bar') {
    if (!current.enabled) {
      await saveSettings({ enabled: true, hideMeetingBar: true });
    } else {
      await saveSettings({ hideMeetingBar: !current.hideMeetingBar });
    }
  }
});
