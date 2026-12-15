/**
 * SkipPlay Popup Controller (Demo 1 — Kinetic Studio)
 */
const SKIPPLAY_ORIGIN = 'https://skipplay.app';
const DEFAULT_SETTINGS = {
  enabled: true,
  autoSkipVideoAds: true,
  blockFeedAds: true,
  hideShorts: true,
  injectButtons: true,
  whitelistedChannels: [],
};

const DEFAULT_STATS = {
  total: 0,
  video: 0,
  feed: 0,
  shorts: 0,
  session: 0,
};

let currentSettings = { ...DEFAULT_SETTINGS };
let activeVideoId = null;
let activeTimestamp = 0;
let activeScene = 'other'; // 'watch' | 'home' | 'other'
let activeDomain = '';

const $ = (id) => document.getElementById(id);

function formatTimeSaved(totalAds) {
  const seconds = (Number(totalAds) || 0) * 18;
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins}m`;
  return `${(seconds / 3600).toFixed(1)}h`;
}

function renderStats(stats) {
  const s = { ...DEFAULT_STATS, ...(stats || {}) };
  $('totalBlocked').textContent = s.total.toLocaleString();
  $('sessionDelta').textContent = `+${s.session}`;
  $('timeSaved').textContent = formatTimeSaved(s.total);
  $('cntVideo').textContent = s.video.toLocaleString();
  $('cntFeed').textContent = s.feed.toLocaleString();
  $('cntShorts').textContent = s.shorts.toLocaleString();
}

function renderUI() {
  const enabled = currentSettings.enabled !== false;

  $('powerBtn').classList.toggle('paused', !enabled);
  $('controlsBox').classList.toggle('dimmed', !enabled);
  $('toggleAutoSkip').checked = Boolean(currentSettings.autoSkipVideoAds);
  $('toggleFeedAds').checked = Boolean(currentSettings.blockFeedAds);
  $('toggleShorts').checked = Boolean(currentSettings.hideShorts);
  $('toggleButtons').checked = Boolean(currentSettings.injectButtons);
  $('dnrStatus').textContent = enabled ? 'DNR Rules: 12 Active' : 'DNR Rules: Paused';

  const strip = $('contextStrip');
  strip.className = 'context-strip';

  if (!enabled) {
    strip.classList.add('paused');
    $('ctxText').textContent = 'Protection Paused';
    $('ctxDomain').textContent = activeDomain || 'paused';
  } else if (activeScene === 'watch') {
    $('ctxText').textContent = 'Active on YouTube Watch';
    $('ctxDomain').textContent = 'youtube.com/watch';
  } else if (activeScene === 'home') {
    $('ctxText').textContent = 'Active on YouTube';
    $('ctxDomain').textContent = activeDomain || 'youtube.com';
  } else {
    strip.classList.add('idle');
    $('ctxText').textContent = 'Standby (Non-YouTube Tab)';
    $('ctxDomain').textContent = activeDomain || 'browser';
  }

  $('openCurrentVideoBtn').style.display = activeVideoId ? 'flex' : 'none';
  $('goToYouTubeBtn').style.display = activeScene === 'other' ? 'flex' : 'none';
}

async function broadcastSettings(partial) {
  currentSettings = { ...currentSettings, ...partial };
  await chrome.storage.sync.set(partial);

  if (typeof partial.enabled === 'boolean') {
    try {
      await chrome.runtime.sendMessage({
        type: 'SYNC_POWER_STATE',
        enabled: partial.enabled,
      });
    } catch (_) {}
  }

  try {
    const tabs = await chrome.tabs.query({
      url: ['*://*.youtube.com/*', '*://*.youtube-nocookie.com/*'],
    });
    for (const tab of tabs) {
      if (tab.id) {
        chrome.tabs
          .sendMessage(tab.id, {
            type: 'SETTINGS_UPDATED',
            settings: currentSettings,
          })
          .catch(() => {});
      }
    }
  } catch (_) {}

  renderUI();
}

async function detectActiveTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url) return;

    const urlObj = new URL(tab.url);
    activeDomain = urlObj.hostname.replace(/^www\./, '');

    if (
      urlObj.hostname.includes('youtube.com') ||
      urlObj.hostname.includes('youtube-nocookie.com')
    ) {
      if (urlObj.pathname.includes('/watch')) {
        activeScene = 'watch';
        activeVideoId = urlObj.searchParams.get('v');
      } else {
        activeScene = 'home';
        activeVideoId = null;
      }

      // Ask content script for live playback timestamp
      if (tab.id && activeVideoId) {
        try {
          const info = await chrome.tabs.sendMessage(tab.id, {
            type: 'GET_PAGE_INFO',
          });
          if (info && typeof info.currentTime === 'number') {
            activeTimestamp = info.currentTime;
          }
        } catch (_) {}
      }
    } else {
      activeScene = 'other';
      activeVideoId = null;
    }
  } catch (_) {}
}

async function init() {
  const [settings, local] = await Promise.all([
    chrome.storage.sync.get(DEFAULT_SETTINGS),
    chrome.storage.local.get({ stats: DEFAULT_STATS }),
  ]);

  currentSettings = { ...DEFAULT_SETTINGS, ...settings };
  renderStats(local.stats);
  await detectActiveTab();
  renderUI();

  // Live stats updates while popup is open
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.stats) {
      renderStats(changes.stats.newValue);
    }
  });

  $('powerBtn').addEventListener('click', () => {
    broadcastSettings({ enabled: !currentSettings.enabled });
  });

  $('toggleAutoSkip').addEventListener('change', (e) => {
    broadcastSettings({ autoSkipVideoAds: e.target.checked });
  });
  $('toggleFeedAds').addEventListener('change', (e) => {
    broadcastSettings({ blockFeedAds: e.target.checked });
  });
  $('toggleShorts').addEventListener('change', (e) => {
    broadcastSettings({ hideShorts: e.target.checked });
  });
  $('toggleButtons').addEventListener('change', (e) => {
    broadcastSettings({ injectButtons: e.target.checked });
  });

  $('openCurrentVideoBtn').addEventListener('click', () => {
    if (!activeVideoId) return;
    const params = new URLSearchParams({ v: activeVideoId, ref: 'sp-extension' });
    if (activeTimestamp > 3) params.set('t', String(activeTimestamp));
    chrome.tabs.create({ url: `${SKIPPLAY_ORIGIN}/watch?${params.toString()}` });
  });

  $('goToYouTubeBtn').addEventListener('click', () => {
    chrome.tabs.create({ url: 'https://www.youtube.com/' });
  });

  $('openSiteBtn').addEventListener('click', () => {
    chrome.tabs.create({ url: `${SKIPPLAY_ORIGIN}/?ref=sp-extension` });
  });

  $('openOptionsBtn').addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });
}

document.addEventListener('DOMContentLoaded', init);
