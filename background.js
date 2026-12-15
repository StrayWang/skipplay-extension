/**
 * SkipPlay MV3 Background Service Worker
 * - Initializes default settings & local stats on install
 * - Toggles declarativeNetRequest ruleset when user pauses/resumes protection
 * - Aggregates category-level stats & updates action badge
 */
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

async function syncDnrRuleset(enabled) {
  try {
    await chrome.declarativeNetRequest.updateEnabledRulesets(
      enabled
        ? { enableRulesetIds: ['youtube_ad_rules'] }
        : { disableRulesetIds: ['youtube_ad_rules'] }
    );
  } catch (err) {
    console.warn('SkipPlay: DNR ruleset toggle failed:', err);
  }
}

function formatBadgeCount(n) {
  if (!n || n <= 0) return '';
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

async function updateBadge(enabled, sessionCount) {
  try {
    if (!enabled) {
      await chrome.action.setBadgeText({ text: 'OFF' });
      await chrome.action.setBadgeBackgroundColor({ color: '#64748B' });
      return;
    }
    await chrome.action.setBadgeText({ text: formatBadgeCount(sessionCount) });
    await chrome.action.setBadgeBackgroundColor({ color: '#4759FC' });
  } catch (_) {}
}

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  await chrome.storage.sync.set({ ...DEFAULT_SETTINGS, ...existing });

  const local = await chrome.storage.local.get({ stats: DEFAULT_STATS });
  const stats = { ...DEFAULT_STATS, ...(local.stats || {}), session: 0 };
  await chrome.storage.local.set({ stats });

  await syncDnrRuleset(existing.enabled !== false);
  await updateBadge(existing.enabled !== false, 0);
});

chrome.runtime.onStartup.addListener(async () => {
  const { enabled } = await chrome.storage.sync.get({ enabled: true });
  const local = await chrome.storage.local.get({ stats: DEFAULT_STATS });
  const stats = { ...DEFAULT_STATS, ...(local.stats || {}), session: 0 };
  await chrome.storage.local.set({ stats });
  await syncDnrRuleset(enabled);
  await updateBadge(enabled, 0);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message) return;

  if (message.type === 'RECORD_STATS' && message.delta) {
    (async () => {
      const { enabled } = await chrome.storage.sync.get({ enabled: true });
      if (!enabled) {
        sendResponse({ ok: false });
        return;
      }
      const local = await chrome.storage.local.get({ stats: DEFAULT_STATS });
      const prev = { ...DEFAULT_STATS, ...(local.stats || {}) };
      const addVideo = Number(message.delta.video) || 0;
      const addFeed = Number(message.delta.feed) || 0;
      const addShorts = Number(message.delta.shorts) || 0;
      const added = addVideo + addFeed + addShorts;

      const next = {
        video: prev.video + addVideo,
        feed: prev.feed + addFeed,
        shorts: prev.shorts + addShorts,
        total: prev.total + added,
        session: prev.session + added,
      };

      await chrome.storage.local.set({ stats: next });
      await updateBadge(true, next.session);
      sendResponse({ ok: true, stats: next });
    })();
    return true;
  }

  if (message.type === 'SYNC_POWER_STATE') {
    (async () => {
      const enabled = Boolean(message.enabled);
      await syncDnrRuleset(enabled);
      const local = await chrome.storage.local.get({ stats: DEFAULT_STATS });
      const session = local.stats?.session || 0;
      await updateBadge(enabled, session);
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (message.type === 'RESET_STATS') {
    (async () => {
      await chrome.storage.local.set({ stats: { ...DEFAULT_STATS } });
      const { enabled } = await chrome.storage.sync.get({ enabled: true });
      await updateBadge(enabled, 0);
      sendResponse({ ok: true });
    })();
    return true;
  }
});
