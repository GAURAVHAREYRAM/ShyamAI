/**
 * Study OS Pro Sub-Modules:
 *  1. Focus / Pomodoro Timer + Study Hours Log
 *  2. Syllabus Spaced-Revision Mastery Tracker + Active-Recall Flashcards
 *  3. Exam / Deadline Countdowns & Mock Score Chart
 *  4. Auto-Graded Weekly Study Report Card (S/A/B/C/D + Distraction Breakdown)
 */

import {
  escapeHtml,
  toISODate,
  addDays,
  getDayOfWeek,
  DAY_NAMES,
  formatReadableDate,
  formatTime12h,
  timeToMinutes,
  uid,
  showToast
} from '../utils.js';
import { uiIcon } from '../components/icons.js';
import { ambientAudio } from '../components/ambient-audio.js';
import { OFFICIAL_UPSC_SYLLABUS } from '../data/upsc-official-syllabus.js';
import {
  getAllMergedSessions,
  logFocusTimeToUpscSession,
  carryForwardSession,
  formatShortDate
} from '../upsc-engine.js';
import { renderOfficialSyllabusExplorer } from './upsc-syllabus.js';

// Persistent in-memory Focus Timer state so ticking survives re-renders cleanly
export const focusTimer = {
  blockId: '',
  upscSessionId: '',
  upscLabel: '',
  upscPlannedMin: 0,
  mode: '50/10 Deep',
  totalSeconds: 50 * 60,
  remainingSeconds: 50 * 60,
  running: false,
  hasStarted: false,
  intervalId: null
};

let syllabusSubTab = 'upsc_official'; // 'upsc_official' | 'syllabus' | 'flashcards'
let selectedSubject = 'All';
let flashcardIndex = 0;
let flashcardFlipped = false;

function playFocusChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ac = new AudioCtx();
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      const t = ac.currentTime + i * 0.14;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  } catch {}
}

export function startFocusForBlock(blockId, minutes = 50, mode = '50/10 Deep') {
  stopFocusInterval();
  focusTimer.upscSessionId = '';
  focusTimer.upscLabel = '';
  focusTimer.upscPlannedMin = 0;
  focusTimer.blockId = blockId || '';
  focusTimer.mode = mode;
  focusTimer.totalSeconds = minutes * 60;
  focusTimer.remainingSeconds = minutes * 60;
  focusTimer.running = false;
  focusTimer.hasStarted = false;
}

export function startFocusForUpscSession(session) {
  if (!session) return;
  stopFocusInterval();
  const remainingPlan = Math.max(15, (Number(session.plannedMinutes) || 120) - (Number(session.actualMinutes) || 0));
  const timerMins = Math.min(180, remainingPlan);
  focusTimer.upscSessionId = session.id;
  focusTimer.upscLabel = `${session.subject}: ${session.lectureRef || session.topic}`;
  focusTimer.upscPlannedMin = Number(session.plannedMinutes) || 120;
  focusTimer.blockId = '';
  focusTimer.mode = `${session.slotLabel || session.stream} (${timerMins}m)`;
  focusTimer.totalSeconds = timerMins * 60;
  focusTimer.remainingSeconds = timerMins * 60;
  focusTimer.running = false;
  focusTimer.hasStarted = false;
}

function stopFocusInterval() {
  if (focusTimer.intervalId) {
    clearInterval(focusTimer.intervalId);
    focusTimer.intervalId = null;
  }
  focusTimer.running = false;
}

function getTimerElapsedMinutes(fallbackFull = false) {
  const elapsedSec = Math.max(0, focusTimer.totalSeconds - focusTimer.remainingSeconds);
  if (elapsedSec >= 30) return Math.max(1, Math.round(elapsedSec / 60));
  return fallbackFull ? Math.round(focusTimer.totalSeconds / 60) : 0;
}

function logFocusSession(store, minutesOverride = null, { markUpscCompleted = true, markUpscPartial = false, offerCarryover = false } = {}) {
  const today = toISODate();
  const elapsedMin =
    minutesOverride !== null
      ? Math.max(0, Math.round(Number(minutesOverride) || 0))
      : Math.max(1, getTimerElapsedMinutes(true));

  // If bound to a UPSC Plan session, save directly to upscRecords (which auto-syncs the matching Study Block & Report minutes!)
  if (focusTimer.upscSessionId) {
    const updated = logFocusTimeToUpscSession(store, focusTimer.upscSessionId, elapsedMin, {
      markCompleted: markUpscCompleted,
      markPartial: markUpscPartial
    });
    // Only add separate studyItems entry for carryovers (primary UPSC sessions already sync via blklog_ in saveUpscSessionUpdate, preventing double-counting!)
    if (elapsedMin > 0 && updated?.isCarryover) {
      store.upsert('studyItems', {
        id: uid('ses'),
        kind: 'session',
        date: today,
        blockId: '',
        title: `UPSC Carryover · ${focusTimer.upscLabel || 'Study Session'}`,
        minutes: Math.min(1440, elapsedMin),
        mode: markUpscPartial ? 'UPSC Partial' : 'UPSC Focus'
      });
    }
    if (updated && offerCarryover && markUpscPartial && !updated.carriedToId) {
      const rem = Math.max(0, updated.plannedMinutes - updated.actualMinutes);
      if (rem > 0) {
        const res = carryForwardSession(store, updated, { mode: 'partial', actualMinutes: updated.actualMinutes });
        showToast(
          `Logged ${elapsedMin}m partial time (${updated.actualMinutes}/${updated.plannedMinutes}m). ${res.carried ? `Carried ${res.remainingMin}m forward.` : ''}`,
          4000
        );
        return updated;
      }
    }
    showToast(
      markUpscCompleted
        ? `Saved ${elapsedMin}m and marked UPSC session Completed ✓`
        : `Logged ${elapsedMin}m partial time to UPSC session (total ${updated?.actualMinutes || elapsedMin}m)`,
      3500
    );
    return updated;
  }

  const linkedBlock = (store.state.studyBlocks || []).find((b) => b.id === focusTimer.blockId);

  store.upsert('studyItems', {
    id: uid('ses'),
    kind: 'session',
    date: today,
    blockId: linkedBlock ? linkedBlock.id : '',
    title: linkedBlock ? linkedBlock.title : 'Deep Focus Session',
    minutes: Math.min(1440, elapsedMin),
    mode: focusTimer.mode
  });

  // Auto-tick the linked study block for today!
  if (linkedBlock) {
    const completions = { ...(linkedBlock.completions || {}), [today]: true };
    store.upsert('studyBlocks', { ...linkedBlock, completions });
  }

  showToast(`Logged ${elapsedMin} min of Deep Focus!${linkedBlock ? ` ✓ Ticked ${linkedBlock.title}` : ''}`, 3500);
}

/* ==========================================================================
   1. FOCUS / POMODORO TIMER + STUDY HOURS TRACKER
   ========================================================================== */

