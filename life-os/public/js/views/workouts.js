/**
 * Life OS — SHARP 12-Week Workout Tracker (Workouts ONLY — No Diet)
 * Features:
 * - Complete Mon–Sat SHARP split (Heavy Mon–Wed, Light Thu–Sat, Sunday OFF)
 * - Grouped Liquid Glass Block Cards: Warm Up, Supersets 2/3/4, Abs / Cardio
 * - Inline set-by-set Weight × Reps + Tick logging with built-in Rest Timers
 * - Weekly 6-day progress ring, Workout Logs & Automatic PR leaderboard
 */

import {
  escapeHtml,
  toISODate,
  addDays,
  getDayOfWeek,
  DAY_NAMES,
  formatReadableDate,
  computeWorkoutVolume,
  computeWorkoutStreak,
  uid,
  showToast
} from '../utils.js';
import { uiIcon } from '../components/icons.js';

const SHARP_DAYS = [
  { dow: 1, short: 'MON', id: 'sharp_mon', title: 'Chest & Triceps', tag: 'Heavy + Abs',    accent: 'blue',   restSec: 150 },
  { dow: 2, short: 'TUE', id: 'sharp_tue', title: 'Back & Biceps',   tag: 'Heavy + Cardio', accent: 'purple', restSec: 150 },
  { dow: 3, short: 'WED', id: 'sharp_wed', title: 'Legs & Shoulders',tag: 'Heavy + Abs',    accent: 'orange', restSec: 150 },
  { dow: 4, short: 'THU', id: 'sharp_thu', title: 'Chest & Triceps', tag: 'Light + Cardio', accent: 'blue',   restSec: 90  },
  { dow: 5, short: 'FRI', id: 'sharp_fri', title: 'Back & Biceps',   tag: 'Light + Abs',    accent: 'purple', restSec: 90  },
  { dow: 6, short: 'SAT', id: 'sharp_sat', title: 'Legs & Shoulders',tag: 'Light + Cardio', accent: 'green',  restSec: 90  },
  { dow: 0, short: 'SUN', id: null,        title: 'Rest & Recovery', tag: 'OFF DAY',        accent: 'gray',   restSec: 0   }
];

const GROUP_STYLES = {
  'Warm Up':    { icon: '🔥', accent: 'yellow', tag: 'yellow' },
  'Superset 2': { icon: '⚡', accent: 'blue',   tag: 'blue'   },
  'Superset 3': { icon: '⚡', accent: 'purple', tag: 'purple' },
  'Superset 4': { icon: '⚡', accent: 'orange', tag: 'orange' },
  'Abs':        { icon: '🎯', accent: 'green',  tag: 'green'  },
  'Cardio':     { icon: '🏃', accent: 'green',  tag: 'green'  }
};

let activeTab = 'plan'; // 'plan' | 'bmi' | 'split' | 'history'
let selectedDow = getDayOfWeek();
let selectedWeightDate = getDayOfWeek(toISODate()) === 0 ? addDays(toISODate(), -1) : toISODate();
// Working in-memory session drafts keyed by day template id so ticks/weights stay smooth while editing
const dayDrafts = new Map();

function computeBmi(weightKg, heightCm) {
  const w = Number(weightKg);
  const h = Number(heightCm) / 100;
  if (!w || !h || h <= 0) return null;
  return Number((w / (h * h)).toFixed(1));
}

function getBmiMeta(bmi) {
  if (!bmi) return { label: 'Not recorded', tag: 'gray', pct: 0 };
  const pct = Math.max(4, Math.min(96, Math.round(((bmi - 14) / 22) * 100)));
  if (bmi < 18.5) return { label: 'Underweight', tag: 'blue', pct };
  if (bmi < 25)   return { label: 'Healthy Fit', tag: 'green', pct };
  if (bmi < 30)   return { label: 'Overweight', tag: 'orange', pct };
  return { label: 'Obese', tag: 'red', pct };
}

function getMondayOfWeek(referenceIso) {
  const [y, m, d] = referenceIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const diffToMon = dt.getDay() === 0 ? -6 : 1 - dt.getDay();
  dt.setDate(dt.getDate() + diffToMon);
  return toISODate(dt);
}

function getOrCreateDraft(tpl) {
  if (!tpl) return null;
  if (!dayDrafts.has(tpl.id)) {
    dayDrafts.set(tpl.id, {
      templateId: tpl.id,
      name: tpl.name,
      split: tpl.split,
      date: toISODate(),
      durationMin: tpl.durationMin || 75,
      notes: tpl.notes || '',
      exercises: (tpl.exercises || []).map((ex) => ({
        name: ex.name,
        muscle: ex.muscle || '',
        group: ex.group || 'Workout',
        targetReps: ex.targetReps || '',
        rest: ex.rest || '',
        sets: (ex.sets || []).map((s) => ({
          reps: Number(s.reps) || 0,
          weight: Number(s.weight) || 0,
          done: Boolean(s.done)
        }))
      }))
    });
  }
  return dayDrafts.get(tpl.id);
}

