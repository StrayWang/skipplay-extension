/**
 * SkipPlay MAIN World Interceptor & Native Player Controller
 * Runs at document_start in YouTube's MAIN JS world.
 * - Strips adPlacements / playerAds / adSlots / enforcementMessageViewModel
 * - Hooks fetch() for /youtubei/v1/player JSON pruning & ad-endpoint telemetry
 * - Fast-forwards any remaining ad pods with original mute-state restoration
 */
(function () {
  'use strict';

  const state = {
    enabled: true,
    autoSkipVideoAds: true,
    channelWhitelisted: false,
  };

  let inAdState = false;
  let originalMuted = false;
  let originalPlaybackRate = 1;
  let lastSignalTs = 0;

  const AD_SIGNAL_RE = /youtube(?:-nocookie)?\.com\/(get_midroll_|api\/stats\/ads)/i;
  const PLAYER_API_RE = /\/youtubei\/v1\/player\b/i;

  function isActive() {
    return state.enabled && state.autoSkipVideoAds && !state.channelWhitelisted;
  }

  function emitAdBlocked(category = 'video') {
    const now = Date.now();
    if (category === 'video' && now - lastSignalTs < 2500) return;
    if (category === 'video') lastSignalTs = now;
    try {
      document.dispatchEvent(
        new CustomEvent('skipplay:ad-blocked', { detail: { category } })
      );
    } catch (_) {}
  }

  // Receive live configuration updates from isolated content.js
  document.addEventListener('skipplay:config', (e) => {
    if (!e || !e.detail) return;
    if (typeof e.detail.enabled === 'boolean') state.enabled = e.detail.enabled;
    if (typeof e.detail.autoSkipVideoAds === 'boolean') {
      state.autoSkipVideoAds = e.detail.autoSkipVideoAds;
    }
    if (typeof e.detail.channelWhitelisted === 'boolean') {
      state.channelWhitelisted = e.detail.channelWhitelisted;
    }
  });

  // ── 1. JSON Pruner for Player Responses ──
  function pruneAdMetadata(data) {
    if (!isActive() || !data || typeof data !== 'object') return data;
    try {
      let stripped = false;
      if (Array.isArray(data.adPlacements) && data.adPlacements.length > 0) {
        data.adPlacements = [];
        stripped = true;
      }
      if (Array.isArray(data.playerAds) && data.playerAds.length > 0) {
        data.playerAds = [];
        stripped = true;
      }
      if (Array.isArray(data.adSlots) && data.adSlots.length > 0) {
        data.adSlots = [];
        stripped = true;
      }
      if (data.auxiliaryUi?.messageRenderers?.enforcementMessageViewModel) {
        delete data.auxiliaryUi.messageRenderers.enforcementMessageViewModel;
      }
      if (stripped) emitAdBlocked('video');
    } catch (_) {}
    return data;
  }

  // Trap window.ytInitialPlayerResponse
  let _rawPlayerResponse = window.ytInitialPlayerResponse;
  if (_rawPlayerResponse) {
    _rawPlayerResponse = pruneAdMetadata(_rawPlayerResponse);
  }
  try {
    Object.defineProperty(window, 'ytInitialPlayerResponse', {
      get() {
        return _rawPlayerResponse;
      },
      set(val) {
        _rawPlayerResponse = pruneAdMetadata(val);
      },
      configurable: true,
      enumerable: true,
    });
  } catch (_) {}

  // ── 2. Intercept fetch() & XHR for player JSON pruning & telemetry ──
  const nativeFetch = window.fetch;
  if (typeof nativeFetch === 'function') {
    window.fetch = function (input, init) {
      let url = '';
      try {
        url =
          typeof input === 'string'
            ? input
            : input instanceof Request
            ? input.url
            : String(input || '');
        if (isActive() && AD_SIGNAL_RE.test(url)) {
          emitAdBlocked('video');
        }
      } catch (_) {}

      const promise = nativeFetch.apply(this, arguments);

      if (isActive() && PLAYER_API_RE.test(url)) {
        return promise.then(async (response) => {
          try {
            const ct = response.headers.get('content-type') || '';
            if (!ct.includes('application/json')) return response;
            const cloned = response.clone();
            const json = await cloned.json();
            const cleaned = pruneAdMetadata(json);
            const headers = new Headers(response.headers);
            headers.delete('content-length');
            return new Response(JSON.stringify(cleaned), {
              status: response.status,
              statusText: response.statusText,
              headers,
            });
          } catch (_) {
            return response;
          }
        });
      }

      return promise;
    };
  }

  const nativeXhrOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    try {
      if (isActive() && AD_SIGNAL_RE.test(String(url || ''))) {
        emitAdBlocked('video');
      }
    } catch (_) {}
    return nativeXhrOpen.apply(this, arguments);
  };

  // ── 3. Real-Time Native Player Ad Eliminator (with safe mute restore) ──
  const SKIP_BTN_SELECTOR = [
    '.ytp-ad-skip-button',
    '.ytp-ad-skip-button-modern',
    '.ytp-skip-ad-button',
    '.ytp-ad-skip-button-slot button',
    '.ytp-ad-skip-button-container button',
    '.ytp-ad-overlay-close-button',
    'button[id^="skip-button"]',
  ].join(', ');

  function processPlayer() {
    if (!isActive()) return;

    const moviePlayer =
      document.getElementById('movie_player') ||
      document.querySelector('.html5-video-player');
    if (!moviePlayer) return;

    const video = moviePlayer.querySelector('video');
    const isAdShowing =
      moviePlayer.classList.contains('ad-showing') ||
      moviePlayer.classList.contains('ad-interrupting') ||
      Boolean(
        moviePlayer.querySelector(
          '.ytp-ad-player-overlay, .ytp-ad-player-overlay-layout, .ytp-ad-text, .ytp-ad-preview-container, .ytp-ad-skip-button-container'
        )
      );

    if (isAdShowing) {
      if (!inAdState && video) {
        inAdState = true;
        originalMuted = Boolean(video.muted);
        originalPlaybackRate =
          video.playbackRate > 0 && video.playbackRate <= 4
            ? video.playbackRate
            : 1;
      }

      // 1) Try native player skip APIs
      try {
        if (typeof moviePlayer.skipAd === 'function') moviePlayer.skipAd();
        if (typeof moviePlayer.cancelPlayback === 'function') {
          moviePlayer.cancelPlayback();
        }
      } catch (_) {}

      // 2) Click visible skip buttons
      const skipBtns = document.querySelectorAll(SKIP_BTN_SELECTOR);
      skipBtns.forEach((btn) => {
        try {
          if (btn.offsetParent !== null) btn.click();
        } catch (_) {}
      });

      // 3) Mute + fast-forward to end of ad
      if (video) {
        try {
          video.muted = true;
          video.playbackRate = 16.0;
          if (isFinite(video.duration) && video.duration > 0) {
            video.currentTime = video.duration + 0.15;
          }
        } catch (_) {}
      }

      emitAdBlocked('video');
    } else if (inAdState) {
      // Restore user's original mute & playback speed cleanly
      inAdState = false;
      if (video) {
        try {
          video.muted = originalMuted;
          if (video.playbackRate > 4) {
            video.playbackRate = originalPlaybackRate;
          }
        } catch (_) {}
      }
    }

    // 4) Dismiss YouTube anti-adblock enforcement modal if present
    const enforcement = document.querySelector(
      'ytd-enforcement-message-view-model, tp-yt-paper-dialog:has(ytd-enforcement-message-view-model)'
    );
    if (enforcement) {
      try {
        const dialog =
          enforcement.closest('ytd-popup-container, tp-yt-paper-dialog') ||
          enforcement;
        dialog.remove();
        if (video && video.paused) {
          video.play().catch(() => {});
        }
      } catch (_) {}
    }
  }

  setInterval(processPlayer, 60);
})();
