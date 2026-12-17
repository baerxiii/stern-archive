const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const compatibility = fs.readFileSync(path.join(root, "compatibility.js"), "utf8");
const legacy = fs.readFileSync(path.join(root, "legacy.js"), "utf8");

test("redirects browsers without the app's required features to legacy mode", () => {
  let destination = "";
  const context = {
    window: {
      location: {
        pathname: "/player.html",
        search: "?archiveId=stern-2002",
        hash: "#episode",
        replace(url) { destination = url; }
      },
      fetch: undefined,
      Promise,
      URLSearchParams
    }
  };

  vm.runInNewContext(compatibility, context);

  assert.equal(destination, "legacy.html?archiveId=stern-2002#episode");
});

test("does not redirect supported browsers", () => {
  let redirected = false;
  const context = {
    window: {
      location: {
        pathname: "/library.html",
        search: "",
        hash: "",
        replace() { redirected = true; }
      },
      fetch() {},
      Promise,
      URLSearchParams
    }
  };

  vm.runInNewContext(compatibility, context);

  assert.equal(redirected, false);
});

test("does not redirect Safari 12 when optional chaining and nullish coalescing are unavailable", () => {
  let redirected = false;
  const context = {
    Function: function (source) {
      if (source.includes("?.") || source.includes("??")) throw new SyntaxError("Unsupported syntax");
      return Function(source);
    },
    window: {
      location: {
        pathname: "/videos.html",
        search: "",
        hash: "",
        replace() { redirected = true; }
      },
      fetch() {},
      Promise,
      URLSearchParams
    }
  };

  vm.runInNewContext(compatibility, context);

  assert.equal(redirected, false);
});

test("redirects browsers without the syntax required by the app", () => {
  let destination = "";
  const context = {
    Function: function () { throw new SyntaxError("Unsupported syntax"); },
    window: {
      location: {
        pathname: "/videos.html",
        search: "",
        hash: "",
        replace(url) { destination = url; }
      },
      fetch() {},
      Promise,
      URLSearchParams
    }
  };

  vm.runInNewContext(compatibility, context);

  assert.equal(destination, "legacy.html");
});

test("legacy catalog includes public shared archives and omits hidden defaults", () => {
  class Element {
    constructor() {
      this.children = [];
      this.value = "";
      this.className = "";
    }
    appendChild(child) { this.children.push(child); }
    set innerHTML(value) {
      this._innerHTML = value;
      this.children = [];
    }
    get innerHTML() { return this._innerHTML; }
  }
  const elements = new Map();
  [
    "archiveSearch", "archiveList", "catalogStatus", "catalog", "player",
    "archiveTitle", "archiveLink", "nowPlaying", "episodeList", "notice"
  ].forEach(id => elements.set(id, new Element()));
  const requests = [];
  class XMLHttpRequest {
    open(method, url) { this.url = url; }
    setRequestHeader(name, value) { this.header = [name, value]; }
    send() {
      requests.push(this);
      this.readyState = 4;
      this.status = 200;
      if (this.url === "library.json") {
        this.responseText = JSON.stringify([
          { title: "Built-in 2002", year: "2002", archiveId: "builtin-2002" },
          { title: "Hidden 2001", year: "2001", archiveId: "hidden-2001" }
        ]);
      } else if (this.url.indexOf("custom_library?") !== -1) {
        this.responseText = JSON.stringify([
          { title: "Shared 2024", year: "2024", archive_id: "shared-2024" }
        ]);
      } else {
        this.responseText = JSON.stringify([{ archive_id: "hidden-2001" }]);
      }
      this.onreadystatechange();
    }
  }
  const context = {
    window: {
      location: { search: "" },
      STERN_ARCHIVE_CONFIG: {
        supabaseUrl: "https://example.test",
        supabaseAnonKey: "public-key"
      }
    },
    document: {
      getElementById(id) { return elements.get(id); },
      createElement() { return new Element(); },
      createTextNode(text) { return { textContent: text }; }
    },
    XMLHttpRequest,
    JSON,
    encodeURIComponent,
    decodeURIComponent,
    Object,
    String
  };

  vm.runInNewContext(legacy, context);

  const entries = elements.get("archiveList").children;
  assert.equal(entries.length, 2);
  assert.equal(entries[0].children[0].children[0].textContent, "Built-in 2002");
  assert.equal(entries[1].children[0].children[0].textContent, "Shared 2024");
  assert.deepEqual(requests[1].header, ["apikey", "public-key"]);
  assert.deepEqual(requests[2].header, ["apikey", "public-key"]);
});
