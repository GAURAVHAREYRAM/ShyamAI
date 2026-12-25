/**
 * Daily Timetable & Time-Blocking Schedule View
 */

import {
  escapeHtml,
  toISODate,
  getDayOfWeek,
  DAY_NAMES,
  DAY_NAMES_FULL,
  timeToMinutes,
  formatTime12h,
  uid,
  showToast
} from '../utils.js';

const START_HOUR = 5;  // 05:00
const END_HOUR = 24;   // 24:00 (19 hours total)
const PX_PER_MIN = 1;  // 60px per hour

let selectedDow = getDayOfWeek();
let viewMode = 'timeline'; // 'timeline' | 'agenda'

export function renderTimetableView(container, ctx) {
  const { store, openModal } = ctx;
  const today = toISODate();
  const todayDow = getDayOfWeek(today);

  const blocks = store.state.schedule
    .filter((b) => {
      if (b.recurring) return Number(b.dayOfWeek) === selectedDow;
      return selectedDow === todayDow && b.date === today;
    })
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  const isDone = (b) =>
    b.recurring ? Boolean(b.completedDates && b.completedDates[today]) : Boolean(b.completed);

  const totalMins = blocks.reduce((acc, b) => {
    const diff = Math.max(0, timeToMinutes(b.endTime) - timeToMinutes(b.startTime));
    return acc + diff;
  }, 0);
  const totalHours = (totalMins / 60).toFixed(1);

  // Order pills Monday -> Sunday
  const dayOrder = [1, 2, 3, 4, 5, 6, 0];

  container.innerHTML = `
    <div class="page-wrap wide">
      <div class="view-header">
        <div>
          <h1 class="view-title">🕒 Daily Timetable</h1>
          <p class="view-subtitle">${DAY_NAMES_FULL[selectedDow]} · ${blocks.length} time blocks · ${totalHours} hrs planned</p>
        </div>
        <div class="view-actions">
          <div class="tabs">
            <button class="tab-btn ${viewMode === 'timeline' ? 'active' : ''}" data-mode="timeline">Timeline</button>
            <button class="tab-btn ${viewMode === 'agenda' ? 'active' : ''}" data-mode="agenda">Agenda</button>
          </div>
          <button class="btn btn-secondary btn-sm" id="copy-day-btn" title="Copy this day's blocks to all weekdays">Copy to Weekdays</button>
          <button class="btn btn-primary btn-sm" id="add-block-btn">+ Add Block</button>
        </div>
      </div>

      <!-- Mon - Sun Strip -->
      <div class="day-strip" role="tablist" aria-label="Days of week">
        ${dayOrder
          .map(
            (d) => `
            <button class="day-pill ${d === selectedDow ? 'active' : ''}" data-dow="${d}" role="tab" aria-selected="${d === selectedDow}">
              ${d === todayDow ? '<span class="today-dot" title="Today"></span>' : ''}
              <span>${DAY_NAMES[d]}</span>
            </button>`
          )
          .join('')}
      </div>

      ${viewMode === 'timeline' ? renderTimelineHtml(blocks, isDone, selectedDow === todayDow) : renderAgendaHtml(blocks, isDone)}
    </div>
  `;

  // Wire day tabs
  container.querySelectorAll('[data-dow]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedDow = Number(btn.dataset.dow);
      renderTimetableView(container, ctx);
    });
  });

  // Wire view mode toggle
  container.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      viewMode = btn.dataset.mode;
      renderTimetableView(container, ctx);
    });
  });

  // Add block
  container.querySelector('#add-block-btn')?.addEventListener('click', () => {
    openModal('scheduleBlock', { dayOfWeek: selectedDow });
  });

  // Copy to weekdays (Mon-Fri)
  container.querySelector('#copy-day-btn')?.addEventListener('click', () => {
    if (!blocks.length) {
      showToast('Add at least one block first');
      return;
    }
    const weekdays = [1, 2, 3, 4, 5].filter((d) => d !== selectedDow);
    let added = 0;
    for (const targetDow of weekdays) {
      for (const b of blocks) {
        const exists = store.state.schedule.some(
          (x) => x.recurring && Number(x.dayOfWeek) === targetDow && x.startTime === b.startTime && x.title === b.title
        );
        if (!exists) {
          store.upsert('schedule', {
            ...b,
            id: uid('sch'),
            dayOfWeek: targetDow,
            recurring: true,
            completedDates: {}
          });
          added++;
        }
      }
    }
    showToast(added ? `Copied ${added} blocks across Mon–Fri` : 'Weekdays already have these blocks');
  });

  // Click empty hour slot to create block at that hour
  container.querySelectorAll('[data-slot-hour]').forEach((slot) => {
    slot.addEventListener('click', () => {
      const h = Number(slot.dataset.slotHour);
      const startTime = `${String(h).padStart(2, '0')}:00`;
      const endTime = `${String(Math.min(23, h + 1)).padStart(2, '0')}:00`;
      openModal('scheduleBlock', { dayOfWeek: selectedDow, startTime, endTime });
    });
  });

  // Click block to edit
  container.querySelectorAll('[data-edit-block]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-toggle-block]')) return;
      const item = store.state.schedule.find((s) => s.id === el.dataset.editBlock);
      if (item) openModal('scheduleBlock', item);
    });
  });

  // Toggle completion
  container.querySelectorAll('[data-toggle-block]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const item = store.state.schedule.find((s) => s.id === btn.dataset.toggleBlock);
      if (!item) return;
      if (item.recurring) {
        const completedDates = { ...(item.completedDates || {}) };
        if (completedDates[today]) delete completedDates[today];
        else completedDates[today] = true;
        store.upsert('schedule', { ...item, completedDates });
      } else {
        store.upsert('schedule', { ...item, completed: !item.completed });
      }
    });
  });
}

