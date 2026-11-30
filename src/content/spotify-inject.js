(() => {
  const trackedMedia = new Set();
  let savedMutedState = null;

  function isEnabled() {
    return document.documentElement?.dataset?.nonoiseSpotify !== "0";
  }

  // 1. Intercept Spotify ad config/slot fetch requests cleanly
  const origFetch = window.fetch;
  window.fetch = function (input, init) {
    const url = typeof input === "string" ? input : input?.url || "";
    if (
      isEnabled() &&
      /spotify\.com\/(ads|ad-logic)\/|adeventtracker\.spotify\.com|gabo-receiver-service\.spotify\.com/i.test(url)
    ) {
      return Promise.resolve(
        new Response("{}", {
          status: 200,
          headers: { "Content-Type": "application/json" }
        })
      );
    }
    return origFetch.apply(this, arguments);
  };

  // 2. Capture Spotify's detached <audio>/<video> elements
  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    trackedMedia.add(this);
    return origPlay.apply(this, args);
  };

  function isSpotifyAdPlaying() {
    const title = document.title.toLowerCase();
    const titleIsAd =
      title.includes("advertisement") ||
      title.startsWith("spotify – ad") ||
      title.startsWith("spotify - ad");
    const adBadge = document.querySelector(
      '[data-testid="ad-slot-container"], [data-testid="context-item-info-ad-subtitle"], a[href*="adclick.g.doubleclick.net"]'
    );
    return titleIsAd || Boolean(adBadge);
  }

  function handleFallbackAudioAds() {
    if (!isEnabled()) return;

    const adActive = isSpotifyAdPlaying();
    trackedMedia.forEach((media) => {
      if (adActive) {
        if (savedMutedState === null) savedMutedState = media.muted;
        media.muted = true;
      } else if (savedMutedState !== null) {
        media.muted = savedMutedState;
        savedMutedState = null;
      }
    });
  }

  setInterval(handleFallbackAudioAds, 300);
})();