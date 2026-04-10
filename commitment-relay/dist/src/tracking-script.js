/**
 * Client-side tracking script for the Commitment Relay plugin.
 *
 * This script is served by the plugin's /script.js route.
 * It is injected into EmDash site pages via the page:metadata hook or manually.
 *
 * Privacy design:
 * - All data is stored in localStorage until user opts in
 * - No cookies, no cross-origin tracking
 * - World ID opt-in gates contribution of data to the server
 * - The server receives behavioral aggregates, never PII
 *
 * Integrations:
 * - World ID: via IDKit widget (loaded on demand when user opts in)
 * - x402: detects successful payment events and logs them
 *
 * Usage:
 *   <script src="/_emdash/plugins/@commit-eco/commitment-relay/script.js"
 *           data-endpoint="/_emdash/plugins/@commit-eco/commitment-relay/event"
 *           data-world-id-app="app_xxx"
 *           data-world-id-action="commitment-relay">
 *   </script>
 */
/**
 * Returns the tracking script as a string (for serving via a route).
 * The script is self-contained and receives config via data attributes.
 */
export function getTrackingScript() {
    return `
(function() {
  'use strict';

  // ── Config ──────────────────────────────────────────────────────────
  var script = document.currentScript || (function() {
    var scripts = document.getElementsByTagName('script');
    return scripts[scripts.length - 1];
  })();

  var ENDPOINT = script.getAttribute('data-endpoint') || '/_emdash/plugins/@commit-eco/commitment-relay/event';
  var WORLD_ID_APP = script.getAttribute('data-world-id-app') || '';
  var WORLD_ID_ACTION = script.getAttribute('data-world-id-action') || 'commitment-relay';
  var SESSION_GAP_MS = 30 * 60 * 1000; // 30 min = new session
  var STORAGE_KEY = 'commit_relay_engagement';
  var SESSION_ID_KEY = 'commit_relay_session_id';
  var LAST_VISIT_KEY = 'commit_relay_last_visit';

  // ── Session ID ──────────────────────────────────────────────────────
  // Stable random token per browser (not linked to identity)
  function getOrCreateSessionId() {
    try {
      var id = localStorage.getItem(SESSION_ID_KEY);
      if (!id) {
        id = 'cr_' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
        localStorage.setItem(SESSION_ID_KEY, id);
      }
      return id;
    } catch(e) {
      // localStorage blocked (incognito with strict settings)
      return 'cr_' + Math.random().toString(36).slice(2);
    }
  }

  // ── Engagement Storage ──────────────────────────────────────────────
  function loadEngagement() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch(e) {}
    return {
      visitCount: 0,
      totalSeconds: 0,
      sessions: 0,
      firstSeen: new Date().toISOString(),
      lastSeen: new Date().toISOString(),
    };
  }

  function saveEngagement(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch(e) {}
  }

  // ── Visit Tracking ──────────────────────────────────────────────────
  var engagement = loadEngagement();
  var pageStart = Date.now();
  var sessionId = getOrCreateSessionId();

  // Detect if this is a new session (30+ min gap)
  var lastVisit = 0;
  try {
    var stored = localStorage.getItem(LAST_VISIT_KEY);
    lastVisit = stored ? parseInt(stored, 10) : 0;
  } catch(e) {}

  var isNewSession = !lastVisit || (Date.now() - lastVisit) > SESSION_GAP_MS;

  engagement.visitCount += 1;
  if (isNewSession) engagement.sessions += 1;
  engagement.lastSeen = new Date().toISOString();
  if (!engagement.firstSeen) engagement.firstSeen = engagement.lastSeen;

  try {
    localStorage.setItem(LAST_VISIT_KEY, String(Date.now()));
  } catch(e) {}

  saveEngagement(engagement);

  // ── Time Tracking ──────────────────────────────────────────────────
  function updateTimeOnPage() {
    var seconds = Math.round((Date.now() - pageStart) / 1000);
    engagement.totalSeconds = (engagement.totalSeconds || 0) + seconds;
    engagement.lastSeen = new Date().toISOString();
    saveEngagement(engagement);
    pageStart = Date.now(); // reset for next interval
  }

  // Track time every 60 seconds while page is open
  var timeInterval = setInterval(updateTimeOnPage, 60000);

  // Also track on page unload (best effort)
  window.addEventListener('beforeunload', function() {
    clearInterval(timeInterval);
    updateTimeOnPage();
  });

  // ── Submit Engagement ──────────────────────────────────────────────
  // Sends current engagement data to the relay endpoint.
  // Called: (a) on each page load after 5 sec, (b) after World ID verification.
  function submitEngagement(worldIdProof) {
    var data = loadEngagement();
    var payload = {
      sessionId: sessionId,
      visitCount: data.visitCount,
      totalSeconds: data.totalSeconds || 0,
      sessions: data.sessions,
      firstSeen: data.firstSeen,
      lastSeen: data.lastSeen,
    };
    if (worldIdProof) {
      payload.worldIdProof = worldIdProof;
    }

    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(function() {
      // Silently fail — tracking should never break the page
    });
  }

  // Submit after 5 seconds (gives time to avoid bounce tracking)
  setTimeout(function() {
    submitEngagement(null);
  }, 5000);

  // ── x402 Payment Detection ─────────────────────────────────────────
  // Detects x402 payment completion events and logs them as commitment signals.
  // EmDash x402 dispatches a custom event after payment succeeds.
  window.addEventListener('x402:payment:success', function(event) {
    var detail = event.detail || {};
    fetch(
      ENDPOINT.replace('/event', '/x402-signal'),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionId,
          amount: detail.amount || 'unknown',
          network: detail.network || 'unknown',
          contentId: detail.contentId || window.location.pathname,
        }),
        keepalive: true,
      }
    ).catch(function() {});
  });

  // ── World ID Opt-In Widget ─────────────────────────────────────────
  // Exposes window.CommitRelay.verify() for site builders to trigger opt-in.
  // The widget is loaded lazily when called.
  window.CommitRelay = {
    /**
     * Trigger World ID verification + contribution flow.
     * Call this from a "Contribute to Commit" button.
     *
     * @param {Function} onSuccess - called with { nullifierHash, verificationLevel }
     * @param {Function} onError - called with error message string
     */
    verify: function(onSuccess, onError) {
      if (!WORLD_ID_APP) {
        if (onError) onError('World ID app not configured');
        return;
      }

      // Load IDKit dynamically
      var script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@worldcoin/idkit@1/build/index.global.js';
      script.onload = function() {
        try {
          IDKit.init({
            app_id: WORLD_ID_APP,
            action: WORLD_ID_ACTION,
            onSuccess: function(result) {
              // Submit engagement data with the verified proof
              submitEngagement(result);
              if (onSuccess) {
                onSuccess({
                  nullifierHash: result.nullifier_hash,
                  verificationLevel: result.verification_level,
                });
              }
            },
            onError: function(error) {
              if (onError) onError(String(error));
            },
          });
          IDKit.open();
        } catch(e) {
          if (onError) onError(String(e));
        }
      };
      script.onerror = function() {
        if (onError) onError('Failed to load World ID widget');
      };
      document.head.appendChild(script);
    },

    /**
     * Get current local engagement summary (for display purposes).
     */
    getLocalStats: function() {
      var data = loadEngagement();
      return {
        visitCount: data.visitCount,
        totalSeconds: data.totalSeconds || 0,
        sessions: data.sessions,
        firstSeen: data.firstSeen,
        lastSeen: data.lastSeen,
      };
    },
  };

})();
`.trim();
}
/**
 * Social proof widget script — shows aggregate commitment stats.
 * Injected as a small badge/widget for site pages.
 */
export function getWidgetScript() {
    return `
(function() {
  'use strict';

  var script = document.currentScript || (function() {
    var scripts = document.getElementsByTagName('script');
    return scripts[scripts.length - 1];
  })();

  var STATS_URL = script.getAttribute('data-stats-url')
    || '/_emdash/plugins/@commit-eco/commitment-relay/stats';
  var TARGET = script.getAttribute('data-target');
  var LABEL = script.getAttribute('data-label') || 'Commitment signals:';

  function renderBadge(container, stats) {
    container.innerHTML =
      '<span class="commit-relay-badge" style="font-size:0.85em;color:#555;">' +
      LABEL + ' ' + stats.summary +
      '</span>';
  }

  function loadAndRender() {
    var container = TARGET ? document.querySelector(TARGET) : null;
    if (!container) return;

    fetch(STATS_URL)
      .then(function(r) { return r.json(); })
      .then(function(stats) { renderBadge(container, stats); })
      .catch(function() {
        // Silently fail — badge is nice-to-have
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAndRender);
  } else {
    loadAndRender();
  }
})();
`.trim();
}
//# sourceMappingURL=tracking-script.js.map