function renderTimelineHtml(blocks, isDone, isToday) {
  const rows = [];
  for (let h = START_HOUR; h < END_HOUR; h++) {
    const top = (h - START_HOUR) * 60;
    const label = h === 12 ? '12 PM' : h > 12 ? `${h - 12} PM` : `${h} AM`;
    rows.push(`
      <div class="timeline-hour-row" style="top:${top}px">
        <div class="timeline-hour-label">${label}</div>
        <div class="timeline-slot-canvas" data-slot-hour="${h}" title="Click to add block at ${label}"></div>
      </div>
    `);
  }

  const blockEls = blocks
    .map((b) => {
      const startM = Math.max(START_HOUR * 60, timeToMinutes(b.startTime));
      const endM = Math.min(END_HOUR * 60, Math.max(startM + 25, timeToMinutes(b.endTime)));
      const top = (startM - START_HOUR * 60) * PX_PER_MIN + 2;
      const height = Math.max(28, (endM - startM) * PX_PER_MIN - 4);
      const done = isDone(b);
      return `
        <div class="time-block c-${escapeHtml(b.color || 'blue')} ${done ? 'done' : ''}"
             style="top:${top}px;height:${height}px;"
             data-edit-block="${escapeHtml(b.id)}">
          <div style="min-width:0;flex:1;">
            <div class="time-block-title">${escapeHtml(b.title)}</div>
            <div class="time-block-meta">${escapeHtml(formatTime12h(b.startTime))} – ${escapeHtml(formatTime12h(b.endTime))} · ${escapeHtml(b.category || 'Block')}</div>
            ${height >= 64 && b.notes ? `<div style="font-size:11.5px;opacity:0.78;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(b.notes)}</div>` : ''}
          </div>
          <button class="notion-check ${done ? 'checked' : ''}" data-toggle-block="${escapeHtml(b.id)}" aria-label="Mark completed" style="background:${done ? 'var(--accent)' : 'rgba(255,255,255,0.55)'}">
            ${done ? '✓' : ''}
          </button>
        </div>
      `;
    })
    .join('');

  // Current time indicator line
  let nowLine = '';
  if (isToday) {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    if (mins >= START_HOUR * 60 && mins <= END_HOUR * 60) {
      const top = (mins - START_HOUR * 60) * PX_PER_MIN;
      nowLine = `<div class="now-indicator" style="top:${top}px"></div>`;
    }
  }

  return `
    <div class="timeline-shell">
      <div class="timeline-grid">
        ${rows.join('')}
        ${nowLine}
        <div class="timeline-blocks-layer">${blockEls}</div>
      </div>
    </div>
    <p class="field-hint" style="margin-top:8px;">Tip: Click any empty hour row to schedule a new time block, or click an existing block to edit or delete it.</p>
  `;
}

function renderAgendaHtml(blocks, isDone) {
  if (!blocks.length) {
    return `<div class="callout"><span class="callout-icon">🕒</span><div>No blocks scheduled for ${DAY_NAMES_FULL[selectedDow]} yet. Click <strong>+ Add Block</strong> to build your daily routine.</div></div>`;
  }
  return `
    <div class="mini-list">
      ${blocks
        .map((b) => {
          const done = isDone(b);
          return `
            <div class="mini-item ${done ? 'done' : ''}" style="padding:13px 14px;cursor:pointer;" data-edit-block="${escapeHtml(b.id)}">
              <button class="notion-check ${done ? 'checked' : ''}" data-toggle-block="${escapeHtml(b.id)}" aria-label="Toggle block">${done ? '✓' : ''}</button>
              <div style="width:142px;flex-shrink:0;" class="mono tabular muted">
                ${escapeHtml(formatTime12h(b.startTime))} – ${escapeHtml(formatTime12h(b.endTime))}
              </div>
              <div style="flex:1;min-width:0;">
                <div class="mini-title" style="white-space:normal;">${escapeHtml(b.title)}</div>
                ${b.notes ? `<div class="muted" style="font-size:12.5px;margin-top:2px;">${escapeHtml(b.notes)}</div>` : ''}
              </div>
              <span class="tag tag-${escapeHtml(b.color || 'blue')}">${escapeHtml(b.category || 'Block')}</span>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}