export function renderWorkoutsView(container, ctx) {
  const { store, startRestTimer } = ctx;
  const unit = store.state.profile.weightUnit || 'kg';
  const today = toISODate();
  const todayDow = getDayOfWeek(today);

  const templates = store.state.workouts.filter((w) => w.kind === 'template');
  const logs = store.state.workouts
    .filter((w) => w.kind === 'log')
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  // Compute current week Mon–Sun workout completions
  const monIso = getMondayOfWeek(today);
  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(monIso, i));
  const weekDateSet = new Set(weekDates);
  const completedDowThisWeek = new Set();
  for (const log of logs) {
    if (log.date && weekDateSet.has(log.date)) {
      completedDowThisWeek.add(getDayOfWeek(log.date));
    }
  }
  const doneCountWeek = Array.from(completedDowThisWeek).filter((d) => d !== 0).length;
  const weekPct = Math.min(100, Math.round((doneCountWeek / 6) * 100));
  const streak = computeWorkoutStreak(logs);
  const prs = computePersonalRecords(logs);

  const ringR = 39;
  const ringC = 2 * Math.PI * ringR;
  const ringOff = ringC * (1 - weekPct / 100);

  container.innerHTML = `
    <div class="page-wrap wide">
      <!-- Liquid Glass Hero Banner -->
      <section class="study-hero-glass life-hero">
        <div style="position:relative;z-index:2;">
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:6px;">
            <img class="hero-brand-logo" src="./assets/logo-life.jpg" alt="Life OS Logo" />
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                <span class="tag tag-green">Life OS · Workout & BMI</span>
                <span class="tag tag-pink">SHARP 12-Week Program</span>
                <span class="tag tag-blue">Mon–Sat Active · Sun OFF</span>
              </div>
              <h1 class="view-title gradient-title-life" style="font-size:34px;">SHARP Workout & BMI</h1>
            </div>
          </div>
          <p class="view-subtitle" style="max-width:520px;">
            Training one muscle twice a week (Heavy Mon–Wed · Light Thu–Sat · Sunday OFF) + daily Weight & BMI check-in (except Sunday).
          </p>
          <div style="display:flex;align-items:center;gap:10px;margin-top:14px;flex-wrap:wrap;">
            <div class="tabs">
              <button class="tab-btn ${activeTab === 'plan' ? 'active' : ''}" data-wtab="plan">${uiIcon('workout', 16)}<span>Daily Blocks</span></button>
              <button class="tab-btn ${activeTab === 'bmi' ? 'active' : ''}" data-wtab="bmi">${uiIcon('bmi', 16)}<span>Weight & BMI</span></button>
              <button class="tab-btn ${activeTab === 'split' ? 'active' : ''}" data-wtab="split">${uiIcon('split', 16)}<span>6-Day Split</span></button>
              <button class="tab-btn ${activeTab === 'history' ? 'active' : ''}" data-wtab="history">${uiIcon('trophy', 16)}<span>Logs & PRs (${logs.length})</span></button>
            </div>
          </div>
        </div>

        <!-- Weekly 6-Day Workout Ring -->
        <div class="study-hero-ring-wrap">
          <div class="study-ring-box">
            <svg width="96" height="96" viewBox="0 0 96 96">
              <defs>
                <linearGradient id="sharpRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#10b981"/>
                  <stop offset="55%" stop-color="#14b8a6"/>
                  <stop offset="100%" stop-color="#3b82f6"/>
                </linearGradient>
              </defs>
              <circle cx="48" cy="48" r="${ringR}" fill="none" stroke="rgba(16,185,129,0.18)" stroke-width="9"/>
              <circle cx="48" cy="48" r="${ringR}" fill="none" stroke="url(#sharpRingGrad)" stroke-width="9" stroke-linecap="round"
                stroke-dasharray="${ringC.toFixed(1)}" stroke-dashoffset="${ringOff.toFixed(1)}" transform="rotate(-90 48 48)"/>
            </svg>
            <div class="study-ring-center">
              <div class="study-ring-pct">${doneCountWeek}/6</div>
              <div class="study-ring-lbl">Week</div>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            <div>
              <div style="font-size:11.5px;color:var(--text-muted);font-weight:600;">STREAK</div>
              <div class="mono" style="font-size:20px;font-weight:800;">🔥 ${streak}d</div>
            </div>
            <div>
              <div style="font-size:11.5px;color:var(--text-muted);font-weight:600;">TRACKED PRs</div>
              <div class="mono" style="font-size:14px;font-weight:700;color:var(--text-secondary);">${prs.length} exercises</div>
            </div>
          </div>
        </div>
      </section>

      <div id="sharp-tab-body"></div>
    </div>
  `;

  container.querySelectorAll('[data-wtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.wtab;
      renderWorkoutsView(container, ctx);
    });
  });

  const body = container.querySelector('#sharp-tab-body');
  if (activeTab === 'plan') {
    renderDailySharpBlocks(body, templates, completedDowThisWeek, todayDow, unit, startRestTimer, ctx, () =>
      renderWorkoutsView(container, ctx)
    );
  } else if (activeTab === 'bmi') {
    renderWeightBmiTab(body, unit, ctx, () => renderWorkoutsView(container, ctx));
  } else if (activeTab === 'split') {
    renderSplitOverview(body, completedDowThisWeek, todayDow, () => renderWorkoutsView(container, ctx));
  } else {
    renderHistoryTab(body, logs, prs, unit, ctx, () => renderWorkoutsView(container, ctx));
  }
}

