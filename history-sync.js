((_window$supabase) => {
  const history = window.ListeningHistory;
  const config = {
    supabaseUrl: "https://uzbbwvihkfzdbnowhglc.supabase.co",
    supabaseAnonKey: "sb_publishable_a6YEwdDOpkZ6BI8pHXVPnQ_WlFMlHmf"
  };
  const client = (_window$supabase = window.supabase) === null || _window$supabase === void 0 ? void 0 : _window$supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
  let user = null;
  let timer;
  let syncing = false;
  let dirty = false;
  let merging = false;
  let status = "Checking history sync…";

  function report(message) {
    status = message;
    window.dispatchEvent(new Event("historysyncchange"));
  }

  async function sync() {
    clearTimeout(timer);
    if (!user || !client) return false;
    if (syncing) {
      dirty = true;
      return false;
    }
    syncing = true;
    dirty = false;
    const userId = user.id;
    try {
      report("Syncing listening history…");
      const { data, error } = await client.rpc("sync_listening_history", { entries: history.readAll() });
      if (error) throw error;
      if (!Array.isArray(data)) throw new Error("Invalid history sync response");
      if ((user === null || user === void 0 ? void 0 : user.id) !== userId) return false;
      merging = true;
      try {
        history.merge(data);
      } finally {
        merging = false;
      }
      report("History synced across your devices.");
      return true;
    } catch (error) {
      console.error("Could not sync listening history", error);
      if ((user === null || user === void 0 ? void 0 : user.id) === userId) {
        report("History is saved on this device. Sync failed; retrying shortly.");
        timer = setTimeout(sync, 30000);
      }
      return false;
    } finally {
      syncing = false;
      if (dirty && user) schedule();
    }
  }

  function schedule() {
    if (!user) return;
    dirty = true;
    clearTimeout(timer);
    timer = setTimeout(sync, 2000);
  }

  async function setUser(nextUser) {
    if ((user === null || user === void 0 ? void 0 : user.id) === (nextUser === null || nextUser === void 0 ? void 0 : nextUser.id)) return;
    user = nextUser;
    history.useAccount(user === null || user === void 0 ? void 0 : user.id);
    if (user) {
      history.importGuest();
      await sync();
    } else {
      clearTimeout(timer);
      report("History is saved on this device. Sign in to sync.");
    }
  }

  async function initialize() {
    if (!client) {
      report("History sync is unavailable. History is saved on this device.");
      return;
    }
    try {var _data$session;
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      if ((_data$session = data.session) !== null && _data$session !== void 0 && _data$session.user) await setUser(data.session.user);else
      report("History is saved on this device. Sign in to sync.");
    } catch (error) {
      console.error("Could not initialize history sync", error);
      report("History sync is unavailable. History is saved on this device.");
    }
  }

  const ready = Promise.race([
  initialize(),
  new Promise((resolve) => setTimeout(resolve, 4000))]
  );
  if (client) {
    client.auth.onAuthStateChange((_event, session) => {
      // Supabase auth callbacks must not await other Supabase operations.
      setTimeout(() => setUser((session === null || session === void 0 ? void 0 : session.user) || null).catch((error) => {
        console.error("Could not switch history account", error);
        report("Could not switch history account. Check browser storage.");
      }), 0);
    });
  }
  window.addEventListener("historychange", () => {
    if (!merging) schedule();
  });
  window.addEventListener("online", sync);
  window.addEventListener("focus", sync);
  window.addEventListener("storage", (event) => {
    if (event.key === history.activeKey) {
      window.dispatchEvent(new Event("historychange"));
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") sync();else
    if (dirty) sync();
  });

  window.HistorySync = {
    ready, sync, client,
    get user() {return user;},
    get status() {return status;}
  };

  const playerContainer = document.querySelector(".player-container");
  if (playerContainer) {
    const indicator = document.createElement("p");
    indicator.className = "sync-indicator";
    indicator.setAttribute("role", "status");
    playerContainer.appendChild(indicator);
    const renderIndicator = () => {indicator.textContent = status;};
    window.addEventListener("historysyncchange", renderIndicator);
    renderIndicator();
  }
})();