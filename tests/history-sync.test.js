const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function server() {
  const accounts = new Map();
  let offline = false;
  return {
    setOffline(value) { offline = value; },
    async sync(userId, entries) {
      if (offline) return { error: new Error("offline") };
      if (!accounts.has(userId)) accounts.set(userId, new Map());
      const saved = accounts.get(userId);
      for (const entry of entries) {
        const old = saved.get(entry.id);
        if (!old || entry.updatedAt > old.updatedAt) saved.set(entry.id, { ...entry });
      }
      return { data: [...saved.values()] };
    }
  };
}

async function device(remote, initialUser = null) {
  const values = new Map();
  const localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
  const window = new EventTarget();
  const document = new EventTarget();
  document.querySelector = () => null;
  let current = initialUser;
  let authChange;
  const client = {
    auth: {
      getSession: async () => ({ data: { session: current ? { user: { id: current } } : null } }),
      onAuthStateChange: callback => { authChange = callback; }
    },
    rpc: (_name, { entries }) => remote.sync(current, entries)
  };
  window.supabase = { createClient: () => client };
  const timers = [];
  const context = {
    window, document, localStorage, Event, URLSearchParams,
    console: { error() {} },
    setTimeout: fn => { timers.push(fn); return timers.length; },
    clearTimeout() {}
  };
  vm.runInNewContext(fs.readFileSync("listening-history.js", "utf8"), context);
  vm.runInNewContext(fs.readFileSync("history-sync.js", "utf8"), context);
  await window.HistorySync.ready;
  return {
    history: window.ListeningHistory,
    sync: window.HistorySync,
    async signIn(user) {
      current = user;
      authChange("SIGNED_IN", user ? { user: { id: user } } : null);
      timers.at(-1)();
      await new Promise(resolve => setImmediate(resolve));
    }
  };
}

const item = {
  type: "archive", collectionId: "archive", trackId: "one",
  title: "One", collectionTitle: "Archive", audioUrl: "/one.mp3"
};

test("syncs guest listening, rewinds, completion and deletion across devices", async () => {
  const remote = server();
  const desktop = await device(remote);
  desktop.history.save(item, 100, 200);
  await desktop.signIn("alice");
  const phone = await device(remote, "alice");
  assert.equal(phone.history.find(item).position, 100);
  phone.history.save(item, 20, 200);
  await phone.sync.sync();
  await desktop.sync.sync();
  assert.equal(desktop.history.find(item).position, 20);
  desktop.history.save(item, 200, 200, true);
  await desktop.sync.sync();
  await phone.sync.sync();
  assert.equal(phone.history.find(item).completed, true);
  phone.history.clear();
  await phone.sync.sync();
  await desktop.sync.sync();
  assert.equal(desktop.history.read().length, 0);
});

test("retains offline changes for retry and isolates accounts", async () => {
  const remote = server();
  const desktop = await device(remote, "alice");
  remote.setOffline(true);
  desktop.history.save(item, 30, 200);
  assert.equal(await desktop.sync.sync(), false);
  assert.equal(desktop.history.find(item).position, 30);
  remote.setOffline(false);
  assert.equal(await desktop.sync.sync(), true);
  await desktop.signIn("bob");
  assert.equal(desktop.history.read().length, 0);
  await desktop.signIn("alice");
  assert.equal(desktop.history.find(item).position, 30);
});

test("a save made while a sync is in flight is not overwritten by its response", async () => {
  const remote = server();
  const desktop = await device(remote, "alice");
  desktop.history.save(item, 100, 200);
  await desktop.sync.sync();
  const originalSync = remote.sync;
  let release;
  remote.sync = async (user, entries) => {
    const response = await originalSync(user, entries);
    await new Promise(resolve => { release = resolve; });
    return response;
  };
  const pending = desktop.sync.sync();
  await new Promise(resolve => setImmediate(resolve));
  desktop.history.save(item, 25, 200);
  release();
  await pending;
  assert.equal(desktop.history.find(item).position, 25);
  remote.sync = originalSync;
  await desktop.sync.sync();
  const phone = await device(remote, "alice");
  assert.equal(phone.history.find(item).position, 25);
});