function renderDailySharpBlocks(el, templates, completedDowThisWeek, todayDow, unit, startRestTimer, ctx, rerender) {
  const dayMeta = SHARP_DAYS.find((d) => d.dow === selectedDow) || SHARP_DAYS[0];
  const tpl = dayMeta.id ? templates.find((t) => t.id === dayMeta.id) : null;

  const dayStripHtml = `
    <div class="day-strip" style="margin-bottom:18px;">
      ${SHARP_DAYS.map((d) => {
        const isDone = completedDowThisWeek.has(d.dow);
        const isToday = d.dow === todayDow;
        const isActive = d.dow === selectedDow;
        return `
          <button class="day-pill ${isActive ? 'active' : ''}" data-sharp-dow="${d.dow}">
            ${isToday ? '<span class="today-dot" title="Today"></span>' : ''}
            <span>${d.short}</span>
            ${isDone ? '<span style="font-size:11px;">✓</span>' : ''}
          </button>`;
      }).join('')}
    </div>
  `;

  const today = toISODate();
  const heightCm = Number(ctx.store.state.profile.heightCm) || 175;
  const weightEntries = (ctx.store.state.healthMetrics || [])
    .filter((m) => Number(m.weightKg) > 0 && getDayOfWeek(m.date) !== 0)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const todayWeighIn = weightEntries.find((m) => m.date === today);
  const latestWeighIn = todayWeighIn || weightEntries[0];
  const latestBmi = latestWeighIn ? computeBmi(latestWeighIn.weightKg, heightCm) : null;
  const latestBmiMeta = getBmiMeta(latestBmi);

  const quickBmiHtml =
    todayDow === 0
      ? `<div class="bmi-quick-card" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-size:20px;">⚖️</span>
            <div>
              <strong>Daily Weight & BMI — Sunday OFF</strong>
              <div class="muted" style="font-size:12px;">Weigh-ins run Mon–Sat only. ${latestWeighIn ? `Latest: ${latestWeighIn.weightKg} kg (BMI ${latestBmi})` : ''}</div>
            </div>
          </div>
          <button class="btn btn-secondary btn-sm" id="quick-open-bmi-tab">View BMI History →</button>
        </div>`
      : `<form id="quick-bmi-form" class="bmi-quick-card" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
            <span style="font-size:22px;">⚖️</span>
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong>Today's Weight & BMI</strong>
                <span class="tag tag-${latestBmiMeta.tag} mono">${latestBmi ? `BMI ${latestBmi} · ${latestBmiMeta.label}` : 'Log today (Mon–Sat)'}</span>
              </div>
              <div class="muted" style="font-size:12px;">Recorded daily Mon–Sat (Sunday OFF) · Height: ${heightCm} cm</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <input id="quick-wt-input" class="input mono" style="width:110px;" type="number" step="0.1" min="25" max="300" placeholder="kg" value="${todayWeighIn ? todayWeighIn.weightKg : ''}" required />
            <button type="submit" class="btn btn-primary btn-sm">${todayWeighIn ? 'Update Weight' : 'Save Weight'}</button>
            <button type="button" class="btn btn-secondary btn-sm" id="quick-open-bmi-tab">Full BMI →</button>
          </div>
        </form>`;

  if (!tpl) {
    el.innerHTML = `
      ${dayStripHtml}
      ${quickBmiHtml}
      <div class="card" style="text-align:center;padding:42px 24px;">
        <div style="font-size:44px;margin-bottom:10px;">🧘‍♂️</div>
        <h2 style="margin:0 0 8px;font-size:24px;">Sunday — OFF DAY (Rest & Recovery)</h2>
        <p class="muted" style="max-width:440px;margin:0 auto;">
          Let your muscles recover and grow! Hydrate, stretch, sleep well, and come back strong for Monday's Heavy Chest & Triceps + Abs.
        </p>
      </div>
    `;
    wireDayStrip(el, rerender);
    wireQuickBmi(el, ctx, today, rerender);
    return;
  }

  const draft = getOrCreateDraft(tpl);
  const doneSets = draft.exercises.reduce((acc, ex) => acc + ex.sets.filter((s) => s.done).length, 0);
  const totalSets = draft.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
  const liveVol = computeWorkoutVolume(draft);
  const progressPct = totalSets ? Math.round((doneSets / totalSets) * 100) : 0;

  // Build Progressive Overload lookup from most recent logged workouts
  const recentLogs = (ctx.store.state.workouts || [])
    .filter((w) => w.kind === 'log')
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const lastExerciseStats = new Map();
  for (const lg of recentLogs) {
    for (const lex of lg.exercises || []) {
      const key = String(lex.name || '').trim().toLowerCase();
      if (!key || lastExerciseStats.has(key)) continue;
      let bestW = 0;
      let bestR = 0;
      for (const s of lex.sets || []) {
        const sw = Number(s.weight) || 0;
        const sr = Number(s.reps) || 0;
        if (sw > bestW || (sw === bestW && sr > bestR)) {
          bestW = sw;
          bestR = sr;
        }
      }
      lastExerciseStats.set(key, { weight: bestW, reps: bestR, date: lg.date || '' });
    }
  }
  const bumpStep = unit === 'lbs' ? 5 : 2.5;

  // Group exercises by section (Warm Up, Superset 2, Superset 3, Superset 4, Abs / Cardio)
  const groupOrder = [];
  const groupsMap = new Map();
  draft.exercises.forEach((ex, exIdx) => {
    const g = ex.group || 'Workout';
    if (!groupsMap.has(g)) {
      groupsMap.set(g, []);
      groupOrder.push(g);
    }
    groupsMap.get(g).push({ ex, exIdx });
  });

  const isHeavy = selectedDow >= 1 && selectedDow <= 3;

  el.innerHTML = `
    ${dayStripHtml}
    ${quickBmiHtml}

    <!-- Selected Day Action & Progress Card -->
    <div class="card" style="margin-bottom:18px;display:flex;flex-direction:column;gap:12px;">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
            <span class="tag tag-${isHeavy ? 'red' : 'blue'}">${isHeavy ? 'STRENGTH · HEAVY DAY' : 'ENDURANCE · LIGHT DAY'}</span>
            <span class="tag tag-${dayMeta.accent}">${escapeHtml(dayMeta.tag)}</span>
          </div>
          <h2 style="margin:0;font-size:21px;font-weight:800;">${escapeHtml(draft.name)}</h2>
          <div class="muted" style="font-size:12.5px;margin-top:3px;">${escapeHtml(draft.notes)}</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="muted" style="font-size:12px;">Rest:</span>
          <button class="btn btn-secondary btn-sm mono" data-rest="45">45s</button>
          <button class="btn btn-secondary btn-sm mono" data-rest="90">90s</button>
          <button class="btn btn-secondary btn-sm mono" data-rest="120">2m</button>
          <button class="btn btn-secondary btn-sm mono" data-rest="180">3m</button>
          <button class="btn btn-primary btn-sm" id="complete-sharp-day-btn">✓ Complete & Save Workout</button>
        </div>
      </div>

      <div>
        <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:5px;">
          <span>Progress: <strong class="mono">${doneSets}/${totalSets} sets</strong> (${progressPct}%)</span>
          <span>Live Volume: <strong class="mono">${liveVol.toLocaleString()} ${escapeHtml(unit)}</strong></span>
        </div>
        <div class="progress-track"><div class="progress-fill green" style="width:${progressPct}%"></div></div>
      </div>
    </div>

    <!-- Grouped Liquid Glass Workout Blocks -->
    <div class="study-blocks-grid">
      ${groupOrder
        .map((groupName) => {
          const items = groupsMap.get(groupName);
          const style = GROUP_STYLES[groupName] || { icon: '🏋️', accent: 'blue', tag: 'blue' };
          const groupRestSec =
            groupName === 'Abs' ? 45 : groupName.startsWith('Superset') ? dayMeta.restSec : 0;
          const groupRestLabel = items[0]?.ex?.rest || '';
          const groupDone = items.every(({ ex }) => ex.sets.every((s) => s.done));

          return `
            <article class="study-block-card accent-${style.accent}" style="${groupName === 'Abs' || groupName === 'Cardio' ? 'grid-column:1 / -1;' : ''}">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="tag tag-${style.tag}">${style.icon} ${escapeHtml(groupName)}</span>
                  ${groupDone ? '<span class="tag tag-green">✓ Completed</span>' : ''}
                </div>
                ${
                  groupRestSec
                    ? `<button class="btn btn-secondary btn-sm mono" data-rest="${groupRestSec}" title="Start rest timer">⏱ Rest ${escapeHtml(groupRestLabel || `${groupRestSec}s`)}</button>`
                    : ''
                }
              </div>

              ${items
                .map(({ ex, exIdx }) => {
                  const isCardio = ex.group === 'Cardio';
                  if (isCardio) {
                    const done = Boolean(ex.sets[0]?.done);
                    return `
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 14px;border-radius:14px;background:rgba(16,185,129,0.08);border:1px solid var(--glass-border);">
                        <div>
                          <div style="font-weight:700;font-size:15.5px;">${escapeHtml(ex.name)}</div>
                          <div class="muted" style="font-size:12.5px;">Target Duration: <strong>${escapeHtml(ex.targetReps || '30 min')}</strong></div>
                        </div>
                        <button class="study-today-toggle ${done ? 'done' : ''}" style="width:auto;gap:10px;" data-set-done="${exIdx}:0">
                          <span>${done ? '✓ Cardio Completed!' : '○ Mark 30 Min Done'}</span>
                        </button>
                      </div>
                    `;
                  }

                  const lastStat = lastExerciseStats.get(String(ex.name || '').trim().toLowerCase()) || null;
                  const overloadHint = lastStat
                    ? lastStat.weight > 0
                      ? `Last (${lastStat.date.slice(5)}): ${lastStat.weight}${unit} × ${lastStat.reps} → Aim ${(lastStat.weight + bumpStep).toFixed(1).replace(/\.0$/, '')}${unit}`
                      : `Last (${lastStat.date.slice(5)}): ${lastStat.reps} reps → Aim ${lastStat.reps + 1} reps`
                    : '';

                  return `
                    <div style="padding-top:6px;border-top:1px solid var(--border-hairline);">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
                        <div>
                          <div style="font-weight:700;font-size:14.5px;">${escapeHtml(ex.name)}</div>
                          <div class="muted" style="font-size:11.5px;">
                            ${escapeHtml(ex.muscle)} · Target: <strong class="mono">${ex.sets.length} × ${escapeHtml(ex.targetReps || '8')}</strong>
                          </div>
                          ${overloadHint ? `<div class="overload-badge mono">📈 ${escapeHtml(overloadHint)}</div>` : ''}
                        </div>
                        <div style="display:flex;gap:5px;align-items:center;">
                          ${
                            ex.sets.some((s) => Number(s.weight) > 0)
                              ? `<button class="btn btn-secondary btn-sm mono" style="padding:3px 7px;font-size:11px;" data-bump-wt="${exIdx}" title="Progressive overload: add +${bumpStep} ${unit} to all sets">+${bumpStep}${escapeHtml(unit)}</button>`
                              : ''
                          }
                          <button class="btn btn-ghost btn-sm" style="padding:3px 8px;font-size:11.5px;" data-add-set="${exIdx}">+ Set</button>
                        </div>
                      </div>

                      <table class="sets-table" style="margin-top:4px;">
                        <thead>
                          <tr>
                            <th style="width:36px;">Set</th>
                            <th>Weight (${escapeHtml(unit)})</th>
                            <th>Reps</th>
                            <th style="width:48px;">Tick</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${ex.sets
                            .map(
                              (s, setIdx) => `
                              <tr class="set-row ${s.done ? 'done' : ''}">
                                <td class="mono muted">${setIdx + 1}</td>
                                <td><input class="set-input" type="number" step="0.5" min="0" value="${Number(s.weight || 0)}" data-set-w="${exIdx}:${setIdx}" /></td>
                                <td><input class="set-input" type="number" step="1" min="0" value="${Number(s.reps || 0)}" data-set-r="${exIdx}:${setIdx}" /></td>
                                <td>
                                  <button class="notion-check ${s.done ? 'checked' : ''}" data-set-done="${exIdx}:${setIdx}" aria-label="Tick set">
                                    ${s.done ? '✓' : ''}
                                  </button>
                                </td>
                              </tr>`
                            )
                            .join('')}
                        </tbody>
                      </table>
                    </div>
                  `;
                })
                .join('')}
            </article>
          `;
        })
        .join('')}
    </div>
  `;

  wireDayStrip(el, rerender);
  wireQuickBmi(el, ctx, today, rerender);

  el.querySelectorAll('[data-rest]').forEach((btn) => {
    btn.addEventListener('click', () => startRestTimer(Number(btn.dataset.rest)));
  });

  el.querySelectorAll('[data-set-w]').forEach((inp) => {
    inp.addEventListener('change', () => {
      const [ei, si] = inp.dataset.setW.split(':').map(Number);
      draft.exercises[ei].sets[si].weight = Number(inp.value) || 0;
      rerender();
    });
  });

  el.querySelectorAll('[data-set-r]').forEach((inp) => {
    inp.addEventListener('change', () => {
      const [ei, si] = inp.dataset.setR.split(':').map(Number);
      draft.exercises[ei].sets[si].reps = Number(inp.value) || 0;
      rerender();
    });
  });

  el.querySelectorAll('[data-set-done]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [ei, si] = btn.dataset.setDone.split(':').map(Number);
      const set = draft.exercises[ei].sets[si];
      set.done = !set.done;
      rerender();
    });
  });

  el.querySelectorAll('[data-add-set]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ex = draft.exercises[Number(btn.dataset.addSet)];
      const prev = ex.sets[ex.sets.length - 1] || { reps: 10, weight: 0 };
      ex.sets.push({ reps: prev.reps, weight: prev.weight, done: false });
      rerender();
    });
  });

  el.querySelectorAll('[data-bump-wt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ex = draft.exercises[Number(btn.dataset.bumpWt)];
      if (!ex) return;
      for (const s of ex.sets) {
        s.weight = Number(((Number(s.weight) || 0) + bumpStep).toFixed(1));
      }
      showToast(`Bumped ${ex.name} by +${bumpStep} ${unit} 💪`);
      rerender();
    });
  });

  el.querySelector('#complete-sharp-day-btn')?.addEventListener('click', () => {
    // Save logged workout to store (which syncs to Firebase if connected!)
    const logDoc = {
      id: uid('log'),
      name: draft.name,
      kind: 'log',
      split: draft.split,
      date: toISODate(),
      durationMin: Number(draft.durationMin) || 75,
      completed: true,
      notes: draft.notes || '',
      exercises: draft.exercises.map((ex) => ({
        name: ex.name,
        muscle: ex.muscle || '',
        sets: ex.sets.map((s) => ({ reps: Number(s.reps) || 0, weight: Number(s.weight) || 0, done: true }))
      }))
    };
    ctx.store.upsert('workouts', logDoc);
    // Persist user's updated weights back into the template for next week's progressive overload!
    ctx.store.upsert('workouts', {
      ...tpl,
      exercises: draft.exercises.map((ex) => ({
        ...ex,
        sets: ex.sets.map((s) => ({ reps: Number(s.reps) || 0, weight: Number(s.weight) || 0, done: false }))
      }))
    });
    dayDrafts.delete(tpl.id);
    showToast(`Saved ${dayMeta.title} workout! Weights remembered for next week 💪`);
    rerender();
  });
}