export function renderFocusTimerTab(el, ctx, rerender) {
  const { store } = ctx;
  const today = toISODate();
  const blocks = store.state.studyBlocks || [];
  if (!focusTimer.blockId && blocks.length) focusTimer.blockId = blocks[0].id;

  const sessions = (store.state.studyItems || [])
    .filter((i) => i.kind === 'session')
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

  const todayMins = sessions
    .filter((s) => s.date === today)
    .reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);

  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, -(6 - i)));
  const dailyMins = last7.map((d) => ({
    date: d,
    label: DAY_NAMES[getDayOfWeek(d)],
    mins: sessions.filter((s) => s.date === d).reduce((sum, s) => sum + (Number(s.minutes) || 0), 0)
  }));
  const maxMins = Math.max(60, ...dailyMins.map((d) => d.mins));
  const weekTotalHrs = (dailyMins.reduce((s, d) => s + d.mins, 0) / 60).toFixed(1);

  const mins = Math.floor(focusTimer.remainingSeconds / 60);
  const secs = focusTimer.remainingSeconds % 60;
  const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const pct = focusTimer.totalSeconds
    ? Math.max(0, Math.min(100, ((focusTimer.totalSeconds - focusTimer.remainingSeconds) / focusTimer.totalSeconds) * 100))
    : 0;
  const r = 98;
  const c = 2 * Math.PI * r;
  const off = c * (1 - pct / 100);

  const barsSvg = dailyMins
    .map((d, i) => {
      const h = Math.max(6, Math.round((d.mins / maxMins) * 98));
      const x = 16 + i * 64;
      const y = 118 - h;
      const hrsLbl = d.mins >= 60 ? `${(d.mins / 60).toFixed(1)}h` : `${d.mins}m`;
      return `
        <g>
          <rect x="${x}" y="${y}" width="38" height="${h}" rx="8" fill="url(#focusBarGrad)" opacity="${i === 6 ? '1' : '0.78'}"></rect>
          <text x="${x + 19}" y="${y - 6}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--text-primary)" font-family="var(--font-mono)">${d.mins ? hrsLbl : '0'}</text>
          <text x="${x + 19}" y="138" text-anchor="middle" font-size="10.5" fill="var(--text-muted)" font-family="var(--font-mono)">${d.label}</text>
        </g>`;
    })
    .join('');

  const activeUpscSession = focusTimer.upscSessionId
    ? getAllMergedSessions(store).find((s) => s.id === focusTimer.upscSessionId) || null
    : null;
  const elapsedMinLive = getTimerElapsedMinutes(false);
  const upscProjectedTotalMin = activeUpscSession
    ? (Number(activeUpscSession.actualMinutes) || 0) + elapsedMinLive
    : 0;
  const upscThresholdMin = activeUpscSession
    ? Math.ceil((Number(activeUpscSession.plannedMinutes) || 120) * 0.5)
    : 0;
  const upscReachedHalf = Boolean(activeUpscSession && upscProjectedTotalMin >= upscThresholdMin);

  el.innerHTML = `
    <div class="focus-timer-stage">
      ${
        activeUpscSession
          ? `
            <div class="upsc-focus-banner">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                <span class="tag tag-purple">UPSC Session Linked · ${escapeHtml(formatShortDate(activeUpscSession.date))} (${escapeHtml(activeUpscSession.slotLabel || activeUpscSession.stream)})</span>
                <button class="btn btn-ghost btn-sm" id="focus-clear-upsc" style="padding:2px 8px;font-size:11px;">Switch to Regular Block</button>
              </div>
              <div style="font-size:15px;font-weight:800;">${escapeHtml(activeUpscSession.subject)} — ${escapeHtml(activeUpscSession.lectureRef || activeUpscSession.topic)}</div>
              <div class="muted mono" style="font-size:11.5px;margin-top:2px;">
                Previously logged: ${activeUpscSession.actualMinutes || 0} / ${activeUpscSession.plannedMinutes} min · 50% threshold: ${upscThresholdMin}m (warning/carryover point only — confirm Finish to complete)
              </div>
              ${
                upscReachedHalf
                  ? `<div style="margin-top:6px;"><span class="tag tag-blue">50% threshold reached (${upscProjectedTotalMin}m) — continue or click Finish when work is done</span></div>`
                  : ''
              }
            </div>`
          : `
            <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;width:100%;">
              <select id="focus-block-select" class="select" style="max-width:290px;">
                ${blocks
                  .map(
                    (b) =>
                      `<option value="${escapeHtml(b.id)}" ${focusTimer.blockId === b.id ? 'selected' : ''}>${escapeHtml(b.title)} (${escapeHtml(formatTime12h(b.startTime))})</option>`
                  )
                  .join('')}
                <option value="" ${!focusTimer.blockId ? 'selected' : ''}>Free Focus Session</option>
              </select>
            </div>`
      }

      <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">
        ${[
          ['25/5 Pomodoro', 25],
          ['50/10 Deep', 50],
          ['90m Ultra', 90],
          ['120m GS Block', 120]
        ]
          .map(
            ([lbl, m]) =>
              `<button class="btn btn-sm ${focusTimer.mode === lbl ? 'btn-primary' : 'btn-secondary'}" data-preset-min="${m}" data-preset-mode="${lbl}">${lbl}</button>`
          )
          .join('')}
      </div>

      <div class="focus-ring-wrap">
        <svg width="230" height="230" viewBox="0 0 230 230">
          <defs>
            <linearGradient id="focusRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#6366f1"/>
              <stop offset="50%" stop-color="#ec4899"/>
              <stop offset="100%" stop-color="#06b6d4"/>
            </linearGradient>
          </defs>
          <circle cx="115" cy="115" r="${r}" fill="none" stroke="rgba(129,140,248,0.18)" stroke-width="12"/>
          <circle id="focus-ring-arc" cx="115" cy="115" r="${r}" fill="none" stroke="url(#focusRingGrad)" stroke-width="12" stroke-linecap="round"
            stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 115 115)"/>
        </svg>
        <div class="focus-ring-center">
          <div id="focus-time-display" class="focus-time-big">${timeStr}</div>
          <span class="tag tag-purple">${escapeHtml(focusTimer.mode)}</span>
          <span class="muted" style="font-size:11.5px;">Today: <strong>${(todayMins / 60).toFixed(1)} hrs</strong></span>
        </div>
      </div>

      <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
        <button id="focus-start-pause" class="btn btn-primary">${focusTimer.running ? '⏸ Pause' : focusTimer.hasStarted && focusTimer.remainingSeconds < focusTimer.totalSeconds ? '▶ Resume' : '▶ Start Focus'}</button>
        <button id="focus-reset" class="btn btn-secondary">↺ Reset</button>
        <button id="focus-log-partial" class="btn btn-secondary">◑ Log Partial Time</button>
        <button id="focus-complete-now" class="btn btn-primary">✓ Finish & Mark Complete</button>
      </div>

      <!-- Offline Ambient Focus Soundscapes (Zero Internet / Web Audio API) -->
      <div class="ambient-sound-bar">
        <span class="muted" style="font-size:11.5px;font-weight:700;">🎧 Ambient Sound:</span>
        <div style="display:flex;gap:5px;flex-wrap:wrap;">
          ${[
            ['off', '🔇 Off'],
            ['brown', '🌊 Brown Noise'],
            ['rain', '🌧️ Soft Rain'],
            ['hum', '✨ Focus Hum']
          ]
            .map(
              ([m, lbl]) =>
                `<button type="button" class="btn btn-sm ${ambientAudio.mode === m ? 'btn-primary' : 'btn-ghost'}" data-amb-mode="${m}" style="padding:4px 9px;font-size:11.5px;">${lbl}</button>`
            )
            .join('')}
        </div>
        ${
          ambientAudio.mode !== 'off'
            ? `<label style="display:flex;align-items:center;gap:6px;font-size:11px;color:var(--text-muted);">
                Vol
                <input id="ambient-vol-slider" type="range" min="5" max="100" value="${Math.round(ambientAudio.volume * 100)}" style="width:78px;accent-color:var(--accent);" />
              </label>`
            : ''
        }
      </div>
    </div>

    <div class="dashboard-grid">
      <section class="card">
        <div class="section-head">
          <h2 class="section-title">⏱️ 7-Day Deep Focus Hours</h2>
          <span class="tag tag-green mono">${weekTotalHrs} hrs this wk</span>
        </div>
        <svg class="volume-chart" viewBox="0 0 470 150" preserveAspectRatio="xMinYMid meet">
          <defs>
            <linearGradient id="focusBarGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#6366f1"/>
              <stop offset="100%" stop-color="#06b6d4"/>
            </linearGradient>
          </defs>
          ${barsSvg}
        </svg>
      </section>

      <section class="card">
        <div class="section-head">
          <h2 class="section-title">📋 Recent Focus Sessions</h2>
          <button class="btn btn-ghost btn-sm" id="manual-log-focus-btn">+ Quick Log 30m</button>
        </div>
        <div class="mini-list">
          ${
            sessions.length
              ? sessions
                  .slice(0, 6)
                  .map(
                    (s) => `
                    <div class="mini-item">
                      <span class="tag tag-blue mono">${s.minutes}m</span>
                      <span class="mini-title">${escapeHtml(s.title || 'Focus')}</span>
                      <span class="mini-time">${escapeHtml((s.date || '').slice(5))}</span>
                      <button class="icon-btn xs danger" data-del-item="${escapeHtml(s.id)}" title="Delete">✕</button>
                    </div>`
                  )
                  .join('')
              : `<div class="muted" style="font-size:13px;">Start a Pomodoro or Deep Focus timer above to log study hours!</div>`
          }
        </div>
      </section>
    </div>
  `;

  el.querySelector('#focus-clear-upsc')?.addEventListener('click', () => {
    stopFocusInterval();
    focusTimer.upscSessionId = '';
    focusTimer.upscLabel = '';
    focusTimer.upscPlannedMin = 0;
    rerender();
  });

  el.querySelector('#focus-block-select')?.addEventListener('change', (e) => {
    focusTimer.blockId = e.target.value;
  });

  el.querySelectorAll('[data-preset-min]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopFocusInterval();
      const m = Number(btn.dataset.presetMin);
      focusTimer.mode = btn.dataset.presetMode;
      focusTimer.totalSeconds = m * 60;
      focusTimer.remainingSeconds = m * 60;
      focusTimer.hasStarted = false;
      rerender();
    });
  });

  el.querySelector('#focus-start-pause')?.addEventListener('click', () => {
    if (focusTimer.running) {
      stopFocusInterval();
      rerender();
      return;
    }
    focusTimer.running = true;
    focusTimer.hasStarted = true;
    focusTimer.intervalId = setInterval(() => {
      focusTimer.remainingSeconds -= 1;
      const disp = document.getElementById('focus-time-display');
      const arc = document.getElementById('focus-ring-arc');
      if (disp) {
        const mm = Math.max(0, Math.floor(focusTimer.remainingSeconds / 60));
        const ss = Math.max(0, focusTimer.remainingSeconds % 60);
        disp.textContent = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
      }
      if (arc) {
        const p = ((focusTimer.totalSeconds - focusTimer.remainingSeconds) / focusTimer.totalSeconds) * 100;
        arc.setAttribute('stroke-dashoffset', (c * (1 - Math.min(100, Math.max(0, p)) / 100)).toFixed(1));
      }
      if (focusTimer.remainingSeconds <= 0) {
        stopFocusInterval();
        playFocusChime();
        if (focusTimer.upscSessionId) {
          // Do NOT auto-complete UPSC session silently — log time as partial/in_progress and ask user to confirm!
          const minsDone = Math.round(focusTimer.totalSeconds / 60);
          logFocusSession(store, minsDone, { markUpscCompleted: false, markUpscPartial: true });
          showToast(`Timer finished (${minsDone}m saved). Click "Finish & Mark Complete" if you completed the planned work.`, 5000);
        } else {
          logFocusSession(store, Math.round(focusTimer.totalSeconds / 60));
        }
        focusTimer.remainingSeconds = focusTimer.totalSeconds;
        focusTimer.hasStarted = false;
        rerender();
      }
    }, 1000);
    rerender();
  });

  el.querySelector('#focus-reset')?.addEventListener('click', () => {
    stopFocusInterval();
    focusTimer.remainingSeconds = focusTimer.totalSeconds;
    focusTimer.hasStarted = false;
    rerender();
  });

  el.querySelector('#focus-log-partial')?.addEventListener('click', () => {
    stopFocusInterval();
    const elapsed = getTimerElapsedMinutes(false);
    const entered = elapsed > 0
      ? String(elapsed)
      : window.prompt('Enter partial minutes studied to log:', '30');
    if (entered === null) return;
    const mins = Math.max(1, Math.min(1440, Math.round(Number(entered) || 0)));
    if (!mins) return;
    const carry = focusTimer.upscSessionId
      ? window.confirm(`Logged ${mins} min as Partial. Carry the remaining unfinished work forward safely?`)
      : false;
    logFocusSession(store, mins, { markUpscCompleted: false, markUpscPartial: true, offerCarryover: carry });
    focusTimer.remainingSeconds = focusTimer.totalSeconds;
    focusTimer.hasStarted = false;
    rerender();
  });

  el.querySelector('#focus-complete-now')?.addEventListener('click', () => {
    stopFocusInterval();
    const elapsed = getTimerElapsedMinutes(false);
    const minsToSave = elapsed > 0 ? elapsed : Math.round(focusTimer.totalSeconds / 60);
    logFocusSession(store, minsToSave, { markUpscCompleted: true, markUpscPartial: false });
    focusTimer.remainingSeconds = focusTimer.totalSeconds;
    focusTimer.hasStarted = false;
    rerender();
  });

  el.querySelector('#manual-log-focus-btn')?.addEventListener('click', () => {
    logFocusSession(store, 30);
    rerender();
  });

  el.querySelectorAll('[data-amb-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ambientAudio.setMode(btn.dataset.ambMode);
      rerender();
    });
  });

  el.querySelector('#ambient-vol-slider')?.addEventListener('input', (e) => {
    ambientAudio.setVolume(Number(e.target.value) / 100);
  });

  wireDeleteStudyItems(el, store);
}

