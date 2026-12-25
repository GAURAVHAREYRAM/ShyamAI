/**
 * Tasks (Kanban Board + List View) & Daily Habit Tracker Matrix
 */

import {
  escapeHtml,
  toISODate,
  addDays,
  formatReadableDate,
  computeHabitStreak,
  DAY_NAMES,
  showToast
} from '../utils.js';

let sectionTab = 'tasks'; // 'tasks' | 'habits'
let taskLayout = 'board'; // 'board' | 'list'
let priorityFilter = 'all';
let habitDays = 7;

export function renderTasksView(container, ctx) {
  const { store, openModal } = ctx;
  const today = toISODate();

  container.innerHTML = `
    <div class="page-wrap wide">
      <div class="view-header">
        <div>
          <h1 class="view-title">✅ Tasks & Habits</h1>
          <p class="view-subtitle">Organize priorities in Kanban or List view and keep your daily habit streaks alive</p>
        </div>
        <div class="view-actions">
          <div class="tabs">
            <button class="tab-btn ${sectionTab === 'tasks' ? 'active' : ''}" data-stab="tasks">Tasks (${store.state.tasks.filter((t) => t.status !== 'done').length})</button>
            <button class="tab-btn ${sectionTab === 'habits' ? 'active' : ''}" data-stab="habits">Habits (${store.state.habits.length})</button>
          </div>
          ${
            sectionTab === 'tasks'
              ? `<button class="btn btn-primary btn-sm" id="new-task-btn">+ New Task</button>`
              : `<button class="btn btn-primary btn-sm" id="new-habit-btn">+ New Habit</button>`
          }
        </div>
      </div>

      <div id="tasks-habits-body"></div>
    </div>
  `;

  container.querySelectorAll('[data-stab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sectionTab = btn.dataset.stab;
      renderTasksView(container, ctx);
    });
  });

  container.querySelector('#new-task-btn')?.addEventListener('click', () => {
    openModal('task', { status: 'todo', priority: 'medium', dueDate: today });
  });

  container.querySelector('#new-habit-btn')?.addEventListener('click', () => {
    openModal('habit', {});
  });

  const body = container.querySelector('#tasks-habits-body');
  if (sectionTab === 'tasks') {
    renderTasksSection(body, ctx, () => renderTasksView(container, ctx));
  } else {
    renderHabitsSection(body, ctx, () => renderTasksView(container, ctx));
  }
}

