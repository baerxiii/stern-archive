// Minimal polyfills for older Safari (e.g. iOS 12).
(function () {
  // Archive.org's embedded player needs a newer browser (it shows a crossed-out play button).
  window.LEGACY_BROWSER = !Element.prototype.replaceChildren;
  if (!Element.prototype.replaceChildren) {
    Element.prototype.replaceChildren = function () {
      while (this.firstChild) this.removeChild(this.firstChild);
      for (var i = 0; i < arguments.length; i++) {
        var node = arguments[i];
        this.appendChild(typeof node === "string" ? document.createTextNode(node) : node);
      }
    };
  }
  if (!String.prototype.replaceAll) {
    String.prototype.replaceAll = function (search, replacement) {
      if (search instanceof RegExp) return this.replace(search, replacement);
      return this.split(String(search)).join(String(replacement));
    };
  }
  if (!window.crypto) window.crypto = {};
  if (!window.crypto.randomUUID) {
    window.crypto.randomUUID = function () {
      return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
        var r = Math.random() * 16 | 0;
        return (c === "x" ? r : (r & 3 | 8)).toString(16);
      });
    };
  }
  if (!Array.prototype.at) {
    Array.prototype.at = function (i) {
      i = Math.trunc(i) || 0;
      if (i < 0) i += this.length;
      return this[i];
    };
  }

  if (!Object.fromEntries) {
    Object.fromEntries = function (entries) {
      var result = {};
      for (var pair of entries) result[pair[0]] = pair[1];
      return result;
    };
  }

  // Safari throws SecurityError ("The operation is insecure") when storage is
  // blocked (Block All Cookies, private mode); fall back to in-memory storage.
  var storageWorks = true;
  try {
    var probe = window.localStorage;
    probe.setItem("__probe", "1");
    probe.removeItem("__probe");
  } catch (e) {
    storageWorks = false;
  }
  if (!storageWorks) {
    var data = {};
    var memoryStorage = {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
      setItem: function (k, v) { data[k] = String(v); },
      removeItem: function (k) { delete data[k]; },
      clear: function () { data = {}; },
      key: function (i) { return Object.keys(data)[i] || null; }
    };
    Object.defineProperty(memoryStorage, "length", { get: function () { return Object.keys(data).length; } });
    try {
      Object.defineProperty(window, "localStorage", { value: memoryStorage, configurable: true });
    } catch (e) {}
  }
})();