function wireQuickBmi(el, ctx, today, rerender) {
  el.querySelector('#quick-open-bmi-tab')?.addEventListener('click', () => {
    activeTab = 'bmi';
    rerender();
  });
  el.querySelector('#quick-bmi-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (getDayOfWeek(today) === 0) {
      showToast('Sunday is OFF for daily weigh-ins!');
      return;
    }
    const kg = Number(el.querySelector('#quick-wt-input')?.value);
    if (!kg || kg < 20 || kg > 350) {
      showToast('Enter a valid weight in kg');
      return;
    }
    const existing = (ctx.store.state.healthMetrics || []).find((m) => m.id === today) || {};
    ctx.store.upsert('healthMetrics', {
      ...existing,
      id: today,
      date: today,
      weightKg: Number(kg.toFixed(1)),
      source: 'manual'
    });
    const bmi = computeBmi(kg, ctx.store.state.profile.heightCm || 175);
    showToast(`Saved ${kg.toFixed(1)} kg · BMI ${bmi}!`);
  });
}

function renderWeightBmiTab(el, unit, ctx, rerender) {
  const { store } = ctx;
  const today = toISODate();
  const todayDow = getDayOfWeek(today);
  const heightCm = Number(store.state.profile.heightCm) || 175;

  // Keep only Mon–Sat entries (never Sunday)
  const entries = (store.state.healthMetrics || [])
    .filter((m) => Number(m.weightKg) > 0 && getDayOfWeek(m.date) !== 0)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const byDate = new Map(entries.map((e) => [e.date, e]));

  // Current week & last week Mon–Sat averages (6 days — Sunday excluded!)
  const monIso = getMondayOfWeek(today);
  const monSatDates = Array.from({ length: 6 }, (_, i) => addDays(monIso, i));
  const prevMonSatDates = Array.from({ length: 6 }, (_, i) => addDays(monIso, i - 7));
  const weekLogged = monSatDates.filter((d) => byDate.has(d));
  const prevWeekLogged = prevMonSatDates.filter((d) => byDate.has(d));
  const weekAvgKg = weekLogged.length
    ? Number((weekLogged.reduce((s, d) => s + Number(byDate.get(d).weightKg), 0) / weekLogged.length).toFixed(1))
    : null;
  const prevWeekAvgKg = prevWeekLogged.length
    ? Number((prevWeekLogged.reduce((s, d) => s + Number(byDate.get(d).weightKg), 0) / prevWeekLogged.length).toFixed(1))
    : null;
  const avgDeltaKg = weekAvgKg !== null && prevWeekAvgKg !== null ? Number((weekAvgKg - prevWeekAvgKg).toFixed(1)) : null;

  // Target Body Weight Goal (stored cleanly in validated `goals` collection!)
  const wtGoalDoc = (store.state.goals || []).find((g) => g.id === 'goal_target_weight') || null;
  const targetWeightKg = wtGoalDoc && Number(wtGoalDoc.targetValue) > 0 ? Number(wtGoalDoc.targetValue) : null;

  const latest = entries[0] || null;
  const distToGoal = latest && targetWeightKg ? Number((Number(latest.weightKg) - targetWeightKg).toFixed(1)) : null;
  const oldestThisWeek = weekLogged.length >= 2 ? byDate.get(weekLogged[0]) : null;
  const newestThisWeek = weekLogged.length >= 2 ? byDate.get(weekLogged[weekLogged.length - 1]) : null;
  const weekChange =
    oldestThisWeek && newestThisWeek
      ? Number((Number(newestThisWeek.weightKg) - Number(oldestThisWeek.weightKg)).toFixed(1))
      : null;

  const currentBmi = latest ? computeBmi(latest.weightKg, heightCm) : null;
  const bmiMeta = getBmiMeta(currentBmi);

  const selectedRec = byDate.get(selectedWeightDate);

  // Trend chart (last 12 weigh-ins, chronological) + Target Weight Goal Line!
  const trendList = entries.slice(0, 12).reverse();
  let trendSvg = `<div class="muted" style="font-size:13px;padding:14px 0;">Log at least 2 days (Mon–Sat) to see your Weight & BMI trend curve.</div>`;
  if (trendList.length >= 2) {
    const weights = trendList.map((e) => Number(e.weightKg));
    const scaleVals = targetWeightKg ? [...weights, targetWeightKg] : weights;
    const minW = Math.min(...scaleVals) - 0.8;
    const maxW = Math.max(...scaleVals) + 0.8;
    const span = Math.max(1, maxW - minW);
    const width = Math.max(360, trendList.length * 52 + 24);
    const pts = trendList
      .map((e, i) => {
        const x = 24 + i * 50;
        const y = Math.round(115 - ((Number(e.weightKg) - minW) / span) * 85);
        return { x, y, w: Number(e.weightKg), d: e.date.slice(5) };
      });
    const polyline = pts.map((p) => `${p.x},${p.y}`).join(' ');
    const goalY = targetWeightKg ? Math.round(115 - ((targetWeightKg - minW) / span) * 85) : null;
    trendSvg = `
      <svg class="volume-chart" viewBox="0 0 ${width} 145" preserveAspectRatio="xMinYMid meet">
        <defs>
          <linearGradient id="wtLineGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#10b981"/>
            <stop offset="50%" stop-color="#06b6d4"/>
            <stop offset="100%" stop-color="#8b5cf6"/>
          </linearGradient>
        </defs>
        ${
          goalY !== null
            ? `<line x1="12" y1="${goalY}" x2="${width - 12}" y2="${goalY}" stroke="#10b981" stroke-width="1.8" stroke-dasharray="5 4" opacity="0.85"/>
               <text x="${width - 14}" y="${Math.max(14, goalY - 5)}" text-anchor="end" font-size="10" font-weight="700" fill="#10b981" font-family="var(--font-mono)">🎯 Goal ${targetWeightKg} kg</text>`
            : ''
        }
        <polyline fill="none" stroke="url(#wtLineGrad)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" points="${polyline}" />
        ${pts
          .map(
            (p) => `
            <circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#ffffff" stroke="#10b981" stroke-width="2.5"/>
            <text x="${p.x}" y="${p.y - 9}" text-anchor="middle" font-size="10" font-weight="700" fill="var(--text-primary)" font-family="var(--font-mono)">${p.w}</text>
            <text x="${p.x}" y="138" text-anchor="middle" font-size="10" fill="var(--text-muted)" font-family="var(--font-mono)">${p.d}</text>`
          )
          .join('')}
      </svg>
    `;
  }

  el.innerHTML = `
    <!-- Top BMI Spectrum & Recorder Bento Grid -->
    <div class="dashboard-grid" style="margin-bottom:20px;">
      <!-- Record Daily Weight Form (Mon-Sat only) -->
      <section class="card">
        <div class="section-head">
          <h2 class="section-title">⚖️ Daily Weight & BMI Recorder</h2>
          <span class="tag tag-pink">Mon–Sat Only · Sun OFF</span>
        </div>
        <form id="bmi-record-form" class="form-grid">
          <div class="form-row-2">
            <div class="field">
              <label for="bmi-date">Date (Mon–Sat)</label>
              <input id="bmi-date" class="input mono" type="date" required value="${escapeHtml(selectedWeightDate)}" />
            </div>
            <div class="field">
              <label for="bmi-weight">Weight (kg)</label>
              <input id="bmi-weight" class="input mono" type="number" step="0.1" min="25" max="300" required placeholder="e.g. 72.4" value="${selectedRec ? selectedRec.weightKg : ''}" />
            </div>
          </div>
          <div class="form-row-2" style="align-items:end;">
            <div class="field">
              <label for="bmi-height">Your Height (cm)</label>
              <input id="bmi-height" class="input mono" type="number" step="0.5" min="100" max="250" required value="${heightCm}" />
            </div>
            <div class="field">
              <label for="bmi-target-wt">Target Weight Goal (kg)</label>
              <input id="bmi-target-wt" class="input mono" type="number" step="0.5" min="35" max="200" placeholder="e.g. 70" value="${targetWeightKg ?? ''}" />
            </div>
          </div>
          <button type="submit" class="btn btn-primary" style="height:38px;">✓ Save Weight, Goal &amp; Calculate BMI</button>
          <div class="field-hint">
            Tip: Weigh yourself every morning Monday to Saturday before breakfast. Sunday is automatically OFF!
          </div>
        </form>
      </section>

      <!-- Live BMI Gauge Card -->
      <section class="card" style="display:flex;flex-direction:column;justify-content:space-between;">
        <div class="section-head">
          <h2 class="section-title">🌈 Live BMI Score</h2>
          <span class="tag tag-${bmiMeta.tag}">${escapeHtml(bmiMeta.label)}</span>
        </div>
        <div style="display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:12px;">
          <div>
            <span class="gh-metric-big">${currentBmi ?? '—'}</span>
            <span class="gh-metric-unit">BMI</span>
          </div>
          <div style="text-align:right;">
            <div class="mono" style="font-size:18px;font-weight:800;">${latest ? `${latest.weightKg} kg` : '—'}</div>
            <div class="muted" style="font-size:11.5px;">
              Height: ${heightCm} cm · ${weekAvgKg ? `Wk avg: ${weekAvgKg} kg` : 'No avg yet'}
              ${avgDeltaKg !== null ? ` (${avgDeltaKg > 0 ? `+${avgDeltaKg}` : avgDeltaKg} vs last wk)` : ''}
            </div>
            ${
              targetWeightKg
                ? `<div class="mono" style="font-size:11.5px;margin-top:3px;color:var(--success);font-weight:700;">
                    🎯 Goal: ${targetWeightKg} kg${distToGoal !== null ? ` · ${distToGoal === 0 ? 'Goal reached!' : `${Math.abs(distToGoal)} kg ${distToGoal > 0 ? 'to lose' : 'to gain'}`}` : ''}
                  </div>`
                : ''
            }
          </div>
        </div>

        <div class="bmi-spectrum-wrap">
          <div class="bmi-spectrum-bar"></div>
          ${currentBmi ? `<div class="bmi-marker" style="left:${bmiMeta.pct}%;" title="BMI ${currentBmi}"></div>` : ''}
          <div class="bmi-scale-labels">
            <span>Under &lt;18.5</span>
            <span>Healthy 18.5–24.9</span>
            <span>Over 25–29.9</span>
            <span>30+</span>
          </div>
        </div>
      </section>
    </div>

    <!-- This Week Mon–Sat 6-Day Weigh-In Cards (Sunday Excluded!) -->
    <div class="section-head">
      <h2 class="section-title">📆 This Week's Weigh-Ins (Mon–Sat · Sunday OFF)</h2>
      <div style="display:flex;gap:8px;align-items:center;">
        <span class="tag tag-green mono">${weekLogged.length}/6 logged</span>
        ${
          weekChange !== null
            ? `<span class="tag tag-${weekChange <= 0 ? 'green' : 'orange'} mono">${weekChange > 0 ? `+${weekChange}` : weekChange} kg this wk</span>`
            : ''
        }
      </div>
    </div>

    <div class="bmi-week-grid">
      ${monSatDates
        .map((d) => {
          const rec = byDate.get(d);
          const bmi = rec ? computeBmi(rec.weightKg, heightCm) : null;
          const isToday = d === today;
          return `
            <button class="bmi-day-card ${rec ? 'logged' : ''} ${isToday ? 'today' : ''}" data-pick-wt-date="${d}">
              <div style="font-size:11px;font-weight:700;color:var(--text-muted);">${DAY_NAMES[getDayOfWeek(d)].toUpperCase()} · ${Number(d.slice(8))}</div>
              <div class="mono" style="font-size:17px;font-weight:800;margin:6px 0 2px;">${rec ? `${rec.weightKg} kg` : '—'}</div>
              <div class="mono muted" style="font-size:11px;">${bmi ? `BMI ${bmi}` : isToday ? 'Tap to log' : 'Pending'}</div>
            </button>`;
        })
        .join('')}
    </div>

    <!-- Trend Chart + History Table -->
    <div class="dashboard-grid">
      <section class="card">
        <div class="section-head">
          <h2 class="section-title">📈 Weight Trend (kg)</h2>
        </div>
        ${trendSvg}
      </section>

      <section class="card" style="padding:14px;">
        <div class="section-head">
          <h2 class="section-title">📋 Daily Weigh-In History</h2>
        </div>
        <div class="habit-table-wrap">
          <table class="habit-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Weight</th>
                <th>BMI</th>
                <th>Status</th>
                <th style="width:36px;"></th>
              </tr>
            </thead>
            <tbody>
              ${
                entries.length
                  ? entries
                      .slice(0, 14)
                      .map((e) => {
                        const bmi = computeBmi(e.weightKg, heightCm);
                        const meta = getBmiMeta(bmi);
                        return `
                          <tr>
                            <td class="mono" style="font-size:12px;">${escapeHtml(e.date)} (${DAY_NAMES[getDayOfWeek(e.date)]})</td>
                            <td class="mono" style="font-weight:700;">${e.weightKg} kg</td>
                            <td class="mono">${bmi ?? '—'}</td>
                            <td><span class="tag tag-${meta.tag}">${escapeHtml(meta.label)}</span></td>
                            <td><button class="icon-btn xs danger" data-del-wt="${escapeHtml(e.id)}" title="Delete">✕</button></td>
                          </tr>`;
                      })
                      .join('')
                  : `<tr><td colspan="5" class="muted" style="padding:18px;">No weigh-ins yet. Record your first weight above (Mon–Sat)!</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;

  el.querySelectorAll('[data-pick-wt-date]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedWeightDate = btn.dataset.pickWtDate;
      rerender();
      el.querySelector('#bmi-weight')?.focus();
    });
  });

  el.querySelector('#bmi-record-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const date = el.querySelector('#bmi-date').value;
    if (!date) return;
    if (getDayOfWeek(date) === 0) {
      showToast('Sunday is OFF for weigh-ins! Pick any day Monday–Saturday.', 3500);
      return;
    }
    const weightKg = Number(el.querySelector('#bmi-weight').value);
    const nextHeight = Number(el.querySelector('#bmi-height').value);
    const nextGoalKg = Number(el.querySelector('#bmi-target-wt')?.value);
    if (!weightKg || weightKg < 20 || weightKg > 350) {
      showToast('Enter a valid weight in kg');
      return;
    }
    if (nextHeight >= 100 && nextHeight <= 250 && nextHeight !== heightCm) {
      store.updateProfile({ heightCm: nextHeight });
    }
    if (nextGoalKg >= 35 && nextGoalKg <= 200) {
      store.upsert('goals', {
        id: 'goal_target_weight',
        title: 'Target Body Weight',
        category: 'Fitness',
        targetDate: '',
        currentValue: Number(weightKg.toFixed(1)),
        targetValue: Number(nextGoalKg.toFixed(1)),
        unit: 'kg',
        status: Math.abs(weightKg - nextGoalKg) <= 0.5 ? 'completed' : 'active',
        milestones: [],
        notes: 'Life OS BMI target weight goal'
      });
    }
    const existing = (store.state.healthMetrics || []).find((m) => m.id === date) || {};
    store.upsert('healthMetrics', {
      ...existing,
      id: date,
      date,
      weightKg: Number(weightKg.toFixed(1)),
      source: 'manual'
    });
    selectedWeightDate = date;
    const bmi = computeBmi(weightKg, nextHeight || heightCm);
    showToast(`Recorded ${weightKg.toFixed(1)} kg · BMI ${bmi} (${getBmiMeta(bmi).label})`);
  });

  el.querySelectorAll('[data-del-wt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.remove('healthMetrics', btn.dataset.delWt);
      showToast('Weigh-in deleted');
    });
  });
}

