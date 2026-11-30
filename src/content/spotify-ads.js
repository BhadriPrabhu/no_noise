(() => {
  async function syncBlockingState() {
    const { adsEnabled = true, whitelist = [] } = await chrome.storage.sync.get([
      "adsEnabled",
      "whitelist"
    ]);
    const active = adsEnabled && !whitelist.includes(window.location.hostname);
    document.documentElement.dataset.nonoiseSpotify = active ? "1" : "0";
  }

  syncBlockingState();
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync" && (changes.adsEnabled || changes.whitelist)) {
      syncBlockingState();
    }
  });
})();