(() => {
  const sections = {
    archive: document.getElementById("archiveHistory"),
    podcast: document.getElementById("podcastHistory"),
    audiobook: document.getElementById("audiobookHistory")
  };
  const errorEl = document.getElementById("historyError");
  const form = document.getElementById("listenerSignIn");
  const message = document.getElementById("accountMessage");
  const syncStatus = document.getElementById("syncStatus");
  const signOut = document.getElementById("listenerSignOut");

  function renderAccount() {
    syncStatus.textContent = HistorySync.status;
    form.hidden = Boolean(HistorySync.user);
    signOut.hidden = !HistorySync.user;
  }

  async function authenticate(signUp) {
    if (!form.reportValidity()) return;
    if (!HistorySync.client) {
      message.textContent = "Sign-in is unavailable. Check your connection and try again.";
      return;
    }
    const credentials = {
      email: document.getElementById("listenerEmail").value.trim(),
      password: document.getElementById("listenerPassword").value
    };
    try {
      message.textContent = signUp ? "Creating account…" : "Signing in…";
      const { data, error } = signUp
        ? await HistorySync.client.auth.signUp(credentials)
        : await HistorySync.client.auth.signInWithPassword(credentials);
      if (error) throw error;
      document.getElementById("listenerPassword").value = "";
      message.textContent = signUp && !data.session
        ? "Check your email to confirm your account, then sign in."
        : "Signed in.";
    } catch (error) {
      console.error("Account authentication failed", error);
      message.textContent = error.message || "Could not sign in. Please try again.";
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    authenticate(false);
  });
  document.getElementById("listenerSignUp").addEventListener("click", () => authenticate(true));
  signOut.addEventListener("click", async () => {
    try {
      const { error } = await HistorySync.client.auth.signOut();
      if (error) throw error;
      message.textContent = "Signed out. Listening on this device is now local.";
    } catch (error) {
      console.error("Could not sign out", error);
      message.textContent = "Could not sign out. Please try again.";
    }
  });
  document.getElementById("clearHistory").addEventListener("click", async () => {
    if (!window.confirm("Clear your listening history? This also clears synced history when signed in.")) return;
    try {
      if (HistorySync.user && !await HistorySync.sync()) {
        message.textContent = "Could not refresh synced history. Try clearing it again when sync is available.";
        return;
      }
      ListeningHistory.clear();
      localStorage.removeItem("currentEpisode");
      localStorage.removeItem("currentAudiobook");
      message.textContent = HistorySync.user
        ? "History cleared on this device. The change will sync to your other devices."
        : "History cleared on this device.";
    } catch (error) {
      console.error("Could not clear listening history", error);
      message.textContent = "Could not clear history. Check your browser storage.";
    }
  });

  function formatTime(value) {
    const seconds = Math.max(0, Math.floor(Number(value) || 0));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds % 3600 / 60);
    const remainder = String(seconds % 60).padStart(2, "0");
    return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${remainder}` : `${minutes}:${remainder}`;
  }

  function render() {
    let entries;
    try {
      entries = ListeningHistory.read().sort((a, b) => b.updatedAt - a.updatedAt);
      errorEl.textContent = "";
    } catch (error) {
      errorEl.textContent = "Could not read your listening history. Check your browser storage.";
      return;
    }

    Object.entries(sections).forEach(([type, container]) => {
      container.replaceChildren();
      const items = entries.filter(entry => entry.type === type);
      if (!items.length) {
        const empty = document.createElement("p");
        empty.className = "history-empty";
        empty.textContent = "Nothing played here yet.";
        container.appendChild(empty);
        return;
      }
      items.forEach(item => {
        const card = document.createElement("article");
        card.className = "history-item";
        const copy = document.createElement("div");
        const title = document.createElement("h3");
        title.textContent = item.title;
        const collection = document.createElement("p");
        collection.textContent = item.collectionTitle;
        const meta = document.createElement("p");
        meta.className = "history-meta";
        const progress = item.completed ? "Finished" : `${formatTime(item.position)}${item.duration ? ` / ${formatTime(item.duration)}` : ""}`;
        meta.textContent = `${progress} · Last played ${new Date(item.updatedAt).toLocaleString()}`;
        copy.append(title, collection, meta);
        const link = document.createElement("a");
        link.className = "resume-link";
        link.href = ListeningHistory.urlFor(item);
        link.textContent = item.completed ? "Play again" : "Resume";
        card.append(copy, link);
        container.appendChild(card);
      });
    });
  }

  render();
  renderAccount();
  window.addEventListener("historychange", render);
  window.addEventListener("historysyncchange", renderAccount);
  window.addEventListener("storage", event => {
    if (event.key === ListeningHistory.key) render();
  });
})();
