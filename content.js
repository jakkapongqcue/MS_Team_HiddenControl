(() => {
  if (window.__MTHC_INITIALIZED__) {
    return;
  }
  window.__MTHC_INITIALIZED__ = true;

  const STORAGE_KEY = 'mthcSettings';
  const POS_STORAGE_KEY = 'mthcFloatingPos';
  const HOVER_HIDE_DELAY_MS = 450;
  const CURSOR_HIDE_DELAY_MS = 450;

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

  let settings = { ...DEFAULT_SETTINGS };

  const tracked = {
    topBar: null,
    leftBar: null,
    meetingBar: null
  };

  const childFrameDetected = {
    topBar: false,
    leftBar: false,
    meetingBar: false,
    focusOnContent: false
  };

  const originalInlineStyles = new WeakMap();
  const activeRolePatches = {
    topBar: [],
    leftBar: [],
    meetingBar: [],
    focusEdge: []
  };
  const markedFocusNodes = new Set();
  let localFocusActive = false;

  let hoverZoneEl = null;
  let floatingBtnEl = null;
  let floatingBtnPos = null;
  let revealHideTimer = null;
  let scanTimer = null;
  let isRevealed = false;
  let hoverListenersAttached = false;
  let lastMouseY = 9999;
  let lastHoverRevealForMeeting = null;
  let cursorHideTimer = null;
  let isCursorHidden = false;
  let cursorListenersAttached = false;
  let lastPointerTarget = null;
  let lastFullscreenState = false;
  let parentFullscreenState = false;

  const isTopFrame = (() => {
    try {
      return window === window.top;
    } catch (e) {
      return false;
    }
  })();

  function getStorageArea() {
    if (typeof chrome !== 'undefined' && chrome.storage) {
      return chrome.storage.sync || chrome.storage.local;
    }
    return null;
  }

  async function loadSettings() {
    const area = getStorageArea();
    if (!area) return { ...DEFAULT_SETTINGS };
    try {
      const data = await area.get(STORAGE_KEY);
      return { ...DEFAULT_SETTINGS, ...(data && data[STORAGE_KEY] ? data[STORAGE_KEY] : {}) };
    } catch (err) {
      if (chrome.storage && chrome.storage.local && area !== chrome.storage.local) {
        try {
          const fallback = await chrome.storage.local.get(STORAGE_KEY);
          return { ...DEFAULT_SETTINGS, ...(fallback && fallback[STORAGE_KEY] ? fallback[STORAGE_KEY] : {}) };
        } catch (_) {
          return { ...DEFAULT_SETTINGS };
        }
      }
      return { ...DEFAULT_SETTINGS };
    }
  }

  async function saveSettings(patch) {
    settings = { ...settings, ...patch };
    const area = getStorageArea();
    if (!area) return;
    try {
      await area.set({ [STORAGE_KEY]: settings });
    } catch (err) {
      if (chrome.storage && chrome.storage.local && area !== chrome.storage.local) {
        try {
          await chrome.storage.local.set({ [STORAGE_KEY]: settings });
        } catch (_) {
          // Ignore storage fallback error
        }
      }
    }
  }

  async function loadFloatingPos() {
    if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
      return null;
    }
    try {
      const data = await chrome.storage.local.get(POS_STORAGE_KEY);
      const pos = data && data[POS_STORAGE_KEY];
      if (pos && typeof pos.left === 'number' && typeof pos.top === 'number') {
        return { left: pos.left, top: pos.top };
      }
    } catch (_) {
      // Ignore storage read error
    }
    return null;
  }

  async function saveFloatingPos(pos) {
    if (!pos || typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
      return;
    }
    try {
      await chrome.storage.local.set({ [POS_STORAGE_KEY]: pos });
    } catch (_) {
      // Ignore storage write error
    }
  }

  function isSafeTarget(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el === document.documentElement || el === document.body) return false;

    const id = el.id || '';
    if (id === 'app' || id === 'root' || id === 'outer-shell') return false;
    if (id.startsWith('mthc-')) return false;

    if (
      el.querySelector(
        'video, [data-tid="calling-stage"], [data-tid="meeting-stage"], [data-tid="call-stage"], [data-tid="stage-layout"]'
      )
    ) {
      return false;
    }

    return true;
  }

  function getRect(el) {
    if (!el || typeof el.getBoundingClientRect !== 'function') {
      return { top: 0, left: 0, width: 0, height: 0, bottom: 0, right: 0 };
    }
    return el.getBoundingClientRect();
  }

  function climbTopWrapper(startEl) {
    let best = null;
    let node = startEl;
    while (node && node.isConnected && isSafeTarget(node)) {
      const display = window.getComputedStyle(node).display;
      if (display === 'contents') {
        node = node.parentElement;
        continue;
      }
      const rect = getRect(node);
      if (rect.height > 100 || rect.top > 24) {
        break;
      }
      if (rect.width >= window.innerWidth * 0.45 && rect.height >= 24 && rect.height <= 100) {
        best = node;
      }
      node = node.parentElement;
    }
    return best;
  }

  function climbLeftWrapper(startEl, topBarEl) {
    let best = null;
    let node = startEl;
    while (
      node &&
      node.isConnected &&
      isSafeTarget(node) &&
      node !== topBarEl &&
      (!topBarEl || !node.contains(topBarEl))
    ) {
      const display = window.getComputedStyle(node).display;
      if (display === 'contents') {
        node = node.parentElement;
        continue;
      }
      const rect = getRect(node);
      if (rect.width > 120 || rect.left > 24) {
        break;
      }
      if (rect.width >= 36 && rect.width <= 120 && rect.height >= window.innerHeight * 0.4) {
        best = node;
      }
      node = node.parentElement;
    }
    return best;
  }

  function findTopBar() {
    if (tracked.topBar && tracked.topBar.isConnected) {
      return tracked.topBar;
    }
    tracked.topBar = null;

    const explicitSelectors = [
      '[data-tid="title-bar"]',
      '[data-tid="titlebar-wrapper"]',
      '[data-tid="app-header"]',
      '#titlebar',
      '#app-header',
      'header[role="banner"]',
      '[role="banner"]'
    ];

    for (const sel of explicitSelectors) {
      const candidates = document.querySelectorAll(sel);
      for (const el of candidates) {
        if (!isSafeTarget(el)) continue;
        const wrapped = climbTopWrapper(el);
        if (wrapped) return wrapped;
        const rect = getRect(el);
        if (rect.height >= 24 && rect.height <= 100 && rect.top <= 24 && rect.width >= window.innerWidth * 0.45) {
          return el;
        }
      }
    }

    const anchorSelectors = [
      '#ms-searchux-input',
      '[data-tid="AUTOSUGGEST_INPUT"]',
      'input[placeholder*="Search" i]',
      'input[aria-label*="Search" i]',
      '#O365_MainLink_NavMenu',
      '[data-tid*="waffle"]',
      'button[aria-label*="App launcher" i]'
    ];

    for (const sel of anchorSelectors) {
      const anchor = document.querySelector(sel);
      if (!anchor) continue;
      const wrapped = climbTopWrapper(anchor.parentElement);
      if (wrapped) return wrapped;
    }

    return null;
  }

  function findLeftBar(topBarEl) {
    if (tracked.leftBar && tracked.leftBar.isConnected) {
      return tracked.leftBar;
    }
    tracked.leftBar = null;

    const explicitSelectors = [
      '[data-tid="app-bar-wrapper"]',
      '[data-tid="app-bar"]',
      '#teams-app-bar',
      'nav[aria-label*="App bar" i]',
      '[role="navigation"][data-tid*="app-bar"]'
    ];

    for (const sel of explicitSelectors) {
      const candidates = document.querySelectorAll(sel);
      for (const el of candidates) {
        if (!isSafeTarget(el)) continue;
        if (el === topBarEl || (topBarEl && el.contains(topBarEl))) continue;
        const wrapped = climbLeftWrapper(el, topBarEl);
        if (wrapped) return wrapped;
        const rect = getRect(el);
        if (rect.width >= 36 && rect.width <= 120 && rect.left <= 24 && rect.height >= window.innerHeight * 0.4) {
          return el;
        }
      }
    }

    const navCandidates = document.querySelectorAll('[role="navigation"], nav, [data-tid*="app-bar-link"]');
    for (const item of navCandidates) {
      const wrapped = climbLeftWrapper(item, topBarEl);
      if (wrapped) return wrapped;
    }

    return null;
  }

  function climbMeetingWrapper(startEl, topBarEl, leftBarEl) {
    let best = null;
    let node = startEl;
    while (
      node &&
      isSafeTarget(node) &&
      node !== topBarEl &&
      node !== leftBarEl &&
      (!topBarEl || !node.contains(topBarEl)) &&
      (!leftBarEl || !node.contains(leftBarEl))
    ) {
      const rect = getRect(node);
      if (rect.height > 110) {
        break;
      }
      if (rect.height >= 32 && rect.height <= 110 && rect.width >= 260) {
        best = node;
      }
      node = node.parentElement;
    }
    return best;
  }

  function findMeetingBar(topBarEl, leftBarEl) {
    if (tracked.meetingBar && tracked.meetingBar.isConnected) {
      return tracked.meetingBar;
    }
    tracked.meetingBar = null;

    const explicitSelectors = [
      '[data-tid="calling-unified-bar"]',
      '[data-tid="ubar"]',
      '[data-tid="meeting-toolbar"]',
      '[data-tid="calling-controls"]',
      '[data-tid="call-controls"]',
      '#calling-unified-bar'
    ];

    for (const sel of explicitSelectors) {
      const el = document.querySelector(sel);
      if (!el || !isSafeTarget(el)) continue;
      if (el === topBarEl || el === leftBarEl) continue;
      const wrapped = climbMeetingWrapper(el, topBarEl, leftBarEl);
      if (wrapped) return wrapped;
      const rect = getRect(el);
      if (rect.height >= 32 && rect.height <= 110 && rect.width >= 260) {
        return el;
      }
    }

    const anchorSelectors = [
      '#hangup-button',
      '[data-tid="hangup-button"]',
      '[data-tid*="hangup"]',
      '#microphone-button',
      '[data-tid="microphone-button"]',
      '[data-tid="toggle-mute"]',
      '#video-button',
      '[data-tid="video-button"]',
      '[data-tid="toggle-video"]',
      '#share-button',
      '[data-tid="share-button"]',
      '[data-tid="call-share-button"]',
      '[data-tid="call-duration"]'
    ];

    for (const sel of anchorSelectors) {
      const anchor = document.querySelector(sel);
      if (!anchor) continue;
      const wrapped = climbMeetingWrapper(anchor, topBarEl, leftBarEl);
      if (wrapped) return wrapped;
    }

    const meetingLabelRe = /\b(leave|mic|mute|unmute|camera|video|share|chat|people|raise|react)\b|(ออก|ไมค์|กล้อง|แชร์|ยกมือ|ปฏิกิริยา)/i;
    const toolbars = document.querySelectorAll('[role="toolbar"]');
    for (const tb of toolbars) {
      if (!isSafeTarget(tb) || tb === topBarEl || tb === leftBarEl) continue;
      const buttons = tb.querySelectorAll('button, [role="button"]');
      let matchCount = 0;
      for (const btn of buttons) {
        const label =
          (btn.getAttribute('aria-label') || '') +
          ' ' +
          (btn.getAttribute('title') || '') +
          ' ' +
          (btn.textContent || '');
        if (meetingLabelRe.test(label)) {
          matchCount += 1;
        }
      }
      if (matchCount >= 2) {
        const wrapped = climbMeetingWrapper(tb, topBarEl, leftBarEl);
        if (wrapped) return wrapped;
      }
    }

    return null;
  }

  function splitCssTracks(trackStr) {
    const tracks = [];
    let current = '';
    let depth = 0;
    for (let i = 0; i < trackStr.length; i += 1) {
      const ch = trackStr[i];
      if (ch === '(') depth += 1;
      else if (ch === ')' && depth > 0) depth -= 1;

      if (/\s/.test(ch) && depth === 0) {
        if (current) {
          tracks.push(current);
          current = '';
        }
      } else {
        current += ch;
      }
    }
    if (current) tracks.push(current);
    return tracks;
  }

  function patchStyle(role, target, prop, value, priority = 'important') {
    if (!target || !target.style) return;

    let propMap = originalInlineStyles.get(target);
    if (!propMap) {
      propMap = new Map();
      originalInlineStyles.set(target, propMap);
    }
    if (!propMap.has(prop)) {
      propMap.set(prop, {
        value: target.style.getPropertyValue(prop),
        priority: target.style.getPropertyPriority(prop)
      });
    }

    target.style.setProperty(prop, value, priority);

    const list = activeRolePatches[role];
    if (list && !list.some((entry) => entry.target === target && entry.prop === prop)) {
      list.push({ target, prop });
    }
  }

  function restoreOriginalProp(target, prop) {
    const propMap = originalInlineStyles.get(target);
    if (!propMap || !propMap.has(prop)) return;
    const orig = propMap.get(prop);
    if (orig.value) {
      target.style.setProperty(prop, orig.value, orig.priority || '');
    } else {
      target.style.removeProperty(prop);
    }
  }

  function restoreRolePatches(role) {
    const entries = activeRolePatches[role];
    if (!entries || entries.length === 0) return;
    activeRolePatches[role] = [];

    const rolesToReapply = new Set();

    for (const { target, prop } of entries) {
      restoreOriginalProp(target, prop);

      let stillPatchedByOther = false;
      for (const [otherRole, list] of Object.entries(activeRolePatches)) {
        if (list.some((e) => e.target === target && e.prop === prop)) {
          stillPatchedByOther = true;
          rolesToReapply.add(otherRole);
        }
      }

      if (!stillPatchedByOther) {
        const propMap = originalInlineStyles.get(target);
        if (propMap) {
          propMap.delete(prop);
          if (propMap.size === 0) {
            originalInlineStyles.delete(target);
          }
        }
      }
    }

    for (const otherRole of rolesToReapply) {
      const otherEl = tracked[otherRole];
      if (otherEl && otherEl.isConnected && otherEl.getAttribute('data-mthc-hidden') === otherRole) {
        const w = parseFloat(otherEl.dataset.mthcOrigWidth || '0');
        const h = parseFloat(otherEl.dataset.mthcOrigHeight || '0');
        applyLayoutCollapse(otherEl, otherRole, w, h);
      }
    }
  }

  function applyLayoutCollapse(el, role, origWidth, origHeight) {
    if (!el || !el.isConnected) return;

    const isCol = role === 'leftBar';
    const axis = isCol ? 'grid-template-columns' : 'grid-template-rows';
    const camelProp = isCol ? 'gridTemplateColumns' : 'gridTemplateRows';
    const maxPx = isCol ? 120 : 110;
    const expectedSize = isCol ? origWidth : origHeight;

    let ancestor = el.parentElement;
    for (let depth = 0; depth < 3 && ancestor && ancestor !== document.body && ancestor !== document.documentElement; depth += 1) {
      const cs = window.getComputedStyle(ancestor);
      if (cs.display === 'grid' || cs.display === 'inline-grid') {
        const rawTemplate = ancestor.style.getPropertyValue(axis) || cs[camelProp];
        if (rawTemplate && rawTemplate !== 'none') {
          const tracks = splitCssTracks(rawTemplate);
          if (tracks.length >= 2) {
            let bestIndex = -1;
            let bestDiff = Infinity;
            let firstSmallIndex = -1;

            for (let i = 0; i < tracks.length; i += 1) {
              const m = tracks[i].match(/^(\d+(?:\.\d+)?)px$/);
              if (!m) continue;
              const val = parseFloat(m[1]);
              if (val > 0 && val <= maxPx) {
                if (firstSmallIndex === -1) firstSmallIndex = i;
                if (expectedSize > 0) {
                  const diff = Math.abs(val - expectedSize);
                  if (diff <= 16 && diff < bestDiff) {
                    bestDiff = diff;
                    bestIndex = i;
                  }
                }
              }
            }

            const targetIndex = bestIndex !== -1 ? bestIndex : firstSmallIndex;
            if (targetIndex !== -1) {
              const siblings = Array.from(ancestor.children).filter((sib) => sib !== el);
              const hasExplicitSiblingRow = siblings.some((sib) => {
                const scs = window.getComputedStyle(sib);
                return scs.gridRowStart && scs.gridRowStart !== 'auto';
              });
              const hasAutoVisibleSibling = siblings.some((sib) => {
                if (sib.hasAttribute('data-mthc-hidden')) return false;
                const scs = window.getComputedStyle(sib);
                return scs.display !== 'none' && (!scs.gridRowStart || scs.gridRowStart === 'auto');
              });
              const shouldRemoveTrack =
                role === 'meetingBar' &&
                settings.hoverReveal &&
                ancestor === el.parentElement &&
                !hasExplicitSiblingRow &&
                hasAutoVisibleSibling;

              if (shouldRemoveTrack) {
                tracks.splice(targetIndex, 1);
                const hasFr = tracks.some((t) => /\d(?:\.\d+)?fr\b/i.test(t));
                if (!hasFr) {
                  if (tracks.length === 1) {
                    tracks[0] = 'minmax(0, 1fr)';
                  } else {
                    let largestIdx = -1;
                    let largestVal = -1;
                    for (let i = 0; i < tracks.length; i += 1) {
                      const m = tracks[i].match(/^(\d+(?:\.\d+)?)px$/);
                      if (m) {
                        const v = parseFloat(m[1]);
                        if (v > largestVal) {
                          largestVal = v;
                          largestIdx = i;
                        }
                      }
                    }
                    if (largestIdx !== -1) {
                      tracks[largestIdx] = 'minmax(0, 1fr)';
                    }
                  }
                }
              } else {
                tracks[targetIndex] = '0px';

                const hasRemainingFr = tracks.some(
                  (t, idx) => idx !== targetIndex && /\d(?:\.\d+)?fr\b/i.test(t)
                );

                if (!hasRemainingFr) {
                  let largestIdx = -1;
                  let largestVal = -1;
                  for (let i = 0; i < tracks.length; i += 1) {
                    if (i === targetIndex) continue;
                    const m = tracks[i].match(/^(\d+(?:\.\d+)?)px$/);
                    if (m) {
                      const v = parseFloat(m[1]);
                      if (v > largestVal) {
                        largestVal = v;
                        largestIdx = i;
                      }
                    }
                  }
                  if (largestIdx !== -1) {
                    tracks[largestIdx] = 'minmax(0, 1fr)';
                  }
                }

                if (ancestor === el.parentElement) {
                  el.setAttribute('data-mthc-grid-child', 'true');
                }
              }

              patchStyle(role, ancestor, axis, tracks.join(' '), 'important');
              break;
            }
          }
        }
      }
      ancestor = ancestor.parentElement;
    }

    const parent = el.parentElement;
    if (!parent || parent === document.body || parent === document.documentElement) return;
    const parentCs = window.getComputedStyle(parent);

    if (role === 'leftBar' && origWidth >= 36) {
      const padLeft = parseFloat(parentCs.paddingLeft) || 0;
      if (Math.abs(padLeft - origWidth) <= 16) {
        patchStyle(role, parent, 'padding-left', '0px', 'important');
      }

      for (const sib of Array.from(parent.children)) {
        if (sib === el) continue;
        const scs = window.getComputedStyle(sib);
        const mLeft = parseFloat(scs.marginLeft) || 0;
        if (Math.abs(mLeft - origWidth) <= 16) {
          patchStyle(role, sib, 'margin-left', '0px', 'important');
        }
        if (scs.position === 'absolute' || scs.position === 'fixed') {
          const sLeft = parseFloat(scs.left) || 0;
          if (Math.abs(sLeft - origWidth) <= 16) {
            patchStyle(role, sib, 'left', '0px', 'important');
            if (Math.abs(getRect(sib).width - (window.innerWidth - origWidth)) <= 20) {
              patchStyle(role, sib, 'width', '100%', 'important');
            }
          }
        }
      }
    } else if (role === 'topBar' && origHeight >= 24) {
      const padTop = parseFloat(parentCs.paddingTop) || 0;
      if (Math.abs(padTop - origHeight) <= 16) {
        patchStyle(role, parent, 'padding-top', '0px', 'important');
      }

      for (const sib of Array.from(parent.children)) {
        if (sib === el) continue;
        const scs = window.getComputedStyle(sib);
        const mTop = parseFloat(scs.marginTop) || 0;
        if (Math.abs(mTop - origHeight) <= 16) {
          patchStyle(role, sib, 'margin-top', '0px', 'important');
        }
        if (scs.position === 'absolute' || scs.position === 'fixed') {
          const sTop = parseFloat(scs.top) || 0;
          if (Math.abs(sTop - origHeight) <= 16) {
            patchStyle(role, sib, 'top', '0px', 'important');
            if (Math.abs(getRect(sib).height - (window.innerHeight - origHeight)) <= 20) {
              patchStyle(role, sib, 'height', '100%', 'important');
            }
          }
        }
      }
    }
  }

  function hideElement(el, role) {
    if (!el || !el.isConnected) return;
    if (el.getAttribute('data-mthc-hidden') === role) {
      return;
    }

    const rect = getRect(el);
    const origWidth = rect.width > 0 ? rect.width : parseFloat(el.dataset.mthcOrigWidth || '0');
    const origHeight = rect.height > 0 ? rect.height : parseFloat(el.dataset.mthcOrigHeight || '0');
    if (origWidth > 0) el.dataset.mthcOrigWidth = String(origWidth);
    if (origHeight > 0) el.dataset.mthcOrigHeight = String(origHeight);

    el.dataset.mthcRole = role;
    el.setAttribute('data-mthc-hidden', role);
    el.removeAttribute('data-mthc-grid-child');

    applyLayoutCollapse(el, role, origWidth, origHeight);
  }

  function showElement(el, role) {
    const effectiveRole = role || (el && (el.getAttribute('data-mthc-hidden') || el.dataset.mthcRole));
    if (el) {
      el.removeAttribute('data-mthc-hidden');
      el.removeAttribute('data-mthc-grid-child');
      el.removeAttribute('data-mthc-revealed');
      el.removeAttribute('data-mthc-hover-mode');
    }
    if (effectiveRole) {
      restoreRolePatches(effectiveRole);
    }
  }

  function clearRevealTimer() {
    if (revealHideTimer) {
      clearTimeout(revealHideTimer);
      revealHideTimer = null;
    }
  }

  function setMeetingRevealed(revealed) {
    isRevealed = revealed;
    if (tracked.meetingBar && tracked.meetingBar.isConnected) {
      if (revealed) {
        tracked.meetingBar.setAttribute('data-mthc-revealed', 'true');
      } else {
        tracked.meetingBar.removeAttribute('data-mthc-revealed');
      }
    }
    if (!revealed && isCursorAutoHideAllowed() && !shouldKeepCursorVisible(lastPointerTarget)) {
      scheduleCursorHide();
    }
  }

  function scheduleHoverHide() {
    if (!isRevealed) return;
    if (revealHideTimer) return;
    revealHideTimer = setTimeout(() => {
      revealHideTimer = null;
      setMeetingRevealed(false);
    }, HOVER_HIDE_DELAY_MS);
  }

  function isPointerOverOpenMenu(target) {
    if (!target || typeof target.closest !== 'function') return false;

    const menuEl = target.closest('[role="menu"], [role="listbox"], [role="menubar"]');
    if (menuEl) {
      if (tracked.meetingBar && menuEl.contains(tracked.meetingBar)) return false;
      if (menuEl.querySelector && menuEl.querySelector('video')) return false;
      return true;
    }

    const dialogEl = target.closest('[role="dialog"]');
    if (dialogEl) {
      if (tracked.meetingBar && dialogEl.contains(tracked.meetingBar)) return false;
      if (
        dialogEl.querySelector &&
        dialogEl.querySelector(
          'video, [data-tid="calling-stage"], [data-tid="meeting-stage"], [data-tid="call-stage"], [data-tid="stage-layout"]'
        )
      ) {
        return false;
      }
      const r = getRect(dialogEl);
      if (r.width > 0 && r.height > 0 && r.width < window.innerWidth * 0.6 && r.height < window.innerHeight * 0.75) {
        return true;
      }
    }

    return false;
  }

  function isPointerInRevealZone(e) {
    const bar = tracked.meetingBar;
    const overBar = Boolean(bar && bar.isConnected && bar.contains(e.target));
    const overMenu = isPointerOverOpenMenu(e.target);
    const barRect = bar && bar.isConnected ? getRect(bar) : { height: 0, bottom: 0 };
    const barBottom = barRect.height > 0 ? Math.min(110, barRect.bottom + 12) : 84;
    const inBand = typeof e.clientY === 'number' && e.clientY >= 2 && e.clientY <= barBottom;
    return overBar || overMenu || inBand;
  }

  function handleRevealMouseMove(e) {
    if (typeof e.clientY === 'number') {
      lastMouseY = e.clientY;
    }
    if (!isRevealed) return;

    if (isPointerInRevealZone(e)) {
      clearRevealTimer();
    } else {
      scheduleHoverHide();
    }
  }

  function handleDocumentMouseLeave() {
    if (isRevealed) {
      scheduleHoverHide();
    }
  }

  function handleWindowMouseOut(e) {
    if (isRevealed && !e.relatedTarget) {
      scheduleHoverHide();
    }
  }

  function handleWindowBlur() {
    if (isRevealed) {
      scheduleHoverHide();
    }
  }

  function handleContentPointerDown(e) {
    if (!isRevealed) return;
    const target = e && e.target;
    const bar = tracked.meetingBar;
    if (bar && bar.isConnected && target && bar.contains(target)) {
      return;
    }
    if (isPointerOverOpenMenu(target)) {
      return;
    }
    if (target && target.closest && target.closest('#mthc-floating-btn')) {
      return;
    }
    if (target && (target === hoverZoneEl || target.id === 'mthc-hover-zone')) {
      return;
    }
    clearRevealTimer();
    setMeetingRevealed(false);
  }

  function attachHoverGlobalListeners() {
    if (hoverListenersAttached) return;
    hoverListenersAttached = true;
    window.addEventListener('mousemove', handleRevealMouseMove, { capture: true, passive: true });
    if (document.documentElement) {
      document.documentElement.addEventListener('mouseleave', handleDocumentMouseLeave);
    }
    window.addEventListener('mouseout', handleWindowMouseOut, { passive: true });
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('pointerdown', handleContentPointerDown, { capture: true, passive: true });
    window.addEventListener('mousedown', handleContentPointerDown, { capture: true, passive: true });
    window.addEventListener('click', handleContentPointerDown, { capture: true, passive: true });
  }

  function detachHoverGlobalListeners() {
    if (!hoverListenersAttached) return;
    hoverListenersAttached = false;
    window.removeEventListener('mousemove', handleRevealMouseMove, { capture: true });
    if (document.documentElement) {
      document.documentElement.removeEventListener('mouseleave', handleDocumentMouseLeave);
    }
    window.removeEventListener('mouseout', handleWindowMouseOut);
    window.removeEventListener('blur', handleWindowBlur);
    window.removeEventListener('pointerdown', handleContentPointerDown, { capture: true });
    window.removeEventListener('mousedown', handleContentPointerDown, { capture: true });
    window.removeEventListener('click', handleContentPointerDown, { capture: true });
  }

  function isCursorAutoHideAllowed() {
    if (!settings.enabled || !settings.autoHideCursor) return false;
    return Boolean(
      (tracked.meetingBar && tracked.meetingBar.isConnected) ||
        childFrameDetected.meetingBar ||
        localFocusActive ||
        document.querySelector('video')
    );
  }

  function shouldKeepCursorVisible(target) {
    if (
      isRevealed &&
      tracked.meetingBar &&
      tracked.meetingBar.isConnected &&
      target &&
      tracked.meetingBar.contains(target)
    ) {
      return true;
    }
    if (isPointerOverOpenMenu(target)) {
      return true;
    }
    if (!target || typeof target.closest !== 'function') {
      return false;
    }
    return Boolean(
      target.closest('#mthc-floating-btn, input, textarea, [contenteditable="true"]')
    );
  }

  function setCursorHidden(hidden) {
    if (hidden === isCursorHidden) return;
    isCursorHidden = hidden;
    const root = document.documentElement;
    if (!root) return;
    if (hidden) {
      root.setAttribute('data-mthc-hide-cursor', 'true');
    } else {
      root.removeAttribute('data-mthc-hide-cursor');
    }
  }

  function clearCursorHideTimer() {
    if (cursorHideTimer) {
      clearTimeout(cursorHideTimer);
      cursorHideTimer = null;
    }
  }

  function scheduleCursorHide() {
    clearCursorHideTimer();
    cursorHideTimer = setTimeout(() => {
      cursorHideTimer = null;
      if (!isCursorAutoHideAllowed()) return;
      if (shouldKeepCursorVisible(lastPointerTarget)) return;
      setCursorHidden(true);
    }, CURSOR_HIDE_DELAY_MS);
  }

  function handleCursorActivity(e) {
    if (e && e.target) {
      lastPointerTarget = e.target;
    }
    setCursorHidden(false);
    if (!isCursorAutoHideAllowed() || shouldKeepCursorVisible(lastPointerTarget)) {
      clearCursorHideTimer();
      return;
    }
    scheduleCursorHide();
  }

  function syncAutoHideCursor() {
    if (isCursorAutoHideAllowed()) {
      if (!cursorListenersAttached) {
        cursorListenersAttached = true;
        window.addEventListener('mousemove', handleCursorActivity, { capture: true, passive: true });
        window.addEventListener('pointermove', handleCursorActivity, { capture: true, passive: true });
        window.addEventListener('pointerdown', handleCursorActivity, { capture: true, passive: true });
        window.addEventListener('wheel', handleCursorActivity, { capture: true, passive: true });
      }
      if (!isCursorHidden && !cursorHideTimer && !shouldKeepCursorVisible(lastPointerTarget)) {
        scheduleCursorHide();
      }
    } else {
      clearCursorHideTimer();
      setCursorHidden(false);
      if (cursorListenersAttached) {
        cursorListenersAttached = false;
        window.removeEventListener('mousemove', handleCursorActivity, { capture: true });
        window.removeEventListener('pointermove', handleCursorActivity, { capture: true });
        window.removeEventListener('pointerdown', handleCursorActivity, { capture: true });
        window.removeEventListener('wheel', handleCursorActivity, { capture: true });
      }
    }
  }

  function isLocalFullscreen() {
    if (
      typeof document !== 'undefined' &&
      Boolean(document.fullscreenElement || document.webkitFullscreenElement)
    ) {
      return true;
    }
    try {
      if (
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(display-mode: fullscreen)').matches
      ) {
        return true;
      }
    } catch (_) {
      // Ignore matchMedia errors in restricted contexts
    }
    if (
      isTopFrame &&
      typeof window !== 'undefined' &&
      window.screen &&
      window.screen.width > 0 &&
      window.screen.height > 0 &&
      Math.abs(window.innerWidth - window.screen.width) <= 2 &&
      Math.abs(window.innerHeight - window.screen.height) <= 2
    ) {
      return true;
    }
    return false;
  }

  function isFullscreenMode() {
    return isLocalFullscreen() || (!isTopFrame && parentFullscreenState);
  }

  function shouldHideMeetingBar() {
    return Boolean(
      settings.enabled &&
        (settings.hideMeetingBar || (settings.hideMeetingInFullscreen && isFullscreenMode()))
    );
  }

  function broadcastFullscreenState(isFs) {
    if (!isTopFrame || typeof document === 'undefined') return;
    const iframes = document.querySelectorAll('iframe');
    for (const frame of iframes) {
      try {
        if (frame && frame.contentWindow && typeof frame.contentWindow.postMessage === 'function') {
          frame.contentWindow.postMessage(
            {
              source: 'mthc-fullscreen-state',
              isFullscreen: Boolean(isFs)
            },
            '*'
          );
        }
      } catch (_) {
        // Ignore cross-origin postMessage restrictions
      }
    }
  }

  function handleFullscreenChange() {
    const curr = isFullscreenMode();
    if (curr === lastFullscreenState) return;
    lastFullscreenState = curr;

    if (curr && settings.enabled && settings.hideMeetingInFullscreen) {
      clearRevealTimer();
      setMeetingRevealed(false);
    }

    if (isTopFrame) {
      broadcastFullscreenState(curr);
    }

    applyAll();
  }

  function syncHoverReveal() {
    const shouldEnable = Boolean(
      shouldHideMeetingBar() &&
        settings.hoverReveal &&
        tracked.meetingBar &&
        tracked.meetingBar.isConnected
    );

    if (shouldEnable) {
      tracked.meetingBar.setAttribute('data-mthc-hover-mode', 'true');
      if (!hoverZoneEl && document.body) {
        hoverZoneEl = document.createElement('div');
        hoverZoneEl.id = 'mthc-hover-zone';
        hoverZoneEl.addEventListener('mouseenter', () => {
          clearRevealTimer();
          setMeetingRevealed(true);
        });
        hoverZoneEl.addEventListener('mouseleave', () => {
          scheduleHoverHide();
        });
        document.body.appendChild(hoverZoneEl);
      }
      attachHoverGlobalListeners();
    } else {
      clearRevealTimer();
      setMeetingRevealed(false);
      if (tracked.meetingBar) {
        tracked.meetingBar.removeAttribute('data-mthc-hover-mode');
      }
      if (hoverZoneEl) {
        hoverZoneEl.remove();
        hoverZoneEl = null;
      }
      detachHoverGlobalListeners();
    }
  }

  function createEyeSvg(hiddenActive) {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');

    if (hiddenActive) {
      const p1 = document.createElementNS(svgNS, 'path');
      p1.setAttribute('d', 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94');
      const p2 = document.createElementNS(svgNS, 'path');
      p2.setAttribute('d', 'M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19');
      const p3 = document.createElementNS(svgNS, 'line');
      p3.setAttribute('x1', '1');
      p3.setAttribute('y1', '1');
      p3.setAttribute('x2', '23');
      p3.setAttribute('y2', '23');
      svg.append(p1, p2, p3);
    } else {
      const p1 = document.createElementNS(svgNS, 'path');
      p1.setAttribute('d', 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z');
      const c1 = document.createElementNS(svgNS, 'circle');
      c1.setAttribute('cx', '12');
      c1.setAttribute('cy', '12');
      c1.setAttribute('r', '3');
      svg.append(p1, c1);
    }
    return svg;
  }

  function applyFloatingButtonPosition() {
    if (!floatingBtnEl || !floatingBtnPos) return;
    const rect = getRect(floatingBtnEl);
    const width = rect.width > 0 ? rect.width : 140;
    const height = rect.height > 0 ? rect.height : 32;
    const maxLeft = Math.max(8, window.innerWidth - width - 8);
    const maxTop = Math.max(8, window.innerHeight - height - 8);
    const clampedLeft = Math.min(Math.max(8, floatingBtnPos.left), maxLeft);
    const clampedTop = Math.min(Math.max(8, floatingBtnPos.top), maxTop);

    floatingBtnPos = { left: clampedLeft, top: clampedTop };
    floatingBtnEl.style.left = clampedLeft + 'px';
    floatingBtnEl.style.top = clampedTop + 'px';
    floatingBtnEl.style.right = 'auto';
    floatingBtnEl.style.bottom = 'auto';
  }

  function attachFloatingButtonDrag(btn) {
    let isPointerDown = false;
    let isDragging = false;
    let suppressNextClick = false;
    let startX = 0;
    let startY = 0;
    let origLeft = 0;
    let origTop = 0;
    let activePointerId = null;

    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      isPointerDown = true;
      isDragging = false;
      startX = e.clientX;
      startY = e.clientY;
      const rect = getRect(btn);
      origLeft = rect.left;
      origTop = rect.top;
      activePointerId = e.pointerId;
      if (typeof btn.setPointerCapture === 'function' && activePointerId !== undefined) {
        try {
          btn.setPointerCapture(activePointerId);
        } catch (_) {
          // Ignore pointer capture errors
        }
      }
    });

    btn.addEventListener('pointermove', (e) => {
      if (!isPointerDown) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!isDragging && Math.hypot(dx, dy) > 4) {
        isDragging = true;
        btn.classList.add('mthc-dragging');
      }
      if (isDragging) {
        floatingBtnPos = { left: origLeft + dx, top: origTop + dy };
        applyFloatingButtonPosition();
      }
    });

    const endDrag = () => {
      if (!isPointerDown) return;
      if (typeof btn.releasePointerCapture === 'function' && activePointerId !== undefined) {
        try {
          btn.releasePointerCapture(activePointerId);
        } catch (_) {
          // Ignore pointer release errors
        }
      }
      if (isDragging) {
        suppressNextClick = true;
        setTimeout(() => {
          suppressNextClick = false;
        }, 0);
        btn.classList.remove('mthc-dragging');
        saveFloatingPos(floatingBtnPos);
      }
      isPointerDown = false;
      isDragging = false;
      activePointerId = null;
    };

    btn.addEventListener('pointerup', endDrag);
    btn.addEventListener('pointercancel', endDrag);

    btn.addEventListener('click', async (e) => {
      if (suppressNextClick) {
        suppressNextClick = false;
        if (e && typeof e.preventDefault === 'function') e.preventDefault();
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        return;
      }
      await saveSettings({ enabled: !settings.enabled });
      applyAll();
    });
  }

  function syncFloatingButton() {
    if (!isTopFrame) return;

    if (!settings.showFloatingBtn) {
      if (floatingBtnEl) {
        floatingBtnEl.remove();
        floatingBtnEl = null;
      }
      return;
    }

    if (!document.body) return;

    if (!floatingBtnEl) {
      floatingBtnEl = document.createElement('button');
      floatingBtnEl.id = 'mthc-floating-btn';
      floatingBtnEl.type = 'button';
      attachFloatingButtonDrag(floatingBtnEl);
      document.body.appendChild(floatingBtnEl);
      applyFloatingButtonPosition();
    }

    const isActive = Boolean(
      settings.enabled &&
        (settings.hideMeetingBar ||
          settings.hideTopBar ||
          settings.hideLeftBar ||
          settings.focusEdgeToEdge ||
          settings.hideMeetingInFullscreen ||
          settings.autoHideCursor)
    );
    const i18n = globalThis.MTHC_I18N;
    const lang = i18n ? i18n.normalizeLanguage(settings.language) : 'en';
    floatingBtnEl.classList.toggle('mthc-active', isActive);
    floatingBtnEl.title = i18n
      ? i18n.t(lang, isActive ? 'floatingTitleHidden' : 'floatingTitleVisible')
      : isActive
        ? 'Hidden Control: Bars hidden (click to show / drag to move)'
        : 'Hidden Control: Bars visible (click to hide / drag to move)';

    floatingBtnEl.textContent = '';
    floatingBtnEl.appendChild(createEyeSvg(isActive));
    const label = document.createElement('span');
    label.textContent = i18n
      ? i18n.t(lang, isActive ? 'floatingHidden' : 'floatingVisible')
      : isActive
        ? 'Controls Hidden'
        : 'Show Controls';
    floatingBtnEl.appendChild(label);

    applyFloatingButtonPosition();
  }

  function getAvailableStageSize() {
    let width = window.innerWidth;
    let height = window.innerHeight;
    if (tracked.leftBar && tracked.leftBar.isConnected && !tracked.leftBar.hasAttribute('data-mthc-hidden')) {
      width -= getRect(tracked.leftBar).width;
    }
    if (tracked.topBar && tracked.topBar.isConnected && !tracked.topBar.hasAttribute('data-mthc-hidden')) {
      height -= getRect(tracked.topBar).height;
    }
    if (tracked.meetingBar && tracked.meetingBar.isConnected && !tracked.meetingBar.hasAttribute('data-mthc-hidden')) {
      height -= getRect(tracked.meetingBar).height;
    }
    return {
      width: Math.max(100, width),
      height: Math.max(100, height)
    };
  }

  function isVisibleBar(barEl) {
    return Boolean(barEl && barEl.isConnected && !barEl.hasAttribute('data-mthc-hidden'));
  }

  function hasBlockingSiblingPanel(container, videoSubtreeNode, availW, availH) {
    for (const sib of Array.from(container.children)) {
      if (sib === videoSubtreeNode) continue;
      if (sib.id && sib.id.startsWith('mthc-')) continue;
      if (sib.hasAttribute('data-mthc-hidden')) continue;
      const scs = window.getComputedStyle(sib);
      if (scs.display === 'none' || scs.visibility === 'hidden') continue;
      const sr = getRect(sib);
      if ((sr.width >= 180 && sr.height >= availH * 0.5) || (sr.height >= 100 && sr.width >= availW * 0.5)) {
        return true;
      }
    }
    return false;
  }

  function findFocusedContentTarget() {
    const allVideos = Array.from(document.querySelectorAll('video'));
    const visibleVideos = [];
    for (const v of allVideos) {
      const r = getRect(v);
      if (r.width >= 60 && r.height >= 40) {
        visibleVideos.push({ el: v, rect: r, area: r.width * r.height });
      }
    }
    if (visibleVideos.length === 0) return null;

    visibleVideos.sort((a, b) => b.area - a.area);
    const primary = visibleVideos[0];
    if (primary.rect.width < 200 || primary.rect.height < 150) {
      return null;
    }

    for (let i = 1; i < visibleVideos.length; i += 1) {
      const other = visibleVideos[i];
      const isTinyPip =
        other.rect.width <= 260 && other.rect.height <= 180 && other.area < primary.area * 0.08;
      if (!isTinyPip) {
        return null;
      }
    }

    const { width: availW, height: availH } = getAvailableStageSize();
    if (primary.rect.width < availW * 0.78 && primary.rect.height < availH * 0.78) {
      return null;
    }

    let cardRect = primary.rect;
    let childNode = primary.el;
    let parent = primary.el.parentElement;

    for (let depth = 0; depth < 8 && parent && parent !== document.body && parent !== document.documentElement; depth += 1) {
      if (
        (isVisibleBar(tracked.topBar) && parent.contains(tracked.topBar)) ||
        (isVisibleBar(tracked.leftBar) && parent.contains(tracked.leftBar)) ||
        (isVisibleBar(tracked.meetingBar) && parent.contains(tracked.meetingBar))
      ) {
        break;
      }
      if (hasBlockingSiblingPanel(parent, childNode, availW, availH)) {
        break;
      }
      const pcs = window.getComputedStyle(parent);
      if (pcs.display !== 'contents') {
        const pr = getRect(parent);
        if (pr.width > 0 && pr.height > 0) {
          cardRect = pr;
        }
      }
      childNode = parent;
      parent = parent.parentElement;
    }

    if (cardRect.width >= availW - 48 && cardRect.height >= availH - 48) {
      return primary.el;
    }
    return null;
  }

  function clearFocusEdgeToEdge() {
    for (const node of markedFocusNodes) {
      if (node) {
        node.removeAttribute('data-mthc-focus-edge');
        node.removeAttribute('data-mthc-focus-chain');
        node.removeAttribute('data-mthc-focus-video');
      }
    }
    markedFocusNodes.clear();
    restoreRolePatches('focusEdge');
    localFocusActive = false;
  }

  function markFocusChainFrom(startEl) {
    const nextNodes = new Set();

    if (document.documentElement) {
      document.documentElement.setAttribute('data-mthc-focus-edge', 'true');
      nextNodes.add(document.documentElement);
    }
    if (document.body) {
      document.body.setAttribute('data-mthc-focus-edge', 'true');
      nextNodes.add(document.body);
    }

    if (startEl.tagName === 'VIDEO') {
      startEl.setAttribute('data-mthc-focus-video', 'true');
      nextNodes.add(startEl);
    }

    let node = startEl.parentElement;
    while (node && node !== document.body && node !== document.documentElement) {
      const id = node.id || '';
      if (!node.hasAttribute('data-mthc-hidden') && !id.startsWith('mthc-')) {
        node.setAttribute('data-mthc-focus-chain', 'true');
        nextNodes.add(node);

        const cs = window.getComputedStyle(node);
        if (cs.position === 'absolute' || cs.position === 'fixed') {
          for (const edge of ['top', 'right', 'bottom', 'left']) {
            const val = parseFloat(cs[edge]);
            if (Number.isFinite(val) && val >= 1 && val <= 24) {
              patchStyle('focusEdge', node, edge, '0px', 'important');
            }
          }
        }
      }
      node = node.parentElement;
    }

    for (const prev of markedFocusNodes) {
      if (!nextNodes.has(prev) && prev) {
        prev.removeAttribute('data-mthc-focus-edge');
        prev.removeAttribute('data-mthc-focus-chain');
        prev.removeAttribute('data-mthc-focus-video');
      }
    }
    markedFocusNodes.clear();
    for (const n of nextNodes) {
      markedFocusNodes.add(n);
    }
    localFocusActive = true;
  }

  function syncFocusEdgeToEdge() {
    if (!settings.enabled || !settings.focusEdgeToEdge) {
      clearFocusEdgeToEdge();
      return false;
    }

    const target = findFocusedContentTarget();
    if (target) {
      markFocusChainFrom(target);
      return true;
    }

    if (isTopFrame && childFrameDetected.focusOnContent) {
      const { width: availW, height: availH } = getAvailableStageSize();
      const iframes = Array.from(document.querySelectorAll('iframe'));
      let bestIframe = null;
      let bestArea = 0;
      for (const frame of iframes) {
        const r = getRect(frame);
        const area = r.width * r.height;
        if (r.width >= availW - 48 && r.height >= availH - 48 && area > bestArea) {
          bestArea = area;
          bestIframe = frame;
        }
      }
      if (bestIframe) {
        markFocusChainFrom(bestIframe);
        return true;
      }
    }

    clearFocusEdgeToEdge();
    return false;
  }

  function getLocalDetected() {
    return {
      topBar: Boolean(tracked.topBar && tracked.topBar.isConnected),
      leftBar: Boolean(tracked.leftBar && tracked.leftBar.isConnected),
      meetingBar: Boolean(tracked.meetingBar && tracked.meetingBar.isConnected),
      focusOnContent: localFocusActive
    };
  }

  function getMergedDetected() {
    const local = getLocalDetected();
    return {
      topBar: local.topBar || childFrameDetected.topBar,
      leftBar: local.leftBar || childFrameDetected.leftBar,
      meetingBar: local.meetingBar || childFrameDetected.meetingBar,
      focusOnContent: local.focusOnContent || childFrameDetected.focusOnContent
    };
  }

  function reportFrameStatus() {
    if (isTopFrame) return;
    try {
      window.top.postMessage(
        {
          source: 'mthc-frame-status',
          detected: getLocalDetected()
        },
        '*'
      );
    } catch (_) {
      // Ignore cross-origin postMessage restrictions
    }
  }

  function applyAll() {
    const topEl = findTopBar();
    const leftEl = findLeftBar(topEl);
    const meetingEl = findMeetingBar(topEl, leftEl);

    tracked.topBar = topEl;
    tracked.leftBar = leftEl;
    tracked.meetingBar = meetingEl;

    if (topEl) {
      if (settings.enabled && settings.hideTopBar) {
        hideElement(topEl, 'topBar');
      } else {
        showElement(topEl, 'topBar');
      }
    }

    if (leftEl) {
      if (settings.enabled && settings.hideLeftBar) {
        hideElement(leftEl, 'leftBar');
      } else {
        showElement(leftEl, 'leftBar');
      }
    }

    if (meetingEl) {
      if (shouldHideMeetingBar()) {
        const currentHoverReveal = Boolean(settings.hoverReveal);
        if (
          meetingEl.getAttribute('data-mthc-hidden') === 'meetingBar' &&
          lastHoverRevealForMeeting !== null &&
          lastHoverRevealForMeeting !== currentHoverReveal
        ) {
          showElement(meetingEl, 'meetingBar');
        }
        hideElement(meetingEl, 'meetingBar');
        lastHoverRevealForMeeting = currentHoverReveal;
      } else {
        showElement(meetingEl, 'meetingBar');
        lastHoverRevealForMeeting = null;
      }
    }

    syncFocusEdgeToEdge();
    syncHoverReveal();
    syncAutoHideCursor();
    syncFloatingButton();
    reportFrameStatus();
  }

  function forceRescan() {
    clearFocusEdgeToEdge();
    if (tracked.topBar) showElement(tracked.topBar, 'topBar');
    if (tracked.leftBar) showElement(tracked.leftBar, 'leftBar');
    if (tracked.meetingBar) showElement(tracked.meetingBar, 'meetingBar');
    tracked.topBar = null;
    tracked.leftBar = null;
    tracked.meetingBar = null;
    applyAll();
  }

  function scheduleApply() {
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      applyAll();
    }, 250);
  }

  if (isTopFrame) {
    window.addEventListener('message', (event) => {
      if (!event || !event.data) return;
      if (event.data.source === 'mthc-content-click') {
        if (isRevealed) {
          clearRevealTimer();
          setMeetingRevealed(false);
        }
        return;
      }
      if (event.data.source === 'mthc-frame-status' && event.data.detected) {
        const d = event.data.detected;
        if (d.topBar) childFrameDetected.topBar = true;
        if (d.leftBar) childFrameDetected.leftBar = true;
        if (d.meetingBar) childFrameDetected.meetingBar = true;
        const prevFocus = childFrameDetected.focusOnContent;
        childFrameDetected.focusOnContent = Boolean(d.focusOnContent);
        if (prevFocus !== childFrameDetected.focusOnContent) {
          syncFocusEdgeToEdge();
        }
        if (isFullscreenMode() && event.source && typeof event.source.postMessage === 'function') {
          try {
            event.source.postMessage(
              {
                source: 'mthc-fullscreen-state',
                isFullscreen: true
              },
              '*'
            );
          } catch (_) {
            // Ignore cross-origin postMessage restrictions
          }
        }
      }
    });
  } else {
    window.addEventListener('message', (event) => {
      if (!event || !event.data) return;
      if (event.data.source === 'mthc-fullscreen-state') {
        parentFullscreenState = Boolean(event.data.isFullscreen);
        handleFullscreenChange();
      }
    });
    window.addEventListener(
      'pointerdown',
      (e) => {
        const target = e && e.target;
        const bar = tracked.meetingBar;
        if (bar && bar.isConnected && target && bar.contains(target)) {
          return;
        }
        if (isPointerOverOpenMenu(target)) {
          return;
        }
        try {
          window.top.postMessage({ source: 'mthc-content-click' }, '*');
        } catch (_) {
          // Ignore cross-origin postMessage restrictions
        }
      },
      { capture: true, passive: true }
    );
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes) => {
      if (changes && changes[STORAGE_KEY] && changes[STORAGE_KEY].newValue) {
        const prevAutoHideFs = Boolean(settings.hideMeetingInFullscreen);
        settings = { ...DEFAULT_SETTINGS, ...changes[STORAGE_KEY].newValue };
        if (!prevAutoHideFs && settings.hideMeetingInFullscreen && settings.enabled && isFullscreenMode()) {
          clearRevealTimer();
          setMeetingRevealed(false);
        }
        applyAll();
      }
      if (changes && Object.prototype.hasOwnProperty.call(changes, POS_STORAGE_KEY)) {
        const nextPos = changes[POS_STORAGE_KEY].newValue;
        if (nextPos && typeof nextPos.left === 'number' && typeof nextPos.top === 'number') {
          floatingBtnPos = { left: nextPos.left, top: nextPos.top };
          applyFloatingButtonPosition();
        } else {
          floatingBtnPos = null;
          if (floatingBtnEl && floatingBtnEl.style) {
            floatingBtnEl.style.removeProperty('left');
            floatingBtnEl.style.removeProperty('top');
            floatingBtnEl.style.removeProperty('right');
            floatingBtnEl.style.removeProperty('bottom');
          }
        }
      }
    });
  }

  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message || !isTopFrame) return;

      if (message.type === 'MTHC_GET_STATUS') {
        sendResponse({
          detected: getMergedDetected(),
          settings
        });
      } else if (message.type === 'MTHC_RESCAN') {
        forceRescan();
        sendResponse({
          detected: getMergedDetected(),
          settings
        });
      }
    });
  }

  async function init() {
    const [loadedSettings, loadedPos] = await Promise.all([loadSettings(), loadFloatingPos()]);
    settings = loadedSettings;
    floatingBtnPos = loadedPos;
    lastFullscreenState = isFullscreenMode();
    applyAll();

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('fullscreenchange', handleFullscreenChange);
      document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    }

    try {
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        const fsMediaQuery = window.matchMedia('(display-mode: fullscreen)');
        if (fsMediaQuery) {
          if (typeof fsMediaQuery.addEventListener === 'function') {
            fsMediaQuery.addEventListener('change', handleFullscreenChange);
          } else if (typeof fsMediaQuery.addListener === 'function') {
            fsMediaQuery.addListener(handleFullscreenChange);
          }
        }
      }
    } catch (_) {
      // Ignore matchMedia listener errors
    }

    if (document.body) {
      const observer = new MutationObserver(() => {
        scheduleApply();
      });
      observer.observe(document.body, {
        childList: true,
        subtree: true
      });
    }

    window.addEventListener(
      'resize',
      () => {
        applyFloatingButtonPosition();
        handleFullscreenChange();
        scheduleApply();
      },
      { passive: true }
    );
  }

  init();
})();
