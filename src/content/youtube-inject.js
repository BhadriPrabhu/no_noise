(() => {
  const AD_RENDERERS = [
    "adSlotRenderer",
    "promotedSparklesWebRenderer",
    "displayAdRenderer",
    "bannerPromoRenderer",
    "statementBannerRenderer"
  ];

  function isEnabled() {
    return document.documentElement?.dataset?.nonoiseYt !== "0";
  }

  function isAdItem(item) {
    if (!item || typeof item !== "object") return false;
    for (const key of AD_RENDERERS) {
      if (key in item) return true;
    }
    const richContent = item.richItemRenderer?.content;
    if (richContent && typeof richContent === "object") {
      for (const key of AD_RENDERERS) {
        if (key in richContent) return true;
      }
    }
    return false;
  }

  function pruneFeedAds(root) {
    if (!isEnabled() || !root || typeof root !== "object") return root;

    const seen = new WeakSet();
    const stack = [root];

    while (stack.length > 0) {
      const curr = stack.pop();
      if (!curr || typeof curr !== "object" || seen.has(curr)) continue;
      seen.add(curr);

      if (Array.isArray(curr)) {
        for (let i = curr.length - 1; i >= 0; i--) {
          const item = curr[i];
          if (isAdItem(item)) {
            curr.splice(i, 1);
          } else if (item && typeof item === "object") {
            stack.push(item);
          }
        }
      } else {
        for (const key of Object.keys(curr)) {
          const val = curr[key];
          if (val && typeof val === "object") {
            stack.push(val);
          }
        }
      }
    }

    return root;
  }

  // 1. Strip sponsored cards from initial homepage/search feed only
  let initialData = window.ytInitialData;
  if (initialData) pruneFeedAds(initialData);
  try {
    Object.defineProperty(window, "ytInitialData", {
      configurable: true,
      get() {
        return initialData;
      },
      set(newVal) {
        initialData = pruneFeedAds(newVal);
      }
    });
  } catch {}

  // 2. Strip sponsored cards when browsing/scrolling (never touch /v1/player)
  const origJson = Response.prototype.json;
  Response.prototype.json = function (...args) {
    const url = this.url || "";
    const promise = origJson.apply(this, args);
    if (url.includes("/youtubei/v1/browse") || url.includes("/youtubei/v1/search")) {
      return promise.then((data) => pruneFeedAds(data));
    }
    return promise;
  };
})();