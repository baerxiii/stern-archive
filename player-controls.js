(() => {
  const audio = document.getElementById("audioPlayer");
  const container = audio === null || audio === void 0 ? void 0 : audio.closest(".player-container");
  if (!audio || !container) return;

  const controls = document.createElement("section");
  controls.className = "modern-audio-controls";
  controls.setAttribute("aria-label", "Audio controls");
  controls.innerHTML = `
    <div class="audio-progress">
      <input class="audio-seek" type="range" min="0" max="0" value="0" step="1" aria-label="Seek through audio" disabled>
      <div class="audio-time"><span data-current-time>0:00</span><span data-duration>--:--</span></div>
    </div>
    <div class="audio-control-row">
      <div class="audio-transport">
        <button class="audio-skip" type="button" data-skip="-30" aria-label="Back 30 seconds">↶<span>30</span></button>
        <button class="audio-play" type="button" aria-label="Play audio" aria-pressed="false"><span aria-hidden="true">▶</span></button>
        <button class="audio-skip" type="button" data-skip="30" aria-label="Forward 30 seconds"><span>30</span>↷</button>
      </div>
      <div class="audio-options">
        <label class="audio-option">Speed
          <select aria-label="Playback speed">
            <option value="0.75">0.75×</option>
            <option value="1" selected>1×</option>
            <option value="1.25">1.25×</option>
            <option value="1.5">1.5×</option>
            <option value="1.75">1.75×</option>
            <option value="2">2×</option>
          </select>
        </label>
        <label class="audio-volume" aria-label="Volume">
          <span aria-hidden="true">◖</span>
          <input type="range" min="0" max="1" value="${audio.volume}" step="0.01" aria-label="Volume">
        </label>
      </div>
    </div>
  `;
  audio.controls = false;
  audio.insertAdjacentElement("beforebegin", controls);
  container.classList.add("has-custom-controls");

  const seek = controls.querySelector(".audio-seek");
  const playButton = controls.querySelector(".audio-play");
  const speed = controls.querySelector("select");
  const volume = controls.querySelector(".audio-volume input");
  const currentTime = controls.querySelector("[data-current-time]");
  const durationTime = controls.querySelector("[data-duration]");

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
    const whole = Math.floor(seconds);
    const hours = Math.floor(whole / 3600);
    const minutes = Math.floor(whole / 60) % 60;
    const remainder = String(whole % 60).padStart(2, "0");
    return hours ?
    `${hours}:${String(minutes).padStart(2, "0")}:${remainder}` :
    `${minutes}:${remainder}`;
  }

  function updateRange(range, percentage) {
    range.style.setProperty("--range-progress", `${Math.min(100, Math.max(0, percentage))}%`);
  }

  function updateProgress() {
    const hasDuration = Number.isFinite(audio.duration) && audio.duration > 0;
    seek.disabled = !hasDuration;
    seek.max = hasDuration ? String(audio.duration) : "0";
    seek.value = hasDuration ? String(Math.min(audio.currentTime, audio.duration)) : "0";
    currentTime.textContent = formatTime(audio.currentTime);
    durationTime.textContent = formatTime(audio.duration);
    updateRange(seek, hasDuration ? audio.currentTime / audio.duration * 100 : 0);
  }

  function updatePlaybackState() {
    const isPlaying = !audio.paused && !audio.ended;
    playButton.setAttribute("aria-label", isPlaying ? "Pause audio" : "Play audio");
    playButton.setAttribute("aria-pressed", String(isPlaying));
    playButton.classList.toggle("is-playing", isPlaying);
    playButton.querySelector("span").textContent = isPlaying ? "Ⅱ" : "▶";
  }

  playButton.addEventListener("click", () => {
    if (audio.paused) {
      audio.play().catch((error) => console.error("Playback could not start", error));
    } else {
      audio.pause();
    }
  });

  controls.querySelectorAll("[data-skip]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!Number.isFinite(audio.duration)) return;
      audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + Number(button.dataset.skip)));
    });
  });

  seek.addEventListener("input", () => {
    const previewTime = Number(seek.value);
    currentTime.textContent = formatTime(previewTime);
    updateRange(seek, audio.duration > 0 ? previewTime / audio.duration * 100 : 0);
  });
  seek.addEventListener("change", () => {
    if (Number.isFinite(audio.duration)) audio.currentTime = Number(seek.value);
  });
  speed.addEventListener("change", () => {
    audio.playbackRate = Number(speed.value);
  });
  volume.addEventListener("input", () => {
    audio.volume = Number(volume.value);
    updateRange(volume, audio.volume * 100);
  });

  ["loadedmetadata", "durationchange", "timeupdate", "seeked"].forEach((eventName) =>
  audio.addEventListener(eventName, updateProgress)
  );
  ["play", "pause", "ended"].forEach((eventName) =>
  audio.addEventListener(eventName, updatePlaybackState)
  );

  updateProgress();
  updatePlaybackState();
  updateRange(volume, audio.volume * 100);
})();