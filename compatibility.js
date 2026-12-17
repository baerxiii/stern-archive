(function () {
  var supportsApp = false;
  var isLegacyPage = /(?:^|\/)legacy\.html$/.test(window.location.pathname);

  try {
    new Function("return async function () { return ({ ...{} }).missing?.value ?? null; };");
    supportsApp = typeof window.fetch === "function" &&
      typeof window.Promise === "function" &&
      typeof window.URLSearchParams === "function";
  } catch (error) {
    supportsApp = false;
  }

  if (!supportsApp && !isLegacyPage) {
    window.location.replace("legacy.html" + window.location.search + window.location.hash);
  }
})();