function renderTasksSection(el, ctx, rerender) {
  const { store, openModal } = ctx;
  const today = toISODate();
  const tasks = store.state.tasks.filter((t) =>
    priorityFilter === 'all' ? true : t.priority === priorityFilter
  );

  el.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:16px;">
      <form id="inline-task-form" style="display:flex;gap:8px;flex:1;min-width:240px;max-width:480px;">
        <input id="inline-task-input" class="input" type="text" placeholder="Quick add task..." />
        <button class="btn btn-secondary" type="submit">Add</button>
      </form>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <select id="priority-filter" class="select" style="width:auto;padding:5px 10px;font-size:12.5px;">
          <option value="all" ${priorityFilter === 'all' ? 'selected' : ''}>All Priorities</option>
          <option value="high" ${priorityFilter === 'high' ? 'selected' : ''}>High Priority</option>
          <option value="medium" ${priorityFilter === 'medium' ? 'selected' : ''}>Medium Priority</option>
          <option value="low" ${priorityFilter === 'low' ? 'selected' : ''}>Low Priority</option>
        </select>
        <div class="tabs">
          <button class="tab-btn ${taskLayout === 'board' ? 'active' : ''}" data-tlayout="board">Board</button>
          <button class="tab-btn ${taskLayout === 'list' ? 'active' : ''}" data-tlayout="list">List</button>
        </div>
      </div>
    </div>
    <div id="tasks-view-content"></div>
  `;

  el.querySelector('#priority-filter')?.addEventListener('change', (e) => {
    priorityFilter = e.target.value;
    rerender();
  });

  el.querySelectorAll('[data-tlayout]').forEach((btn) => {
    btn.addEventListener('click', () => {
      taskLayout = btn.dataset.tlayout;
      rerender();
    });
  });

  el.querySelector('#inline-task-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = el.querySelector('#inline-task-input');
    const title = inp.value.trim();
    if (!title) return;
    store.upsert('tasks', {
      title,
      status: 'todo',
      priority: priorityFilter === 'all' ? 'medium' : priorityFilter,
      dueDate: today,
      tag: 'General',
      notes: '',
      completed: false
    });
    inp.value = '';
    showToast('Task added');
  });

  const content = el.querySelector('#tasks-view-content');
  if (taskLayout === 'board') {
    const cols = [
      { key: 'todo', label: 'To Do', color: 'gray' },
      { key: 'in_progress', label: 'In Progress', color: 'blue' },
      { key: 'done', label: 'Done', color: 'green' }
    ];
    content.innerHTML = `
      <div class="kanban-board">
        ${cols
          .map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.key);
            return `
              <div class="kanban-col">
                <div class="kanban-col-head">
                  <span class="tag tag-${col.color}">${col.label}</span>
                  <span class="muted mono" style="font-size:12px;">${colTasks.length}</span>
                </div>
                ${
                  colTasks.length
                    ? colTasks.map((t) => renderKanbanCard(t)).join('')
                    : `<div class="muted" style="font-size:12.5px;padding:8px 4px;">No tasks here</div>`
                }
                <button class="btn btn-ghost btn-sm" style="width:100%;justify-content:flex-start;margin-top:4px;" data-add-col="${col.key}">+ Add task</button>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  } else {
    content.innerHTML = `
      <div class="card" style="padding:10px;">
        <div class="mini-list">
          ${
            tasks.length
              ? tasks
                  .map(
                    (t) => `
                    <div class="mini-item ${t.status === 'done' ? 'done' : ''}" style="cursor:pointer;" data-edit-task="${escapeHtml(t.id)}">
                      <button class="notion-check ${t.status === 'done' ? 'checked' : ''}" data-toggle-task="${escapeHtml(t.id)}" aria-label="Toggle task">
                        ${t.status === 'done' ? '✓' : ''}
                      </button>
                      <span class="mini-title">${escapeHtml(t.title)}</span>
                      ${t.tag ? `<span class="tag">${escapeHtml(t.tag)}</span>` : ''}
                      <span class="tag tag-${t.priority === 'high' ? 'red' : t.priority === 'medium' ? 'yellow' : 'gray'}">${escapeHtml(t.priority)}</span>
                      ${t.dueDate ? `<span class="mini-time">${escapeHtml(formatReadableDate(t.dueDate))}</span>` : ''}
                      <button class="icon-btn xs danger" data-del-task="${escapeHtml(t.id)}" title="Delete task">✕</button>
                    </div>`
                  )
                  .join('')
              : `<div class="muted" style="padding:16px;text-align:center;">No tasks match this filter.</div>`
          }
        </div>
      </div>
    `;
  }

  content.querySelectorAll('[data-add-col]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openModal('task', { status: btn.dataset.addCol, priority: 'medium', dueDate: today });
    });
  });

  content.querySelectorAll('[data-edit-task]').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      const task = store.state.tasks.find((t) => t.id === card.dataset.editTask);
      if (task) openModal('task', task);
    });
  });

  content.querySelectorAll('[data-toggle-task]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const task = store.state.tasks.find((t) => t.id === btn.dataset.toggleTask);
      if (!task) return;
      const nextDone = task.status !== 'done';
      store.upsert('tasks', { ...task, status: nextDone ? 'done' : 'todo', completed: nextDone });
    });
  });

  content.querySelectorAll('[data-move-task]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const [id, nextStatus] = btn.dataset.moveTask.split(':');
      const task = store.state.tasks.find((t) => t.id === id);
      if (!task) return;
      store.upsert('tasks', { ...task, status: nextStatus, completed: nextStatus === 'done' });
    });
  });

  content.querySelectorAll('[data-del-task]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      store.remove('tasks', btn.dataset.delTask);
      showToast('Task deleted');
    });
  });
}

function renderKanbanCard(t) {
  const priColor = t.priority === 'high' ? 'red' : t.priority === 'medium' ? 'yellow' : 'gray';
  const nextMap = { todo: 'in_progress', in_progress: 'done', done: 'todo' };
  const nextLabel = { todo: 'Start →', in_progress: 'Done ✓', done: 'Reopen' };
  return `
    <div class="kanban-card" style="cursor:pointer;" data-edit-task="${escapeHtml(t.id)}">
      <div style="font-weight:500;font-size:13.5px;margin-bottom:8px;${t.status === 'done' ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">
        ${escapeHtml(t.title)}
      </div>
      <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:8px;">
        <span class="tag tag-${priColor}">${escapeHtml(t.priority)}</span>
        ${t.tag ? `<span class="tag">${escapeHtml(t.tag)}</span>` : ''}
        ${t.dueDate ? `<span class="mono muted" style="font-size:11px;margin-left:auto;">${escapeHtml(t.dueDate.slice(5))}</span>` : ''}
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--border-hairline);padding-top:7px;">
        <button class="btn btn-ghost btn-sm" style="padding:2px 6px;font-size:11.5px;" data-move-task="${escapeHtml(t.id)}:${nextMap[t.status]}">${nextLabel[t.status]}</button>
        <button class="icon-btn xs danger" data-del-task="${escapeHtml(t.id)}" title="Delete">✕</button>
      </div>
    </div>
  `;
}

function renderHabitsSection(el, ctx, rerender) {
  const { store, openModal } = ctx;
  const today = toISODate();
  const dates = [];
  for (let i = habitDays - 1; i >= 0; i--) {
    dates.push(addDays(today, -i));
  }

  el.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;flex-wrap:wrap;gap:10px;">
      <div class="muted" style="font-size:13px;">Click any day cell to log or undo a habit check-in.</div>
      <div class="tabs">
        <button class="tab-btn ${habitDays === 7 ? 'active' : ''}" data-hdays="7">7 Days</button>
        <button class="tab-btn ${habitDays === 14 ? 'active' : ''}" data-hdays="14">14 Days</button>
      </div>
    </div>

    <div class="habit-table-wrap">
      <table class="habit-table">
        <thead>
          <tr>
            <th style="min-width:190px;">Habit</th>
            <th>Streak</th>
            ${dates
              .map((d) => {
                const [y, m, day] = d.split('-').map(Number);
                const dow = new Date(y, m - 1, day).getDay();
                const isToday = d === today;
                return `<th>
                  <div style="font-size:11px;color:${isToday ? 'var(--accent)' : 'var(--text-muted)'};">${DAY_NAMES[dow]}</div>
                  <div class="mono" style="font-size:12px;font-weight:${isToday ? '700' : '500'};">${day}</div>
                </th>`;
              })
              .join('')}
            <th style="width:60px;">Rate</th>
            <th style="width:42px;"></th>
          </tr>
        </thead>
        <tbody>
          ${
            store.state.habits.length
              ? store.state.habits
                  .map((h) => {
                    const streak = computeHabitStreak(h.completions, today);
                    const doneInWindow = dates.filter((d) => h.completions && h.completions[d]).length;
                    const rate = Math.round((doneInWindow / dates.length) * 100);
                    return `
                      <tr>
                        <td>
                          <div style="display:flex;align-items:center;gap:8px;cursor:pointer;" data-edit-habit="${escapeHtml(h.id)}">
                            <span style="font-size:16px;">${escapeHtml(h.icon || '✨')}</span>
                            <span style="font-weight:500;">${escapeHtml(h.name)}</span>
                          </div>
                        </td>
                        <td><span class="tag tag-${streak > 0 ? 'orange' : 'gray'}">🔥 ${streak}d</span></td>
                        ${dates
                          .map((d) => {
                            const done = Boolean(h.completions && h.completions[d]);
                            return `<td>
                              <button class="habit-cell-btn ${done ? 'done' : ''}" data-hcell="${escapeHtml(h.id)}:${d}" aria-label="Toggle ${escapeHtml(h.name)} on ${d}">
                                ${done ? '✓' : ''}
                              </button>
                            </td>`;
                          })
                          .join('')}
                        <td class="mono muted" style="font-size:12px;">${rate}%</td>
                        <td><button class="icon-btn xs danger" data-del-habit="${escapeHtml(h.id)}" title="Delete habit">✕</button></td>
                      </tr>
                    `;
                  })
                  .join('')
              : `<tr><td colspan="${dates.length + 4}" class="muted" style="padding:22px;">No habits yet. Click <strong>+ New Habit</strong> to start tracking streaks!</td></tr>`
          }
        </tbody>
      </table>
    </div>
  `;

  el.querySelectorAll('[data-hdays]').forEach((btn) => {
    btn.addEventListener('click', () => {
      habitDays = Number(btn.dataset.hdays);
      rerender();
    });
  });

  el.querySelectorAll('[data-hcell]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [id, date] = btn.dataset.hcell.split(':');
      const habit = store.state.habits.find((h) => h.id === id);
      if (!habit) return;
      const completions = { ...(habit.completions || {}) };
      if (completions[date]) delete completions[date];
      else completions[date] = true;
      store.upsert('habits', { ...habit, completions });
    });
  });

  el.querySelectorAll('[data-edit-habit]').forEach((node) => {
    node.addEventListener('click', () => {
      const habit = store.state.habits.find((h) => h.id === node.dataset.editHabit);
      if (habit) openModal('habit', habit);
    });
  });

  el.querySelectorAll('[data-del-habit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.remove('habits', btn.dataset.delHabit);
      showToast('Habit removed');
    });
  });
}