/* ==========================================================================
   2. SYLLABUS SPACED-REVISION MASTERY + ACTIVE-RECALL FLASHCARDS
   ========================================================================== */

export function renderSyllabusAndCardsTab(el, ctx, rerender) {
  const { store, openModal } = ctx;
  const today = toISODate();
  const topics = (store.state.studyItems || []).filter((i) => i.kind === 'topic');
  const cards = (store.state.studyItems || []).filter(
    (i) =>
      i.kind === 'flashcard' &&
      !String(i.subject || '').startsWith('Error · ') &&
      !String(i.subject || '').startsWith('Formula · ')
  );

  const dueToday = topics.filter((t) => !t.nextReview || t.nextReview <= today);
  const subjects = ['All', ...new Set([...topics, ...cards].map((x) => x.subject).filter(Boolean))];
  if (!subjects.includes(selectedSubject)) selectedSubject = 'All';

  const filteredTopics = topics.filter((t) => selectedSubject === 'All' || t.subject === selectedSubject);
  const filteredCards = cards.filter((c) => selectedSubject === 'All' || c.subject === selectedSubject);

  el.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:16px;">
      <div class="tabs">
        <button class="tab-btn ${syllabusSubTab === 'upsc_official' ? 'active' : ''}" data-sub="upsc_official">📜 Official UPSC Syllabus (${OFFICIAL_UPSC_SYLLABUS.length})</button>
        <button class="tab-btn ${syllabusSubTab === 'syllabus' ? 'active' : ''}" data-sub="syllabus">🧠 Spaced Revision (${topics.length})</button>
        <button class="tab-btn ${syllabusSubTab === 'flashcards' ? 'active' : ''}" data-sub="flashcards">🃏 Flashcards (${cards.length})</button>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${
          syllabusSubTab === 'syllabus'
            ? `<button class="btn btn-primary btn-sm" id="add-topic-btn">+ Add Topic</button>`
            : syllabusSubTab === 'flashcards'
              ? `<button class="btn btn-primary btn-sm" id="add-flashcard-btn">+ New Flashcard</button>`
              : ''
        }
      </div>
    </div>

    ${
      syllabusSubTab !== 'upsc_official'
        ? `<div class="day-strip" style="margin-bottom:16px;">
            ${subjects
              .map(
                (subj) =>
                  `<button class="day-pill ${selectedSubject === subj ? 'active' : ''}" data-subj="${escapeHtml(subj)}">${escapeHtml(subj)}</button>`
              )
              .join('')}
          </div>`
        : ''
    }

    <div id="syllabus-sub-body"></div>
  `;

  el.querySelectorAll('[data-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      syllabusSubTab = btn.dataset.sub;
      flashcardFlipped = false;
      rerender();
    });
  });

  el.querySelectorAll('[data-subj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedSubject = btn.dataset.subj;
      flashcardIndex = 0;
      flashcardFlipped = false;
      rerender();
    });
  });

  el.querySelector('#add-topic-btn')?.addEventListener('click', () => openModal('studyTopic', {}));
  el.querySelector('#add-flashcard-btn')?.addEventListener('click', () => openModal('studyFlashcard', {}));

  const subBody = el.querySelector('#syllabus-sub-body');

  if (syllabusSubTab === 'upsc_official') {
    renderOfficialSyllabusExplorer(subBody, store, rerender);
    return;
  }

  if (syllabusSubTab === 'syllabus') {
    const masteredCount = topics.filter((t) => t.status === 'mastered').length;
    subBody.innerHTML = `
      ${
        dueToday.length
          ? `<div class="callout" style="margin-bottom:16px;background:linear-gradient(135deg,rgba(245,158,11,0.16),rgba(236,72,153,0.12));border-color:rgba(245,158,11,0.38);">
              <span class="callout-icon">🔔</span>
              <div>
                <strong>${dueToday.length} Topic${dueToday.length === 1 ? '' : 's'} Due for Spaced Revision Today!</strong>
                <div class="muted" style="font-size:12.5px;">Reviewing on schedule (1d → 3d → 7d → 14d) locks concepts into long-term memory.</div>
              </div>
            </div>`
          : ''
      }

      <div class="study-blocks-grid">
        ${
          filteredTopics.length
            ? filteredTopics
                .map((t) => {
                  const isDue = !t.nextReview || t.nextReview <= today;
                  const statusColor = t.status === 'mastered' ? 'green' : t.status === 'revise' ? 'yellow' : 'red';
                  const statusLabel = t.status === 'mastered' ? '🟢 Mastered' : t.status === 'revise' ? '🟡 Needs Revision' : '🔴 Weak';
                  return `
                    <article class="study-block-card accent-${statusColor}">
                      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                        <div style="min-width:0;">
                          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
                            ${t.subject ? `<span class="tag tag-purple">${escapeHtml(t.subject)}</span>` : ''}
                            <span class="tag tag-${statusColor}">${statusLabel}</span>
                            ${isDue ? '<span class="tag tag-orange">🔔 Due Today</span>' : `<span class="tag mono">Next: ${escapeHtml(t.nextReview.slice(5))}</span>`}
                          </div>
                          <h3 style="margin:0;font-size:16px;font-weight:700;">${escapeHtml(t.title)}</h3>
                          ${t.notes ? `<p class="muted" style="margin:5px 0 0;font-size:12.5px;">${escapeHtml(t.notes)}</p>` : ''}
                        </div>
                        <button class="icon-btn xs danger" data-del-item="${escapeHtml(t.id)}" title="Delete">✕</button>
                      </div>

                      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;justify-content:space-between;padding-top:10px;border-top:1px solid var(--border-hairline);">
                        <div style="display:flex;gap:5px;flex-wrap:wrap;">
                          <button class="btn btn-sm ${t.status === 'weak' ? 'btn-danger' : 'btn-ghost'}" data-topic-status="${escapeHtml(t.id)}:weak">Weak</button>
                          <button class="btn btn-sm ${t.status === 'revise' ? 'btn-secondary' : 'btn-ghost'}" data-topic-status="${escapeHtml(t.id)}:revise">Revise</button>
                          <button class="btn btn-sm ${t.status === 'mastered' ? 'btn-primary' : 'btn-ghost'}" data-topic-status="${escapeHtml(t.id)}:mastered">Mastered</button>
                        </div>
                        <button class="btn btn-secondary btn-sm" data-mark-revised="${escapeHtml(t.id)}">✓ Revised (${t.revisions || 0}x)</button>
                      </div>
                    </article>
                  `;
                })
                .join('')
            : `<div class="callout"><span class="callout-icon">🧠</span><div>No topics yet. Click <strong>+ Add Topic</strong> to track your syllabus mastery!</div></div>`
        }
      </div>
      <div class="muted" style="font-size:12px;">Mastered: <strong>${masteredCount}/${topics.length}</strong> topics</div>
    `;

    subBody.querySelectorAll('[data-topic-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [id, status] = btn.dataset.topicStatus.split(':');
        const t = topics.find((x) => x.id === id);
        if (!t) return;
        store.upsert('studyItems', { ...t, status });
      });
    });

    subBody.querySelectorAll('[data-mark-revised]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = topics.find((x) => x.id === btn.dataset.markRevised);
        if (!t) return;
        const nextRevs = (Number(t.revisions) || 0) + 1;
        // Spaced repetition intervals: 1d -> 3d -> 7d -> 14d
        const intervals = [1, 3, 7, 14];
        const gap = intervals[Math.min(intervals.length - 1, nextRevs - 1)];
        const nextReview = addDays(today, gap);
        const nextStatus = nextRevs >= 3 ? 'mastered' : 'revise';
        store.upsert('studyItems', {
          ...t,
          revisions: nextRevs,
          lastRevised: today,
          nextReview,
          status: nextStatus
        });
        showToast(`Revised! Next spaced review in ${gap} day${gap === 1 ? '' : 's'} (${nextReview.slice(5)})`);
      });
    });
  } else {
    // Active-Recall Flashcards
    if (flashcardIndex >= filteredCards.length) flashcardIndex = 0;
    const card = filteredCards[flashcardIndex] || null;

    subBody.innerHTML = `
      ${
        card
          ? `
            <div style="max-width:640px;margin:0 auto 20px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                <span class="tag tag-purple">${escapeHtml(card.subject || 'Flashcard')} · Card ${flashcardIndex + 1} of ${filteredCards.length}</span>
                <span class="tag tag-${card.mastery === 'known' ? 'green' : 'yellow'}">${card.mastery === 'known' ? '✓ Known' : 'Learning'}</span>
              </div>

              <div class="flashcard-stage" id="flip-card-box">
                <div class="muted" style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;">
                  ${flashcardFlipped ? '💡 ANSWER' : '❓ QUESTION — TAP CARD TO FLIP'}
                </div>
                <div class="flashcard-text">
                  ${escapeHtml(flashcardFlipped ? card.back : card.front)}
                </div>
                <div class="muted" style="font-size:12px;">${flashcardFlipped ? 'How well did you recall this?' : 'Think of the answer first, then tap to check!'}</div>
              </div>

              <div style="display:flex;gap:8px;justify-content:center;margin-top:14px;flex-wrap:wrap;">
                <button class="btn btn-secondary btn-sm" id="fc-prev">← Prev</button>
                <button class="btn btn-danger btn-sm" id="fc-again">↻ Review Again</button>
                <button class="btn btn-primary btn-sm" id="fc-gotit">✓ Got It!</button>
                <button class="btn btn-secondary btn-sm" id="fc-next">Next →</button>
              </div>
            </div>
          `
          : `<div class="callout" style="margin-bottom:18px;"><span class="callout-icon">🃏</span><div>No flashcards in this subject yet. Click <strong>+ New Flashcard</strong> to add your first active-recall Q&A card!</div></div>`
      }

      <section class="card">
        <div class="section-head">
          <h3 class="section-title">All Flashcards (${filteredCards.length})</h3>
        </div>
        <div class="mini-list">
          ${filteredCards
            .map(
              (c, idx) => `
              <div class="mini-item" style="cursor:pointer;" data-jump-fc="${idx}">
                <span class="tag tag-${c.mastery === 'known' ? 'green' : 'yellow'}">${c.mastery === 'known' ? '✓' : '•'}</span>
                <span class="mini-title">${escapeHtml(c.front)}</span>
                ${c.subject ? `<span class="tag">${escapeHtml(c.subject)}</span>` : ''}
                <button class="icon-btn xs danger" data-del-item="${escapeHtml(c.id)}" title="Delete">✕</button>
              </div>`
            )
            .join('')}
        </div>
      </section>
    `;

    subBody.querySelector('#flip-card-box')?.addEventListener('click', () => {
      flashcardFlipped = !flashcardFlipped;
      rerender();
    });
    subBody.querySelector('#fc-prev')?.addEventListener('click', () => {
      flashcardIndex = (flashcardIndex - 1 + filteredCards.length) % filteredCards.length;
      flashcardFlipped = false;
      rerender();
    });
    subBody.querySelector('#fc-next')?.addEventListener('click', () => {
      flashcardIndex = (flashcardIndex + 1) % filteredCards.length;
      flashcardFlipped = false;
      rerender();
    });
    subBody.querySelector('#fc-again')?.addEventListener('click', () => {
      store.upsert('studyItems', { ...card, mastery: 'learning' });
      flashcardIndex = (flashcardIndex + 1) % filteredCards.length;
      flashcardFlipped = false;
      rerender();
    });
    subBody.querySelector('#fc-gotit')?.addEventListener('click', () => {
      store.upsert('studyItems', { ...card, mastery: 'known' });
      flashcardIndex = (flashcardIndex + 1) % filteredCards.length;
      flashcardFlipped = false;
      showToast('Nice recall! Marked as Known ✓');
      rerender();
    });
    subBody.querySelectorAll('[data-jump-fc]').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        flashcardIndex = Number(row.dataset.jumpFc);
        flashcardFlipped = false;
        rerender();
      });
    });
  }

  wireDeleteStudyItems(subBody, store);
}

/* ==========================================================================
   3. EXAM / DEADLINE COUNTDOWNS & MOCK TEST SCORES
   ========================================================================== */

export function renderExamsTab(el, ctx) {
  const { store, openModal } = ctx;
  const today = toISODate();
  const exams = (store.state.studyItems || []).filter((i) => i.kind === 'exam');
  const mainsAnswerDocs = exams.filter((e) => !e.isMock && e.subject === 'Mains Answer Writing');
  const countdowns = exams
    .filter((e) => !e.isMock && e.subject !== 'Mains Answer Writing')
    .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  const mocks = exams
    .filter((e) => e.isMock)
    .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

  // Mains Answer Writing stats (Today / 7-day / All-time)
  const last7 = new Set(Array.from({ length: 7 }, (_, i) => addDays(today, -i)));
  const todayAnsDoc = mainsAnswerDocs.find((d) => d.id === `ans_${today}`) || {
    id: `ans_${today}`,
    kind: 'exam',
    title: `Mains Answers (${today})`,
    subject: 'Mains Answer Writing',
    date: today,
    isMock: false,
    score: 0,
    maxScore: 4,
    notes: '10M: 0 · 15M: 0 · Essay: 0'
  };
  const parseAnsBreakdown = (notes = '') => {
    const m10 = Number((notes.match(/10M:\s*(\d+)/) || [])[1]) || 0;
    const m15 = Number((notes.match(/15M:\s*(\d+)/) || [])[1]) || 0;
    const mes = Number((notes.match(/Essay:\s*(\d+)/) || [])[1]) || 0;
    return { m10, m15, mes };
  };
  const todayBreakdown = parseAnsBreakdown(todayAnsDoc.notes);
  const weekAnswersTotal = mainsAnswerDocs
    .filter((d) => last7.has(d.date))
    .reduce((s, d) => s + (Number(d.score) || 0), 0);
  const allTimeAnswersTotal = mainsAnswerDocs.reduce((s, d) => s + (Number(d.score) || 0), 0);

  const daysUntil = (iso) => {
    if (!iso) return 0;
    const [y1, m1, d1] = today.split('-').map(Number);
    const [y2, m2, d2] = iso.split('-').map(Number);
    return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86_400_000);
  };

  let mockSvg = `<div class="muted" style="font-size:13px;padding:10px 0;">Log mock tests to visualize your score percentage trend.</div>`;
  if (mocks.length >= 2) {
    const pts = mocks.slice(-8).map((m, i) => {
      const pct = m.maxScore ? Math.min(100, Math.round(((Number(m.score) || 0) / Number(m.maxScore)) * 100)) : 0;
      return { x: 24 + i * 58, y: Math.round(115 - (pct / 100) * 90), pct, lbl: (m.date || '').slice(5) };
    });
    const w = Math.max(360, pts.length * 58 + 30);
    mockSvg = `
      <svg class="volume-chart" viewBox="0 0 ${w} 145" preserveAspectRatio="xMinYMid meet">
        <polyline fill="none" stroke="#8b5cf6" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" points="${pts.map((p) => `${p.x},${p.y}`).join(' ')}"/>
        ${pts
          .map(
            (p) => `
            <circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#ffffff" stroke="#8b5cf6" stroke-width="2.5"/>
            <text x="${p.x}" y="${p.y - 9}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--text-primary)" font-family="var(--font-mono)">${p.pct}%</text>
            <text x="${p.x}" y="138" text-anchor="middle" font-size="10" fill="var(--text-muted)" font-family="var(--font-mono)">${p.lbl}</text>`
          )
          .join('')}
      </svg>`;
  }

  el.innerHTML = `
    <!-- UPSC Prelims Negative-Marking Calculator + Mains Answer Writing Counter -->
    <div class="dashboard-grid" style="margin-bottom:20px;">
      <section class="study-block-card accent-blue" style="gap:12px;">
        <div class="section-head" style="margin-bottom:0;">
          <h2 class="section-title">🧮 UPSC Prelims Mock Calculator</h2>
          <span class="tag tag-blue mono">+2 / −0.66 · CSAT 33%</span>
        </div>
        <form id="upsc-prelims-mock-form" style="display:flex;flex-direction:column;gap:9px;">
          <div class="form-row-2">
            <div class="field">
              <label>Paper</label>
              <select id="pm-paper" class="select">
                <option value="gs">Prelims GS Paper I (100 Qs · +2 / −0.667)</option>
                <option value="csat">Prelims CSAT Paper II (80 Qs · +2.5 / −0.833)</option>
              </select>
            </div>
            <div class="field">
              <label>Test Name</label>
              <input id="pm-title" class="input" required maxlength="180" placeholder="e.g., Vision FL Test 01 / Polity PYQ" />
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;">
            <div class="field">
              <label>Correct ✓</label>
              <input id="pm-correct" class="input mono" type="number" min="0" max="100" value="55" required />
            </div>
            <div class="field">
              <label>Wrong ✕</label>
              <input id="pm-wrong" class="input mono" type="number" min="0" max="100" value="20" required />
            </div>
            <div class="field">
              <label>Date</label>
              <input id="pm-date" class="input mono" type="date" value="${today}" required />
            </div>
          </div>
          <div id="pm-live-preview" class="upsc-inline-editor" style="margin-top:0;padding:10px 12px;flex-direction:row;align-items:center;justify-content:space-between;flex-wrap:wrap;"></div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="submit" class="btn btn-primary btn-sm">✓ Save Prelims Mock Score</button>
          </div>
        </form>
      </section>

      <section class="study-block-card accent-purple" style="gap:12px;">
        <div class="section-head" style="margin-bottom:0;">
          <h2 class="section-title">✍️ Mains Answer Writing Counter</h2>
          <span class="tag tag-purple mono">${allTimeAnswersTotal} total written</span>
        </div>
        <div class="upsc-topic-meta-grid">
          <div><span class="muted">Today</span><strong class="mono" style="font-size:18px;">${Number(todayAnsDoc.score) || 0} answers</strong></div>
          <div><span class="muted">Last 7 Days</span><strong class="mono" style="font-size:18px;">${weekAnswersTotal} answers</strong></div>
        </div>
        <div class="muted mono" style="font-size:12px;">
          Today's split: <strong>10-Marker: ${todayBreakdown.m10}</strong> · <strong>15-Marker: ${todayBreakdown.m15}</strong> · <strong>Essay: ${todayBreakdown.mes}</strong>
        </div>
        <div style="display:flex;gap:7px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-sm" data-add-mains-ans="m10">+1 10-Marker (150w)</button>
          <button type="button" class="btn btn-secondary btn-sm" data-add-mains-ans="m15">+1 15-Marker (250w)</button>
          <button type="button" class="btn btn-secondary btn-sm" data-add-mains-ans="mes">+1 Essay</button>
          ${Number(todayAnsDoc.score) > 0 ? `<button type="button" class="btn btn-ghost btn-sm" id="reset-today-ans">↺ Reset Today</button>` : ''}
        </div>
        <div class="muted" style="font-size:11.5px;">Tip: Aim for 2 answers daily on weekdays + 1 timed case study / essay on weekends.</div>
      </section>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:16px;">
      <h2 class="section-title">🎯 Upcoming Exam & Deadline Countdowns</h2>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-primary btn-sm" id="add-countdown-btn">+ Add Countdown</button>
        <button class="btn btn-secondary btn-sm" id="add-mock-btn">+ Log Custom Mock</button>
      </div>
    </div>

    <div class="study-blocks-grid" style="margin-bottom:22px;">
      ${
        countdowns.length
          ? countdowns
              .map((c) => {
                const diff = daysUntil(c.date);
                const accent = diff <= 7 ? 'orange' : diff <= 21 ? 'purple' : 'blue';
                const badge = diff < 0 ? 'Completed' : diff === 0 ? '🔥 TODAY!' : `${diff} DAYS LEFT`;
                return `
                  <article class="study-block-card accent-${accent}">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                      <div>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
                          ${c.subject ? `<span class="tag tag-${accent}">${escapeHtml(c.subject)}</span>` : ''}
                          <span class="tag mono">${escapeHtml(formatReadableDate(c.date))}</span>
                        </div>
                        <h3 style="margin:0;font-size:17px;font-weight:800;">${escapeHtml(c.title)}</h3>
                        ${c.notes ? `<div class="muted" style="font-size:12.5px;margin-top:4px;">${escapeHtml(c.notes)}</div>` : ''}
                      </div>
                      <button class="icon-btn xs danger" data-del-item="${escapeHtml(c.id)}" title="Delete">✕</button>
                    </div>
                    <div style="display:flex;align-items:baseline;gap:8px;padding-top:10px;border-top:1px solid var(--border-hairline);">
                      <span class="countdown-days-big" style="color:${diff <= 7 ? 'var(--danger)' : 'var(--accent)'};">${Math.max(0, diff)}</span>
                      <span class="tag tag-${diff <= 7 ? 'red' : 'blue'}">${badge}</span>
                    </div>
                  </article>`;
              })
              .join('')
          : `<div class="callout"><span class="callout-icon">🎯</span><div>No exam countdowns yet. Click <strong>+ Add Countdown</strong> to lock in your target UPSC Prelims / Mains date!</div></div>`
      }
    </div>

    <div class="dashboard-grid">
      <section class="card">
        <div class="section-head">
          <h2 class="section-title">📈 Mock Test Score Progression</h2>
        </div>
        ${mockSvg}
      </section>

      <section class="card">
        <div class="section-head">
          <h2 class="section-title">📝 Mock Test History (${mocks.length})</h2>
        </div>
        <div class="mini-list">
          ${
            mocks.length
              ? [...mocks]
                  .reverse()
                  .map((m) => {
                    const pct = m.maxScore ? Math.round(((Number(m.score) || 0) / Number(m.maxScore)) * 100) : 0;
                    return `
                      <div class="mini-item">
                        <span class="tag tag-${pct >= 50 ? 'green' : pct >= 33 ? 'yellow' : 'red'} mono">${m.score}/${m.maxScore}</span>
                        <div style="flex:1;min-width:0;">
                          <div class="mini-title">${escapeHtml(m.title)}</div>
                          ${m.notes ? `<div class="muted mono" style="font-size:10.5px;">${escapeHtml(m.notes)}</div>` : ''}
                        </div>
                        <span class="mini-time">${escapeHtml((m.date || '').slice(5))}</span>
                        <button class="icon-btn xs danger" data-del-item="${escapeHtml(m.id)}" title="Delete">✕</button>
                      </div>`;
                  })
                  .join('')
              : `<div class="muted" style="font-size:13px;">No mock tests logged yet. Use the UPSC Prelims Calculator above!</div>`
          }
        </div>
      </section>
    </div>
  `;

  // Live UPSC Prelims Negative-Marking Preview
  const calcPrelims = () => {
    const paper = el.querySelector('#pm-paper')?.value || 'gs';
    const maxQ = paper === 'csat' ? 80 : 100;
    const perRight = paper === 'csat' ? 2.5 : 2;
    const perWrong = perRight / 3;
    const c = Math.max(0, Math.min(maxQ, Number(el.querySelector('#pm-correct')?.value) || 0));
    const w = Math.max(0, Math.min(maxQ - c, Number(el.querySelector('#pm-wrong')?.value) || 0));
    const net = Number(Math.max(0, c * perRight - w * perWrong).toFixed(2));
    const att = c + w;
    const acc = att ? Math.round((c / att) * 100) : 0;
    const statusTag =
      paper === 'csat'
        ? net >= 66.67
          ? { cls: 'green', txt: 'PASS (≥33%)' }
          : { cls: 'orange', txt: 'Below 33% Qualifying' }
        : net >= 95
        ? { cls: 'green', txt: 'Strong Cut-off Zone' }
        : net >= 75
        ? { cls: 'blue', txt: 'Building Towards Cut-off' }
        : { cls: 'yellow', txt: 'Needs Accuracy Focus' };
    const prev = el.querySelector('#pm-live-preview');
    if (prev) {
      prev.innerHTML = `
        <div>
          <span class="muted" style="font-size:11px;">Net UPSC Score</span>
          <div class="mono" style="font-size:20px;font-weight:800;">${net} / 200</div>
        </div>
        <div style="text-align:right;">
          <span class="tag tag-${statusTag.cls}">${statusTag.txt}</span>
          <div class="muted mono" style="font-size:11px;margin-top:3px;">Attempted: ${att}/${maxQ} · Accuracy: ${acc}%</div>
        </div>`;
    }
    return { paper, c, w, net, att, acc };
  };
  calcPrelims();
  ['#pm-paper', '#pm-correct', '#pm-wrong'].forEach((sel) => {
    el.querySelector(sel)?.addEventListener('input', calcPrelims);
    el.querySelector(sel)?.addEventListener('change', calcPrelims);
  });

  el.querySelector('#upsc-prelims-mock-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const { paper, c, w, net, acc } = calcPrelims();
    const title = String(el.querySelector('#pm-title')?.value || '').trim();
    const date = String(el.querySelector('#pm-date')?.value || today);
    if (!title) return;
    store.upsert('studyItems', {
      id: uid('exm'),
      kind: 'exam',
      title: title.slice(0, 250),
      subject: paper === 'csat' ? 'UPSC CSAT' : 'UPSC Prelims GS',
      date,
      isMock: true,
      score: net,
      maxScore: 200,
      notes: `Correct: ${c} · Wrong: ${w} · Accuracy: ${acc}%`
    });
    showToast(`Saved ${title}: ${net} / 200 (${acc}% accuracy)!`);
  });

  // Mains Answer Writing +1 Buttons
  el.querySelectorAll('[data-add-mains-ans]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kindKey = btn.dataset.addMainsAns;
      const b = parseAnsBreakdown(todayAnsDoc.notes);
      b[kindKey] += 1;
      const total = b.m10 + b.m15 + b.mes;
      store.upsert('studyItems', {
        ...todayAnsDoc,
        score: total,
        notes: `10M: ${b.m10} · 15M: ${b.m15} · Essay: ${b.mes}`
      });
      showToast(`Logged Mains answer! Today: ${total} written ✍️`);
    });
  });

  el.querySelector('#reset-today-ans')?.addEventListener('click', () => {
    store.upsert('studyItems', {
      ...todayAnsDoc,
      score: 0,
      notes: '10M: 0 · 15M: 0 · Essay: 0'
    });
    showToast("Reset today's answer counter");
  });

  el.querySelector('#add-countdown-btn')?.addEventListener('click', () => openModal('studyExam', { isMock: false }));
  el.querySelector('#add-mock-btn')?.addEventListener('click', () => openModal('studyExam', { isMock: true }));
  wireDeleteStudyItems(el, store);
}

/* ==========================================================================
   4. WEEKLY STUDY REPORT CARD (GRADE S/A/B/C/D + DISTRACTION BREAKDOWN)
   ========================================================================== */

export function renderWeeklyReportTab(el, { curStats, prevStats, sixWeeks, delta, today }, ctx) {
  const { store } = ctx;
  const weekDateSet = new Set(curStats.dates);
  const items = store.state.studyItems || [];
  const allSessions = items.filter((i) => i.kind === 'session');

  // 1. All-Time Total Study Hours
  const allTimeMins = allSessions.reduce((s, i) => s + (Number(i.minutes) || 0), 0);
  const allTimeHrs = (allTimeMins / 60).toFixed(1);
  const allActiveDays = new Set(allSessions.filter((s) => Number(s.minutes) > 0 && s.date).map((s) => s.date)).size;

  // 2. Selected Week Total & Weekly Daily Average
  const weekSessions = allSessions.filter((i) => weekDateSet.has(i.date));
  const weekFocusMins = weekSessions.reduce((s, i) => s + (Number(i.minutes) || 0), 0);
  const weekFocusHrs = (weekFocusMins / 60).toFixed(1);
  const weekElapsedDays = Math.max(1, curStats.dates.filter((d) => d <= today).length);
  const weekDailyAvgHrs = (weekFocusMins / 60 / weekElapsedDays).toFixed(2);
  const weekDailyAvgMins = Math.round(weekFocusMins / weekElapsedDays);

  // 3. Calendar Month Total & Monthly Daily Average (+ 30-day rolling average)
  const monthPrefix = today.slice(0, 7); // YYYY-MM
  const [ty, tm, td] = today.split('-').map(Number);
  const monthLabel = new Date(ty, tm - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const monthSessions = allSessions.filter((i) => String(i.date || '').startsWith(monthPrefix));
  const monthMins = monthSessions.reduce((s, i) => s + (Number(i.minutes) || 0), 0);
  const monthHrs = (monthMins / 60).toFixed(1);
  const monthElapsedDays = Math.max(1, td);
  const monthDailyAvgHrs = (monthMins / 60 / monthElapsedDays).toFixed(2);
  const monthDailyAvgMins = Math.round(monthMins / monthElapsedDays);

  const rolling30Start = addDays(today, -29);
  const last30Mins = allSessions
    .filter((i) => i.date && i.date >= rolling30Start && i.date <= today)
    .reduce((s, i) => s + (Number(i.minutes) || 0), 0);
  const last30AvgHrs = (last30Mins / 60 / 30).toFixed(2);

  // 4. Daily Study Hours for Selected Week (Mon–Sun Bar Chart)
  const weekDailyBars = curStats.dates.map((d) => {
    const mins = weekSessions.filter((s) => s.date === d).reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);
    return {
      date: d,
      label: DAY_NAMES[getDayOfWeek(d)],
      mins,
      hrs: Number((mins / 60).toFixed(1))
    };
  });
  const maxDayMins = Math.max(120, ...weekDailyBars.map((d) => d.mins));
  const weekHoursBarsSvg = weekDailyBars
    .map((d, i) => {
      const h = Math.max(6, Math.round((d.mins / maxDayMins) * 98));
      const x = 16 + i * 64;
      const y = 118 - h;
      const lbl = d.mins >= 60 ? `${d.hrs}h` : d.mins > 0 ? `${d.mins}m` : '0';
      return `
        <g>
          <rect x="${x}" y="${y}" width="38" height="${h}" rx="9" fill="url(#repHrsGrad)" opacity="${d.date === today ? '1' : '0.78'}"></rect>
          <text x="${x + 19}" y="${y - 6}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--text-primary)" font-family="var(--font-mono)">${lbl}</text>
          <text x="${x + 19}" y="138" text-anchor="middle" font-size="10.5" fill="${d.date === today ? 'var(--accent)' : 'var(--text-muted)'}" font-weight="${d.date === today ? '700' : '500'}" font-family="var(--font-mono)">${d.label}</text>
        </g>`;
    })
    .join('');

  // 5. Per-Block Actual vs Planned Study Minutes (This Week)
  const perBlockHours = curStats.perBlock.map((entry) => {
    const b = entry.block;
    const plannedPerDay = Math.max(15, timeToMinutes(b.endTime) - timeToMinutes(b.startTime));
    const loggedWeekMins = weekSessions
      .filter((s) => s.blockId === b.id)
      .reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);
    const plannedWeekMins = plannedPerDay * Math.max(1, entry.scheduled);
    const effPct = plannedWeekMins > 0 ? Math.min(100, Math.round((loggedWeekMins / plannedWeekMins) * 100)) : 0;
    return {
      block: b,
      plannedPerDay,
      loggedWeekMins,
      plannedWeekMins,
      effPct,
      avgPerDayMin: Math.round(loggedWeekMins / Math.max(1, entry.scheduled))
    };
  });

  const checkins = items.filter((i) => i.kind === 'checkin' && weekDateSet.has(i.date));
  const rated = checkins.filter((c) => typeof c.rating === 'number' && c.rating > 0);
  const avgRating = rated.length
    ? (rated.reduce((s, c) => s + Number(c.rating), 0) / rated.length).toFixed(1)
    : null;

  // Tally Missed-Block Reasons (skip Daily Current Affairs ca_* keys!)
  const reasonCounts = new Map();
  for (const c of checkins) {
    for (const [k, reason] of Object.entries(c.missedReasons || {})) {
      if (!reason || k.startsWith('ca_')) continue;
      reasonCounts.set(reason, (reasonCounts.get(reason) || 0) + 1);
    }
  }
  const topReasons = Array.from(reasonCounts.entries()).sort((a, b) => b[1] - a[1]);

  const revisedThisWeek = items.filter((i) => i.kind === 'topic' && weekDateSet.has(i.lastRevised)).length;

  // Calm, neutral progress status (never shaming grades like "Grade D")
  const pct = curStats.overallPct;
  const statusTier =
    pct >= 85
      ? { badge: 'On track', cls: 'grade-S', tag: 'green', note: 'Strong, steady execution across your daily study blocks.' }
      : pct >= 70
      ? { badge: 'Strong pace', cls: 'grade-A', tag: 'blue', note: 'Consistent week — protect your core UPSC windows next week.' }
      : pct >= 50
      ? { badge: 'Needs attention', cls: 'grade-B', tag: 'yellow', note: 'Solid effort — focus on stabilizing your lowest-consistency slot.' }
      : { badge: 'Behind plan', cls: 'grade-C', tag: 'orange', note: 'Use smaller focused sessions and Saturday catch-up to rebuild momentum.' };

  const BLOCK_REPORT_LABELS = {
    std_topic1: 'GS Morning (5:00–7:00 AM)',
    std_class1: 'Maths Optional (7:30–10:20 AM)',
    std_class3: 'GS Afternoon (1:20–3:30 PM)'
  };

  // Most improved block vs last week
  let mostImproved = null;
  curStats.perBlock.forEach((entry, idx) => {
    const prev = prevStats.perBlock[idx];
    if (entry.pct !== null && prev && prev.pct !== null) {
      const gain = entry.pct - prev.pct;
      if (!mostImproved || gain > mostImproved.gain) {
        mostImproved = { blockId: entry.block.id, title: entry.block.title, gain, pct: entry.pct };
      }
    }
  });

  // 6-Week SVG gradient bars
  const chartBars = sixWeeks
    .map((w, idx) => {
      const barH = Math.max(8, Math.round((w.pct / 100) * 102));
      const x = 18 + idx * 78;
      const y = 122 - barH;
      const gradId = w.pct >= 75 ? 'url(#barGreenR)' : w.pct >= 50 ? 'url(#barIndigoR)' : 'url(#barRoseR)';
      return `
        <g>
          <rect x="${x}" y="${y}" width="46" height="${barH}" rx="10" fill="${gradId}" opacity="${idx === 5 ? '1' : '0.8'}"></rect>
          <text x="${x + 23}" y="${y - 6}" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--text-primary)" font-family="var(--font-mono)">${w.pct}%</text>
          <text x="${x + 23}" y="142" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--text-muted)" font-family="var(--font-mono)">${escapeHtml(w.label)}</text>
        </g>`;
    })
    .join('');

  el.innerHTML = `
    <!-- Weekly Progress Status Hero (Calm & Neutral — No Shaming Grades) -->
    <section class="study-hero-glass" style="margin-bottom:20px;">
      <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;position:relative;z-index:2;">
        <div class="report-grade-badge ${statusTier.cls}" style="font-size:28px;">${pct}%</div>
        <div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <span class="tag tag-purple">Weekly & Monthly Study Report</span>
            <span class="tag tag-${statusTier.tag}">${escapeHtml(statusTier.badge)}</span>
          </div>
          <h2 style="margin:6px 0 4px;font-size:23px;font-weight:800;">${escapeHtml(statusTier.badge)} · ${pct}% Block Consistency</h2>
          <p class="muted" style="margin:0;font-size:13.5px;">${escapeHtml(statusTier.note)}</p>
          ${
            mostImproved && mostImproved.gain > 0
              ? `<div style="margin-top:8px;"><span class="tag tag-green">Most Improved: ${escapeHtml(BLOCK_REPORT_LABELS[mostImproved.blockId] || mostImproved.title)} (+${mostImproved.gain}%)</span></div>`
              : ''
          }
        </div>
      </div>
    </section>

    <!-- Primary Study Hours & Weekly / Monthly Averages (4-Color Glass KPI Cards) -->
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label"><span>Total Study Hours</span>${uiIcon('clock', 16)}</div>
        <div class="kpi-value">${allTimeHrs}h</div>
        <div class="kpi-foot">${allTimeMins.toLocaleString()} min · ${allActiveDays} active day${allActiveDays === 1 ? '' : 's'}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>Weekly Average</span>${uiIcon('report', 16)}</div>
        <div class="kpi-value">${weekDailyAvgHrs}h<span style="font-size:13px;font-weight:600;color:var(--text-muted);">/day</span></div>
        <div class="kpi-foot">${weekFocusHrs}h total (${weekDailyAvgMins}m/day · ${weekElapsedDays}d)</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>Monthly Average</span>${uiIcon('syllabus', 16)}</div>
        <div class="kpi-value">${monthDailyAvgHrs}h<span style="font-size:13px;font-weight:600;color:var(--text-muted);">/day</span></div>
        <div class="kpi-foot">${monthHrs}h in ${escapeHtml(monthLabel.split(' ')[0])} (${monthDailyAvgMins}m/d · 30d: ${last30AvgHrs}h/d)</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>This Week Total</span>${uiIcon('focus', 16)}</div>
        <div class="kpi-value">${weekFocusHrs}h</div>
        <div class="kpi-foot">${weekFocusMins} min · Avg Rating: ${avgRating ? `${avgRating}/10` : '—'}</div>
      </div>
    </div>

    <!-- Daily Study Hours Chart + Per-Block Actual vs Planned -->
    <div class="dashboard-grid" style="margin-bottom:20px;">
      <section class="card">
        <div class="section-head">
          <h2 class="section-title">${uiIcon('clock', 16)} Daily Study Hours (This Week)</h2>
          <span class="tag tag-purple mono">${weekDailyAvgHrs}h/day avg</span>
        </div>
        <svg class="volume-chart" viewBox="0 0 470 150" preserveAspectRatio="xMinYMid meet">
          <defs>
            <linearGradient id="repHrsGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#6366f1"/>
              <stop offset="55%" stop-color="#a855f7"/>
              <stop offset="100%" stop-color="#06b6d4"/>
            </linearGradient>
          </defs>
          ${weekHoursBarsSvg}
        </svg>
      </section>

      <section class="card">
        <div class="section-head">
          <h2 class="section-title">${uiIcon('blocks', 16)} Study Time by Block</h2>
          <span class="tag tag-blue mono">Actual vs Planned</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${perBlockHours
            .map((row) => {
              const cls = row.effPct >= 80 ? 'green' : row.effPct >= 45 ? 'orange' : 'red';
              return `
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12.5px;margin-bottom:4px;">
                    <span style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(BLOCK_REPORT_LABELS[row.block.id] || row.block.title)}</span>
                    <span class="mono muted" style="font-size:11.5px;flex-shrink:0;">
                      <strong style="color:var(--text-primary);">${(row.loggedWeekMins / 60).toFixed(1)}h</strong> (${row.avgPerDayMin}/${row.plannedPerDay}m avg · ${row.effPct}%)
                    </span>
                  </div>
                  <div class="progress-track"><div class="progress-fill ${cls}" style="width:${row.effPct}%"></div></div>
                </div>`;
            })
            .join('')}
        </div>
      </section>
    </div>

    <div class="dashboard-grid" style="margin-bottom:20px;">
      <section class="card">
        <div class="section-head">
          <h2 class="section-title">${uiIcon('report', 16)} 6-Week Progression</h2>
          <span class="tag tag-${delta >= 0 ? 'green' : 'red'} mono">${delta >= 0 ? `+${delta}%` : `${delta}%`} WoW</span>
        </div>
        <svg class="volume-chart" viewBox="0 0 490 155" preserveAspectRatio="xMinYMid meet">
          <defs>
            <linearGradient id="barGreenR" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#10b981"/><stop offset="100%" stop-color="#06b6d4"/></linearGradient>
            <linearGradient id="barIndigoR" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6366f1"/><stop offset="100%" stop-color="#a855f7"/></linearGradient>
            <linearGradient id="barRoseR" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f43f5e"/><stop offset="100%" stop-color="#f97316"/></linearGradient>
          </defs>
          <line x1="12" y1="20" x2="478" y2="20" stroke="var(--border-hairline)" stroke-dasharray="3 3"/>
          <line x1="12" y1="70" x2="478" y2="70" stroke="var(--border-hairline)" stroke-dasharray="3 3"/>
          <line x1="12" y1="122" x2="478" y2="122" stroke="var(--border-strong)"/>
          ${chartBars}
        </svg>
      </section>

      <section class="card">
        <div class="section-head">
          <h2 class="section-title">${uiIcon('exams', 16)} Distractions & Revisions</h2>
          <span class="tag tag-green mono">${revisedThisWeek} topics revised</span>
        </div>
        ${
          topReasons.length
            ? `<div style="display:flex;flex-direction:column;gap:10px;">
                ${topReasons
                  .map(([reason, count]) => {
                    const totalMissedLogged = topReasons.reduce((s, r) => s + r[1], 0);
                    const p = Math.round((count / Math.max(1, totalMissedLogged)) * 100);
                    return `
                      <div>
                        <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:600;margin-bottom:4px;">
                          <span>${escapeHtml(reason)}</span>
                          <span class="mono">${count}x (${p}%)</span>
                        </div>
                        <div class="progress-track"><div class="progress-fill red" style="width:${p}%"></div></div>
                      </div>`;
                  })
                  .join('')}
              </div>`
            : `<div class="muted" style="font-size:13px;">Whenever you skip a block in <strong>Blocks</strong>, tap a 1-second reason pill (Phone / Tired / Overwhelmed / Busy) and your top distraction killer will appear here!</div>`
        }
      </section>
    </div>

    <section class="card">
      <div class="section-head">
        <h2 class="section-title">${uiIcon('split', 16)} Day-by-Day Consistency</h2>
      </div>
      <div style="display:flex;flex-direction:column;gap:9px;">
        ${curStats.perDay
          .map((d) => {
            const p = d.pct ?? 0;
            const cls = d.pct === null ? '' : p >= 80 ? 'green' : p >= 50 ? 'orange' : 'red';
            return `
              <div style="display:grid;grid-template-columns:44px 1fr 48px;align-items:center;gap:10px;">
                <span class="mono" style="font-size:12px;font-weight:${d.date === today ? '800' : '600'};color:${d.date === today ? 'var(--accent)' : 'var(--text-secondary)'};">${DAY_NAMES[d.dow]}</span>
                <div class="progress-track"><div class="progress-fill ${cls}" style="width:${p}%"></div></div>
                <span class="mono" style="font-size:12px;font-weight:700;text-align:right;">${d.pct !== null ? `${p}%` : '—'}</span>
              </div>`;
          })
          .join('')}
      </div>
    </section>
  `;
}

function wireDeleteStudyItems(root, store) {
  root.querySelectorAll('[data-del-item]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      store.remove('studyItems', btn.dataset.delItem);
      showToast('Removed');
    });
  });
}
