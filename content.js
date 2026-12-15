/**
 * SkipPlay ISOLATED World Content Script (Demo 1 — Kinetic Studio)
 * - Syncs settings with chrome.storage.sync & MAIN world interceptor
 * - Applies zero-FOUC root attributes for Feed Ads & Shorts hiding
 * - Injects Demo 1 inline metadata SkipPlay badges on YouTube cards + Watch action pill
 * - Tracks category-level ad blocking telemetry (Video / Feed / Shorts)
 */
(function () {
  'use strict';

  const SKIPPLAY_ORIGIN = 'https://skipplay.app';
  const DEFAULT_SETTINGS = {
    enabled: true,
    autoSkipVideoAds: true,
    blockFeedAds: true,
    hideShorts: true,
    injectButtons: true,
    whitelistedChannels: [],
  };

  class SkipPlayContent {
    constructor() {
      this.settings = { ...DEFAULT_SETTINGS };
      this.channelWhitelisted = false;
      this.countedElements = new WeakSet();
      this.sidebarRetryCount = 0;
      this.maxSidebarRetries = 10;
      this.pendingStats = { video: 0, feed: 0, shorts: 0 };
      this.flushTimer = null;
      this.injectTimer = null;

      this.applyDomAttributes();
      this.init();
    }

    async init() {
      await this.loadSettings();
      this.checkChannelWhitelist();
      this.applyDomAttributes();
      this.syncMainWorldConfig();

      this.listenMainWorldEvents();
      this.listenRuntimeMessages();

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => this.onReady());
      } else {
        this.onReady();
      }
    }

    onReady() {
      this.checkChannelWhitelist();
      this.applyDomAttributes();
      this.syncMainWorldConfig();
      this.runInjectionPass();
      this.scanHiddenElementsForStats();
      this.observePage();

      if (window.location.pathname.includes('/watch')) {
        this.startSidebarRetrySequence();
      }
    }

    loadSettings() {
      return new Promise((resolve) => {
        if (typeof chrome !== 'undefined' && chrome.storage?.sync) {
          chrome.storage.sync.get(DEFAULT_SETTINGS, (items) => {
            this.settings = { ...DEFAULT_SETTINGS, ...items };
            if (!Array.isArray(this.settings.whitelistedChannels)) {
              this.settings.whitelistedChannels = [];
            }
            resolve(this.settings);
          });
        } else {
          resolve(this.settings);
        }
      });
    }

    getCurrentChannelHandle() {
      if (!window.location.pathname.includes('/watch')) return null;
      const link = document.querySelector(
        'ytd-video-owner-renderer a[href^="/@"], ytd-channel-name a[href^="/@"]'
      );
      if (!link) return null;
      const href = link.getAttribute('href') || '';
      const match = href.match(/\/(@[^/?#]+)/);
      return match ? match[1].toLowerCase() : null;
    }

    checkChannelWhitelist() {
      const handle = this.getCurrentChannelHandle();
      if (!handle || !this.settings.whitelistedChannels.length) {
        this.channelWhitelisted = false;
        return;
      }
      const normalized = this.settings.whitelistedChannels.map((c) =>
        String(c).trim().toLowerCase()
      );
      this.channelWhitelisted = normalized.includes(handle);
    }

    isEffectivelyEnabled() {
      return this.settings.enabled && !this.channelWhitelisted;
    }

    applyDomAttributes() {
      const root = document.documentElement;
      if (!root) return;

      const active = this.isEffectivelyEnabled();
      if (!active) {
        root.setAttribute('data-skipplay-paused', 'true');
      } else {
        root.removeAttribute('data-skipplay-paused');
      }

      if (!active || !this.settings.blockFeedAds) {
        root.setAttribute('data-skipplay-feed-ads', 'off');
      } else {
        root.removeAttribute('data-skipplay-feed-ads');
      }

      if (!active || !this.settings.hideShorts) {
        root.setAttribute('data-skipplay-shorts', 'off');
      } else {
        root.removeAttribute('data-skipplay-shorts');
      }
    }

    syncMainWorldConfig() {
      try {
        document.dispatchEvent(
          new CustomEvent('skipplay:config', {
            detail: {
              enabled: this.settings.enabled,
              autoSkipVideoAds: this.settings.autoSkipVideoAds,
              channelWhitelisted: this.channelWhitelisted,
            },
          })
        );
      } catch (_) {}
    }

    listenMainWorldEvents() {
      document.addEventListener('skipplay:ad-blocked', (e) => {
        const category = e?.detail?.category || 'video';
        this.queueStat(category, 1);
      });
    }

    queueStat(category, count = 1) {
      if (!this.isEffectivelyEnabled()) return;
      if (!['video', 'feed', 'shorts'].includes(category)) return;
      this.pendingStats[category] += count;

      if (!this.flushTimer) {
        this.flushTimer = setTimeout(() => {
          const delta = { ...this.pendingStats };
          this.pendingStats = { video: 0, feed: 0, shorts: 0 };
          this.flushTimer = null;

          if (delta.video + delta.feed + delta.shorts === 0) return;
          try {
            chrome.runtime.sendMessage({
              type: 'RECORD_STATS',
              delta,
            });
          } catch (_) {}
        }, 800);
      }
    }

    scanHiddenElementsForStats() {
      if (!this.isEffectivelyEnabled()) return;

      if (this.settings.blockFeedAds) {
        const adNodes = document.querySelectorAll(
          'ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer, #masthead-ad, ytd-promoted-sparkles-web-renderer, ytd-display-ad-renderer'
        );
        let feedNew = 0;
        adNodes.forEach((el) => {
          if (!this.countedElements.has(el)) {
            this.countedElements.add(el);
            feedNew += 1;
          }
        });
        if (feedNew > 0) this.queueStat('feed', feedNew);
      }

      if (this.settings.hideShorts) {
        const shortsNodes = document.querySelectorAll(
          'ytd-reel-shelf-renderer, ytd-rich-shelf-renderer[is-shorts]'
        );
        let shortsNew = 0;
        shortsNodes.forEach((el) => {
          if (!this.countedElements.has(el)) {
            this.countedElements.add(el);
            shortsNew += 1;
          }
        });
        if (shortsNew > 0) this.queueStat('shorts', shortsNew);
      }
    }

    listenRuntimeMessages() {
      if (typeof chrome === 'undefined' || !chrome.runtime?.onMessage) return;

      chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
        if (!message) return;

        if (message.type === 'SETTINGS_UPDATED') {
          this.settings = { ...this.settings, ...message.settings };
          this.checkChannelWhitelist();
          this.applyDomAttributes();
          this.syncMainWorldConfig();

          if (!this.settings.enabled || !this.settings.injectButtons) {
            this.removeInjectedButtons();
          } else {
            this.runInjectionPass();
          }
          sendResponse({ ok: true });
          return;
        }

        if (message.type === 'GET_PAGE_INFO') {
          const isWatch = window.location.pathname.includes('/watch');
          const videoId = isWatch
            ? new URLSearchParams(window.location.search).get('v')
            : null;
          const videoEl = document.querySelector('.html5-video-player video');
          const currentTime =
            videoEl && isFinite(videoEl.currentTime)
              ? Math.floor(videoEl.currentTime)
              : 0;
          const titleEl = document.querySelector(
            'ytd-watch-metadata h1 yt-formatted-string, h1.ytd-watch-metadata'
          );

          sendResponse({
            isYouTube: true,
            isWatch,
            videoId,
            currentTime,
            title: titleEl ? titleEl.textContent.trim() : document.title.replace(' - YouTube', ''),
            channelHandle: this.getCurrentChannelHandle(),
            channelWhitelisted: this.channelWhitelisted,
          });
        }
      });
    }

    removeInjectedButtons() {
      document
        .querySelectorAll('.sp-card-btn, .sp-card-delim, .sp-watch-pill-wrap')
        .forEach((el) => el.remove());
    }

    // ── Demo 1 Inline Metadata Badge + Watch Page Pill Injection ──
    observePage() {
      const observer = new MutationObserver(() => {
        if (this.injectTimer) return;
        this.injectTimer = setTimeout(() => {
          this.injectTimer = null;
          this.runInjectionPass();
          this.scanHiddenElementsForStats();
        }, 160);
      });

      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
      });

      window.addEventListener('yt-navigate-finish', () => {
        this.sidebarRetryCount = 0;
        setTimeout(() => {
          this.checkChannelWhitelist();
          this.applyDomAttributes();
          this.syncMainWorldConfig();
          this.runInjectionPass();
          if (window.location.pathname.includes('/watch')) {
            this.startSidebarRetrySequence();
          }
        }, 280);
      });
    }

    runInjectionPass() {
      if (!this.settings.enabled || !this.settings.injectButtons) return;
      this.injectCardBadges();
      this.injectWatchActionPill();
    }

    extractVideoId(url) {
      try {
        const u = new URL(url, 'https://www.youtube.com');
        return u.searchParams.get('v');
      } catch (_) {
        return null;
      }
    }

    extractPlaylistId(url) {
      try {
        const u = new URL(url, 'https://www.youtube.com');
        return u.searchParams.get('list');
      } catch (_) {
        return null;
      }
    }

    openInSkipPlay({ videoId, playlistId, timestamp }) {
      const params = new URLSearchParams();
      if (videoId) {
        params.set('v', videoId);
        if (timestamp && timestamp > 3) params.set('t', String(timestamp));
      } else if (playlistId) {
        params.set('list', playlistId);
      } else {
        window.open(SKIPPLAY_ORIGIN, '_blank', 'noopener');
        return;
      }
      params.set('ref', 'sp-extension');
      window.open(`${SKIPPLAY_ORIGIN}/watch?${params.toString()}`, '_blank', 'noopener');
    }

    createInlineBadge(videoId, playlistId) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sp-card-btn';
      btn.title = videoId
        ? 'Open Video Ad-Free in SkipPlay'
        : 'Open Playlist Ad-Free in SkipPlay';

      const icon = document.createElement('img');
      icon.alt = '';
      icon.className = 'sp-card-btn-icon';
      try {
        icon.src = chrome.runtime.getURL('icons/SkipPlay-logo.svg');
      } catch (_) {}

      const label = document.createElement('span');
      label.textContent = videoId ? 'SkipPlay' : 'Playlist';

      btn.appendChild(icon);
      btn.appendChild(label);

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.openInSkipPlay({ videoId, playlistId });
      });

      return btn;
    }

    injectCardBadges() {
      const cards = document.querySelectorAll(`
        ytd-rich-item-renderer,
        ytd-video-renderer,
        ytd-compact-video-renderer,
        ytd-grid-video-renderer,
        yt-lockup-view-model,
        ytd-playlist-panel-video-renderer,
        ytd-playlist-video-renderer,
        ytmusic-responsive-list-item-renderer,
        ytmusic-two-row-item-renderer
      `);

      cards.forEach((card) => this.processCard(card));
    }

    processCard(card) {
      if (card.querySelector('.sp-card-btn')) return true;

      const link = card.querySelector(
        'a[href*="watch?v="], a[href*="playlist?list="]'
      );
      if (!link) return false;

      const videoId = this.extractVideoId(link.href);
      const playlistId = this.extractPlaylistId(link.href);
      if (!videoId && !playlistId) return false;

      let metadataRow = null;

      // YouTube Music list rows & cards
      if (
        card.tagName === 'YTMUSIC-RESPONSIVE-LIST-ITEM-RENDERER' ||
        card.tagName === 'YTMUSIC-TWO-ROW-ITEM-RENDERER'
      ) {
        metadataRow =
          card.querySelector('.secondary-flex-columns') ||
          card.querySelector('.subtitle-group') ||
          card.querySelector('.subtitle');
      }

      // Homepage lockups have 2 metadata rows (1st: channel, 2nd: views/date)
      if (
        !metadataRow &&
        (card.tagName === 'YTD-RICH-ITEM-RENDERER' ||
          card.tagName === 'YT-LOCKUP-VIEW-MODEL')
      ) {
        const rows = card.querySelectorAll('.yt-content-metadata-view-model__metadata-row');
        if (rows.length >= 2) {
          metadataRow = rows[1];
        } else if (rows.length === 1) {
          metadataRow = rows[0];
        }
      }

      if (!metadataRow) {
        metadataRow =
          card.querySelector('#metadata-line') ||
          card.querySelector('.yt-content-metadata-view-model__metadata-row') ||
          card.querySelector('.ytd-video-meta-block #metadata') ||
          card.querySelector('.ytd-video-meta-block');
      }

      if (!metadataRow || metadataRow.querySelector('.sp-card-btn')) return false;

      const delim = document.createElement('span');
      delim.className = 'sp-card-delim';
      delim.setAttribute('aria-hidden', 'true');
      delim.textContent = ' • ';

      const badge = this.createInlineBadge(videoId, playlistId);
      metadataRow.appendChild(delim);
      metadataRow.appendChild(badge);
      return true;
    }

    startSidebarRetrySequence() {
      const retry = () => {
        if (
          !window.location.pathname.includes('/watch') ||
          this.sidebarRetryCount >= this.maxSidebarRetries
        ) {
          return;
        }
        this.sidebarRetryCount += 1;
        const secondary = document.querySelector('#secondary');
        let injected = 0;
        if (secondary) {
          secondary
            .querySelectorAll('ytd-compact-video-renderer, yt-lockup-view-model')
            .forEach((el) => {
              if (this.processCard(el)) injected += 1;
            });
        }
        if (injected === 0) {
          setTimeout(retry, 400 * this.sidebarRetryCount);
        }
      };
      setTimeout(retry, 450);
    }

    injectWatchActionPill() {
      if (!window.location.pathname.includes('/watch')) return;

      const menuRenderer = document.querySelector(
        'ytd-menu-renderer.style-scope.ytd-watch-metadata, ytd-watch-metadata #actions'
      );
      if (!menuRenderer) return;

      const videoId = new URLSearchParams(window.location.search).get('v');
      if (!videoId) return;

      const existing = document.querySelector('.sp-watch-pill-wrap');
      if (existing) {
        existing.dataset.videoId = videoId;
        return;
      }

      const topLevel =
        menuRenderer.querySelector('#top-level-buttons-computed') || menuRenderer;

      const wrap = document.createElement('div');
      wrap.className = 'sp-watch-pill-wrap';
      wrap.dataset.videoId = videoId;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sp-watch-pill';
      btn.title = 'Watch Ad-Free in SkipPlay (preserves current timestamp)';

      const icon = document.createElement('img');
      icon.alt = '';
      icon.className = 'sp-watch-pill-icon';
      try {
        icon.src = chrome.runtime.getURL('icons/SkipPlay-logo.svg');
      } catch (_) {}

      const text = document.createElement('span');
      text.textContent = 'Watch in SkipPlay';

      btn.appendChild(icon);
      btn.appendChild(text);

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const currentVid =
          new URLSearchParams(window.location.search).get('v') ||
          wrap.dataset.videoId;
        const videoEl = document.querySelector('.html5-video-player video');
        const ts =
          videoEl && isFinite(videoEl.currentTime)
            ? Math.floor(videoEl.currentTime)
            : 0;
        this.openInSkipPlay({ videoId: currentVid, timestamp: ts });
      });

      wrap.appendChild(btn);

      const firstBtn = topLevel.querySelector('yt-button-view-model, button-view-model');
      if (firstBtn) {
        topLevel.insertBefore(wrap, firstBtn);
      } else {
        topLevel.appendChild(wrap);
      }
    }
  }

  new SkipPlayContent();
})();