function wireDayStrip(el, rerender) {
  el.querySelectorAll('[data-sharp-dow]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedDow = Number(btn.dataset.sharpDow);
      rerender();
    });
  });
}

function renderSplitOverview(el, completedDowThisWeek, todayDow, rerender) {
  el.innerHTML = `
    <div class="study-blocks-grid">
      ${SHARP_DAYS.map((d) => {
        const isDone = completedDowThisWeek.has(d.dow);
        const isToday = d.dow === todayDow;
        return `
          <button class="study-block-card accent-${d.accent}" style="text-align:left;cursor:pointer;" data-open-split-dow="${d.dow}">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span class="tag tag-${d.accent} mono">${d.short}${isToday ? ' · TODAY' : ''}</span>
              <span class="tag tag-${isDone ? 'green' : d.dow === 0 ? 'gray' : 'orange'}">
                ${isDone ? '✓ Done This Week' : d.tag}
              </span>
            </div>
            <h3 style="margin:4px 0 0;font-size:19px;font-weight:800;">${escapeHtml(d.title)}</h3>
            <div class="muted" style="font-size:12.5px;">
              ${d.dow === 0 ? 'Full rest & muscle recovery' : d.dow <= 3 ? 'Strength Heavy · 5 sets × 6–8 reps · 2–3m rest' : 'Endurance Light · 3–4 sets × 12–15 reps · 1–2m rest'}
            </div>
          </button>
        `;
      }).join('')}
    </div>
  `;

  el.querySelectorAll('[data-open-split-dow]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedDow = Number(btn.dataset.openSplitDow);
      activeTab = 'plan';
      rerender();
    });
  });
}

