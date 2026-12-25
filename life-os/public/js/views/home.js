/**
 * Home Launcher — Two Clean Square Liquid Glass Cards ONLY:
 *   1. Study OS  (6 Daily Study Blocks, Tick Discipline & Lazy Zone Radar)
 *   2. Life OS   (SHARP 12-Week Workout Tracker ONLY — No Diet, No Clutter)
 */

import {
  escapeHtml,
  toISODate,
  addDays,
  getDayOfWeek,
  getGreeting,
  formatTime12h,
  timeToMinutes,
  computeWorkoutStreak
} from '../utils.js';

function miniRingDash(radius, pct) {
  const c = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, pct));
  return { c: c.toFixed(1), o: (c * (1 - clamped / 100)).toFixed(1) };
}

const SHARP_DAY_LABELS = {
  1: 'Chest & Triceps (Heavy) + Abs',
  2: 'Back & Biceps (Heavy) + Cardio',
  3: 'Legs & Shoulders (Heavy) + Abs',
  4: 'Chest & Triceps (Light) + Cardio',
  5: 'Back & Biceps (Light) + Abs',
  6: 'Legs & Shoulders (Light) + Cardio',
  0: 'Sunday — Rest & Recovery'
};

export function renderHomeView(container, ctx) {
  const { store, navigate } = ctx;
  const state = store.state;
  const today = toISODate();
  const dow = getDayOfWeek(today);
  const now = new Date();

  // Study OS live stats
  const studyBlocks = state.studyBlocks || [];
  const todayStudy = studyBlocks
    .filter((b) => !Array.isArray(b.days) || !b.days.length || b.days.map(Number).includes(dow))
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  const studyDone = todayStudy.filter((b) => b.completions && b.completions[today]).length;

  const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffToMon = dt.getDay() === 0 ? -6 : 1 - dt.getDay();
  const monDt = new Date(dt);
  monDt.setDate(dt.getDate() + diffToMon);
  const mondayIso = toISODate(monDt);
  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(mondayIso, i));
  const weekDatesUpToToday = weekDates.filter((d) => d <= today);

  let wkSched = 0;
  let wkDone = 0;
  let weakest = null;
  for (const b of studyBlocks) {
    let bs = 0;
    let bd = 0;
    for (const d of weekDatesUpToToday) {
      const days = Array.isArray(b.days) && b.days.length ? b.days.map(Number) : [0, 1, 2, 3, 4, 5, 6];
      if (!days.includes(getDayOfWeek(d))) continue;
      bs++;
      wkSched++;
      if (b.completions && b.completions[d]) {
        bd++;
        wkDone++;
      }
    }
    if (bs > 0) {
      const pct = Math.round((bd / bs) * 100);
      if (!weakest || pct < weakest.pct) weakest = { title: b.title, startTime: b.startTime, pct };
    }
  }
  const studyWeekPct = wkSched ? Math.round((wkDone / wkSched) * 100) : 0;
  const studyRing = miniRingDash(28, studyWeekPct);

  // Life OS (SHARP Workouts ONLY) live stats
  const workoutLogs = state.workouts.filter((w) => w.kind === 'log');
  const weekDateSet = new Set(weekDates);
  const weekLoggedDays = new Set(workoutLogs.filter((w) => weekDateSet.has(w.date)).map((w) => w.date));
  const weekWorkoutsCount = weekLoggedDays.size;
  const workoutWeekPct = Math.min(100, Math.round((weekWorkoutsCount / 6) * 100));
  const workoutRing = miniRingDash(28, workoutWeekPct);
  const streak = computeWorkoutStreak(workoutLogs);
  const todayDoneWorkout = weekLoggedDays.has(today);
  const todaySplitLabel = SHARP_DAY_LABELS[dow] || 'SHARP Workout';

  // Latest Weight & BMI (Mon-Sat weigh-ins)
  const heightCm = Number(state.profile.heightCm) || 175;
  const weightEntries = (state.healthMetrics || [])
    .filter((m) => Number(m.weightKg) > 0 && getDayOfWeek(m.date) !== 0)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const latestWt = weightEntries[0]?.weightKg || null;
  const latestBmi = latestWt ? Number((latestWt / ((heightCm / 100) ** 2)).toFixed(1)) : null;

  const formattedDate = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });

  container.innerHTML = `
    <div class="page-wrap">
      <div class="home-hero-center">
        <div class="home-brand-crest">
          <img src="./assets/logo-app.jpg" alt="App Logo" />
        </div>
        <h1 class="home-greeting">${escapeHtml(getGreeting())}, ${escapeHtml(state.profile.displayName || 'Friend')}</h1>
        <div class="home-date-row">
          <span>${escapeHtml(formattedDate)}</span>
          <span>·</span>
          <span id="home-live-clock" class="mono tabular">${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
      </div>

      <!-- TWO BIG SQUARE LIQUID GLASS CARDS: STUDY OS & LIFE OS -->
      <div class="os-square-grid">
        <!-- Square Card 1: STUDY OS -->
        <button class="os-square-card study-glass" id="launch-study-os">
          <img class="os-card-bg-img" src="./assets/bg-study-book.png" alt="" aria-hidden="true" />
          <div class="os-card-scrim" aria-hidden="true"></div>
          <div class="os-sq-top">
            <div class="os-sq-badge logo-badge">
              <img src="./assets/logo-study.jpg" alt="Study OS Logo" />
            </div>
            <span class="tag tag-${studyWeekPct >= 75 ? 'green' : studyWeekPct >= 50 ? 'purple' : 'red'} mono">
              ${studyWeekPct}% week
            </span>
          </div>

          <div class="os-sq-middle">
            <div>
              <h2 class="os-sq-title">Study OS</h2>
              <p class="os-sq-sub">
                6 daily study blocks, tick discipline, weekly progress & lazy-hour radar.
              </p>
              ${
                weakest && weakest.pct < 65
                  ? `<div style="margin-top:8px;">
                      <span class="tag tag-red">⚠️ Weak: ${escapeHtml(formatTime12h(weakest.startTime))}</span>
                    </div>`
                  : ''
              }
            </div>
            <svg width="72" height="72" viewBox="0 0 72 72" style="flex-shrink:0;">
              <defs>
                <linearGradient id="sqStudyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#6366f1"/>
                  <stop offset="100%" stop-color="#06b6d4"/>
                </linearGradient>
              </defs>
              <circle cx="36" cy="36" r="28" fill="none" stroke="rgba(99,102,241,0.18)" stroke-width="7"/>
              <circle cx="36" cy="36" r="28" fill="none" stroke="url(#sqStudyGrad)" stroke-width="7" stroke-linecap="round"
                stroke-dasharray="${studyRing.c}" stroke-dashoffset="${studyRing.o}" transform="rotate(-90 36 36)"/>
              <text x="36" y="40" text-anchor="middle" font-size="13" font-weight="800" fill="currentColor" font-family="var(--font-mono)">${studyWeekPct}%</text>
            </svg>
          </div>

          <div class="os-sq-footer">
            <div class="os-sq-stats">
              <div>
                <div class="os-stat-val">${studyDone}/${todayStudy.length}</div>
                <div class="os-stat-lbl">Today</div>
              </div>
              <div>
                <div class="os-stat-val">${studyBlocks.length}</div>
                <div class="os-stat-lbl">Blocks</div>
              </div>
              <div>
                <div class="os-stat-val">${wkDone}/${wkSched}</div>
                <div class="os-stat-lbl">This wk</div>
              </div>
            </div>
            <div class="os-sq-cta" style="color:var(--accent);">
              <span>Open Study OS</span>
              <span>→</span>
            </div>
          </div>
        </button>

        <!-- Square Card 2: LIFE OS (SHARP Workout Tracker ONLY) -->
        <button class="os-square-card life-glass" id="launch-life-os">
          <img class="os-card-bg-img" src="./assets/bg-life-leaf.png" alt="" aria-hidden="true" />
          <div class="os-card-scrim" aria-hidden="true"></div>
          <div class="os-sq-top">
            <div class="os-sq-badge logo-badge">
              <img src="./assets/logo-life.jpg" alt="Life OS Logo" />
            </div>
            <span class="tag tag-${todayDoneWorkout ? 'green' : 'orange'}">
              ${todayDoneWorkout ? '✓ Done Today' : dow === 0 ? 'Rest Day' : 'SHARP Split'}
            </span>
          </div>

          <div class="os-sq-middle">
            <div>
              <h2 class="os-sq-title">Life OS</h2>
              <p class="os-sq-sub">
                <strong>${escapeHtml(todaySplitLabel)}</strong>
              </p>
              <div style="margin-top:8px;">
                <span class="tag tag-blue">12-Week SHARP · 6 Days</span>
              </div>
            </div>
            <svg width="72" height="72" viewBox="0 0 72 72" style="flex-shrink:0;">
              <defs>
                <linearGradient id="sqLifeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#10b981"/>
                  <stop offset="100%" stop-color="#3b82f6"/>
                </linearGradient>
              </defs>
              <circle cx="36" cy="36" r="28" fill="none" stroke="rgba(16,185,129,0.18)" stroke-width="7"/>
              <circle cx="36" cy="36" r="28" fill="none" stroke="url(#sqLifeGrad)" stroke-width="7" stroke-linecap="round"
                stroke-dasharray="${workoutRing.c}" stroke-dashoffset="${workoutRing.o}" transform="rotate(-90 36 36)"/>
              <text x="36" y="40" text-anchor="middle" font-size="13" font-weight="800" fill="currentColor" font-family="var(--font-mono)">${weekWorkoutsCount}/6</text>
            </svg>
          </div>

          <div class="os-sq-footer">
            <div class="os-sq-stats">
              <div>
                <div class="os-stat-val">${weekWorkoutsCount}/6</div>
                <div class="os-stat-lbl">Workouts</div>
              </div>
              <div>
                <div class="os-stat-val">${latestWt ? `${latestWt}kg` : '—'}</div>
                <div class="os-stat-lbl">Weight</div>
              </div>
              <div>
                <div class="os-stat-val">${latestBmi ?? '—'}</div>
                <div class="os-stat-lbl">BMI</div>
              </div>
            </div>
            <div class="os-sq-cta" style="color:var(--success);">
              <span>Open Workouts & BMI</span>
              <span>→</span>
            </div>
          </div>
        </button>
      </div>
    </div>
  `;

  container.querySelector('#launch-study-os')?.addEventListener('click', () => {
    navigate('study');
  });

  container.querySelector('#launch-life-os')?.addEventListener('click', () => {
    navigate('workouts');
  });
}
