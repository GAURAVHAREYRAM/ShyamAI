/**
 * Calendar, Goals & Weekly Review View
 */

import {
  escapeHtml,
  toISODate,
  addDays,
  MONTH_NAMES,
  DAY_NAMES,
  formatReadableDate,
  formatTime12h,
  showToast
} from '../utils.js';

const now = new Date();
let viewYear = now.getFullYear();
let viewMonth = now.getMonth();
let selectedDate = toISODate(now);

export function renderCalendarView(container, ctx) {
  const { store, openModal } = ctx;
  const today = toISODate();

  // Compute weekly overview (last 7 days)
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  const last7Set = new Set(last7);
  const weekWorkouts = store.state.workouts.filter((w) => w.kind === 'log' && last7Set.has(w.date)).length;
  const weekTasksDone = store.state.tasks.filter((t) => t.status === 'done').length;
  const totalHabitSlots = store.state.habits.length * 7;
  const completedHabitSlots = store.state.habits.reduce(
    (sum, h) => sum + last7.filter((d) => h.completions && h.completions[d]).length,
    0
  );
  const weekHabitPct = totalHabitSlots ? Math.round((completedHabitSlots / totalHabitSlots) * 100) : 0;

  // Build calendar cells (6 weeks / 42 days)
  const firstDay = new Date(viewYear, viewMonth, 1);
  const startDow = firstDay.getDay();
  const gridStart = new Date(viewYear, viewMonth, 1 - startDow);
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    const iso = toISODate(dt);
    cells.push({
      iso,
      day: dt.getDate(),
      inMonth: dt.getMonth() === viewMonth,
      isToday: iso === today
    });
  }

  // Selected day details
  const dayEvents = store.state.events.filter((e) => e.date === selectedDate);
  const dayWorkouts = store.state.workouts.filter((w) => w.kind === 'log' && w.date === selectedDate);
  const dayTasks = store.state.tasks.filter((t) => t.dueDate === selectedDate);

  container.innerHTML = `
    <div class="page-wrap wide">
      <div class="view-header">
        <div>
          <h1 class="view-title">📅 Calendar & Goals</h1>
          <p class="view-subtitle">Monthly schedule overview, weekly pulse, and milestone goal tracking</p>
        </div>
        <div class="view-actions">
          <button class="btn btn-secondary btn-sm" id="add-goal-btn">+ New Goal</button>
          <button class="btn btn-primary btn-sm" id="add-event-btn">+ Add Event</button>
        </div>
      </div>

      <!-- Weekly Review Strip -->
      <div class="callout" style="margin-bottom:20px;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <span class="callout-icon">📊</span>
          <div>
            <strong>Weekly Overview (Last 7 Days)</strong>
            <div class="muted" style="font-size:12.5px;">Your real-time consistency across fitness, habits, and tasks</div>
          </div>
        </div>
        <div style="display:flex;gap:16px;flex-wrap:wrap;">
          <span class="tag tag-orange">🏋️ ${weekWorkouts} workouts</span>
          <span class="tag tag-green">⚡ ${weekHabitPct}% habits</span>
          <span class="tag tag-blue">✅ ${weekTasksDone} tasks completed</span>
          <span class="tag tag-purple">🎯 ${store.state.goals.length} goals tracked</span>
        </div>
      </div>

      <!-- Month Calendar Header -->
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
        <h2 class="section-title" style="font-size:18px;">${MONTH_NAMES[viewMonth]} ${viewYear}</h2>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-secondary btn-sm" id="cal-prev">← Prev</button>
          <button class="btn btn-secondary btn-sm" id="cal-today">Today</button>
          <button class="btn btn-secondary btn-sm" id="cal-next">Next →</button>
        </div>
      </div>

      <div class="calendar-grid" style="margin-bottom:18px;">
        ${DAY_NAMES.map((d) => `<div class="cal-weekday">${d}</div>`).join('')}
        ${cells
          .map((c) => {
            const evs = store.state.events.filter((e) => e.date === c.iso);
            const wos = store.state.workouts.filter((w) => w.kind === 'log' && w.date === c.iso);
            const tsks = store.state.tasks.filter((t) => t.dueDate === c.iso && t.status !== 'done');
            return `
              <div class="cal-cell ${c.inMonth ? '' : 'other-month'} ${c.isToday ? 'today' : ''} ${c.iso === selectedDate ? 'selected' : ''}" data-cal-day="${c.iso}">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                  <span class="cal-day-num">${c.day}</span>
                  ${wos.length ? `<span title="Workout logged" style="font-size:11px;">🏋️</span>` : ''}
                </div>
                ${evs
                  .slice(0, 2)
                  .map((e) => `<div class="cal-chip tag-${escapeHtml(e.color || 'purple')}">${escapeHtml(e.title)}</div>`)
                  .join('')}
                ${tsks
                  .slice(0, 1)
                  .map((t) => `<div class="cal-chip tag-gray">• ${escapeHtml(t.title)}</div>`)
                  .join('')}
              </div>
            `;
          })
          .join('')}
      </div>

      <!-- Selected Day Inspector -->
      <section class="card" style="margin-bottom:24px;">
        <div class="section-head">
          <h3 class="section-title">📌 ${escapeHtml(formatReadableDate(selectedDate))}</h3>
          <button class="btn btn-secondary btn-sm" id="add-event-selected">+ Event on this day</button>
        </div>
        <div class="mini-list">
          ${dayEvents
            .map(
              (ev) => `
              <div class="mini-item">
                <span class="tag tag-${escapeHtml(ev.color || 'purple')}">Event</span>
                <span class="mini-time">${ev.startTime ? escapeHtml(formatTime12h(ev.startTime)) : 'All day'}</span>
                <span class="mini-title">${escapeHtml(ev.title)}</span>
                <button class="icon-btn xs danger" data-del-event="${escapeHtml(ev.id)}" title="Delete event">✕</button>
              </div>`
            )
            .join('')}
          ${dayWorkouts
            .map(
              (w) => `
              <div class="mini-item">
                <span class="tag tag-orange">🏋️ Workout</span>
                <span class="mini-title">${escapeHtml(w.name)} (${w.durationMin || 0} min)</span>
              </div>`
            )
            .join('')}
          ${dayTasks
            .map(
              (t) => `
              <div class="mini-item ${t.status === 'done' ? 'done' : ''}">
                <span class="tag tag-blue">Task Due</span>
                <span class="mini-title">${escapeHtml(t.title)}</span>
              </div>`
            )
            .join('')}
          ${
            !dayEvents.length && !dayWorkouts.length && !dayTasks.length
              ? `<div class="muted" style="font-size:13px;">Nothing scheduled on this day yet.</div>`
              : ''
          }
        </div>
      </section>

      <!-- Goals & OKRs -->
      <div class="section-head">
        <h2 class="section-title" style="font-size:18px;">🎯 Goals & Milestones</h2>
      </div>
      <div class="goals-grid">
        ${
          store.state.goals.length
            ? store.state.goals
                .map((g) => {
                  const pct = g.targetValue
                    ? Math.min(100, Math.round(((Number(g.currentValue) || 0) / Number(g.targetValue)) * 100))
                    : 0;
                  return `
                    <div class="card" style="display:flex;flex-direction:column;gap:10px;">
                      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                        <div>
                          <span class="tag tag-blue">${escapeHtml(g.category || 'Goal')}</span>
                          <h3 style="margin:7px 0 2px;font-size:15px;">${escapeHtml(g.title)}</h3>
                          ${g.targetDate ? `<div class="muted" style="font-size:12px;">Target: ${escapeHtml(formatReadableDate(g.targetDate))}</div>` : ''}
                        </div>
                        <button class="icon-btn xs danger" data-del-goal="${escapeHtml(g.id)}" title="Delete goal">✕</button>
                      </div>

                      <div>
                        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;margin-bottom:5px;">
                          <span class="mono"><strong>${g.currentValue || 0}</strong> / ${g.targetValue || 0} ${escapeHtml(g.unit || '')}</span>
                          <span class="mono muted">${pct}%</span>
                        </div>
                        <div class="progress-track"><div class="progress-fill green" style="width:${pct}%"></div></div>
                      </div>

                      <div style="display:flex;gap:6px;margin-top:4px;">
                        <button class="btn btn-secondary btn-sm" data-step-goal="${escapeHtml(g.id)}:-1">-1</button>
                        <button class="btn btn-secondary btn-sm" data-step-goal="${escapeHtml(g.id)}:1">+1 Progress</button>
                        <button class="btn btn-ghost btn-sm" style="margin-left:auto;" data-edit-goal="${escapeHtml(g.id)}">Edit</button>
                      </div>
                    </div>
                  `;
                })
                .join('')
            : `<div class="callout"><span class="callout-icon">🎯</span><div>No goals yet. Click <strong>+ New Goal</strong> to set measurable targets.</div></div>`
        }
      </div>
    </div>
  `;

  // Wire calendar nav
  container.querySelector('#cal-prev')?.addEventListener('click', () => {
    viewMonth -= 1;
    if (viewMonth < 0) { viewMonth = 11; viewYear -= 1; }
    renderCalendarView(container, ctx);
  });
  container.querySelector('#cal-next')?.addEventListener('click', () => {
    viewMonth += 1;
    if (viewMonth > 11) { viewMonth = 0; viewYear += 1; }
    renderCalendarView(container, ctx);
  });
  container.querySelector('#cal-today')?.addEventListener('click', () => {
    const t = new Date();
    viewYear = t.getFullYear();
    viewMonth = t.getMonth();
    selectedDate = toISODate(t);
    renderCalendarView(container, ctx);
  });

  container.querySelectorAll('[data-cal-day]').forEach((cell) => {
    cell.addEventListener('click', () => {
      selectedDate = cell.dataset.calDay;
      renderCalendarView(container, ctx);
    });
  });

  container.querySelector('#add-event-btn')?.addEventListener('click', () => {
    openModal('event', { date: selectedDate });
  });
  container.querySelector('#add-event-selected')?.addEventListener('click', () => {
    openModal('event', { date: selectedDate });
  });
  container.querySelector('#add-goal-btn')?.addEventListener('click', () => {
    openModal('goal', {});
  });

  container.querySelectorAll('[data-del-event]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.remove('events', btn.dataset.delEvent);
      showToast('Event deleted');
    });
  });

  container.querySelectorAll('[data-del-goal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.remove('goals', btn.dataset.delGoal);
      showToast('Goal deleted');
    });
  });

  container.querySelectorAll('[data-edit-goal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const g = store.state.goals.find((x) => x.id === btn.dataset.editGoal);
      if (g) openModal('goal', g);
    });
  });

  container.querySelectorAll('[data-step-goal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [id, deltaStr] = btn.dataset.stepGoal.split(':');
      const g = store.state.goals.find((x) => x.id === id);
      if (!g) return;
      const nextVal = Math.max(0, (Number(g.currentValue) || 0) + Number(deltaStr));
      const status = g.targetValue && nextVal >= Number(g.targetValue) ? 'completed' : 'active';
      store.upsert('goals', { ...g, currentValue: nextVal, status });
    });
  });
}
