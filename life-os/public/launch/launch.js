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
  const HEADING_TEXT = 'Papa, Happy New Year! ❤️';
  const BODY_TEXT =
    'Everything I’ve achieved has your love and hard work behind it. You’ve done so much for me, encouraged me, and stood by me through every step. I may not say it enough, but I’m so lucky to have you as my Papa. I hope this year brings you all the joy you’ve given me. I love you more than words can say. 💛';

  const zipperOverlay = document.getElementById('zipper-overlay');
  const zipCanvas = document.getElementById('zipper-canvas');
  const zCtx = zipCanvas.getContext('2d');
  const zipHandle = document.getElementById('zipper-handle');
  const zipHint = document.getElementById('zipper-hint');
  const zipIntroCopy = document.getElementById('zipper-intro-copy');
  const zipTapFallback = document.getElementById('zipper-tap-fallback');

  const celebCanvas = document.getElementById('celebration-canvas');
  const cCtx = celebCanvas.getContext('2d');

  const revealStage = document.getElementById('reveal-stage');
  const headingEl = document.getElementById('ny-heading');
  const bodyEl = document.getElementById('ny-letter-body');
  const sigEl = document.getElementById('ny-signature');

  const launchVideo = document.getElementById('launch-video');
  const videoPlaceholder = document.getElementById('video-placeholder');
  const localVideoPicker = document.getElementById('local-video-picker');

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

  // Ambient twinkling stars on the velvet curtain
  const stars = Array.from({ length: 48 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.9 + Math.random() * 1.9,
    phase: Math.random() * Math.PI * 2
  }));

  function resizeCanvases() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);

    [zipCanvas, celebCanvas].forEach((c) => {
      c.width = Math.round(vw * dpr);
      c.height = Math.round(vh * dpr);
      c.style.width = `${vw}px`;
      c.style.height = `${vh}px`;
    });

    if (!isOpened) drawZipper(performance.now());
  }

  function getZipBounds() {
    // Zipper seam starts gracefully below the Chief Guest title and runs to the bottom
    const startY = Math.max(165, vh * 0.24);
    const endY = vh - 58;
    return { startY, endY, span: Math.max(160, endY - startY) };
  }

  function updateHandlePosition() {
    const { startY, span } = getZipBounds();
    const y = startY + zipProgress * span;
    zipHandle.style.top = `${y}px`;
    zipHandle.style.opacity = String(Math.max(0, 1 - Math.max(0, (zipProgress - 0.86) / 0.14)));

    // Fade intro copy gently as curtains peel open
    const copyFade = Math.max(0, 1 - zipProgress * 2.2);
    zipIntroCopy.style.opacity = String(copyFade);
    zipIntroCopy.style.transform = `translateX(-50%) translateY(${-zipProgress * 28}px)`;
    zipTapFallback.style.opacity = String(Math.max(0, 1 - zipProgress * 3));
    if (zipProgress > 0.12) zipHint.style.opacity = '0';
    else zipHint.style.opacity = '1';
  }

  function drawZipper(nowMs = 0) {
    zCtx.save();
    zCtx.scale(dpr, dpr);
    zCtx.clearRect(0, 0, vw, vh);

    const cx = vw / 2;
    const { startY, endY, span } = getZipBounds();
    const sliderY = startY + zipProgress * span;
    const openSpread = Math.min(vw * 0.56, zipProgress * vw * 0.54 + (zipProgress > 0.82 ? ((zipProgress - 0.82) / 0.18) * vw * 0.22 : 0));

    // Helper: X position of the left & right curtain inner edges at any y
    const edgeX = (y, side) => {
      // side: -1 (left curtain) or +1 (right curtain)
      if (y >= sliderY) return cx + side * 2;
      const t = Math.max(0, Math.min(1, (sliderY - y) / Math.max(1, sliderY)));
      // Smooth curved V-opening as curtains part left & right!
      const curve = Math.pow(t, 1.35) * openSpread;
      return cx + side * (2 + curve);
    };

    // Draw Left & Right Luxury Midnight-Velvet Curtains
    for (const side of [-1, 1]) {
      const grad = zCtx.createLinearGradient(side === -1 ? 0 : cx, 0, side === -1 ? cx : vw, vh);
      if (side === -1) {
        grad.addColorStop(0, '#131733');
        grad.addColorStop(0.5, '#1d2148');
        grad.addColorStop(1, '#151936');
      } else {
        grad.addColorStop(0, '#171c3b');
        grad.addColorStop(0.5, '#211c48');
        grad.addColorStop(1, '#131834');
      }

      zCtx.beginPath();
      if (side === -1) {
        zCtx.moveTo(0, 0);
        zCtx.lineTo(edgeX(0, -1), 0);
        for (let y = 16; y <= sliderY; y += 16) {
          zCtx.lineTo(edgeX(y, -1), y);
        }
        zCtx.lineTo(cx - 2, sliderY);
        zCtx.lineTo(cx - 2, vh);
        zCtx.lineTo(0, vh);
      } else {
        zCtx.moveTo(vw, 0);
        zCtx.lineTo(edgeX(0, 1), 0);
        for (let y = 16; y <= sliderY; y += 16) {
          zCtx.lineTo(edgeX(y, 1), y);
        }
        zCtx.lineTo(cx + 2, sliderY);
        zCtx.lineTo(cx + 2, vh);
        zCtx.lineTo(vw, vh);
      }
      zCtx.closePath();
      zCtx.fillStyle = grad;
      zCtx.fill();

      // Subtle luxury fabric fabric-tape strip along inner zipper edge
      zCtx.beginPath();
      zCtx.moveTo(edgeX(0, side), 0);
      for (let y = 16; y <= sliderY; y += 16) zCtx.lineTo(edgeX(y, side), y);
      zCtx.lineTo(cx + side * 2, sliderY);
      zCtx.lineTo(cx + side * 2, vh);
      zCtx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
      zCtx.lineWidth = 18;
      zCtx.stroke();

      // Gold stitching hairline along the tape
      zCtx.strokeStyle = 'rgba(253, 230, 138, 0.35)';
      zCtx.lineWidth = 1.2;
      zCtx.setLineDash([5, 5]);
      zCtx.stroke();
      zCtx.setLineDash([]);
    }

    // Soft twinkling gold stars on closed areas of curtains
    const tSec = nowMs * 0.002;
    for (const st of stars) {
      const sx = st.x * vw;
      const sy = st.y * vh;
      const lx = edgeX(sy, -1);
      const rx = edgeX(sy, 1);
      if (sx > lx - 10 && sx < rx + 10) continue; // Inside open gap
      const alpha = 0.22 + 0.45 * (0.5 + 0.5 * Math.sin(tSec + st.phase));
      zCtx.beginPath();
      zCtx.arc(sx, sy, st.r, 0, Math.PI * 2);
      zCtx.fillStyle = `rgba(254, 243, 199, ${alpha.toFixed(2)})`;
      zCtx.fill();
    }

    // Draw Interlocking Golden ZIG-ZAG Teeth from top to bottom!
    const toothStep = 14;
    const toothLen = 15;
    const toothThick = 6.2;

    for (let y = 10, idx = 0; y < vh - 10; y += toothStep, idx++) {
      const isLeft = idx % 2 === 0;
      const side = isLeft ? -1 : 1;

      // Metallic gold gradient per tooth
      const gx = edgeX(y, side);
      const g = zCtx.createLinearGradient(gx - 12, y - 3, gx + 12, y + 3);
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.5, '#f59e0b');
      g.addColorStop(1, '#b45309');

      zCtx.save();
      if (y < sliderY - 6) {
        // Unzipped tooth: follows the curved curtain edge & rotates naturally outward!
        const ex = edgeX(y, side);
        const exBelow = edgeX(Math.min(sliderY, y + 18), side);
        const angle = Math.atan2(18, exBelow - ex) - Math.PI / 2;
        zCtx.translate(ex, y);
        zCtx.rotate(angle);
        zCtx.fillStyle = g;
        roundRect(zCtx, isLeft ? -toothLen + 2 : -2, -toothThick / 2, toothLen, toothThick, 3);
        zCtx.fill();
      } else if (y > sliderY + 12) {
        // Closed interlocking zig-zag teeth! Alternating left-right right across the center seam
        const zigOffset = isLeft ? -toothLen + 5 : -5;
        zCtx.fillStyle = g;
        roundRect(zCtx, cx + zigOffset, y - toothThick / 2, toothLen, toothThick, 3);
        zCtx.fill();
        // Tiny metallic glint on each tooth
        zCtx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        zCtx.fillRect(cx + zigOffset + 3, y - 1.5, toothLen - 6, 1.3);
      }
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
    const { span } = getZipBounds();
    const toothIdx = Math.floor((zipProgress * span) / 16);
    if (toothIdx !== lastToothIndex) {
      lastToothIndex = toothIdx;
      playZipTick(zipProgress);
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

    // Launch joyful rising balloons + golden confetti burst!
    spawnBalloons(26);
    spawnConfettiBurst(vw / 2, vh * 0.35, 95);
    setTimeout(() => spawnBalloons(12), 1400);

    // Begin sequential word-by-word reading zoom of Papa's New Year message!
    setTimeout(() => playSequentialMessage(), 420);
  }

  // Pointer Events (Works smoothly on touch phones + desktop mouse!)
  zipHandle.addEventListener('pointerdown', (e) => {
    if (isOpened || isAutoUnzipping) return;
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
  zipTapFallback.addEventListener('click', startAutoUnzip);

  // Subtle ambient star twinkle loop while curtain is closed
  function zipperIdleLoop(now) {
    if (!isOpened && !isDragging && !isAutoUnzipping) {
      drawZipper(now);
    }
    requestAnimationFrame(zipperIdleLoop);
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

  function spawnBalloons(count = 18) {
    for (let i = 0; i < count; i++) {
      const pair = BALLOON_COLORS[Math.floor(Math.random() * BALLOON_COLORS.length)];
      const r = 24 + Math.random() * 20;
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
  }

  function spawnConfettiBurst(ox, oy, count = 70) {
    const palette = ['#fbbf24', '#f43f5e', '#3b82f6', '#10b981', '#a855f7', '#06b6d4', '#fb923c'];
    for (let i = 0; i < count; i++) {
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
        decay: 0.0055 + Math.random() * 0.004
      });
    }
  }

  function spawnPopSparkles(x, y, color) {
    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16 + Math.random() * 0.2;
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

    cCtx.restore();
    requestAnimationFrame(celebrationLoop);
  }

  /* ========================================================================
     4. SEQUENTIAL WORD-BY-WORD REAL-TIME ZOOM READING ANIMATION
     ======================================================================== */
  let seqTimerIds = [];

  function clearSeqTimers() {
    seqTimerIds.forEach((id) => clearTimeout(id));
    seqTimerIds = [];
  }

  function buildWordSpans(container, text) {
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
    sigEl.classList.remove('shown');

    const headSpans = buildWordSpans(headingEl, HEADING_TEXT);
    const bodySpans = buildWordSpans(bodyEl, BODY_TEXT);
    const allSpans = [...headSpans, ...bodySpans];

    let elapsed = 120;
    allSpans.forEach((span, i) => {
      const word = span.textContent;
      const isHeading = i < headSpans.length;
      const tShow = elapsed;

      const id = setTimeout(() => {
        // Settle previous highlighted word smoothly
        if (i > 0) {
          allSpans[i - 1].classList.remove('reading-now');
          allSpans[i - 1].classList.add('read-done');
        }
        span.classList.add('reading-now');
      }, tShow);
      seqTimerIds.push(id);

      // Natural human reading cadence (longer warm pause after periods, commas & heading)
      let stepMs = isHeading ? 330 : 235;
      if (/[.!?❤️💛]$/.test(word)) stepMs += 260;
      else if (/,$/.test(word)) stepMs += 130;
      if (i === headSpans.length - 1) stepMs += 340;
      elapsed += stepMs;
    });

    // Settle final word & gently reveal Gaurav's signature
    seqTimerIds.push(
      setTimeout(() => {
        const last = allSpans[allSpans.length - 1];
        if (last) {
          last.classList.remove('reading-now');
          last.classList.add('read-done');
        }
        sigEl.classList.add('shown');
      }, elapsed + 160)
    );
  }

  /* ========================================================================
     5. SQUARE VIDEO STAGE (Auto-detects ./launch-video.mp4 + Local Preview)
     ======================================================================== */
  function activateVideoElement(srcUrl = '') {
    if (srcUrl) {
      launchVideo.src = srcUrl;
    }
    launchVideo.hidden = false;
    videoPlaceholder.hidden = true;
  }

  // Check cleanly whether ./launch-video.mp4 has been added yet
  fetch('./launch-video.mp4', { method: 'HEAD' })
    .then((res) => {
      if (res.ok) activateVideoElement('./launch-video.mp4');
    })
    .catch(() => {});

  // Allow Gaurav to preview his edited video right inside the square immediately
  localVideoPicker?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objUrl = URL.createObjectURL(file);
    activateVideoElement(objUrl);
    launchVideo.play().catch(() => {});
  });

  /* ========================================================================
     6. INTERACTIVE BUTTONS (More Balloons, Replay Message, Replay Zip, Bless)
     ======================================================================== */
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
    isOpened = false;
    isAutoUnzipping = false;
    zipProgress = 0;
    lastToothIndex = -1;
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.body.classList.add('locked');
    revealStage.classList.remove('visible');
    revealStage.setAttribute('aria-hidden', 'true');
    zipperOverlay.classList.remove('opened');
    updateHandlePosition();
    drawZipper(performance.now());
  });

  const blessBtn = document.getElementById('bless-btn');
  const blessThanks = document.getElementById('blessing-thanks');
  blessBtn?.addEventListener('click', () => {
    playCelebrationChime();
    spawnBalloons(22);
    spawnConfettiBurst(vw / 2, vh * 0.65, 110);
    if (blessThanks) blessThanks.hidden = false;
    blessBtn.innerHTML = '<span>❤️</span><span>Blessings Received! Tap Again Anytime</span>';
  });

  /* ========================================================================
     INIT
     ======================================================================== */
  resizeCanvases();
  updateHandlePosition();
  window.addEventListener('resize', resizeCanvases);
  requestAnimationFrame(zipperIdleLoop);
  requestAnimationFrame(celebrationLoop);
})();
