/**
 * Gaurav OS — Official New Year Inauguration Experience for Papa
 * Features:
 *  1. Tactile 60fps Canvas Zig-Zag Zipper (drag down with finger/mouse OR tap to auto-unzip)
 *  2. Realistic synthesized Web Audio zipper teeth ticks + celebratory harp chime
 *  3. Colorful glossy 3D rising balloons (poppable!) + golden confetti shower
 *  4. Sequential word-by-word real-time reading zoom animation for Papa's message
 *  5. Square 1:1 Launch Video stage (auto-loads ./launch-video.mp4 when added, plus local preview)
 */

(() => {
  const HEADING_LINE1 = 'Mom & Papa';
  const HEADING_LINE2 = 'Happy New Year! ❤️';
  const BODY_TEXT =
    'Everything I’ve achieved has your love, care, and hard work behind it. You both have done so much for me, encouraged me, and stood by me through every step. I may not say it enough, but I’m so lucky to have you as my Mom and Papa. I hope this year brings you both all the joy you’ve given me. I love you both more than words can say. 💛';

  const ribbonOverlay = document.getElementById('ribbon-overlay');
  const ribbonTailLeft = document.getElementById('ribbon-tail-left');
  const ribbonTailRight = document.getElementById('ribbon-tail-right');
  const bowLoopLeft = document.getElementById('bow-loop-left');
  const bowLoopRight = document.getElementById('bow-loop-right');
  const bowKnot = document.getElementById('bow-knot');
  const ribbonBandVt = document.getElementById('ribbon-band-vt');
  const ribbonBandVb = document.getElementById('ribbon-band-vb');
  const ribbonBandHl = document.getElementById('ribbon-band-hl');
  const ribbonBandHr = document.getElementById('ribbon-band-hr');
  const thumbGrabLeft = document.getElementById('thumb-grab-left');
  const thumbGrabRight = document.getElementById('thumb-grab-right');
  const ribbonHintPill = document.getElementById('ribbon-hint-pill');
  const ribbonHintText = document.getElementById('ribbon-hint-text');
  const ribbonFxCanvas = document.getElementById('ribbon-fx-canvas');
  const rfxCtx = ribbonFxCanvas ? ribbonFxCanvas.getContext('2d') : null;

  let isRibbonUnwrapped = !ribbonOverlay;
  let isRibbonUntying = false;

  const zipperOverlay = document.getElementById('zipper-overlay');
  const zipCanvas = document.getElementById('zipper-canvas');
  const zCtx = zipCanvas.getContext('2d');
  const zipHandle = document.getElementById('zipper-handle');
  const zipHint = document.getElementById('zipper-hint');
  const zipSideLeft = document.getElementById('zip-side-left');
  const zipSideRight = document.getElementById('zip-side-right');
  const zipBottomBar = document.getElementById('zipper-bottom-bar');
  const zipTapFallback = document.getElementById('zipper-tap-fallback');

  // High-resolution slightly blurred geometric artwork for the Liquid Glass Zipper Curtain
  const zipperBgImg = new Image();
  let zipperBgReady = false;
  let curtainBgCache = null;
  let cachedArtRect = { x: 0, y: 0, w: 0, h: 0 };
  zipperBgImg.onload = () => {
    zipperBgReady = true;
    curtainBgCache = null;
    if (!isOpened) drawZipper(performance.now());
  };
  zipperBgImg.src = './photos/zipper-bg.jpg?v=28';

  const celebCanvas = document.getElementById('celebration-canvas');
  const cCtx = celebCanvas.getContext('2d');
  const winterCanvas = document.getElementById('winter-side-canvas');
  const wCtx = winterCanvas ? winterCanvas.getContext('2d') : null;
  const messageCardEl = document.querySelector('.message-card');

  const revealStage = document.getElementById('reveal-stage');
  const headingLine1El = document.getElementById('ny-head-line1');
  const headingLine2El = document.getElementById('ny-head-line2');
  const bodyEl = document.getElementById('ny-letter-body');
  const sigEl = document.getElementById('ny-signature');

  const launchVideo = document.getElementById('launch-video');
  const videoPlaceholder = document.getElementById('video-placeholder');
  const localVideoPicker = document.getElementById('local-video-picker');
  const fsToggleBtn = document.getElementById('fullscreen-toggle-btn');
  const themeColorMeta = document.getElementById('theme-color-meta');

  /* ========================================================================
     0. AUTOMATIC FULLSCREEN ON FIRST INTERACTION + DYNAMIC BROWSER THEME COLOR
     ======================================================================== */
  let hasAttemptedAutoFs = false;

  function canUseFullscreen() {
    const el = document.documentElement;
    return Boolean(
      (document.fullscreenEnabled || document.webkitFullscreenEnabled) &&
      (el.requestFullscreen || el.webkitRequestFullscreen)
    );
  }

  function isInFullscreen() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function syncFullscreenButton() {
    if (!fsToggleBtn) return;
    if (!canUseFullscreen()) {
      fsToggleBtn.hidden = true;
      return;
    }
    fsToggleBtn.hidden = false;
    fsToggleBtn.textContent = isInFullscreen() ? '↙ Exit Full' : '⛶ Fullscreen';
  }

  function tryEnterFullscreen(force = false) {
    if (!canUseFullscreen()) return;
    if (isInFullscreen()) return;
    if (!force && hasAttemptedAutoFs) return;
    hasAttemptedAutoFs = true;
    const el = document.documentElement;
    try {
      const p = el.requestFullscreen
        ? el.requestFullscreen({ navigationUI: 'hide' })
        : el.webkitRequestFullscreen();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {}
  }

  function toggleFullscreen() {
    if (!canUseFullscreen()) return;
    if (isInFullscreen()) {
      try {
        const p = document.exitFullscreen
          ? document.exitFullscreen()
          : document.webkitExitFullscreen?.();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {}
    } else {
      tryEnterFullscreen(true);
    }
  }

  function setThemeColor(hex) {
    if (themeColorMeta) themeColorMeta.setAttribute('content', hex);
  }

  syncFullscreenButton();
  fsToggleBtn?.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', () => {
    syncFullscreenButton();
    setTimeout(() => window.dispatchEvent(new Event('resize')), 80);
  });
  document.addEventListener('webkitfullscreenchange', () => {
    syncFullscreenButton();
    setTimeout(() => window.dispatchEvent(new Event('resize')), 80);
  });

  /* ========================================================================
     1. WEB AUDIO SYNTHESIZER (Zipper Teeth Clicks + Festive Harp Chime + Pop)
     ======================================================================== */
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playZipTick(pitchBoost = 0) {
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1150 + pitchBoost * 520, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.025);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.028);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.03);
    } catch {}
  }

  function playCelebrationChime() {
    const ac = ensureAudio();
    if (!ac) return;
    // Joyful warm Cmaj9 harp arpeggio
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((freq, idx) => {
      try {
        const start = ac.currentTime + idx * 0.075;
        const osc = ac.createOscillator();
        const overtone = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        overtone.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        overtone.frequency.setValueAtTime(freq * 2, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.085, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 1.45);
        osc.connect(gain);
        overtone.connect(gain);
        gain.connect(ac.destination);
        osc.start(start);
        overtone.start(start);
        osc.stop(start + 1.5);
        overtone.stop(start + 1.5);
      } catch {}
    });
  }

  function playBalloonPop() {
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.07);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.085);
    } catch {}
  }

  /* ========================================================================
     1B. WARM CELEBRATION PIANO / MUSIC-BOX MELODY ENGINE (100% Web Audio!)
     ======================================================================== */
  let musicEnabled = true;
  let musicPlaying = false;
  let musicStepIdx = 0;
  let musicTimerId = null;
  let musicPausedForVideo = false;
  const musicToggleBtn = document.getElementById('music-toggle-btn');

  // Tender warm New Year acoustic piano arpeggio in C Major (Cadd9 -> G/B -> Am7 -> Fmaj7 -> Dm7 -> G7sus4)
  const MELODY_SEQ = [
    // [bassHz, melodyHz, sparkleHz]
    [261.63, 523.25, 659.25], [0, 587.33, 0], [0, 659.25, 783.99], [0, 783.99, 0],
    [246.94, 783.99, 987.77], [0, 659.25, 0], [0, 587.33, 783.99], [0, 523.25, 0],
    [220.00, 659.25, 1046.50], [0, 587.33, 0], [0, 523.25, 783.99], [0, 659.25, 0],
    [174.61, 523.25, 880.00], [0, 440.00, 0], [0, 523.25, 659.25], [0, 587.33, 0],
    [146.83, 587.33, 880.00], [0, 659.25, 0], [0, 698.46, 880.00], [0, 659.25, 0],
    [196.00, 587.33, 987.77], [0, 659.25, 0], [0, 783.99, 1174.66], [0, 659.25, 0]
  ];

  function playWarmPianoNote(freq, vol = 0.042, dur = 1.85) {
    if (!freq || !musicEnabled || musicPausedForVideo) return;
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc1 = ac.createOscillator();
      const osc2 = ac.createOscillator();
      const filter = ac.createBiquadFilter();
      const gain = ac.createGain();

      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, now);
      filter.frequency.exponentialRampToValueAtTime(680, now + dur);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + dur);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + dur + 0.04);
      osc2.stop(now + dur + 0.04);
    } catch {}
  }

  function playFireworkPop() {
    if (!musicEnabled) return;
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340 + Math.random() * 160, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.16);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    } catch {}
  }

  function updateMusicBtnUI() {
    if (!musicToggleBtn) return;
    musicToggleBtn.textContent = musicEnabled ? '🔊 Music' : '🔇 Muted';
  }

  function startCelebrationMusic() {
    if (musicPlaying) return;
    musicPlaying = true;
    musicStepIdx = 0;
    const tick = () => {
      if (!musicPlaying) return;
      if (musicEnabled && !musicPausedForVideo && isOpened) {
        const [bass, lead, shimmer] = MELODY_SEQ[musicStepIdx % MELODY_SEQ.length];
        if (bass) playWarmPianoNote(bass, 0.032, 2.3);
        if (lead) playWarmPianoNote(lead, 0.038, 1.7);
        if (shimmer) playWarmPianoNote(shimmer, 0.018, 1.5);
        musicStepIdx += 1;
      }
      musicTimerId = setTimeout(tick, 540);
    };
    tick();
    updateMusicBtnUI();
  }

  function stopCelebrationMusic() {
    musicPlaying = false;
    if (musicTimerId) {
      clearTimeout(musicTimerId);
      musicTimerId = null;
    }
  }

  musicToggleBtn?.addEventListener('click', () => {
    ensureAudio();
    musicEnabled = !musicEnabled;
    if (musicEnabled && isOpened && !musicPlaying) startCelebrationMusic();
    updateMusicBtnUI();
  });

  /* ========================================================================
     2. TACTILE INTERACTIVE ZIG-ZAG ZIPPER CURTAIN
     ======================================================================== */
  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let dpr = Math.min(2, window.devicePixelRatio || 1);

  let zipProgress = 0; // 0 (closed at top) -> 1 (fully unzipped at bottom)
  let isDragging = false;
  let dragStartY = 0;
  let dragStartProg = 0;
  let didDragMove = false;
  let isAutoUnzipping = false;
  let isOpened = false;
  let lastToothIndex = -1;

  // Subtle luxury ambient champagne & crystal-mist dust motes (sparse & architectural)
  const starColors = [
    [254, 243, 199], // warm champagne gold
    [226, 232, 240], // cool silver-pearl
    [255, 255, 255]  // crisp crystal pinpoint
  ];
  const stars = Array.from({ length: 34 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.7 + Math.random() * 1.4,
    phase: Math.random() * Math.PI * 2,
    rgb: starColors[Math.floor(Math.random() * starColors.length)]
  }));
  const zipSparks = [];

  function spawnZipSparks(x, y) {
    const cols = ['#fef9c3', '#eab308', '#e2e8f0', '#ffffff'];
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI * 0.14 - Math.random() * Math.PI * 0.72;
      const spd = 1.5 + Math.random() * 3.8;
      zipSparks.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * spd * (Math.random() < 0.5 ? -1 : 1),
        vy: Math.sin(ang) * spd - 0.8,
        r: 1.5 + Math.random() * 2.1,
        color: cols[Math.floor(Math.random() * cols.length)],
        life: 1.0
      });
    }
  }

  function resizeCanvases() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    // Cap DPR at 1.5 across mobile & high-DPI desktop (cuts GPU pixel fill-rate by up to 75% while staying razor sharp!)
    dpr = Math.min(1.5, window.devicePixelRatio || 1);

    [zipCanvas, celebCanvas, winterCanvas, ribbonFxCanvas].forEach((c) => {
      if (!c) return;
      c.width = Math.round(vw * dpr);
      c.height = Math.round(vh * dpr);
      c.style.width = `${vw}px`;
      c.style.height = `${vh}px`;
    });

    yearStampCanvas = null;
    curtainBgCache = null;
    refreshCachedMsgRect();
    if (!isOpened) drawZipper(performance.now());
  }

  // Pre-rendered static Liquid Glass Curtain Background Cache (eliminates 4x full-screen drawImage + 6 gradients per frame!)
  function getCurtainBgCache() {
    if (curtainBgCache) return curtainBgCache;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(vw * dpr));
    c.height = Math.max(1, Math.round(vh * dpr));
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);

    const baseSlate = ctx.createLinearGradient(0, 0, vw, vh);
    baseSlate.addColorStop(0, '#4f5255');
    baseSlate.addColorStop(0.5, '#46494c');
    baseSlate.addColorStop(1, '#3b3e42');
    ctx.fillStyle = baseSlate;
    ctx.fillRect(0, 0, vw, vh);

    let artX = 0, artY = 0, artW = vw, artH = vh;
    if (zipperBgReady && zipperBgImg.naturalWidth > 0) {
      const iw = zipperBgImg.naturalWidth;
      const ih = zipperBgImg.naturalHeight;
      if (vw < vh) {
        const sc = Math.max(vw / iw, vh / ih) * 1.10;
        artW = iw * sc;
        artH = ih * sc;
        artX = (vw - artW) / 2;
        artY = (vh - artH) / 2;
        ctx.drawImage(zipperBgImg, artX, artY, artW, artH);
      } else {
        const scCover = Math.max(vw / iw, vh / ih) * 1.10;
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.drawImage(zipperBgImg, (vw - iw * scCover) / 2, (vh - ih * scCover) / 2, iw * scCover, ih * scCover);
        ctx.restore();

        const scFit = (vh * 1.10) / ih;
        artW = iw * scFit;
        artH = vh * 1.10;
        artX = (vw - artW) / 2;
        artY = (vh - artH) / 2;
        ctx.drawImage(zipperBgImg, artX, artY, artW, artH);
      }
    }
    cachedArtRect = { x: artX, y: artY, w: artW, h: artH };

    // Ultra-Clear Optical Liquid Glass Coating baked once into cache!
    const clearGlassVeil = ctx.createLinearGradient(0, 0, vw, vh);
    clearGlassVeil.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    clearGlassVeil.addColorStop(0.28, 'rgba(255, 255, 255, 0.04)');
    clearGlassVeil.addColorStop(0.52, 'rgba(255, 255, 255, 0.14)');
    clearGlassVeil.addColorStop(0.76, 'rgba(15, 23, 42, 0.08)');
    clearGlassVeil.addColorStop(1, 'rgba(255, 255, 255, 0.12)');
    ctx.fillStyle = clearGlassVeil;
    ctx.fillRect(0, 0, vw, vh);

    const topHighlight = ctx.createLinearGradient(0, 0, 0, 26);
    topHighlight.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
    topHighlight.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = topHighlight;
    ctx.fillRect(0, 0, vw, 26);

    curtainBgCache = c;
    return c;
  }

  // Pre-rendered Dark Black Anodized Ball-and-Hook Tooth Sprites (25x faster than 55 createLinearGradient calls/frame!)
  const toothSpriteCache = { left: null, right: null };
  function getToothSprite(dir, toothLen, toothH) {
    const key = dir === 1 ? 'left' : 'right';
    if (toothSpriteCache[key]) return toothSpriteCache[key];
    const scale = 2;
    const pad = 4;
    const cw = Math.ceil((toothLen + pad * 2) * scale);
    const ch = Math.ceil((toothH + pad * 2) * scale);
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d');
    ctx.scale(scale, scale);
    const ox = dir === 1 ? pad : toothLen + pad;
    const oy = toothH * 0.5 + pad;
    ctx.translate(ox, oy);

    const baseW = toothLen * 0.58;
    const headR = toothH * 0.44;
    const neckY = toothH * 0.25;
    const tipX = dir * (toothLen - headR);

    const grad = ctx.createLinearGradient(0, -toothH * 0.5, dir * toothLen, toothH * 0.5);
    grad.addColorStop(0, '#3a4152');
    grad.addColorStop(0.28, '#191d27');
    grad.addColorStop(0.68, '#0b0d13');
    grad.addColorStop(1, '#040508');

    ctx.beginPath();
    ctx.moveTo(0, -toothH * 0.46);
    ctx.lineTo(dir * baseW, -toothH * 0.46);
    ctx.lineTo(dir * baseW, -neckY);
    ctx.lineTo(tipX - dir * headR * 0.55, -neckY);
    ctx.arc(tipX, 0, headR, dir === 1 ? -Math.PI * 0.72 : Math.PI * 0.28, dir === 1 ? Math.PI * 0.72 : -Math.PI * 0.28, dir === -1);
    ctx.lineTo(dir * baseW, neckY);
    ctx.lineTo(dir * baseW, toothH * 0.46);
    ctx.lineTo(0, toothH * 0.46);
    ctx.closePath();

    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.20)';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(dir * 2, -toothH * 0.26);
    ctx.lineTo(dir * (baseW - 2), -toothH * 0.26);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(tipX - dir * 1, -1.2, headR * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.fill();

    const entry = { canvas: c, ox, oy, w: cw / scale, h: ch / scale };
    toothSpriteCache[key] = entry;
    return entry;
  }

  // Ultra-fast cached 64x64 color-matched glow sprites (25x faster than allocating 128 radial gradients every frame!)
  const dotSpriteCache = new Map();
  function getDotGlowSprite(r, g, b) {
    const key = `${r},${g},${b}`;
    let sprite = dotSpriteCache.get(key);
    if (sprite) return sprite;
    sprite = document.createElement('canvas');
    sprite.width = 64;
    sprite.height = 64;
    const sctx = sprite.getContext('2d');
    const grad = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
    grad.addColorStop(0.32, `rgba(${r}, ${g}, ${b}, 0.85)`);
    grad.addColorStop(0.62, `rgba(${r}, ${g}, ${b}, 0.34)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    sctx.fillStyle = grad;
    sctx.beginPath();
    sctx.arc(32, 32, 32, 0, Math.PI * 2);
    sctx.fill();
    dotSpriteCache.set(key, sprite);
    return sprite;
  }

  // Exact sampled colorful dot positions (u, v, r, g, b) boosted into pure color-matched luminous hues
  // (Red blinks vivid Red, Blue blinks vivid Blue, Yellow blinks vivid Yellow, Green blinks Green, Purple blinks Purple!)
  function boostDotHue(r, g, b) {
    // Classify & boost pure saturation while preserving the exact color family of every dot on the artwork
    if (r > 200 && g > 190 && b < 160) return [255, 230, 20];   // Pure Luminous Yellow
    if (r > 200 && g > 120 && b < 120) return [255, 136, 18];   // Pure Vivid Orange
    if (r > 180 && g < 125 && b < 110) return [255, 36, 56];    // Pure Vivid Red
    if (b > 175 && r < 110) return [24, 128, 255];              // Pure Electric Blue
    if (g > 170 && r < 200 && b < 150) return [52, 235, 92];    // Pure Vivid Green / Lime
    if (r > 140 && b > 140 && g < 130) return [192, 56, 255];   // Pure Vivid Purple / Magenta
    if (b > r && b > g) return [45, 145, 255];                  // Pure Cobalt Blue
    return [Math.min(255, r + 25), Math.min(255, g + 20), Math.min(255, b + 15)];
  }

  const ART_DOTS = [
    [0.5, 0.125, 247, 225, 113], [0.448, 0.16, 244, 176, 29], [0.5, 0.16, 40, 115, 235],
    [0.552, 0.16, 241, 173, 40], [0.396, 0.194, 245, 138, 82], [0.448, 0.194, 56, 135, 225],
    [0.5, 0.194, 250, 138, 76], [0.552, 0.194, 56, 130, 210], [0.604, 0.194, 242, 136, 85],
    [0.344, 0.229, 72, 172, 118], [0.396, 0.229, 44, 112, 220], [0.448, 0.229, 232, 92, 82],
    [0.552, 0.229, 235, 86, 72], [0.604, 0.229, 74, 176, 130], [0.344, 0.263, 72, 165, 210],
    [0.396, 0.263, 102, 198, 118], [0.448, 0.263, 175, 92, 205], [0.552, 0.263, 185, 88, 172],
    [0.656, 0.263, 98, 188, 128], [0.24, 0.297, 176, 88, 188], [0.292, 0.297, 134, 218, 104],
    [0.448, 0.297, 148, 224, 114], [0.5, 0.297, 182, 88, 192], [0.604, 0.297, 184, 96, 172],
    [0.708, 0.297, 136, 212, 112], [0.76, 0.297, 186, 94, 184], [0.188, 0.332, 122, 104, 224],
    [0.24, 0.332, 182, 228, 92], [0.396, 0.332, 198, 224, 112], [0.448, 0.332, 124, 102, 218],
    [0.5, 0.332, 178, 232, 108], [0.552, 0.332, 118, 104, 216], [0.76, 0.332, 194, 230, 136],
    [0.24, 0.367, 48, 132, 245], [0.292, 0.367, 250, 220, 104], [0.396, 0.367, 56, 136, 242],
    [0.448, 0.367, 248, 236, 108], [0.5, 0.367, 42, 126, 245], [0.552, 0.367, 245, 240, 124],
    [0.604, 0.367, 48, 122, 235], [0.708, 0.367, 244, 236, 156], [0.76, 0.367, 54, 130, 242],
    [0.292, 0.401, 88, 156, 222], [0.344, 0.401, 250, 206, 124], [0.396, 0.401, 255, 146, 94],
    [0.448, 0.401, 56, 136, 224], [0.5, 0.401, 252, 194, 68], [0.552, 0.401, 66, 156, 228],
    [0.604, 0.401, 255, 184, 62], [0.344, 0.435, 236, 94, 78], [0.396, 0.435, 246, 144, 86],
    [0.448, 0.435, 224, 112, 96], [0.552, 0.435, 232, 168, 96], [0.604, 0.435, 218, 106, 96],
    [0.656, 0.435, 252, 148, 84], [0.396, 0.47, 224, 208, 138], [0.448, 0.47, 245, 134, 112],
    [0.5, 0.47, 144, 226, 124], [0.552, 0.47, 222, 84, 86], [0.604, 0.47, 182, 214, 124],
    [0.448, 0.505, 192, 232, 112], [0.5, 0.505, 192, 92, 166], [0.552, 0.505, 194, 236, 116],
    [0.5, 0.539, 252, 234, 120]
  ].map(([u, v, r, g, b], i) => {
    const [br, bg, bb] = boostDotHue(r, g, b);
    return {
      u, v, r: br, g: bg, b: bb,
      phase: (i * 1.618) % (Math.PI * 2),
      speed: 2.1 + (i % 6) * 0.45,
      driftPhase: (i * 2.13) % (Math.PI * 2)
    };
  });

  // Offscreen slightly blurred canvas cache for embedded Giant Split "20" | "26"
  let yearStampCanvas = null;
  let yearStampKey = '';

  function getEmbeddedYearCanvas() {
    const key = `${vw}x${vh}`;
    if (yearStampCanvas && yearStampKey === key) return yearStampCanvas;
    yearStampKey = key;
    const c = document.createElement('canvas');
    c.width = Math.max(1, vw);
    c.height = Math.max(1, vh);
    const ctx = c.getContext('2d');
    const isPortrait = vw < vh;
    const fontSize = isPortrait
      ? Math.round(Math.min(vw * 0.285, vh * 0.215, 154))
      : Math.round(Math.min(vw * 0.245, vh * 0.365, 305));
    const cx = vw / 2;
    const cy = vh * (isPortrait ? 0.74 : 0.71);
    const gap = Math.max(28, vw * (isPortrait ? 0.062 : 0.044));

    ctx.save();
    ctx.font = `800 ${fontSize}px "Google Sans Flex", "Outfit", sans-serif`;
    ctx.textBaseline = 'middle';

    // Draw slightly soft-blurred, painted-onto-canvas look (works at 60fps on iOS Safari + Android + Desktop!)
    const drawSideDigits = (txt, x, align) => {
      ctx.textAlign = align;
      // Outer soft watercolor/glass blur layers so "20" & "26" look naturally blurred into the background art
      const blurOffsets = [
        [-4, -3, 0.08], [4, -3, 0.08], [-4, 3, 0.08], [4, 3, 0.08],
        [-2, 0, 0.14], [2, 0, 0.14], [0, -2, 0.14], [0, 2, 0.14]
      ];
      ctx.shadowColor = 'rgba(15, 23, 42, 0.38)';
      ctx.shadowBlur = 22;
      for (const [ox, oy, a] of blurOffsets) {
        ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
        ctx.fillText(txt, x + ox, cy + oy);
      }
      // Main translucent frosted-art letter body (blends naturally into the blurred geometric background!)
      ctx.shadowColor = 'rgba(255, 255, 255, 0.36)';
      ctx.shadowBlur = 16;
      const g = ctx.createLinearGradient(0, cy - fontSize * 0.45, 0, cy + fontSize * 0.45);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.44)');
      g.addColorStop(0.55, 'rgba(248, 250, 252, 0.30)');
      g.addColorStop(1, 'rgba(254, 243, 199, 0.22)');
      ctx.fillStyle = g;
      ctx.fillText(txt, x, cy);
    };

    drawSideDigits('20', cx - gap, 'right');
    drawSideDigits('26', cx + gap, 'left');
    ctx.restore();

    yearStampCanvas = c;
    return c;
  }

  function getZipBounds() {
    // Unobstructed center zipper seam runs cleanly from top down to near the bottom edge
    const startY = Math.max(66, vh * 0.09);
    const endY = Math.max(startY + 180, vh - 78);
    return { startY, endY, span: Math.max(160, endY - startY) };
  }

  function updateHandlePosition() {
    const { startY, span } = getZipBounds();
    const y = startY + zipProgress * span;
    zipHandle.style.top = `${y}px`;
    zipHandle.style.opacity = String(Math.max(0, 1 - Math.max(0, (zipProgress - 0.86) / 0.14)));

    // Part Top-Left ("Official Inauguration / Chief Guests") & Top-Right ("New Year / Mom & Papa ❤️") smoothly outward!
    const sideFade = Math.max(0, 1 - zipProgress * 1.45);
    const driftPx = zipProgress * Math.min(160, vw * 0.22);
    if (zipSideLeft) {
      zipSideLeft.style.opacity = String(sideFade);
      zipSideLeft.style.transform = `translateX(${-driftPx}px)`;
    }
    if (zipSideRight) {
      zipSideRight.style.opacity = String(sideFade);
      zipSideRight.style.transform = `translateX(${driftPx}px)`;
    }
    if (zipBottomBar) {
      zipBottomBar.style.opacity = String(Math.max(0, 1 - zipProgress * 2.4));
    }
    if (zipHint) {
      if (zipProgress > 0.10) zipHint.style.opacity = '0';
      else zipHint.style.opacity = '1';
    }
  }

  function drawBallHookTooth(ctx, dir, toothLen, toothH) {
    const sp = getToothSprite(dir, toothLen, toothH);
    ctx.drawImage(sp.canvas, -sp.ox, -sp.oy, sp.w, sp.h);
  }

  function drawZipper(nowMs = 0) {
    zCtx.save();
    zCtx.scale(dpr, dpr);
    zCtx.clearRect(0, 0, vw, vh);

    const cx = vw / 2;
    const { startY, endY, span } = getZipBounds();
    const sliderY = startY + zipProgress * span;
    const tSec = nowMs * 0.0014;
    const openSpread = Math.min(
      vw * 0.56,
      zipProgress * vw * 0.54 + (zipProgress > 0.82 ? ((zipProgress - 0.82) / 0.18) * vw * 0.22 : 0)
    );

    // Helper: X position of the left & right curtain inner edges at any y (sleek slim zipper track!)
    const edgeX = (y, side) => {
      if (y >= sliderY) return cx + side * 10;
      const u = Math.max(0, Math.min(1, (sliderY - y) / Math.max(1, sliderY)));
      const curve = Math.pow(u, 1.32) * openSpread;
      return cx + side * (10 + curve);
    };

    // 1. Draw Left & Right Luxury Iridescent Aurora Liquid Glass Curtains
    for (const side of [-1, 1]) {
      zCtx.save();
      zCtx.beginPath();
      if (side === -1) {
        zCtx.moveTo(0, 0);
        zCtx.lineTo(edgeX(0, -1), 0);
        for (let y = 14; y <= sliderY; y += 14) zCtx.lineTo(edgeX(y, -1), y);
        zCtx.lineTo(cx - 10, sliderY);
        zCtx.lineTo(cx - 10, vh);
        zCtx.lineTo(0, vh);
      } else {
        zCtx.moveTo(vw, 0);
        zCtx.lineTo(edgeX(0, 1), 0);
        for (let y = 14; y <= sliderY; y += 14) zCtx.lineTo(edgeX(y, 1), y);
        zCtx.lineTo(cx + 10, sliderY);
        zCtx.lineTo(cx + 10, vh);
        zCtx.lineTo(vw, vh);
      }
      zCtx.closePath();
      zCtx.clip();

      // 1A. Ultra-Fast Pre-Cached Blurred Geometric Artwork + Optical Liquid Glass Coating (1 GPU blit!)
      const bgCache = getCurtainBgCache();
      zCtx.drawImage(bgCache, 0, 0, vw, vh);

      const artX = cachedArtRect.x;
      const artY = cachedArtRect.y;
      const artW = cachedArtRect.w || vw;
      const artH = cachedArtRect.h || vh;

      // 1A-2. Ultra-Fast Sprite-Blitted Vivid Color-Matched Blinking Dots (Red->Red, Blue->Blue, Yellow->Yellow!)
      zCtx.save();
      zCtx.globalCompositeOperation = 'lighter';
      const dotBaseR = Math.max(7.5, artW * 0.028);
      for (const d of ART_DOTS) {
        const blink = 0.5 + 0.5 * Math.sin(tSec * d.speed + d.phase);
        const pulse = blink * blink;
        if (pulse < 0.09) continue;
        const dx = artX + d.u * artW;
        const dy = artY + d.v * artH;
        const glowR = dotBaseR * (1.25 + pulse * 1.38);
        const sprite = getDotGlowSprite(d.r, d.g, d.b);

        zCtx.globalAlpha = Math.min(1, 0.94 * pulse);
        zCtx.drawImage(sprite, dx - glowR, dy - glowR, glowR * 2, glowR * 2);

        // Crisp bright center glint at peak blink
        if (pulse > 0.72) {
          zCtx.globalAlpha = Math.min(1, (pulse - 0.72) * 2.4);
          zCtx.beginPath();
          zCtx.arc(dx, dy, Math.max(2.0, dotBaseR * 0.24), 0, Math.PI * 2);
          zCtx.fillStyle = '#ffffff';
          zCtx.fill();
        }
      }
      zCtx.restore();

      // 1A-3. Giant Split Slightly-Blurred "20" (Left Curtain) & "26" (Right Curtain) Painted Into the Background!
      const yearStamp = getEmbeddedYearCanvas();
      const splitShift = side * zipProgress * openSpread * 0.42;
      zCtx.drawImage(yearStamp, splitShift, 0);

      // Delicate Crystal Micro-Glints (subtle, high-craft)
      for (const st of stars) {
        const sx = st.x * vw;
        const sy = st.y * vh;
        const pulse = 0.5 + 0.5 * Math.sin(tSec * 1.1 + st.phase);
        zCtx.fillStyle = `rgba(255, 255, 255, ${(0.12 + 0.34 * pulse).toFixed(2)})`;
        zCtx.fillRect(sx - st.r, sy - st.r, st.r * 2, st.r * 2);
      }
      zCtx.restore();

      // 2. Sleek Slim Dark-Black Zipper Tape
      zCtx.save();
      zCtx.beginPath();
      zCtx.moveTo(edgeX(0, side), 0);
      for (let y = 14; y <= sliderY; y += 14) zCtx.lineTo(edgeX(y, side), y);
      zCtx.lineTo(cx + side * 10, sliderY);
      zCtx.lineTo(cx + side * 10, vh);
      zCtx.lineTo(cx + side * 31, vh);
      zCtx.lineTo(cx + side * 31, sliderY);
      for (let y = Math.floor(sliderY / 14) * 14; y >= 0; y -= 14) {
        zCtx.lineTo(edgeX(y, side) + side * 21, y);
      }
      zCtx.lineTo(edgeX(0, side) + side * 21, 0);
      zCtx.closePath();

      const tapeGrad = zCtx.createLinearGradient(cx - 34, 0, cx + 34, 0);
      tapeGrad.addColorStop(0, 'rgba(6, 8, 12, 0.90)');
      tapeGrad.addColorStop(0.5, 'rgba(16, 19, 27, 0.95)');
      tapeGrad.addColorStop(1, 'rgba(6, 8, 12, 0.90)');
      zCtx.fillStyle = tapeGrad;
      zCtx.fill();

      // Subtle Satin Dark-Chrome Rim on Tape Outer Edge
      zCtx.beginPath();
      zCtx.moveTo(edgeX(0, side) + side * 20.5, 0);
      for (let y = 14; y <= sliderY; y += 14) zCtx.lineTo(edgeX(y, side) + side * 20.5, y);
      zCtx.lineTo(cx + side * 30.5, sliderY);
      zCtx.lineTo(cx + side * 30.5, vh);
      zCtx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      zCtx.lineWidth = 1.3;
      zCtx.stroke();

      zCtx.beginPath();
      zCtx.moveTo(edgeX(0, side) + side * 12, 0);
      for (let y = 14; y <= sliderY; y += 14) zCtx.lineTo(edgeX(y, side) + side * 12, y);
      zCtx.lineTo(cx + side * 22, sliderY);
      zCtx.lineTo(cx + side * 22, vh);
      zCtx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
      zCtx.lineWidth = 1.0;
      zCtx.setLineDash([4.5, 4.5]);
      zCtx.stroke();
      zCtx.setLineDash([]);
      zCtx.restore();
    }

    // Deep pitch-black slim center seam track behind closed dark-black teeth
    zCtx.fillStyle = 'rgba(3, 5, 8, 0.94)';
    zCtx.fillRect(cx - 10, sliderY, 20, Math.max(0, endY - sliderY + 8));

    // 3. Draw Sleek Slim Interlocking Dark Black Obsidian Ball-and-Hook Teeth (Elements)
    const toothStep = 14.5;
    const toothLen = 16;
    const toothH = 10;

    for (let y = 12, idx = 0; y < endY - 8; y += toothStep, idx++) {
      const isLeft = idx % 2 === 0;
      const side = isLeft ? -1 : 1;
      const dir = isLeft ? 1 : -1;

      zCtx.save();
      if (y < sliderY - 10) {
        const ex = edgeX(y, side);
        const exBelow = edgeX(Math.min(sliderY, y + 16), side);
        const angle = Math.atan2(16, exBelow - ex) - Math.PI / 2;
        zCtx.translate(ex, y);
        zCtx.rotate(angle);
        drawBallHookTooth(zCtx, dir, toothLen, toothH);
      } else if (y > sliderY + 8) {
        zCtx.translate(cx + side * 11, y);
        drawBallHookTooth(zCtx, dir, toothLen, toothH);
      }
      zCtx.restore();
    }

    // 4. Matte Dark-Black Anodized Slim Bottom Stop Bar
    const stopW = 34;
    const stopH = 12;
    const stopGrad = zCtx.createLinearGradient(cx - stopW / 2, endY - 4, cx + stopW / 2, endY + stopH);
    stopGrad.addColorStop(0, '#2c3240');
    stopGrad.addColorStop(0.5, '#10131b');
    stopGrad.addColorStop(1, '#040508');
    zCtx.save();
    roundRect(zCtx, cx - stopW / 2, endY - 4, stopW, stopH, 6);
    zCtx.fillStyle = stopGrad;
    zCtx.fill();
    zCtx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
    zCtx.lineWidth = 1.3;
    zCtx.stroke();
    zCtx.restore();

    // 5. Render Shimmering Golden Diamond Unzip Sparks
    for (let i = zipSparks.length - 1; i >= 0; i--) {
      const s = zipSparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.08;
      s.life -= 0.035;
      if (s.life <= 0) {
        zipSparks.splice(i, 1);
        continue;
      }
      zCtx.save();
      zCtx.globalAlpha = s.life;
      zCtx.beginPath();
      zCtx.arc(s.x, s.y, s.r * s.life, 0, Math.PI * 2);
      zCtx.fillStyle = s.color;
      zCtx.fill();
      zCtx.restore();
    }

    zCtx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function setProgress(next) {
    const clamped = Math.max(0, Math.min(1, next));
    zipProgress = clamped;
    const { startY, span } = getZipBounds();
    const sliderY = startY + zipProgress * span;
    const toothIdx = Math.floor((zipProgress * span) / 17);
    if (toothIdx !== lastToothIndex) {
      lastToothIndex = toothIdx;
      playZipTick(zipProgress);
      spawnZipSparks(vw / 2, sliderY - 12);
      if (navigator.vibrate) {
        try { navigator.vibrate(6); } catch {}
      }
    }
    updateHandlePosition();
    drawZipper(performance.now());
  }

  function startAutoUnzip() {
    if (isAutoUnzipping || isOpened) return;
    ensureAudio();
    isAutoUnzipping = true;
    const from = zipProgress;
    const dur = Math.max(360, (1 - from) * 950);
    const t0 = performance.now();

    const step = (now) => {
      const u = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - u, 3);
      setProgress(from + (1 - from) * eased);
      if (u < 1) {
        requestAnimationFrame(step);
      } else {
        isAutoUnzipping = false;
        completeInauguration();
      }
    };
    requestAnimationFrame(step);
  }

  function completeInauguration() {
    if (isOpened) return;
    isOpened = true;
    playCelebrationChime();
    if (navigator.vibrate) {
      try { navigator.vibrate([25, 40, 35]); } catch {}
    }
    zipperOverlay.classList.add('opened');
    document.body.classList.remove('locked');
    revealStage.classList.add('visible');
    revealStage.setAttribute('aria-hidden', 'false');
    setThemeColor('#f3e8ff');

    // Launch joyful rising balloons + golden confetti + luxury champagne fireworks + warm piano melody!
    spawnBalloons(26);
    spawnConfettiBurst(vw / 2, vh * 0.35, 95);
    launchFireworkVolley(5);
    setTimeout(() => spawnBalloons(12), 1400);
    setTimeout(() => startCelebrationMusic(), 650);

    // Kick off the Side-Margin Winter Story (Snow Pile-Up -> 7-2-0-2 Drop -> Peeking Snowmen!)
    resetWinterSideStory();

    // Begin sequential word-by-word reading zoom of Papa's New Year message!
    setTimeout(() => playSequentialMessage(), 420);
  }

  // Pointer Events (Works smoothly on touch phones + desktop mouse!)
  zipHandle.addEventListener('pointerdown', (e) => {
    if (isOpened || isAutoUnzipping) return;
    tryEnterFullscreen();
    ensureAudio();
    isDragging = true;
    didDragMove = false;
    dragStartY = e.clientY;
    dragStartProg = zipProgress;
    zipHandle.classList.add('dragging');
    zipHandle.setPointerCapture(e.pointerId);
  });

  zipHandle.addEventListener('pointermove', (e) => {
    if (!isDragging || isOpened) return;
    const dy = e.clientY - dragStartY;
    if (Math.abs(dy) > 6) didDragMove = true;
    const { span } = getZipBounds();
    const next = dragStartProg + dy / span;
    setProgress(next);
    if (zipProgress >= 0.78) {
      isDragging = false;
      zipHandle.classList.remove('dragging');
      startAutoUnzip();
    }
  });

  const endDrag = () => {
    if (!isDragging) return;
    isDragging = false;
    zipHandle.classList.remove('dragging');
    // Parent-friendly: if Papa simply tapped the handle OR dragged past 35%, smoothly finish unzipping!
    if (!didDragMove || zipProgress >= 0.35) {
      startAutoUnzip();
    }
  };
  zipHandle.addEventListener('pointerup', endDrag);
  zipHandle.addEventListener('pointercancel', endDrag);
  zipTapFallback?.addEventListener('click', startAutoUnzip);

  // Smooth animation loop while zipper curtain is visible: paused while Red Ribbon fully blurs it -> 30fps idle -> 60fps drag -> 0fps opened!
  let zipperRafActive = false;
  let lastZipDrawMs = 0;
  function startZipperIdleLoop() {
    if (zipperRafActive || isOpened || (!isRibbonUnwrapped && !isRibbonUntying)) return;
    zipperRafActive = true;
    const loop = (now) => {
      if (isOpened || (!isRibbonUnwrapped && !isRibbonUntying)) {
        zipperRafActive = false;
        return;
      }
      if (!document.hidden) {
        const minGap = isDragging || isAutoUnzipping || zipSparks.length > 0 ? 0 : 32;
        if (now - lastZipDrawMs >= minGap) {
          lastZipDrawMs = now;
          drawZipper(now);
        }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /* ========================================================================
     2B. LAYER 0: TWO-THUMB RED SATIN RIBBON UNTYING & SILK FALL PHYSICS
     ======================================================================== */
  const activeRibbonPointers = new Map();
  let lastSilkTickStep = 0;
  let ribbonUnwrapTimer = 0;
  let ribbonFireworkTimer = 0;

  function playRibbonUntieSound() {
    try {
      const ac = ensureAudio();
      const now = ac.currentTime;
      // Silky soft filtered noise swoosh as satin ribbon unties
      const bufLen = Math.floor(ac.sampleRate * 0.42);
      const buf = ac.createBuffer(1, bufLen, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufLen) * Math.PI);
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400, now);
      bp.frequency.exponentialRampToValueAtTime(420, now + 0.4);
      bp.Q.value = 1.6;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      src.connect(bp);
      bp.connect(g);
      g.connect(ac.destination);
      src.start(now);

      // Warm sparkling bell note as the ribbon falls away to reveal the zipper
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ac.createOscillator();
        const ng = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + 0.1 + idx * 0.07);
        ng.gain.setValueAtTime(0.0001, now + 0.1 + idx * 0.07);
        ng.gain.linearRampToValueAtTime(0.06, now + 0.13 + idx * 0.07);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.72 + idx * 0.07);
        osc.connect(ng);
        ng.connect(ac.destination);
        osc.start(now + 0.1 + idx * 0.07);
        osc.stop(now + 0.76 + idx * 0.07);
      });
    } catch {}
  }

  function applyRibbonPullVisuals(leftP, rightP, springBack = false) {
    const trans = springBack ? 'transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
    const avgP = (leftP + rightP) * 0.5;

    const ribbonEls = [ribbonTailLeft, ribbonTailRight, bowLoopLeft, bowLoopRight, bowKnot, ribbonBandVt, ribbonBandVb, ribbonBandHl, ribbonBandHr];
    ribbonEls.forEach((el) => {
      if (el) el.style.transition = trans;
    });

    // Real physical bow untying preview: as you pull downward, loops pull INWARD into the knot while tails lengthen!
    if (ribbonTailLeft) {
      ribbonTailLeft.style.transform = `translate3d(${(-leftP * 14).toFixed(1)}px, ${(leftP * 68).toFixed(1)}px, 0) rotate(${(-leftP * 8).toFixed(1)}deg) scaleY(${(1 + leftP * 0.34).toFixed(3)})`;
    }
    if (ribbonTailRight) {
      ribbonTailRight.style.transform = `translate3d(${(rightP * 14).toFixed(1)}px, ${(rightP * 68).toFixed(1)}px, 0) rotate(${(rightP * 8).toFixed(1)}deg) scaleY(${(1 + rightP * 0.34).toFixed(3)})`;
    }
    if (bowLoopLeft) {
      bowLoopLeft.style.transform = `translate3d(${(leftP * 20).toFixed(1)}px, ${(leftP * 8).toFixed(1)}px, 0) rotate(${(leftP * 12).toFixed(1)}deg) scale(${(1 - leftP * 0.48).toFixed(3)}, ${(1 - leftP * 0.24).toFixed(3)})`;
    }
    if (bowLoopRight) {
      bowLoopRight.style.transform = `translate3d(${(-rightP * 20).toFixed(1)}px, ${(rightP * 8).toFixed(1)}px, 0) rotate(${(-rightP * 12).toFixed(1)}deg) scale(${(1 - rightP * 0.48).toFixed(3)}, ${(1 - rightP * 0.24).toFixed(3)})`;
    }
    if (bowKnot) {
      bowKnot.style.transform = `translate3d(0, ${(avgP * 8).toFixed(1)}px, 0) scale(${(1 - avgP * 0.14).toFixed(3)})`;
    }
    if (ribbonBandHl) {
      ribbonBandHl.style.transform = `translate3d(0, calc(-50% + ${(leftP * 10).toFixed(1)}px), 0) rotate(${(leftP * 3.5).toFixed(1)}deg)`;
    }
    if (ribbonBandHr) {
      ribbonBandHr.style.transform = `translate3d(0, calc(-50% + ${(rightP * 10).toFixed(1)}px), 0) rotate(${(-rightP * 3.5).toFixed(1)}deg)`;
    }
    if (ribbonBandVb) {
      ribbonBandVb.style.transform = `translate3d(-50%, ${(avgP * 10).toFixed(1)}px, 0)`;
    }
  }

  /* ========================================================================
     2C. TWIN AERIAL SKY FIRECRACKERS + FULL-SCREEN BRIGHT FLASH + SHINY SPARKLES
     (Launches from bottom when the 2 ribbon threads open -> blasts in sky -> brightens screen!)
     ======================================================================== */
  const skyRockets = [];
  const skyTrails = [];
  const skySparkles = [];
  let skyFlashAlpha = 0;
  let skyFlashCenters = [];
  let skyFxRafRunning = false;

  function playRocketLaunchWhistle(delaySec = 0) {
    try {
      const ac = ensureAudio();
      const t0 = ac.currentTime + delaySec;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t0);
      osc.frequency.exponentialRampToValueAtTime(2100, t0 + 0.56);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.032, t0 + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.58);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + 0.6);
    } catch {}
  }

  function playSkyCrackerBoom() {
    try {
      const ac = ensureAudio();
      const now = ac.currentTime;
      // Deep aerial shell thump
      const osc = ac.createOscillator();
      const og = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.34);
      og.gain.setValueAtTime(0.24, now);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
      osc.connect(og);
      og.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.4);

      // Crisp aerial crackle burst
      const len = Math.floor(ac.sampleRate * 0.48);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, 1.8);
        const crackle = Math.random() < 0.14 ? 1.8 : 0.65;
        data[i] = (Math.random() * 2 - 1) * env * crackle;
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1850, now);
      bp.Q.value = 0.7;
      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.16, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(ac.destination);
      src.start(now);
    } catch {}
  }

  function draw4PointStar(ctx, x, y, r, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + r * 0.16, y - r * 0.16, x + r, y);
    ctx.quadraticCurveTo(x + r * 0.16, y + r * 0.16, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.16, y + r * 0.16, x - r, y);
    ctx.quadraticCurveTo(x - r * 0.16, y - r * 0.16, x, y - r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function detonateSkyCracker(x, y, palette) {
    playSkyCrackerBoom();
    if (navigator.vibrate) {
      try { navigator.vibrate([18, 25, 14]); } catch {}
    }

    // Whole screen gets warmly brighter & illuminated!
    skyFlashAlpha = Math.min(0.62, skyFlashAlpha + 0.42);
    skyFlashCenters.push({ x, y, life: 1.0 });

    const streakCount = vw <= 680 ? 64 : 92;
    for (let i = 0; i < streakCount; i++) {
      const ang = (Math.PI * 2 * i) / streakCount + (Math.random() - 0.5) * 0.14;
      const layer = i % 3;
      const spd = (layer === 0 ? 3.2 : layer === 1 ? 5.6 : 7.8) * (0.72 + Math.random() * 0.45);
      const col = palette[i % palette.length];
      skyTrails.push({
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.5,
        color: col,
        r: layer === 2 ? 2.4 : 1.8,
        life: 1.0,
        decay: 0.011 + Math.random() * 0.009,
        glitter: Math.random() < 0.55
      });
    }

    // Rain of shiny, twinkling sky sparkles across the illuminated screen!
    const glitterCount = vw <= 680 ? 52 : 76;
    for (let i = 0; i < glitterCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.random() * Math.min(vw, vh) * 0.34;
      const col = palette[i % palette.length];
      skySparkles.push({
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist,
        vx: Math.cos(ang) * (0.3 + Math.random() * 1.4),
        vy: 0.35 + Math.random() * 1.15,
        r: 2.2 + Math.random() * 4.4,
        color: i % 3 === 0 ? '#ffffff' : col,
        life: 1.0,
        decay: 0.0055 + Math.random() * 0.0045,
        twinkleFreq: 0.014 + Math.random() * 0.022,
        phase: Math.random() * Math.PI * 2,
        isStar: Math.random() < 0.58
      });
    }
  }

  function renderRibbonSkyFx(nowMs) {
    if (!rfxCtx) {
      skyFxRafRunning = false;
      return;
    }

    rfxCtx.save();
    rfxCtx.scale(dpr, dpr);
    rfxCtx.clearRect(0, 0, vw, vh);

    // 1. Whole-Screen Warm Luminous Brightness Flash when rockets blast!
    if (skyFlashAlpha > 0.005) {
      rfxCtx.save();
      rfxCtx.globalCompositeOperation = 'screen';
      rfxCtx.fillStyle = `rgba(255, 250, 232, ${(skyFlashAlpha * 0.56).toFixed(3)})`;
      rfxCtx.fillRect(0, 0, vw, vh);
      for (let i = skyFlashCenters.length - 1; i >= 0; i--) {
        const fc = skyFlashCenters[i];
        const rad = Math.max(vw, vh) * (0.48 + (1 - fc.life) * 0.28);
        const g = rfxCtx.createRadialGradient(fc.x, fc.y, 4, fc.x, fc.y, rad);
        g.addColorStop(0, `rgba(255, 255, 245, ${(fc.life * 0.72).toFixed(3)})`);
        g.addColorStop(0.32, `rgba(254, 240, 138, ${(fc.life * 0.34).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        rfxCtx.fillStyle = g;
        rfxCtx.fillRect(0, 0, vw, vh);
        fc.life -= 0.026;
        if (fc.life <= 0) skyFlashCenters.splice(i, 1);
      }
      rfxCtx.restore();
      skyFlashAlpha *= 0.945;
      if (skyFlashAlpha < 0.005) skyFlashAlpha = 0;
    }

    rfxCtx.globalCompositeOperation = 'lighter';

    // 2. Two Rising Firecracker Rockets from Bottom -> Sky!
    for (let i = skyRockets.length - 1; i >= 0; i--) {
      const rk = skyRockets[i];
      if (nowMs < rk.startMs) continue;
      const p = Math.min(1, (nowMs - rk.startMs) / rk.durMs);
      const ease = 1 - Math.pow(1 - p, 2.2);
      const prevX = rk.x;
      const prevY = rk.y;
      rk.x = rk.startX + (rk.targetX - rk.startX) * ease + Math.sin(p * Math.PI) * rk.arcX;
      rk.y = rk.startY + (rk.targetY - rk.startY) * ease;

      // Blazing comet streak tail
      const tailGrad = rfxCtx.createLinearGradient(rk.x, rk.y, prevX, prevY + 34);
      tailGrad.addColorStop(0, 'rgba(255, 255, 245, 0.98)');
      tailGrad.addColorStop(0.45, 'rgba(253, 224, 71, 0.85)');
      tailGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      rfxCtx.strokeStyle = tailGrad;
      rfxCtx.lineWidth = 4.2;
      rfxCtx.lineCap = 'round';
      rfxCtx.beginPath();
      rfxCtx.moveTo(rk.x, rk.y);
      rfxCtx.lineTo(prevX, prevY + 32);
      rfxCtx.stroke();

      // Glowing white-gold rocket nose
      rfxCtx.fillStyle = '#ffffff';
      rfxCtx.beginPath();
      rfxCtx.arc(rk.x, rk.y, 4.5, 0, Math.PI * 2);
      rfxCtx.fill();

      // Shed tiny sizzling sparks behind rising rocket
      for (let s = 0; s < 2; s++) {
        skySparkles.push({
          x: rk.x + (Math.random() - 0.5) * 6,
          y: rk.y + 8 + Math.random() * 10,
          vx: (Math.random() - 0.5) * 1.4,
          vy: 1.0 + Math.random() * 1.8,
          r: 1.4 + Math.random() * 1.8,
          color: s === 0 ? '#fef08a' : '#fb923c',
          life: 0.78,
          decay: 0.032,
          twinkleFreq: 0.03,
          phase: Math.random() * Math.PI * 2,
          isStar: false
        });
      }

      if (p >= 1) {
        detonateSkyCracker(rk.x, rk.y, rk.palette);
        skyRockets.splice(i, 1);
      }
    }

    // 3. Blazing Parabolic Firework Burst Trails
    for (let i = skyTrails.length - 1; i >= 0; i--) {
      const t = skyTrails[i];
      t.px = t.x;
      t.py = t.y;
      t.x += t.vx;
      t.y += t.vy;
      t.vx *= 0.958;
      t.vy = t.vy * 0.958 + 0.068;
      t.life -= t.decay;
      if (t.life <= 0) {
        // Spawn a lingering glittering sky sparkle right at the tip as trail fades!
        if (t.glitter && skySparkles.length < 220) {
          skySparkles.push({
            x: t.x,
            y: t.y,
            vx: t.vx * 0.25,
            vy: 0.3 + Math.random() * 0.65,
            r: 2.6 + Math.random() * 3.4,
            color: '#ffffff',
            life: 0.85,
            decay: 0.011,
            twinkleFreq: 0.025,
            phase: Math.random() * Math.PI * 2,
            isStar: true
          });
        }
        skyTrails.splice(i, 1);
        continue;
      }
      const flicker = t.glitter ? 0.65 + 0.35 * Math.sin(nowMs * 0.04 + i) : 1;
      rfxCtx.globalAlpha = Math.max(0, t.life * flicker);
      rfxCtx.strokeStyle = t.color;
      rfxCtx.lineWidth = Math.max(1, t.r * t.life);
      rfxCtx.lineCap = 'round';
      rfxCtx.beginPath();
      rfxCtx.moveTo(t.px, t.py);
      rfxCtx.lineTo(t.x, t.y);
      rfxCtx.stroke();

      rfxCtx.fillStyle = '#ffffff';
      rfxCtx.beginPath();
      rfxCtx.arc(t.x, t.y, Math.max(0.8, t.r * 0.65 * t.life), 0, Math.PI * 2);
      rfxCtx.fill();
    }

    // 4. Shiny Shiny Twinkling Sky Sparkles & 4-Point Diamond Glints!
    for (let i = skySparkles.length - 1; i >= 0; i--) {
      const sp = skySparkles[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vx *= 0.985;
      sp.vy = Math.min(1.65, sp.vy + 0.012);
      sp.life -= sp.decay;
      if (sp.life <= 0) {
        skySparkles.splice(i, 1);
        continue;
      }
      const twinkle = 0.22 + 0.78 * Math.pow(Math.abs(Math.sin(nowMs * sp.twinkleFreq + sp.phase)), 1.6);
      const alpha = Math.max(0, sp.life * twinkle);
      if (sp.isStar) {
        draw4PointStar(rfxCtx, sp.x, sp.y, sp.r * (0.7 + 0.55 * twinkle), sp.color, alpha);
      } else {
        rfxCtx.globalAlpha = alpha;
        rfxCtx.fillStyle = sp.color;
        rfxCtx.beginPath();
        rfxCtx.arc(sp.x, sp.y, sp.r * 0.52, 0, Math.PI * 2);
        rfxCtx.fill();
      }
    }

    rfxCtx.restore();

    if (skyRockets.length || skyTrails.length || skySparkles.length || skyFlashAlpha > 0.005) {
      requestAnimationFrame(renderRibbonSkyFx);
    } else {
      skyFxRafRunning = false;
      rfxCtx.clearRect(0, 0, ribbonFxCanvas.width, ribbonFxCanvas.height);
    }
  }

  function launchRibbonSkyFirecrackers() {
    if (!rfxCtx) return;
    const now = performance.now();
    // Rocket 1 (Bottom-Left -> Upper-Left Sky: Golden Champagne & Diamond White!)
    skyRockets.push({
      startX: vw * 0.26,
      startY: vh + 14,
      x: vw * 0.26,
      y: vh + 14,
      targetX: vw * 0.30,
      targetY: vh * 0.24,
      arcX: -vw * 0.04,
      startMs: now + 150,
      durMs: 620,
      palette: ['#ffffff', '#fef08a', '#fbbf24', '#fda4af', '#f59e0b']
    });
    // Rocket 2 (Bottom-Right -> Upper-Right Sky: Warm Gold, Silver-White & Rose Sparkle!)
    skyRockets.push({
      startX: vw * 0.74,
      startY: vh + 14,
      x: vw * 0.74,
      y: vh + 14,
      targetX: vw * 0.70,
      targetY: vh * 0.21,
      arcX: vw * 0.04,
      startMs: now + 240,
      durMs: 640,
      palette: ['#ffffff', '#fef9c3', '#facc15', '#7dd3fc', '#fda4af']
    });

    playRocketLaunchWhistle(0.14);
    playRocketLaunchWhistle(0.23);

    if (!skyFxRafRunning) {
      skyFxRafRunning = true;
      requestAnimationFrame(renderRibbonSkyFx);
    }
  }

  function triggerRibbonUntie() {
    if (!ribbonOverlay || isRibbonUntying || isRibbonUnwrapped) return;
    isRibbonUntying = true;
    activeRibbonPointers.clear();
    thumbGrabLeft?.classList.remove('active');
    thumbGrabRight?.classList.remove('active');

    // Clear inline transforms so real physical bow-untying + thread-opening keyframes take over smoothly!
    [ribbonTailLeft, ribbonTailRight, bowLoopLeft, bowLoopRight, bowKnot, ribbonBandVt, ribbonBandVb, ribbonBandHl, ribbonBandHr].forEach((el) => {
      if (el) {
        el.style.transition = '';
        el.style.transform = '';
      }
    });

    playRibbonUntieSound();
    if (navigator.vibrate) {
      try { navigator.vibrate([12, 35, 18]); } catch {}
    }

    // Begin animating the Zipper Screen behind the clearing blur so it emerges alive & glowing!
    drawZipper(performance.now());
    startZipperIdleLoop();

    requestAnimationFrame(() => {
      ribbonOverlay.classList.add('untying');
    });

    // Wait cleanly (~1.15s) until the ribbon clears & zipper screen is fully visible,
    // then launch the TWO firecrackers from bottom so they streak up & burst clearly (~1.5s–1.8s)!
    clearTimeout(ribbonFireworkTimer);
    ribbonFireworkTimer = setTimeout(() => {
      if (!isOpened) launchRibbonSkyFirecrackers();
    }, 1150);

    clearTimeout(ribbonUnwrapTimer);
    ribbonUnwrapTimer = setTimeout(() => {
      isRibbonUnwrapped = true;
      isRibbonUntying = false;
      ribbonOverlay.classList.add('unwrapped');
      ribbonOverlay.classList.remove('untying');
    }, 1450);
  }

  function resetRibbonOverlay() {
    if (!ribbonOverlay) return;
    clearTimeout(ribbonUnwrapTimer);
    clearTimeout(ribbonFireworkTimer);
    isRibbonUnwrapped = false;
    isRibbonUntying = false;
    activeRibbonPointers.clear();
    lastSilkTickStep = 0;
    skyRockets.length = 0;
    skyTrails.length = 0;
    skySparkles.length = 0;
    skyFlashAlpha = 0;
    skyFlashCenters = [];
    if (rfxCtx && ribbonFxCanvas) rfxCtx.clearRect(0, 0, ribbonFxCanvas.width, ribbonFxCanvas.height);
    thumbGrabLeft?.classList.remove('active');
    thumbGrabRight?.classList.remove('active');
    ribbonOverlay.classList.remove('untying', 'unwrapped');
    [ribbonTailLeft, ribbonTailRight, bowLoopLeft, bowLoopRight, bowKnot, ribbonBandVt, ribbonBandVb, ribbonBandHl, ribbonBandHr].forEach((el) => {
      if (el) {
        el.style.transition = '';
        el.style.transform = '';
      }
    });
    if (ribbonHintText) {
      ribbonHintText.textContent = 'Pull both ribbon ends down with both thumbs ↓';
    }
  }

  if (ribbonOverlay) {
    const updateRibbonFromPointers = (lastPointerType = 'touch') => {
      if (isRibbonUntying || isRibbonUnwrapped) return;
      const pullDist = Math.max(82, Math.min(165, window.innerHeight * 0.19));
      let leftDy = 0;
      let rightDy = 0;
      let hasLeft = false;
      let hasRight = false;

      activeRibbonPointers.forEach((rec) => {
        if (rec.side === 'left') {
          hasLeft = true;
          leftDy = Math.max(leftDy, rec.dy);
        } else {
          hasRight = true;
          rightDy = Math.max(rightDy, rec.dy);
        }
      });

      thumbGrabLeft?.classList.toggle('active', hasLeft);
      thumbGrabRight?.classList.toggle('active', hasRight);

      // If dragging with a desktop mouse on one side, mirror gentle tension to both tails so desktop feels smooth too
      let leftP = Math.max(0, Math.min(1, leftDy / pullDist));
      let rightP = Math.max(0, Math.min(1, rightDy / pullDist));
      if (lastPointerType === 'mouse') {
        const m = Math.max(leftP, rightP);
        leftP = m;
        rightP = m;
      }

      applyRibbonPullVisuals(leftP, rightP, false);

      const step = Math.floor(((leftP + rightP) * 0.5) * 6);
      if (step > lastSilkTickStep) {
        lastSilkTickStep = step;
        if (navigator.vibrate) {
          try { navigator.vibrate(4); } catch {}
        }
      }

      if (ribbonHintText) {
        if (hasLeft && hasRight) {
          ribbonHintText.textContent = 'Keep sliding both ends down… 🎀';
        } else if ((hasLeft || hasRight) && lastPointerType === 'touch') {
          ribbonHintText.textContent = 'Slide the other ribbon end down too with your other thumb ↓';
        }
      }

      // Primary two-thumb celebration trigger (both ends pulled downward together!)
      if (hasLeft && hasRight && leftP >= 0.42 && rightP >= 0.42) {
        triggerRibbonUntie();
        return;
      }
      // Desktop mouse drag or single-thumb full downward pull fallback so nobody ever gets stuck
      if ((lastPointerType === 'mouse' && Math.max(leftP, rightP) >= 0.50) || Math.max(leftP, rightP) >= 0.86) {
        triggerRibbonUntie();
      }
    };

    ribbonOverlay.addEventListener('pointerdown', (e) => {
      if (isRibbonUntying || isRibbonUnwrapped) return;
      if (e.target.closest('#ribbon-hint-pill')) return;
      tryEnterFullscreen();
      ensureAudio();
      const grabEl = e.target.closest('[data-ribbon-side]');
      const side = grabEl ? grabEl.dataset.ribbonSide : e.clientX < window.innerWidth * 0.5 ? 'left' : 'right';
      activeRibbonPointers.set(e.pointerId, { side, startY: e.clientY, dy: 0, pointerType: e.pointerType });
      try { ribbonOverlay.setPointerCapture(e.pointerId); } catch {}
      updateRibbonFromPointers(e.pointerType);
    });

    ribbonOverlay.addEventListener('pointermove', (e) => {
      const rec = activeRibbonPointers.get(e.pointerId);
      if (!rec || isRibbonUntying || isRibbonUnwrapped) return;
      rec.dy = Math.max(0, e.clientY - rec.startY);
      updateRibbonFromPointers(rec.pointerType);
    });

    const releaseRibbonPointer = (e) => {
      if (!activeRibbonPointers.has(e.pointerId)) return;
      activeRibbonPointers.delete(e.pointerId);
      if (isRibbonUntying || isRibbonUnwrapped) return;
      if (activeRibbonPointers.size === 0) {
        lastSilkTickStep = 0;
        thumbGrabLeft?.classList.remove('active');
        thumbGrabRight?.classList.remove('active');
        applyRibbonPullVisuals(0, 0, true);
        if (ribbonHintText) {
          ribbonHintText.textContent = 'Pull both ribbon ends down with both thumbs ↓';
        }
      } else {
        updateRibbonFromPointers(e.pointerType);
      }
    };

    ribbonOverlay.addEventListener('pointerup', releaseRibbonPointer);
    ribbonOverlay.addEventListener('pointercancel', releaseRibbonPointer);

    // Parent-friendly tap fallback on the bottom instruction pill
    ribbonHintPill?.addEventListener('click', () => {
      ensureAudio();
      applyRibbonPullVisuals(0.72, 0.72, true);
      setTimeout(() => triggerRibbonUntie(), 180);
    });
  }

  /* ========================================================================
     3. GLOSSY COLORFUL RISING BALLOONS + CONFETTI ENGINE (60FPS CANVAS)
     ======================================================================== */
  const BALLOON_COLORS = [
    ['#ff6b8b', '#e11d48'], // Ruby Rose
    ['#fbbf24', '#d97706'], // Champagne Gold
    ['#38bdf8', '#2563eb'], // Sky Sapphire
    ['#34d399', '#059669'], // Emerald Mint
    ['#c084fc', '#7c3aed'], // Amethyst Violet
    ['#fb923c', '#ea580c'], // Warm Peach Coral
    ['#2dd4bf', '#0891b2'], // Lagoon Teal
    ['#f472b6', '#db2777']  // Blossom Pink
  ];

  const balloons = [];
  const confetti = [];
  const sparkles = [];
  const fwSparks = [];
  let celebRafRunning = false;

  function wakeCelebrationLoop() {
    if (celebRafRunning) return;
    celebRafRunning = true;
    requestAnimationFrame(celebrationLoop);
  }

  const FW_PALETTES = [
    ['#fef08a', '#fbbf24', '#ffffff'], // Champagne Gold
    ['#fda4af', '#fb7185', '#fef3c7'], // Rose Gold
    ['#7dd3fc', '#38bdf8', '#ffffff'], // Sky Sapphire
    ['#6ee7b7', '#34d399', '#fef08a'], // Mint Emerald
    ['#d8b4fe', '#c084fc', '#ffffff']  // Soft Orchid
  ];

  function spawnFireworkBurst(x, y) {
    const pal = FW_PALETTES[Math.floor(Math.random() * FW_PALETTES.length)];
    const count = vw <= 680 ? 28 : 42;
    playFireworkPop();
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16;
      const spd = 2.2 + Math.random() * 5.4;
      fwSparks.push({
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.6,
        color: pal[i % pal.length],
        r: 1.6 + Math.random() * 1.9,
        life: 1.0,
        decay: 0.015 + Math.random() * 0.010
      });
    }
    wakeCelebrationLoop();
  }

  function launchFireworkVolley(count = 5) {
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        const fx = vw * (0.14 + Math.random() * 0.72);
        const fy = vh * (0.12 + Math.random() * 0.34);
        spawnFireworkBurst(fx, fy);
      }, i * 340);
    }
  }

  function spawnBalloons(count = 18) {
    const actual = vw <= 680 ? Math.min(count, 16) : count;
    for (let i = 0; i < actual; i++) {
      const pair = BALLOON_COLORS[Math.floor(Math.random() * BALLOON_COLORS.length)];
      const r = (vw <= 680 ? 19 : 24) + Math.random() * (vw <= 680 ? 14 : 20);
      balloons.push({
        x: 36 + Math.random() * Math.max(200, vw - 72),
        y: vh + r + Math.random() * (vh * 0.65),
        r,
        vy: 1.15 + Math.random() * 1.45,
        swayAmp: 0.45 + Math.random() * 0.9,
        swaySpeed: 0.012 + Math.random() * 0.018,
        phase: Math.random() * Math.PI * 2,
        cLight: pair[0],
        cDark: pair[1],
        alpha: 0.88
      });
    }
    wakeCelebrationLoop();
  }

  function spawnConfettiBurst(ox, oy, count = 70) {
    const actual = vw <= 680 ? Math.min(count, 50) : count;
    const palette = ['#fbbf24', '#f43f5e', '#3b82f6', '#10b981', '#a855f7', '#06b6d4', '#fb923c'];
    for (let i = 0; i < actual; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 8.5;
      confetti.push({
        x: ox + (Math.random() - 0.5) * 80,
        y: oy + (Math.random() - 0.5) * 50,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4.2,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.24,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 1.0,
        decay: 0.006 + Math.random() * 0.004
      });
    }
    wakeCelebrationLoop();
  }

  function spawnPopSparkles(x, y, color) {
    for (let i = 0; i < 14; i++) {
      const ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.2;
      const spd = 2 + Math.random() * 4.5;
      sparkles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 2.5 + Math.random() * 3,
        color: i % 2 === 0 ? color : '#fef08a',
        life: 1.0
      });
    }
    wakeCelebrationLoop();
  }

  // Let Papa pop any rising balloon with a tap/click without blocking page clicks!
  window.addEventListener('pointerdown', (e) => {
    if (!isOpened) return;
    const mx = e.clientX;
    const my = e.clientY;
    for (let i = balloons.length - 1; i >= 0; i--) {
      const b = balloons[i];
      const dx = mx - b.x;
      const dy = my - b.y;
      if (dx * dx + dy * dy <= (b.r * 1.25) ** 2) {
        spawnPopSparkles(b.x, b.y, b.cLight);
        playBalloonPop();
        balloons.splice(i, 1);
        break;
      }
    }
  });

  function drawBalloon(ctx, b) {
    ctx.save();
    ctx.globalAlpha = b.alpha;

    // Gentle swaying string
    ctx.beginPath();
    ctx.moveTo(b.x, b.y + b.r * 1.18);
    ctx.quadraticCurveTo(
      b.x + Math.sin(b.phase * 1.4) * 10,
      b.y + b.r * 1.9,
      b.x + Math.sin(b.phase) * 7,
      b.y + b.r * 2.65
    );
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Glossy 3D oval balloon body
    const g = ctx.createRadialGradient(
      b.x - b.r * 0.34,
      b.y - b.r * 0.36,
      b.r * 0.1,
      b.x,
      b.y,
      b.r * 1.2
    );
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.22, b.cLight);
    g.addColorStop(1, b.cDark);

    ctx.beginPath();
    ctx.ellipse(b.x, b.y, b.r * 0.92, b.r * 1.14, 0, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();

    // Tiny knot at bottom
    ctx.beginPath();
    ctx.moveTo(b.x - 4, b.y + b.r * 1.13);
    ctx.lineTo(b.x + 4, b.y + b.r * 1.13);
    ctx.lineTo(b.x, b.y + b.r * 1.22);
    ctx.closePath();
    ctx.fillStyle = b.cDark;
    ctx.fill();

    // Specular shine highlight
    ctx.beginPath();
    ctx.ellipse(b.x - b.r * 0.34, b.y - b.r * 0.38, b.r * 0.16, b.r * 0.30, -0.45, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.fill();

    ctx.restore();
  }

  function celebrationLoop() {
    cCtx.save();
    cCtx.scale(dpr, dpr);
    cCtx.clearRect(0, 0, vw, vh);

    // Update & draw balloons floating smoothly upward
    for (let i = balloons.length - 1; i >= 0; i--) {
      const b = balloons[i];
      b.phase += b.swaySpeed;
      b.y -= b.vy;
      b.x += Math.sin(b.phase) * b.swayAmp;
      drawBalloon(cCtx, b);
      if (b.y < -b.r * 3.2) balloons.splice(i, 1);
    }

    // Update & draw confetti
    for (let i = confetti.length - 1; i >= 0; i--) {
      const p = confetti[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.13; // gentle gravity
      p.vx *= 0.992;
      p.rot += p.vrot;
      p.life -= p.decay;
      if (p.life <= 0 || p.y > vh + 30) {
        confetti.splice(i, 1);
        continue;
      }
      cCtx.save();
      cCtx.globalAlpha = Math.max(0, Math.min(1, p.life));
      cCtx.translate(p.x, p.y);
      cCtx.rotate(p.rot);
      cCtx.fillStyle = p.color;
      cCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      cCtx.restore();
    }

    // Update & draw pop sparkles
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const s = sparkles[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.94;
      s.vy *= 0.94;
      s.life -= 0.032;
      if (s.life <= 0) {
        sparkles.splice(i, 1);
        continue;
      }
      cCtx.save();
      cCtx.globalAlpha = s.life;
      cCtx.beginPath();
      cCtx.arc(s.x, s.y, s.r * s.life, 0, Math.PI * 2);
      cCtx.fillStyle = s.color;
      cCtx.fill();
      cCtx.restore();
    }

    // Update & draw luxury champagne-gold firework willow trails
    for (let i = fwSparks.length - 1; i >= 0; i--) {
      const f = fwSparks[i];
      f.px = f.x;
      f.py = f.y;
      f.x += f.vx;
      f.y += f.vy;
      f.vx *= 0.962;
      f.vy = f.vy * 0.962 + 0.075;
      f.life -= f.decay;
      if (f.life <= 0) {
        fwSparks.splice(i, 1);
        continue;
      }
      cCtx.save();
      cCtx.globalAlpha = Math.max(0, f.life);
      cCtx.strokeStyle = f.color;
      cCtx.lineWidth = f.r * f.life;
      cCtx.lineCap = 'round';
      cCtx.beginPath();
      cCtx.moveTo(f.px, f.py);
      cCtx.lineTo(f.x, f.y);
      cCtx.stroke();
      cCtx.beginPath();
      cCtx.arc(f.x, f.y, f.r * 0.8 * f.life, 0, Math.PI * 2);
      cCtx.fillStyle = '#ffffff';
      cCtx.fill();
      cCtx.restore();
    }

    cCtx.restore();
    // Auto-sleep at 0% CPU/GPU when all balloons, confetti, sparkles & fireworks have finished!
    if (balloons.length || confetti.length || sparkles.length || fwSparks.length) {
      requestAnimationFrame(celebrationLoop);
    } else {
      celebRafRunning = false;
    }
  }

  // Tap/Click anywhere on the open page background to launch a custom firework (or pop a floating balloon!)
  document.addEventListener('click', (e) => {
    if (!isOpened) return;
    if (e.target.closest('button, a, input, textarea, form, label, video, .memory-lightbox')) return;
    // First check if user tapped right on a floating balloon!
    for (let i = balloons.length - 1; i >= 0; i--) {
      const b = balloons[i];
      const dx = e.clientX - b.x;
      const dy = e.clientY - b.y;
      if (dx * dx + dy * dy <= (b.r * 1.25) * (b.r * 1.25)) {
        playBalloonPop();
        spawnPopSparkles(b.x, b.y, b.cLight);
        balloons.splice(i, 1);
        return;
      }
    }
    // Otherwise launch a delicate champagne firework right where they tapped!
    spawnFireworkBurst(e.clientX, e.clientY);
  });

  /* ========================================================================
     4. SEQUENTIAL WORD-BY-WORD REAL-TIME ZOOM READING ANIMATION
     ======================================================================== */
  let seqTimerIds = [];
  let autoScrollRaf = 0;
  let userScrolledManually = false;

  function cancelAutoScroll() {
    if (autoScrollRaf) {
      cancelAnimationFrame(autoScrollRaf);
      autoScrollRaf = 0;
    }
  }

  function smoothScrollToY(targetY, durationMs = 650) {
    if (userScrolledManually || !isOpened) return;
    cancelAutoScroll();
    const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const clampedTarget = Math.max(0, Math.min(maxY, targetY));
    const startY = window.scrollY || window.pageYOffset || 0;
    const delta = clampedTarget - startY;
    if (Math.abs(delta) < 6) return;

    const t0 = performance.now();
    const step = (now) => {
      if (userScrolledManually || !isOpened) {
        autoScrollRaf = 0;
        return;
      }
      const p = Math.min(1, (now - t0) / Math.max(1, durationMs));
      const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      window.scrollTo(0, Math.round(startY + delta * ease));
      if (p < 1) {
        autoScrollRaf = requestAnimationFrame(step);
      } else {
        autoScrollRaf = 0;
      }
    };
    autoScrollRaf = requestAnimationFrame(step);
  }

  // Respect Mom & Papa immediately if they touch-scroll or wheel-scroll manually
  const markManualScroll = () => {
    if (!isOpened) return;
    userScrolledManually = true;
    cancelAutoScroll();
  };
  window.addEventListener('wheel', markManualScroll, { passive: true });
  window.addEventListener('touchmove', markManualScroll, { passive: true });

  function clearSeqTimers() {
    seqTimerIds.forEach((id) => clearTimeout(id));
    seqTimerIds = [];
    cancelAutoScroll();
  }

  function buildWordSpans(container, text) {
    if (!container) return [];
    container.innerHTML = '';
    const words = text.trim().split(/\s+/);
    return words.map((w) => {
      const span = document.createElement('span');
      span.className = 'seq-word';
      span.textContent = w;
      container.appendChild(span);
      return span;
    });
  }

  function playSequentialMessage() {
    clearSeqTimers();
    userScrolledManually = false;
    if (sigEl) sigEl.classList.remove('shown');

    let l1 = headingLine1El || document.getElementById('ny-head-line1');
    let l2 = headingLine2El || document.getElementById('ny-head-line2');
    if (!l1 || !l2) {
      const h2 = document.getElementById('ny-heading');
      if (h2) {
        h2.innerHTML = '<span id="ny-head-line1" class="ny-head-line1"></span><span id="ny-head-line2" class="ny-head-line2"></span>';
        l1 = document.getElementById('ny-head-line1');
        l2 = document.getElementById('ny-head-line2');
      }
    }

    const head1Spans = buildWordSpans(l1, HEADING_LINE1);
    const head2Spans = buildWordSpans(l2, HEADING_LINE2);
    const bodySpans = buildWordSpans(bodyEl, BODY_TEXT);
    const headCount = head1Spans.length + head2Spans.length;
    const allSpans = [...head1Spans, ...head2Spans, ...bodySpans];

    let elapsed = 160;
    let lastLineTop = -1;

    allSpans.forEach((span, i) => {
      const word = span.textContent;
      const isHeading = i < headCount;
      const tShow = elapsed;

      const id = setTimeout(() => {
        // Settle previous highlighted word smoothly
        if (i > 0) {
          allSpans[i - 1].classList.remove('reading-now');
          allSpans[i - 1].classList.add('read-done');
        }
        span.classList.add('reading-now');

        // Smoothly glide the whole page upward as new lines appear downward
        if (!userScrolledManually && isOpened) {
          const curLineTop = span.offsetTop;
          if (curLineTop !== lastLineTop) {
            lastLineTop = curLineTop;
            const rect = span.getBoundingClientRect();
            const comfortBottom = window.innerHeight * 0.60;
            if (rect.bottom > comfortBottom) {
              const targetY = (window.scrollY || window.pageYOffset || 0) + (rect.bottom - window.innerHeight * 0.54);
              smoothScrollToY(targetY, 520);
            }
          }
        }
      }, tShow);
      seqTimerIds.push(id);

      // Calm, warm, easy-to-read cadence for Mom & Papa (slightly slower!)
      let stepMs = isHeading ? 380 : 295;
      if (/[.!?❤️💛]$/.test(word)) stepMs += 340;
      else if (/,$/.test(word)) stepMs += 175;
      if (i === head1Spans.length - 1) stepMs += 240;
      if (i === headCount - 1) stepMs += 420;
      elapsed += stepMs;
    });

    // Settle final word & gently reveal Gaurav's signature
    const finishMs = elapsed + 200;
    seqTimerIds.push(
      setTimeout(() => {
        const last = allSpans[allSpans.length - 1];
        if (last) {
          last.classList.remove('reading-now');
          last.classList.add('read-done');
        }
        if (sigEl) {
          sigEl.classList.add('shown');
          if (!userScrolledManually && isOpened) {
            const sigRect = sigEl.getBoundingClientRect();
            if (sigRect.bottom > window.innerHeight * 0.80) {
              const targetY = (window.scrollY || window.pageYOffset || 0) + (sigRect.bottom - window.innerHeight * 0.72);
              smoothScrollToY(targetY, 620);
            }
          }
        }
      }, finishMs)
    );

    // After the whole message & signature have been shown, wait 5 full seconds,
    // then smoothly scroll upward so the Launch Video & App/Portfolio cards roll into view!
    seqTimerIds.push(
      setTimeout(() => {
        if (userScrolledManually || !isOpened) return;
        const videoSec = document.querySelector('.video-section');
        if (videoSec) {
          const vRect = videoSec.getBoundingClientRect();
          const targetY = (window.scrollY || window.pageYOffset || 0) + vRect.top - 16;
          smoothScrollToY(targetY, 1200);
        }
      }, finishMs + 5000)
    );
  }

  /* ========================================================================
     5. SQUARE VIDEO STAGE (Live ./launch-video.mp4 + Auto-Duck Background Piano!)
     ======================================================================== */
  function activateVideoElement(srcUrl = '') {
    if (launchVideo && srcUrl) {
      launchVideo.src = srcUrl;
    }
    if (launchVideo) launchVideo.hidden = false;
    if (videoPlaceholder) videoPlaceholder.hidden = true;
  }

  // Show clean placeholder only if ./launch-video.mp4 fails to load
  launchVideo?.addEventListener('error', () => {
    if (videoPlaceholder) {
      launchVideo.hidden = true;
      videoPlaceholder.hidden = false;
    }
  });

  // Automatically pause gentle piano melody while the Launch Film soundtrack is playing
  launchVideo?.addEventListener('play', () => {
    musicPausedForVideo = true;
  });
  launchVideo?.addEventListener('pause', () => {
    musicPausedForVideo = false;
    wakeWinterLoop();
  });
  launchVideo?.addEventListener('ended', () => {
    musicPausedForVideo = false;
    wakeWinterLoop();
  });

  // Allow Gaurav to preview another edited video locally if needed
  localVideoPicker?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objUrl = URL.createObjectURL(file);
    activateVideoElement(objUrl);
    launchVideo.play().catch(() => {});
  });

  /* ========================================================================
     6. INTERACTIVE BUTTONS (Fireworks, Balloons, Replay, Blessings)
     ======================================================================== */
  document.getElementById('fireworks-btn')?.addEventListener('click', () => {
    launchFireworkVolley(5);
  });

  document.getElementById('more-balloons-btn')?.addEventListener('click', () => {
    spawnBalloons(16);
    spawnConfettiBurst(vw / 2, vh * 0.25, 45);
    playCelebrationChime();
  });

  document.getElementById('replay-msg-btn')?.addEventListener('click', () => {
    playSequentialMessage();
  });

  document.getElementById('replay-zip-btn')?.addEventListener('click', () => {
    clearSeqTimers();
    stopCelebrationMusic();
    isOpened = false;
    isAutoUnzipping = false;
    zipProgress = 0;
    lastToothIndex = -1;
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.body.classList.add('locked');
    setThemeColor('#262830');
    revealStage.classList.remove('visible');
    revealStage.setAttribute('aria-hidden', 'true');
    zipperOverlay.classList.remove('opened');
    resetRibbonOverlay();
    updateHandlePosition();
    drawZipper(performance.now());
    startZipperIdleLoop();
  });

  /* ========================================================================
     6B. INTERACTIVE BLESSING COMPOSER -> OPENS STRAIGHT IN GAURAV'S WHATSAPP!
     ======================================================================== */
  const blessBtn = document.getElementById('bless-btn');
  const blessComposer = document.getElementById('blessing-composer');
  const blessInput = document.getElementById('blessing-input');
  const blessCancelBtn = document.getElementById('bless-cancel-btn');
  const blessStatus = document.getElementById('blessing-status');
  const blessThanks = document.getElementById('blessing-thanks');
  const blessEcho = document.getElementById('blessing-echo');
  const blessAnotherBtn = document.getElementById('bless-another-btn');
  const blessWaReopen = document.getElementById('bless-wa-reopen');
  const blessMailtoFallback = document.getElementById('bless-mailto-fallback');

  const GAURAV_WHATSAPP = ['91', '95808', '92975'].join('');
  const GAURAV_EMAIL = ['gauravsinghyadav868', 'gmail.com'].join('@');
  let selectedSender = 'Mom & Papa ❤️';

  blessBtn?.addEventListener('click', () => {
    playCelebrationChime();
    spawnBalloons(14);
    launchFireworkVolley(3);
    if (blessComposer) {
      blessComposer.hidden = false;
      blessBtn.hidden = true;
      if (blessThanks) blessThanks.hidden = true;
      if (blessStatus) blessStatus.textContent = '';
      setTimeout(() => {
        blessInput?.focus();
        blessComposer.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    }
  });

  blessCancelBtn?.addEventListener('click', () => {
    if (blessComposer) blessComposer.hidden = true;
    if (blessBtn) blessBtn.hidden = false;
  });

  blessAnotherBtn?.addEventListener('click', () => {
    if (blessThanks) blessThanks.hidden = true;
    if (blessComposer) blessComposer.hidden = false;
    if (blessInput) {
      blessInput.value = '';
      blessInput.focus();
    }
    if (blessStatus) blessStatus.textContent = '';
  });

  document.querySelectorAll('.from-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.from-pill').forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      selectedSender = pill.dataset.from || 'Mom & Papa ❤️';
    });
  });

  document.querySelectorAll('.quick-bless-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      if (!blessInput) return;
      const snippet = chip.dataset.text || '';
      const cur = blessInput.value.trim();
      blessInput.value = cur ? `${cur} ${snippet}` : snippet;
      blessInput.focus();
    });
  });

  blessComposer?.addEventListener('submit', (e) => {
    e.preventDefault();
    const msg = (blessInput?.value || '').trim();
    if (!msg) {
      if (blessStatus) blessStatus.textContent = 'Please type a short message or tap a quick blessing above ✨';
      blessInput?.focus();
      return;
    }

    const waText =
      `✨ *Happy New Year 2027, Gaurav!* ❤️\n\n` +
      `🙏 *Blessing from ${selectedSender}:*\n` +
      `${msg}\n\n` +
      `— Sent from your Official Inauguration Page 🎉`;
    const waHref = `https://wa.me/${GAURAV_WHATSAPP}?text=${encodeURIComponent(waText)}`;

    const subject = `❤️ New Year Blessing from ${selectedSender}`;
    const bodyText = `From: ${selectedSender}\n\n${msg}\n\n— Sent from Gaurav OS New Year Inauguration Page`;
    const gmailComposeHref = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(GAURAV_EMAIL)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`;

    if (blessWaReopen) blessWaReopen.href = waHref;
    if (blessMailtoFallback) blessMailtoFallback.href = gmailComposeHref;

    // Grand celebratory burst!
    playCelebrationChime();
    spawnBalloons(24);
    spawnConfettiBurst(vw / 2, vh * 0.62, 120);
    launchFireworkVolley(7);

    if (blessEcho) blessEcho.textContent = `“${msg}”\n— ${selectedSender}`;
    if (blessComposer) blessComposer.hidden = true;
    if (blessThanks) blessThanks.hidden = false;

    // Open WhatsApp straight into Gaurav's chat with the pre-filled blessing (zero server/CORS failures!)
    const popup = window.open(waHref, '_blank', 'noopener,noreferrer');
    if (!popup) {
      window.location.href = waHref;
    }
  });

  /* ========================================================================
     7. SLIGHTLY BLURRED SHUFFLING FAMILY MEMORIES (MESSAGE BLOCK + PAGE BG, 2s)
     ======================================================================== */
  const BG_PHOTOS = [
    './photos/photo-4.jpg',
    './photos/photo-2.jpg',
    './photos/photo-6.jpg',
    './photos/photo-9.jpg',
    './photos/photo-3.jpg',
    './photos/photo-5.jpg',
    './photos/photo-7.jpg',
    './photos/photo-8.jpg',
    './photos/photo-1.jpg'
  ];

  function createShuffledDeck(list, avoidFirst = null) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (avoidFirst && arr[0] === avoidFirst && arr.length > 1) {
      [arr[0], arr[1]] = [arr[1], arr[0]];
    }
    return arr;
  }

  function runCrossfadeSlideshow(slideA, slideB, intervalMs = 2000, onChange = null) {
    if (!slideA || !slideB || BG_PHOTOS.length < 2) return;
    let deck = createShuffledDeck(BG_PHOTOS);
    let idx = 0;
    let showingA = true;
    slideA.src = deck[0];
    slideA.classList.add('active');
    slideB.src = deck[1];
    if (onChange) onChange(deck[0]);

    setInterval(() => {
      // Skip completely while zipper is still closed, tab is hidden, or video is playing (0% wasted GPU!)
      if (!isOpened || document.hidden || musicPausedForVideo) return;
      idx += 1;
      if (idx >= deck.length) {
        const lastShown = deck[deck.length - 1];
        deck = createShuffledDeck(BG_PHOTOS, lastShown);
        idx = 0;
      }
      const incoming = showingA ? slideB : slideA;
      const outgoing = showingA ? slideA : slideB;
      incoming.src = deck[idx];
      incoming.classList.remove('active');
      requestAnimationFrame(() => {
        incoming.classList.add('active');
        outgoing.classList.remove('active');
      });
      showingA = !showingA;
      if (onChange) onChange(deck[idx]);
    }, intervalMs);
  }

  /* ========================================================================
     7B. INTERACTIVE "OUR MEMORIES" MINI GLASS FILMSTRIP & SHARP LIGHTBOX
     ======================================================================== */
  let activeLightboxIdx = 0;
  const memoryStripEl = document.getElementById('memory-strip');
  const lightboxEl = document.getElementById('memory-lightbox');
  const lbImg = document.getElementById('lb-img');
  const lbCounter = document.getElementById('lb-counter');

  function openMemoryLightbox(idx) {
    if (!lightboxEl || !lbImg) return;
    activeLightboxIdx = ((idx % BG_PHOTOS.length) + BG_PHOTOS.length) % BG_PHOTOS.length;
    lbImg.src = BG_PHOTOS[activeLightboxIdx];
    if (lbCounter) lbCounter.textContent = `${activeLightboxIdx + 1} / ${BG_PHOTOS.length}`;
    lightboxEl.hidden = false;
  }

  function closeMemoryLightbox() {
    if (lightboxEl) lightboxEl.hidden = true;
  }

  function buildMemoryStrip() {
    if (memoryStripEl) {
      memoryStripEl.innerHTML = '';
      BG_PHOTOS.forEach((src, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'memory-thumb';
        btn.dataset.src = src;
        btn.setAttribute('aria-label', `View family memory ${idx + 1}`);
        btn.innerHTML = `<img src="${src}" alt="Memory ${idx + 1}" loading="lazy" />`;
        btn.addEventListener('click', () => openMemoryLightbox(idx));
        memoryStripEl.appendChild(btn);
      });
    }

    // Build seamless 2x track for slightly bigger floating LEFT -> RIGHT photo carousel above 2026 -> 2027 pill!
    const floatingTrack = document.getElementById('floating-memories-track');
    if (floatingTrack) {
      floatingTrack.innerHTML = '';
      const doubled = [...BG_PHOTOS, ...BG_PHOTOS];
      doubled.forEach((src, i) => {
        const origIdx = i % BG_PHOTOS.length;
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'floating-photo-card';
        card.setAttribute('aria-label', `Open family photo ${origIdx + 1}`);
        card.innerHTML = `<img src="${src}" alt="Family Memory ${origIdx + 1}" loading="lazy" />`;
        card.addEventListener('click', () => openMemoryLightbox(origIdx));
        floatingTrack.appendChild(card);
      });
    }
  }

  function highlightActiveMemoryThumb(src) {
    if (!memoryStripEl) return;
    memoryStripEl.querySelectorAll('.memory-thumb').forEach((el) => {
      el.classList.toggle('is-live', el.dataset.src === src);
    });
  }

  document.getElementById('lb-close')?.addEventListener('click', closeMemoryLightbox);
  document.getElementById('lb-prev')?.addEventListener('click', () => openMemoryLightbox(activeLightboxIdx - 1));
  document.getElementById('lb-next')?.addEventListener('click', () => openMemoryLightbox(activeLightboxIdx + 1));
  lightboxEl?.addEventListener('click', (e) => {
    if (e.target === lightboxEl) closeMemoryLightbox();
  });
  document.addEventListener('keydown', (e) => {
    if (!lightboxEl || lightboxEl.hidden) return;
    if (e.key === 'Escape') closeMemoryLightbox();
    if (e.key === 'ArrowLeft') openMemoryLightbox(activeLightboxIdx - 1);
    if (e.key === 'ArrowRight') openMemoryLightbox(activeLightboxIdx + 1);
  });

  function startBgSlideshow() {
    buildMemoryStrip();
    // Defer background preloading by 650ms so the initial zipper page renders instantaneously on 4G!
    setTimeout(() => {
      BG_PHOTOS.forEach((src) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
      });
    }, 650);

    // Shuffle directly on the Message Block every 2 seconds & sync active thumbnail highlight!
    runCrossfadeSlideshow(
      document.getElementById('msg-slide-a'),
      document.getElementById('msg-slide-b'),
      2000,
      highlightActiveMemoryThumb
    );

    // Also keep the full-page blurred background gently shuffling
    runCrossfadeSlideshow(
      document.getElementById('bg-slide-a'),
      document.getElementById('bg-slide-b'),
      2000
    );
  }

  /* ========================================================================
     7C. SCROLL-REVEAL LIFT + SUBTLE 3D CRYSTAL CARD DEPTH
     ======================================================================== */
  function initScrollRevealAndTilt() {
    const revealEls = document.querySelectorAll('.reveal-on-scroll');
    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('in-view');
              obs.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12 }
      );
      revealEls.forEach((el) => obs.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add('in-view'));
    }

    // Subtle optical 3D tilt on desktop hover for the Launch Link Cards
    if (window.matchMedia && window.matchMedia('(hover: hover)').matches) {
      document.querySelectorAll('.launch-link-card').forEach((card) => {
        card.addEventListener('pointermove', (e) => {
          const r = card.getBoundingClientRect();
          const rx = ((e.clientY - r.top) / r.height - 0.5) * -6;
          const ry = ((e.clientX - r.left) / r.width - 0.5) * 6;
          card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-4px)`;
        });
        card.addEventListener('pointerleave', () => {
          card.style.transform = '';
        });
      });
    }
  }

  /* ========================================================================
     8. LEFT & RIGHT SIDE-MARGIN WINTER ANIMATION
        (Snow collects up to half -> Big 7, 2, 0, 2 fall & press down snow/ice ->
         Cute Snowman peeks from Left Message Border, then Right Message Border!)
     ======================================================================== */
  const WINTER_CYCLE_SEC = 16.6;
  const DROP_DIGITS = ['7', '2', '0', '2']; // Falls bottom-up: 7 first, then 2, 0, 2 -> stacks as 2027!
  const DROP_TIMES = [3.3, 4.35, 5.4, 6.45];

  let winterStartMs = performance.now();
  let winterPrevCycle = -1;
  let winterSideFlakes = [];
  let winterPuffs = [];
  let lastImpactIdx = -1;

  function initWinterFlakes() {
    winterSideFlakes = Array.from({ length: 84 }, (_, i) => ({
      side: i % 2 === 0 ? -1 : 1,
      nx: Math.random(),
      y: Math.random(),
      r: 1.6 + Math.random() * 3.6,
      vy: 0.14 + Math.random() * 0.18,
      sway: 0.015 + Math.random() * 0.03,
      phase: Math.random() * Math.PI * 2,
      sparkle: Math.random() < 0.35
    }));
  }

  let winterRafRunning = false;
  let cachedMsgRect = null;
  function refreshCachedMsgRect() {
    if (!messageCardEl) return;
    const r = messageCardEl.getBoundingClientRect();
    cachedMsgRect = { left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height };
  }

  function wakeWinterLoop() {
    if (winterRafRunning || !isOpened || vw < 860 || document.hidden || musicPausedForVideo) return;
    refreshCachedMsgRect();
    winterRafRunning = true;
    requestAnimationFrame(renderWinterMargins);
  }

  function resetWinterSideStory() {
    winterStartMs = performance.now();
    winterPrevCycle = -1;
    lastImpactIdx = -1;
    winterPuffs = [];
    refreshCachedMsgRect();
    wakeWinterLoop();
  }

  function spawnSnowImpactPuffs(cx, cy, count = 18) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.05 - Math.random() * Math.PI * 0.9;
      const spd = 1.6 + Math.random() * 4.4;
      winterPuffs.push({
        x: cx + (Math.random() - 0.5) * 34,
        y: cy + (Math.random() - 0.5) * 6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        r: 2.4 + Math.random() * 4.8,
        life: 1.0,
        ice: Math.random() < 0.3
      });
    }
  }

  function easeOutCubic(x) {
    return 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
  }

  function easeInQuad(x) {
    const t = Math.max(0, Math.min(1, x));
    return t * t;
  }

  function easeOutBack(x) {
    const t = Math.max(0, Math.min(1, x));
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  /**
   * Draws one glossy Pixar-style cute Snowman peeking out from the Left (-1) or Right (+1) border of the Message Card!
   */
  function drawPeekingSnowman(ctx, anchorX, anchorY, side, peekAmt, nowSec) {
    if (peekAmt <= 0.01) return;
    ctx.save();
    ctx.translate(anchorX, anchorY);

    // Lean playfully out from behind the card edge (-1 tilts left, +1 tilts right)
    const bob = Math.sin(nowSec * 3.4 + side) * 2.5;
    const wave = Math.sin(nowSec * 7.2 + side) * 0.24;
    const reach = peekAmt * 56;
    ctx.translate(side * (reach - 18), bob);
    ctx.rotate(side * (0.14 + 0.14 * peekAmt));

    // Soft GPU-fast drop shadow (replaces CPU-heavy shadowBlur!)
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.beginPath();
    ctx.arc(0, 38, 32, 0, Math.PI * 2);
    ctx.arc(0, -4, 25, 0, Math.PI * 2);
    ctx.fill();

    // Lower torso snowball
    const bodyGrad = ctx.createRadialGradient(-side * 8, 22, 4, 0, 32, 34);
    bodyGrad.addColorStop(0, '#ffffff');
    bodyGrad.addColorStop(0.7, '#eef6ff');
    bodyGrad.addColorStop(1, '#cbd5e1');
    ctx.beginPath();
    ctx.arc(0, 32, 31, 0, Math.PI * 2);
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Head snowball
    const headGrad = ctx.createRadialGradient(-side * 6, -16, 4, 0, -10, 26);
    headGrad.addColorStop(0, '#ffffff');
    headGrad.addColorStop(0.72, '#f1f5f9');
    headGrad.addColorStop(1, '#cbd5e1');
    ctx.beginPath();
    ctx.arc(0, -10, 24, 0, Math.PI * 2);
    ctx.fillStyle = headGrad;
    ctx.fill();
    ctx.restore();

    // Cozy knitted winter scarf (Crimson-Gold on Left Snowman, Teal-Emerald on Right Snowman)
    const scarfMain = side === -1 ? '#dc2626' : '#0d9488';
    const scarfStripe = side === -1 ? '#fbbf24' : '#a7f3d0';
    ctx.save();
    roundRect(ctx, -21, 7, 42, 11, 5.5);
    ctx.fillStyle = scarfMain;
    ctx.fill();
    ctx.fillStyle = scarfStripe;
    ctx.fillRect(-13, 8, 4, 9);
    ctx.fillRect(0, 8, 4, 9);
    ctx.fillRect(11, 8, 4, 9);

    // Fluttering scarf tail
    ctx.beginPath();
    ctx.moveTo(side * 10, 15);
    ctx.quadraticCurveTo(side * 22, 24 + Math.sin(nowSec * 5) * 3, side * 18, 37);
    ctx.lineTo(side * 8, 35);
    ctx.quadraticCurveTo(side * 12, 24, side * 4, 15);
    ctx.closePath();
    ctx.fillStyle = scarfMain;
    ctx.fill();
    ctx.restore();

    // Coal buttons on torso
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(side * 4, 28, 2.8, 0, Math.PI * 2);
    ctx.arc(side * 4, 40, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Cute blinking eyes (blinks softly once every ~3.2s)
    const blinkCycle = (nowSec + (side === -1 ? 0 : 1.4)) % 3.2;
    const isBlinking = blinkCycle > 3.02;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    for (const ex of [-8, 8]) {
      const eyeX = ex + side * 3;
      if (isBlinking) {
        ctx.beginPath();
        ctx.moveTo(eyeX - 3, -15);
        ctx.lineTo(eyeX + 3, -15);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(eyeX, -15, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(eyeX - 0.9, -16, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
      }
    }

    // Rosy warm winter cheeks
    ctx.fillStyle = 'rgba(244, 114, 182, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-12 + side * 3, -8, 4.5, 2.8, 0, 0, Math.PI * 2);
    ctx.ellipse(12 + side * 3, -8, 4.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cheerful Carrot Nose pointing slightly outward
    ctx.beginPath();
    ctx.moveTo(side * 3, -12);
    ctx.lineTo(side * 19, -8.5);
    ctx.lineTo(side * 3, -5.5);
    ctx.closePath();
    const noseGrad = ctx.createLinearGradient(0, -12, side * 19, -6);
    noseGrad.addColorStop(0, '#fb923c');
    noseGrad.addColorStop(1, '#ea580c');
    ctx.fillStyle = noseGrad;
    ctx.fill();

    // Warm dotted coal smile
    ctx.fillStyle = '#1e293b';
    for (let s = -2; s <= 2; s++) {
      ctx.beginPath();
      ctx.arc(side * 3 + s * 3.6, -2.5 + (4 - s * s) * 0.75, 1.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hat: Left Snowman wears a festive dark Top Hat with holly berry; Right Snowman wears a cozy Beanie with pom-pom!
    if (side === -1) {
      ctx.save();
      ctx.translate(0, -31);
      ctx.rotate(-0.08);
      roundRect(ctx, -23, -2, 46, 6, 3);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      roundRect(ctx, -15, -24, 30, 23, 5);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-15, -7, 30, 5);
      // Tiny holly berry & leaf
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.ellipse(9, -6, 5, 2.5, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(10, -5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(0, -29);
      ctx.rotate(0.08);
      ctx.beginPath();
      ctx.arc(0, 2, 21, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = '#0f766e';
      ctx.fill();
      roundRect(ctx, -22, -2, 44, 8, 4);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -21, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = '#fef3c7';
      ctx.fill();
      ctx.restore();
    }

    // Playful Waving Twig Arm + Cozy Mitten on the outer side!
    ctx.save();
    ctx.translate(side * 22, 22);
    ctx.rotate(side * (-0.45 + wave));
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(side * 22, -16);
    ctx.stroke();
    // Cozy mitten
    ctx.fillStyle = scarfMain;
    ctx.beginPath();
    ctx.arc(side * 24, -18, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  /**
   * Draws one sculpted glossy frosted-ice & gold 3D numeral ("7", "2", "0", "2")
   */
  function drawIceDigit(ctx, digit, x, y, size, scaleX, scaleY) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scaleX, scaleY);
    ctx.font = `900 ${size}px "Google Sans Flex", "Outfit", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Crisp 3D frosted depth offset (20x faster than CPU shadowBlur!)
    const grad = ctx.createLinearGradient(0, -size * 0.5, 0, size * 0.5);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.38, '#e0f2fe');
    grad.addColorStop(0.75, '#7dd3fc');
    grad.addColorStop(1, '#2563eb');

    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, size * 0.09);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.strokeText(digit, 0, 5);
    ctx.strokeStyle = '#0f172a';
    ctx.strokeText(digit, 0, 0);

    ctx.fillStyle = grad;
    ctx.fillText(digit, 0, 0);

    // Glossy snow-cap specular rim along top of digit
    ctx.lineWidth = Math.max(1.5, size * 0.03);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.strokeText(digit, 0, -1);
    ctx.restore();
  }

  let lastWinterDrawMs = 0;
  function renderWinterMargins(nowMs) {
    if (!wCtx || !isOpened || vw < 860 || document.hidden || musicPausedForVideo) {
      winterRafRunning = false;
      if (wCtx && vw < 860) wCtx.clearRect(0, 0, winterCanvas.width, winterCanvas.height);
      return;
    }

    // Smooth 30fps cadence for ambient side-margin snowfall (silky smooth while freeing 50% GPU!)
    if (nowMs - lastWinterDrawMs < 32) {
      requestAnimationFrame(renderWinterMargins);
      return;
    }
    lastWinterDrawMs = nowMs;

    wCtx.save();
    wCtx.scale(dpr, dpr);
    wCtx.clearRect(0, 0, vw, vh);

    // Use cached Message Block rect (updated passively on scroll/resize — ZERO 60fps forced layout reflow!)
    const rect = cachedMsgRect;
    const leftW = rect ? Math.max(0, rect.left) : 0;
    const rightX = rect ? Math.min(vw, rect.right) : vw;
    const rightW = Math.max(0, vw - rightX);

    const elapsedTotal = (nowMs - winterStartMs) * 0.001;
    const cycleIdx = Math.floor(elapsedTotal / WINTER_CYCLE_SEC);
    if (cycleIdx !== winterPrevCycle) {
      winterPrevCycle = cycleIdx;
      lastImpactIdx = -1;
    }
    const t = elapsedTotal % WINTER_CYCLE_SEC;
    const nowSec = nowMs * 0.001;

    // Gentle fade-out at very end of 16.6s cycle before cleanly restarting snowfall
    const cycleFade = t > 15.3 ? Math.max(0, 1 - (t - 15.3) / 1.1) : 1;

    // 1. Snow Collection Height (builds from 0 up to HALF height = 0.46 * vh over 0..3.25s!)
    const baseSnowProgress = easeOutCubic(t / 3.25);
    const maxSnowH = vh * 0.46;

    // Compute cumulative compression ("presses down") as each of 7, 2, 0, 2 hits the snow/ice!
    const digitSize = Math.round(Math.max(40, Math.min(leftW * 0.56, vh * 0.105, 86)));
    const stackStep = digitSize * 0.84;

    let totalPress = 0;
    let springBounce = 0;
    for (let i = 0; i < DROP_DIGITS.length; i++) {
      const impactTime = DROP_TIMES[i] + 0.42;
      if (t >= impactTime) {
        const dt = t - impactTime;
        // Each digit presses the snow bank further down with lively spring rebound!
        const pressStep = Math.min(vh * 0.068, 42);
        const settle = Math.min(1, dt / 0.14);
        const bounce = Math.exp(-dt * 7.5) * Math.sin(dt * 24) * 9;
        totalPress += pressStep * settle;
        springBounce += bounce;

        // Trigger sparkling snow puff burst once on impact!
        if (i > lastImpactIdx && leftW >= 72) {
          lastImpactIdx = i;
          const impactY = vh - Math.max(vh * 0.12, maxSnowH - totalPress);
          spawnSnowImpactPuffs(leftW * 0.5, impactY - i * stackStep * 0.35, 18);
          spawnSnowImpactPuffs(rightX + rightW * 0.5, impactY - i * stackStep * 0.35, 18);
        }
      }
    }

    const snowHeight = Math.max(0, baseSnowProgress * maxSnowH - totalPress - springBounce);
    const snowSurfaceY = vh - snowHeight;

    // Helper to render each side margin scene (Left column & Right column)
    const margins = [];
    if (leftW >= 70) margins.push({ side: -1, x: 0, w: leftW });
    if (rightW >= 70) margins.push({ side: 1, x: rightX, w: rightW });

    for (const m of margins) {
      wCtx.save();
      wCtx.beginPath();
      wCtx.rect(m.x, 0, m.w, vh);
      wCtx.clip();
      wCtx.globalAlpha = cycleFade;

      const mCx = m.x + m.w * 0.5;

      // A. Continuously Falling Winter Snowflakes inside each side margin
      for (const f of winterSideFlakes) {
        if (f.side !== m.side) continue;
        f.y = (f.y + f.vy * 0.008) % 1.05;
        const fx = m.x + ((f.nx + Math.sin(nowSec * 1.4 + f.phase) * f.sway + 1) % 1) * m.w;
        const fy = f.y * vh;
        if (fy > snowSurfaceY + 8) continue;

        wCtx.beginPath();
        wCtx.arc(fx, fy, f.r, 0, Math.PI * 2);
        wCtx.fillStyle = f.sparkle ? 'rgba(255, 255, 255, 0.94)' : 'rgba(241, 245, 255, 0.78)';
        wCtx.fill();
      }

      // B. Plush Collected Snow & Frosted Ice Bank (grows up to half, then visibly presses down under 7-2-0-2!)
      if (snowHeight > 2) {
        const dipCenter = totalPress > 0 ? Math.min(20, totalPress * 0.16 + Math.max(0, springBounce)) : 0;

        wCtx.beginPath();
        wCtx.moveTo(m.x - 4, vh + 4);
        wCtx.lineTo(m.x - 4, snowSurfaceY + 6);
        wCtx.quadraticCurveTo(m.x + m.w * 0.24, snowSurfaceY - 12, mCx, snowSurfaceY + dipCenter);
        wCtx.quadraticCurveTo(m.x + m.w * 0.76, snowSurfaceY - 12, m.x + m.w + 4, snowSurfaceY + 6);
        wCtx.lineTo(m.x + m.w + 4, vh + 4);
        wCtx.closePath();

        const snowGrad = wCtx.createLinearGradient(0, snowSurfaceY - 10, 0, vh);
        snowGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        snowGrad.addColorStop(0.28, 'rgba(224, 242, 254, 0.88)');
        snowGrad.addColorStop(0.75, 'rgba(186, 230, 253, 0.84)');
        snowGrad.addColorStop(1, 'rgba(147, 197, 253, 0.88)');
        wCtx.fillStyle = snowGrad;
        wCtx.fill();

        // Crisp shimmering icy ridge highlight along top of snow bank
        wCtx.beginPath();
        wCtx.moveTo(m.x - 4, snowSurfaceY + 6);
        wCtx.quadraticCurveTo(m.x + m.w * 0.24, snowSurfaceY - 12, mCx, snowSurfaceY + dipCenter);
        wCtx.quadraticCurveTo(m.x + m.w * 0.76, snowSurfaceY - 12, m.x + m.w + 4, snowSurfaceY + 6);
        wCtx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
        wCtx.lineWidth = 3;
        wCtx.stroke();
      }

      // C. Falling & Stacked Big Digits: 7 -> 2 -> 0 -> 2 (forming 2027 pressing into the snow!)
      const dipCenter = totalPress > 0 ? Math.min(20, totalPress * 0.16 + Math.max(0, springBounce)) : 0;
      const baseAnchorY = snowSurfaceY + dipCenter - digitSize * 0.36;

      for (let i = 0; i < DROP_DIGITS.length; i++) {
        const startDrop = DROP_TIMES[i];
        const dropDur = 0.42;
        if (t < startDrop) continue;

        const targetY = baseAnchorY - i * stackStep;
        let dy = targetY;
        let sx = 1;
        let sy = 1;

        if (t < startDrop + dropDur) {
          // Falling from above with snappy gravity!
          const p = easeInQuad((t - startDrop) / dropDur);
          dy = -digitSize + p * (targetY + digitSize);
          sx = 0.92;
          sy = 1.09;
        } else {
          // Impact squash-and-stretch settle!
          const dt = t - (startDrop + dropDur);
          if (dt < 0.45) {
            const sq = Math.exp(-dt * 9.5) * Math.sin(dt * 26);
            sx = 1 + sq * 0.18;
            sy = 1 - sq * 0.18;
          }
        }

        drawIceDigit(wCtx, DROP_DIGITS[i], mCx, dy, digitSize, sx, sy);
      }

      wCtx.restore();
    }

    // D. Update & Render Sparkling Snow Impact Powder Puffs
    for (let i = winterPuffs.length - 1; i >= 0; i--) {
      const p = winterPuffs[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.14;
      p.life -= 0.024;
      if (p.life <= 0) {
        winterPuffs.splice(i, 1);
        continue;
      }
      wCtx.save();
      wCtx.globalAlpha = p.life * cycleFade;
      wCtx.beginPath();
      wCtx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2);
      wCtx.fillStyle = p.ice ? '#bae6fd' : '#ffffff';
      wCtx.fill();
      wCtx.restore();
    }

    // E. Cute Snowman Peeking First from LEFT Message Border (7.6s..15.1s), Then RIGHT Message Border (9.35s..15.3s)!
    if (rect && rect.bottom > 80 && rect.top < vh - 60) {
      const peekYLeft = Math.max(96, Math.min(vh - 110, rect.top + Math.min(rect.height * 0.34, 155)));
      const peekYRight = Math.max(96, Math.min(vh - 110, rect.top + Math.min(rect.height * 0.46, 205)));

      // Left Snowman Peek Curve
      let leftPeek = 0;
      if (t >= 7.6 && t < 8.45) leftPeek = easeOutBack((t - 7.6) / 0.85);
      else if (t >= 8.45 && t < 14.3) leftPeek = 1;
      else if (t >= 14.3 && t < 15.1) leftPeek = 1 - easeOutCubic((t - 14.3) / 0.8);

      // Right Snowman Peek Curve (peeks right after Left Snowman!)
      let rightPeek = 0;
      if (t >= 9.35 && t < 10.2) rightPeek = easeOutBack((t - 9.35) / 0.85);
      else if (t >= 10.2 && t < 14.5) rightPeek = 1;
      else if (t >= 14.5 && t < 15.3) rightPeek = 1 - easeOutCubic((t - 14.5) / 0.8);

      if (leftPeek > 0 && leftW >= 36) {
        drawPeekingSnowman(wCtx, rect.left + 8, peekYLeft, -1, leftPeek, nowSec);
      }
      if (rightPeek > 0 && rightW >= 36) {
        drawPeekingSnowman(wCtx, rect.right - 8, peekYRight, 1, rightPeek, nowSec);
      }
    }

    wCtx.restore();
    requestAnimationFrame(renderWinterMargins);
  }

  // Re-render embedded giant "20 | 26" once Google Sans Flex finishes loading
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      yearStampCanvas = null;
      if (!isOpened) drawZipper(performance.now());
    });
  }

  /* ========================================================================
     8B. PLAYFUL INSIDE-MESSAGE-CARD PEEKING SNOWMEN (MOBILE + DESKTOP!)
     2s Bottom -> 2s Top -> 2s Center-Left -> 2s Center-Right -> 2s Both Sides!
     ======================================================================== */
  const cardSnowmanA = document.getElementById('card-snowman-a');
  const cardSnowmanB = document.getElementById('card-snowman-b');
  const CARD_SNOWMAN_POS_CLASSES = [
    'pos-bottom',
    'pos-bottom-left',
    'pos-bottom-right',
    'pos-top',
    'pos-top-right',
    'pos-left',
    'pos-left-low',
    'pos-right',
    'pos-right-high',
    'peeking'
  ];

  // Choreographed 2-second peeks rotating across Downward -> Upward -> Center -> Both Sides!
  const CARD_SNOWMAN_SCRIPT = [
    { a: 'pos-bottom', b: null },
    { a: null, b: 'pos-top' },
    { a: 'pos-left', b: null },
    { a: null, b: 'pos-right' },
    { a: 'pos-left', b: 'pos-right' },
    { a: 'pos-bottom-right', b: null },
    { a: null, b: 'pos-top-right' },
    { a: 'pos-left-low', b: 'pos-right-high' },
    { a: 'pos-bottom-left', b: 'pos-top' }
  ];

  let cardSnowmanTimer = 0;
  let cardSnowmanHideTimer = 0;
  let cardSnowmanStep = 0;

  function clearCardSnowman(el) {
    if (!el) return;
    el.classList.remove(...CARD_SNOWMAN_POS_CLASSES);
  }

  function runNextCardSnowmanPeek() {
    if (!cardSnowmanA && !cardSnowmanB) return;
    if (!isOpened || document.hidden || musicPausedForVideo) {
      clearCardSnowman(cardSnowmanA);
      clearCardSnowman(cardSnowmanB);
      cardSnowmanTimer = setTimeout(runNextCardSnowmanPeek, 1000);
      return;
    }

    const cue = CARD_SNOWMAN_SCRIPT[cardSnowmanStep % CARD_SNOWMAN_SCRIPT.length];
    cardSnowmanStep += 1;

    // Position off-edge first, then pop in smoothly on next animation frame!
    clearCardSnowman(cardSnowmanA);
    clearCardSnowman(cardSnowmanB);
    if (cue.a && cardSnowmanA) cardSnowmanA.classList.add(cue.a);
    if (cue.b && cardSnowmanB) cardSnowmanB.classList.add(cue.b);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!isOpened) return;
        if (cue.a && cardSnowmanA) cardSnowmanA.classList.add('peeking');
        if (cue.b && cardSnowmanB) cardSnowmanB.classList.add('peeking');
      });
    });

    // Stay peeking for ~2 seconds, tuck back cleanly for 320ms, then jump to the next edge!
    clearTimeout(cardSnowmanHideTimer);
    cardSnowmanHideTimer = setTimeout(() => {
      cardSnowmanA?.classList.remove('peeking');
      cardSnowmanB?.classList.remove('peeking');
    }, 2000);

    clearTimeout(cardSnowmanTimer);
    cardSnowmanTimer = setTimeout(runNextCardSnowmanPeek, 2350);
  }

  function startCardSnowmanShow() {
    clearTimeout(cardSnowmanTimer);
    clearTimeout(cardSnowmanHideTimer);
    cardSnowmanStep = 0;
    clearCardSnowman(cardSnowmanA);
    clearCardSnowman(cardSnowmanB);
    cardSnowmanTimer = setTimeout(runNextCardSnowmanPeek, 900);
  }

  /* ========================================================================
     INIT
     ======================================================================== */
  initWinterFlakes();
  startBgSlideshow();
  startCardSnowmanShow();
  initScrollRevealAndTilt();
  resizeCanvases();
  updateHandlePosition();
  window.addEventListener('resize', () => {
    resizeCanvases();
    wakeWinterLoop();
  });
  let scrollRectRaf = 0;
  window.addEventListener(
    'scroll',
    () => {
      if (!scrollRectRaf && isOpened && vw >= 860) {
        scrollRectRaf = requestAnimationFrame(() => {
          scrollRectRaf = 0;
          refreshCachedMsgRect();
        });
      }
    },
    { passive: true }
  );
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      if (!isOpened) startZipperIdleLoop();
      else wakeWinterLoop();
    }
  });
  startZipperIdleLoop();
})();