function renderHistoryTab(el, logs, prs, unit, ctx, rerender) {
  const recent = logs.slice(0, 8).reverse();
  const maxVol = Math.max(100, ...recent.map((w) => computeWorkoutVolume(w)));

  const chartBars = recent
    .map((w, i) => {
      const vol = computeWorkoutVolume(w);
      const barH = Math.max(8, Math.round((vol / maxVol) * 105));
      const x = 16 + i * 74;
      const y = 122 - barH;
      const shortDate = (w.date || '').slice(5);
      return `
        <g>
          <rect x="${x}" y="${y}" width="44" height="${barH}" rx="8" fill="url(#volGrad)" opacity="0.9"></rect>
          <text x="${x + 22}" y="${y - 5}" text-anchor="middle" font-size="10" fill="var(--text-secondary)" font-family="var(--font-mono)">${vol}</text>
          <text x="${x + 22}" y="140" text-anchor="middle" font-size="10.5" fill="var(--text-muted)" font-family="var(--font-mono)">${escapeHtml(shortDate)}</text>
        </g>
      `;
    })
    .join('');

  el.innerHTML = `
    <div class="dashboard-grid" style="margin-bottom:20px;">
      <section class="card">
        <div class="section-head">
          <h2 class="section-title">📈 Session Volume (${escapeHtml(unit)})</h2>
        </div>
        ${
          recent.length
            ? `<svg class="volume-chart" viewBox="0 0 ${Math.max(320, recent.length * 74 + 24)} 150" preserveAspectRatio="xMinYMid meet">
                <defs>
                  <linearGradient id="volGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#10b981"/>
                    <stop offset="100%" stop-color="#3b82f6"/>
                  </linearGradient>
                </defs>
                ${chartBars}
              </svg>`
            : `<div class="muted" style="font-size:13px;">Complete your first SHARP workout to see volume progress here.</div>`
        }
      </section>

      <section class="card">
        <div class="section-head">
          <h2 class="section-title">🏆 Personal Records (PRs)</h2>
        </div>
        <div class="mini-list">
          ${
            prs.length
              ? prs
                  .slice(0, 8)
                  .map(
                    (pr) => `
                    <div class="mini-item">
                      <span class="mini-title">${escapeHtml(pr.exercise)}</span>
                      <span class="tag tag-yellow mono">${pr.maxWeight} ${escapeHtml(unit)} × ${pr.repsAtMax}</span>
                    </div>`
                  )
                  .join('')
              : `<div class="muted" style="font-size:13px;">PRs track automatically once you complete workouts.</div>`
          }
        </div>
      </section>
    </div>

    <section class="card">
      <div class="section-head">
        <h2 class="section-title">📋 Completed Workouts</h2>
      </div>
      ${
        logs.length
          ? `<div style="display:flex;flex-direction:column;gap:10px;">
              ${logs
                .map((w) => {
                  const vol = computeWorkoutVolume(w);
                  return `
                    <div style="border:1px solid var(--glass-border);border-radius:14px;padding:14px 16px;background:rgba(255,255,255,0.28);">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                        <div>
                          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                            <strong>${escapeHtml(w.name)}</strong>
                            <span class="tag tag-green">${escapeHtml(w.split || 'SHARP')}</span>
                          </div>
                          <div class="muted" style="font-size:12px;margin-top:3px;">
                            ${escapeHtml(formatReadableDate(w.date))} · <span class="mono">${vol.toLocaleString()} ${escapeHtml(unit)}</span> lifted
                          </div>
                        </div>
                        <button class="icon-btn xs danger" data-del-log="${escapeHtml(w.id)}" title="Delete log">✕</button>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>`
          : `<div class="muted" style="font-size:13px;">No workouts logged yet. Pick today's SHARP split and tick off your sets!</div>`
      }
    </section>
  `;

  el.querySelectorAll('[data-del-log]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.store.remove('workouts', btn.dataset.delLog);
      showToast('Workout log deleted');
      rerender();
    });
  });
}

function computePersonalRecords(logs) {
  const bestByEx = new Map();
  for (const w of logs) {
    for (const ex of w.exercises || []) {
      const key = (ex.name || '').trim();
      if (!key) continue;
      for (const s of ex.sets || []) {
        const wt = Number(s.weight) || 0;
        const reps = Number(s.reps) || 0;
        if (wt <= 0) continue;
        const prev = bestByEx.get(key);
        if (!prev || wt > prev.maxWeight || (wt === prev.maxWeight && reps > prev.repsAtMax)) {
          bestByEx.set(key, { exercise: key, maxWeight: wt, repsAtMax: reps, date: w.date });
        }
      }
    }
  }
  return Array.from(bestByEx.values()).sort((a, b) => b.maxWeight - a.maxWeight);
}
