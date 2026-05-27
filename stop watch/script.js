(() => {
  const $ = (sel) => document.querySelector(sel);

  const timeEl = $('#time');
  const fields = {
    mm: timeEl.querySelector('[data-field="mm"]'),
    ss: timeEl.querySelector('[data-field="ss"]'),
    ms: timeEl.querySelector('[data-field="ms"]')
  };

  const startBtn = $('#startBtn');
  const pauseBtn = $('#pauseBtn');
  const resetBtn = $('#resetBtn');
  const lapBtn = $('#lapBtn');

  const stateLabel = $('#stateLabel');
  const lapCountEl = $('#lapCount');
  const lapsTbody = $('#lapsTbody');
  const clearLapsBtn = $('#clearLapsBtn');

  const darkToggle = $('#darkToggle');
  const soundToggle = $('#soundToggle');

  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;

  let running = false;
  let startTimestamp = 0; // performance.now()
  let elapsedMs = 0; // accumulated

  let rafId = null;
  let laps = []; // { lapMs, totalMs }

  // --- Sound (simple WebAudio tones) ---
  let soundEnabled = true;
  function playTone({ freq = 440, dur = 0.06, type = 'sine', gain = 0.06 } = {}) {
    if (!soundEnabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = type;
    osc.frequency.value = freq;

    g.gain.value = gain;

    osc.connect(g);
    g.connect(ctx.destination);

    const now = ctx.currentTime;
    osc.start(now);
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.stop(now + dur);

    osc.onended = () => {
      try { ctx.close(); } catch (_) {}
    };
  }

  function setState(state) {
    stateLabel.textContent = state;
    if (state === 'Running') timeEl.classList.add('glowing');
    else timeEl.classList.remove('glowing');
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function pad3(n) {
    return String(n).padStart(3, '0');
  }

  function renderTime(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const mm = Math.floor(totalSeconds / 60);
    const ss = totalSeconds % 60;
    const milli = Math.floor(ms % 1000);

    fields.mm.textContent = pad2(mm);
    fields.ss.textContent = pad2(ss);
    fields.ms.textContent = pad3(milli);
  }

  function tick() {
    if (!running) return;
    const now = performance.now();
    elapsedMs = now - startTimestamp;
    renderTime(elapsedMs);
    rafId = requestAnimationFrame(tick);
  }

  function updateButtons() {
    startBtn.disabled = running;
    pauseBtn.disabled = !running;
    lapBtn.disabled = !running;
  }

  function start() {
    if (running) return;
    running = true;
    updateButtons();
    setState('Running');

    startTimestamp = performance.now() - elapsedMs;
    rafId = requestAnimationFrame(tick);

    playTone({ freq: 520, dur: 0.055, type: 'sine' });
  }

  function pause() {
    if (!running) return;
    running = false;
    updateButtons();
    setState('Paused');

    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;

    playTone({ freq: 280, dur: 0.07, type: 'triangle' });
  }

  function reset() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;

    elapsedMs = 0;
    laps = [];
    lapCountEl.textContent = '0';

    // reset UI
    lapsTbody.innerHTML = '';
    const empty = document.createElement('tr');
    empty.className = 'empty-row';
    empty.innerHTML = '<td colspan="3">No laps yet. Press <b>Lap</b> while running.</td>';
    lapsTbody.appendChild(empty);

    renderTime(0);
    updateButtons();
    setState('Ready');

    playTone({ freq: 170, dur: 0.08, type: 'sine' });
  }

  function addLap() {
    if (!running) return;
    const lapMs = elapsedMs;
    const lapNumber = laps.length + 1;

    laps.push({
      lapMs,
      totalMs: lapMs
    });

    lapCountEl.textContent = String(laps.length);

    // Remove empty row if present
    if (lapsTbody.querySelector('.empty-row')) {
      lapsTbody.innerHTML = '';
    }

    const row = document.createElement('tr');
    const total = formatTime(lapMs);

    row.innerHTML = `
      <td class="col-lap">${lapNumber}</td>
      <td>${formatTime(lapMs)}</td>
      <td>${formatTime(lapMs)}</td>
    `;

    lapsTbody.insertBefore(row, lapsTbody.firstChild);

    playTone({ freq: 740, dur: 0.045, type: 'square', gain: 0.045 });
  }

  function formatTime(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const mm = Math.floor(totalSeconds / 60);
    const ss = totalSeconds % 60;
    const milli = Math.floor(ms % 1000);
    return `${pad2(mm)}:${pad2(ss)}.${pad3(milli)}`;
  }

  function applyTheme(theme) {
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      darkToggle.setAttribute('aria-pressed', 'true');
    } else {
      document.documentElement.removeAttribute('data-theme');
      darkToggle.setAttribute('aria-pressed', 'false');
    }
  }

  // --- Dark mode ---
  const storedTheme = localStorage.getItem('sw_theme');
  const initialTheme = storedTheme || (prefersDark ? 'dark' : 'light');
  applyTheme(initialTheme);

  darkToggle.addEventListener('click', () => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const next = isDark ? 'light' : 'dark';
    localStorage.setItem('sw_theme', next);
    applyTheme(next);
    playTone({ freq: isDark ? 260 : 420, dur: 0.05, type: 'sine', gain: 0.04 });
  });

  // --- Sound toggle ---
  const storedSound = localStorage.getItem('sw_sound');
  soundEnabled = storedSound ? storedSound === 'on' : true;

  function syncSoundUI() {
    soundToggle.setAttribute('aria-pressed', soundEnabled ? 'true' : 'false');
    const icon = soundToggle.querySelector('.chip__icon');
    const label = soundToggle.querySelector('.chip__label');
    if (soundEnabled) {
      icon.textContent = '🔊';
      label.textContent = 'Sound';
    } else {
      icon.textContent = '🔇';
      label.textContent = 'Sound Off';
    }
  }
  syncSoundUI();

  soundToggle.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    localStorage.setItem('sw_sound', soundEnabled ? 'on' : 'off');
    syncSoundUI();
    if (soundEnabled) playTone({ freq: 500, dur: 0.05, type: 'sine', gain: 0.05 });
  });

  // --- Button events ---
  startBtn.addEventListener('click', start);
  pauseBtn.addEventListener('click', pause);
  resetBtn.addEventListener('click', reset);
  lapBtn.addEventListener('click', addLap);

  clearLapsBtn.addEventListener('click', () => {
    if (laps.length === 0) return;
    laps = [];
    lapCountEl.textContent = '0';
    lapsTbody.innerHTML = '';
    const empty = document.createElement('tr');
    empty.className = 'empty-row';
    empty.innerHTML = '<td colspan="3">No laps yet. Press <b>Lap</b> while running.</td>';
    lapsTbody.appendChild(empty);
    playTone({ freq: 220, dur: 0.07, type: 'triangle', gain: 0.045 });
  });

  // Initialize
  renderTime(0);
  updateButtons();
  setState('Ready');
})();

