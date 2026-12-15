const DEFAULT_SETTINGS = {
  enabled: true,
  autoSkipVideoAds: true,
  blockFeedAds: true,
  hideShorts: true,
  injectButtons: true,
  whitelistedChannels: [],
};

let settings = { ...DEFAULT_SETTINGS };

const $ = (id) => document.getElementById(id);

function showToast(msg) {
  const el = $('statusToast');
  el.textContent = msg;
  setTimeout(() => {
    if (el.textContent === msg) el.textContent = '';
  }, 2600);
}

async function saveAndNotify(partial) {
  settings = { ...settings, ...partial };
  await chrome.storage.sync.set(partial);
  try {
    const tabs = await chrome.tabs.query({
      url: ['*://*.youtube.com/*', '*://*.youtube-nocookie.com/*'],
    });
    for (const tab of tabs) {
      if (tab.id) {
        chrome.tabs
          .sendMessage(tab.id, { type: 'SETTINGS_UPDATED', settings })
          .catch(() => {});
      }
    }
  } catch (_) {}
}

function renderList() {
  const listEl = $('channelList');
  const channels = settings.whitelistedChannels || [];
  listEl.innerHTML = '';

  if (channels.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No whitelisted channels yet.';
    listEl.appendChild(empty);
    return;
  }

  channels.forEach((handle) => {
    const row = document.createElement('div');
    row.className = 'wl-item';

    const span = document.createElement('span');
    span.textContent = handle;

    const del = document.createElement('button');
    del.className = 'btn btn-danger';
    del.style.padding = '4px 10px';
    del.style.fontSize = '11px';
    del.textContent = 'Remove';
    del.addEventListener('click', async () => {
      const next = (settings.whitelistedChannels || []).filter((c) => c !== handle);
      await saveAndNotify({ whitelistedChannels: next });
      renderList();
      showToast(`Removed ${handle} from whitelist.`);
    });

    row.appendChild(span);
    row.appendChild(del);
    listEl.appendChild(row);
  });
}

async function init() {
  const stored = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  settings = { ...DEFAULT_SETTINGS, ...stored };
  if (!Array.isArray(settings.whitelistedChannels)) {
    settings.whitelistedChannels = [];
  }
  renderList();

  $('addChannelBtn').addEventListener('click', async () => {
    const raw = $('channelInput').value.trim();
    if (!raw) return;
    const handle = (raw.startsWith('@') ? raw : `@${raw}`).toLowerCase();
    const current = settings.whitelistedChannels || [];
    if (!current.includes(handle)) {
      await saveAndNotify({ whitelistedChannels: [handle, ...current] });
      renderList();
      showToast(`Added ${handle} to whitelist.`);
    }
    $('channelInput').value = '';
  });

  $('exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(settings, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'skipplay-extension-settings.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported skipplay-extension-settings.json');
  });

  $('resetStatsBtn').addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'RESET_STATS' });
    showToast('Local ad-blocking counters have been reset.');
  });
}

document.addEventListener('DOMContentLoaded', init);
