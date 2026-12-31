/**
 * Native <dialog> Modals:
 *  - Item Editors (Schedule Block, Task, Habit, Goal, Event, Workout Template)
 *  - Settings & Firebase Cloud Sync Modal
 *  - Global Search / Command Palette (Ctrl+K)
 */

import { escapeHtml, DAY_NAMES_FULL, toISODate, uid, showToast } from '../utils.js';
import { googleHealth, parseHealthImportFile } from '../google-health.js';
import { OFFICIAL_UPSC_SYLLABUS } from '../data/upsc-official-syllabus.js';
import { UPSC_TOPIC_CATALOG } from '../data/upsc-plan-2027.js';
import { setActiveStudyTab } from '../views/study.js';

export function bindDialogLightDismiss(dialog) {
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => dialog.close());
  });
}

export function openEditorModal(kind, initial = {}, ctx) {
  const { store } = ctx;
  const dialog = document.getElementById('editor-dialog');
  const titleEl = document.getElementById('editor-dialog-title');
  const body = document.getElementById('editor-dialog-body');
  const isEdit = Boolean(initial.id);

  if (kind === 'scheduleBlock') {
    titleEl.textContent = isEdit ? 'Edit Time Block' : 'Add Time Block';
    body.innerHTML = `
      <form id="modal-form" class="form-grid">
        <div class="field">
          <label for="f-title">Title</label>
          <input id="f-title" class="input" required maxlength="200" value="${escapeHtml(initial.title || '')}" placeholder="e.g., Deep Work, Gym Session, Study" />
        </div>
        <div class="form-row-2">
          <div class="field">
            <label for="f-start">Start Time</label>
            <input id="f-start" class="input mono" type="time" required value="${escapeHtml(initial.startTime || '09:00')}" />
          </div>
          <div class="field">
            <label for="f-end">End Time</label>
            <input id="f-end" class="input mono" type="time" required value="${escapeHtml(initial.endTime || '10:00')}" />
          </div>
        </div>
        <div class="form-row-2">
          <div class="field">
            <label for="f-dow">Day of Week</label>
            <select id="f-dow" class="select">
              ${DAY_NAMES_FULL.map((name, i) => `<option value="${i}" ${Number(initial.dayOfWeek ?? new Date().getDay()) === i ? 'selected' : ''}>${name}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="f-cat">Category</label>
            <select id="f-cat" class="select">
              ${['Deep Work', 'Workout', 'Study', 'Routine', 'Meetings', 'Rest', 'Personal']
                .map((c) => `<option value="${c}" ${(initial.category || 'Deep Work') === c ? 'selected' : ''}>${c}</option>`)
                .join('')}
            </select>
          </div>
        </div>
        <div class="field">
          <label for="f-color">Block Color</label>
          <select id="f-color" class="select">
            ${[
              ['blue', 'Blue (Focus)'],
              ['orange', 'Orange (Workout)'],
              ['green', 'Green (Health / Rest)'],
              ['purple', 'Purple (Study)'],
              ['yellow', 'Yellow (Routine)'],
              ['red', 'Red (Priority)'],
              ['gray', 'Gray (Neutral)']
            ]
              .map(([val, lbl]) => `<option value="${val}" ${(initial.color || 'blue') === val ? 'selected' : ''}>${lbl}</option>`)
              .join('')}
          </select>
        </div>
        <div class="field">
          <label for="f-notes">Notes (optional)</label>
          <textarea id="f-notes" class="textarea" maxlength="2000" placeholder="Goals or checklist for this block...">${escapeHtml(initial.notes || '')}</textarea>
        </div>
        <div class="modal-footer">
          ${isEdit ? `<button type="button" id="modal-del-btn" class="btn btn-danger" style="margin-right:auto;">Delete</button>` : ''}
          <button type="button" class="btn btn-ghost" data-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Block'}</button>
        </div>
      </form>
    `;
    wireCommonCancel(body, dialog);
    body.querySelector('#modal-del-btn')?.addEventListener('click', () => {
      store.remove('schedule', initial.id);
      dialog.close();
      showToast('Time block deleted');
    });
    body.querySelector('#modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      store.upsert('schedule', {
        id: initial.id || uid('sch'),
        title: body.querySelector('#f-title').value.trim(),
        dayOfWeek: Number(body.querySelector('#f-dow').value),
        date: initial.date || '',
        startTime: body.querySelector('#f-start').value,
        endTime: body.querySelector('#f-end').value,
        category: body.querySelector('#f-cat').value,
        color: body.querySelector('#f-color').value,
        recurring: true,
        completed: Boolean(initial.completed),
        completedDates: initial.completedDates || {},
        notes: body.querySelector('#f-notes').value.trim()
      });
      dialog.close();
      showToast(isEdit ? 'Block updated' : 'Time block added');
    });
  } else if (kind === 'task') {
    titleEl.textContent = isEdit ? 'Edit Task' : 'New Task';
    body.innerHTML = `
      <form id="modal-form" class="form-grid">
        <div class="field">
          <label for="f-title">Task Title</label>
          <input id="f-title" class="input" required maxlength="300" value="${escapeHtml(initial.title || '')}" placeholder="What needs to get done?" />
        </div>
        <div class="form-row-2">
          <div class="field">
            <label for="f-status">Status</label>
            <select id="f-status" class="select">
              <option value="todo" ${(initial.status || 'todo') === 'todo' ? 'selected' : ''}>To Do</option>
              <option value="in_progress" ${initial.status === 'in_progress' ? 'selected' : ''}>In Progress</option>
              <option value="done" ${initial.status === 'done' ? 'selected' : ''}>Done</option>
            </select>
          </div>
          <div class="field">
            <label for="f-priority">Priority</label>
            <select id="f-priority" class="select">
              <option value="high" ${initial.priority === 'high' ? 'selected' : ''}>High</option>
              <option value="medium" ${(initial.priority || 'medium') === 'medium' ? 'selected' : ''}>Medium</option>
              <option value="low" ${initial.priority === 'low' ? 'selected' : ''}>Low</option>
            </select>
          </div>
        </div>
        <div class="form-row-2">
          <div class="field">
            <label for="f-due">Due Date</label>
            <input id="f-due" class="input" type="date" value="${escapeHtml(initial.dueDate || toISODate())}" />
          </div>
          <div class="field">
            <label for="f-tag">Tag</label>
            <input id="f-tag" class="input" maxlength="60" value="${escapeHtml(initial.tag || '')}" placeholder="Work, Health, Study..." />
          </div>
        </div>
        <div class="field">
          <label for="f-notes">Notes</label>
          <textarea id="f-notes" class="textarea" maxlength="2000">${escapeHtml(initial.notes || '')}</textarea>
        </div>
        <div class="modal-footer">
          ${isEdit ? `<button type="button" id="modal-del-btn" class="btn btn-danger" style="margin-right:auto;">Delete</button>` : ''}
          <button type="button" class="btn btn-ghost" data-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Task' : 'Create Task'}</button>
        </div>
      </form>
    `;
    wireCommonCancel(body, dialog);
    body.querySelector('#modal-del-btn')?.addEventListener('click', () => {
      store.remove('tasks', initial.id);
      dialog.close();
      showToast('Task deleted');
    });
    body.querySelector('#modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const status = body.querySelector('#f-status').value;
      store.upsert('tasks', {
        id: initial.id || uid('tsk'),
        title: body.querySelector('#f-title').value.trim(),
        status,
        priority: body.querySelector('#f-priority').value,
        dueDate: body.querySelector('#f-due').value,
        tag: body.querySelector('#f-tag').value.trim(),
        notes: body.querySelector('#f-notes').value.trim(),
        completed: status === 'done'
      });
      dialog.close();
      showToast(isEdit ? 'Task updated' : 'Task created');
    });
  } else if (kind === 'habit') {
    titleEl.textContent = isEdit ? 'Edit Habit' : 'New Daily Habit';
    body.innerHTML = `
      <form id="modal-form" class="form-grid">
        <div class="form-row-2">
          <div class="field">
            <label for="f-name">Habit Name</label>
            <input id="f-name" class="input" required maxlength="150" value="${escapeHtml(initial.name || '')}" placeholder="e.g., Meditate 10 min" />
          </div>
          <div class="field">
            <label for="f-icon">Icon Emoji</label>
            <input id="f-icon" class="input" maxlength="8" value="${escapeHtml(initial.icon || '✨')}" />
          </div>
        </div>
        <div class="field">
          <label for="f-target">Target Days per Week</label>
          <input id="f-target" class="input mono" type="number" min="1" max="7" value="${Number(initial.targetPerWeek || 7)}" />
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-ghost" data-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Habit' : 'Add Habit'}</button>
        </div>
      </form>
    `;
    wireCommonCancel(body, dialog);
    body.querySelector('#modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      store.upsert('habits', {
        id: initial.id || uid('hab'),
        name: body.querySelector('#f-name').value.trim(),
        icon: body.querySelector('#f-icon').value.trim() || '✨',
        color: initial.color || 'green',
        targetPerWeek: Math.min(7, Math.max(1, Number(body.querySelector('#f-target').value) || 7)),
        completions: initial.completions || {}
      });
      dialog.close();
      showToast(isEdit ? 'Habit updated' : 'Habit added');
    });
  } else if (kind === 'goal') {
    titleEl.textContent = isEdit ? 'Edit Goal' : 'New Goal';
    body.innerHTML = `
      <form id="modal-form" class="form-grid">
        <div class="field">
          <label for="f-title">Goal Title</label>
          <input id="f-title" class="input" required maxlength="250" value="${escapeHtml(initial.title || '')}" placeholder="e.g., Bench Press 100kg, Launch App" />
        </div>
        <div class="form-row-2">
          <div class="field">
            <label for="f-cat">Category</label>
            <input id="f-cat" class="input" maxlength="60" value="${escapeHtml(initial.category || 'Personal')}" />
          </div>
          <div class="field">
            <label for="f-date">Target Date</label>
            <input id="f-date" class="input" type="date" value="${escapeHtml(initial.targetDate || '')}" />
          </div>
        </div>
        <div class="form-row-2">
          <div class="field">
            <label for="f-cur">Current Progress</label>
            <input id="f-cur" class="input mono" type="number" step="any" value="${Number(initial.currentValue || 0)}" />
          </div>
          <div class="field">
            <label for="f-tgt">Target Value</label>
            <input id="f-tgt" class="input mono" type="number" step="any" value="${Number(initial.targetValue || 10)}" />
          </div>
        </div>
        <div class="field">
          <label for="f-unit">Unit</label>
          <input id="f-unit" class="input" maxlength="40" value="${escapeHtml(initial.unit || 'steps')}" placeholder="sessions, kg, books, %..." />
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-ghost" data-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Goal' : 'Create Goal'}</button>
        </div>
      </form>
    `;
    wireCommonCancel(body, dialog);
    body.querySelector('#modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const currentValue = Number(body.querySelector('#f-cur').value) || 0;
      const targetValue = Number(body.querySelector('#f-tgt').value) || 1;
      store.upsert('goals', {
        id: initial.id || uid('gl'),
        title: body.querySelector('#f-title').value.trim(),
        category: body.querySelector('#f-cat').value.trim() || 'Personal',
        targetDate: body.querySelector('#f-date').value,
        currentValue,
        targetValue,
        unit: body.querySelector('#f-unit').value.trim(),
        status: currentValue >= targetValue ? 'completed' : 'active',
        milestones: initial.milestones || [],
        notes: initial.notes || ''
      });
      dialog.close();
      showToast(isEdit ? 'Goal updated' : 'Goal created');
    });
  } else if (kind === 'event') {
    titleEl.textContent = 'Add Calendar Event';
    body.innerHTML = `
      <form id="modal-form" class="form-grid">
        <div class="field">
          <label for="f-title">Event Title</label>
          <input id="f-title" class="input" required maxlength="250" placeholder="e.g., Doctor Appointment, Race Day" />
        </div>
        <div class="form-row-2">
          <div class="field">
            <label for="f-date">Date</label>
            <input id="f-date" class="input" type="date" required value="${escapeHtml(initial.date || toISODate())}" />
          </div>
          <div class="field">
            <label for="f-color">Color</label>
            <select id="f-color" class="select">
              <option value="purple">Purple</option>
              <option value="blue">Blue</option>
              <option value="orange">Orange</option>
              <option value="green">Green</option>
              <option value="red">Red</option>
            </select>
          </div>
        </div>
        <div class="form-row-2">
          <div class="field">
            <label for="f-start">Start Time (optional)</label>
            <input id="f-start" class="input mono" type="time" value="10:00" />
          </div>
          <div class="field">
            <label for="f-end">End Time (optional)</label>
            <input id="f-end" class="input mono" type="time" value="11:00" />
          </div>
        </div>
        <div class="field">
          <label for="f-notes">Notes</label>
          <textarea id="f-notes" class="textarea" maxlength="2000"></textarea>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-ghost" data-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">Save Event</button>
        </div>
      </form>
    `;
    wireCommonCancel(body, dialog);
    body.querySelector('#modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      store.upsert('events', {
        id: uid('ev'),
        title: body.querySelector('#f-title').value.trim(),
        date: body.querySelector('#f-date').value,
        startTime: body.querySelector('#f-start').value,
        endTime: body.querySelector('#f-end').value,
        color: body.querySelector('#f-color').value,
        notes: body.querySelector('#f-notes').value.trim()
      });
      dialog.close();
      showToast('Event added to calendar');
    });
  } else if (kind === 'studyTopic') {
    titleEl.textContent = 'Add Syllabus Topic';
    body.innerHTML = `
      <form id="modal-form" class="form-grid">
        <div class="form-row-2">
          <div class="field">
            <label for="f-subj">Subject</label>
            <input id="f-subj" class="input" required maxlength="80" placeholder="e.g., Deep Learning, ML, DSA" />
          </div>
          <div class="field">
            <label for="f-status">Current Mastery</label>
            <select id="f-status" class="select">
              <option value="weak">🔴 Weak / Confused</option>
              <option value="revise" selected>🟡 Needs Revision</option>
              <option value="mastered">🟢 Mastered</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label for="f-title">Topic / Chapter Name</label>
          <input id="f-title" class="input" required maxlength="250" placeholder="e.g., Backpropagation Through Time, Attention Mechanism" />
        </div>
        <div class="field">
          <label for="f-notes">Key Notes / Formulas (optional)</label>
          <textarea id="f-notes" class="textarea" maxlength="3000" placeholder="Key takeaways to recall during revision..."></textarea>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-ghost" data-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">Add Topic</button>
        </div>
      </form>
    `;
    wireCommonCancel(body, dialog);
    body.querySelector('#modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const today = toISODate();
      store.upsert('studyItems', {
        id: uid('top'),
        kind: 'topic',
        subject: body.querySelector('#f-subj').value.trim(),
        title: body.querySelector('#f-title').value.trim(),
        status: body.querySelector('#f-status').value,
        revisions: 0,
        lastRevised: '',
        nextReview: today,
        notes: body.querySelector('#f-notes').value.trim()
      });
      dialog.close();
      showToast('Syllabus topic added!');
    });
  } else if (kind === 'studyFlashcard') {
    titleEl.textContent = 'New Active-Recall Flashcard';
    body.innerHTML = `
      <form id="modal-form" class="form-grid">
        <div class="field">
          <label for="f-subj">Subject</label>
          <input id="f-subj" class="input" required maxlength="80" placeholder="e.g., Deep Learning, Math, Python" />
        </div>
        <div class="field">
          <label for="f-front">Front (Question / Concept)</label>
          <textarea id="f-front" class="textarea" required maxlength="1500" placeholder="What question should test your recall?"></textarea>
        </div>
        <div class="field">
          <label for="f-back">Back (Answer / Explanation)</label>
          <textarea id="f-back" class="textarea" required maxlength="3000" placeholder="Write the clear concise answer..."></textarea>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-ghost" data-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">Save Flashcard</button>
        </div>
      </form>
    `;
    wireCommonCancel(body, dialog);
    body.querySelector('#modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      store.upsert('studyItems', {
        id: uid('fc'),
        kind: 'flashcard',
        subject: body.querySelector('#f-subj').value.trim(),
        front: body.querySelector('#f-front').value.trim(),
        back: body.querySelector('#f-back').value.trim(),
        mastery: 'learning'
      });
      dialog.close();
      showToast('Flashcard saved!');
    });
  } else if (kind === 'studyExam') {
    const isMock = Boolean(initial.isMock);
    titleEl.textContent = isMock ? 'Log Mock Test Score' : 'Add Exam / Deadline Countdown';
    body.innerHTML = `
      <form id="modal-form" class="form-grid">
        <div class="form-row-2">
          <div class="field">
            <label for="f-title">${isMock ? 'Mock Test Name' : 'Exam / Milestone Name'}</label>
            <input id="f-title" class="input" required maxlength="250" placeholder="${isMock ? 'e.g., Full Mock #3' : 'e.g., NPP2 Exam, Final Project'}" />
          </div>
          <div class="field">
            <label for="f-subj">Subject / Tag</label>
            <input id="f-subj" class="input" maxlength="80" placeholder="e.g., AI/ML, Gate, Finals" />
          </div>
        </div>
        <div class="field">
          <label for="f-date">${isMock ? 'Test Date' : 'Target Exam Date'}</label>
          <input id="f-date" class="input mono" type="date" required value="${escapeHtml(toISODate())}" />
        </div>
        ${
          isMock
            ? `<div class="form-row-2">
                <div class="field">
                  <label for="f-score">Score Obtained</label>
                  <input id="f-score" class="input mono" type="number" step="any" min="0" required placeholder="e.g., 78" />
                </div>
                <div class="field">
                  <label for="f-max">Max Score</label>
                  <input id="f-max" class="input mono" type="number" step="any" min="1" required value="100" />
                </div>
              </div>`
            : ''
        }
        <div class="field">
          <label for="f-notes">Notes (optional)</label>
          <textarea id="f-notes" class="textarea" maxlength="3000" placeholder="Target score, weak areas, or checklist..."></textarea>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-ghost" data-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">${isMock ? 'Save Mock Score' : 'Add Countdown'}</button>
        </div>
      </form>
    `;
    wireCommonCancel(body, dialog);
    body.querySelector('#modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const doc = {
        id: uid('exm'),
        kind: 'exam',
        title: body.querySelector('#f-title').value.trim(),
        subject: body.querySelector('#f-subj').value.trim(),
        date: body.querySelector('#f-date').value,
        isMock,
        notes: body.querySelector('#f-notes').value.trim()
      };
      if (isMock) {
        doc.score = Number(body.querySelector('#f-score').value) || 0;
        doc.maxScore = Number(body.querySelector('#f-max').value) || 100;
      }
      store.upsert('studyItems', doc);
      dialog.close();
      showToast(isMock ? 'Mock test score logged!' : 'Countdown added!');
    });
  } else if (kind === 'studyBlock') {
    titleEl.textContent = isEdit ? 'Edit Study Block' : 'New Study Block';
    const activeDays = new Set(
      Array.isArray(initial.days) && initial.days.length ? initial.days.map(Number) : [1, 2, 3, 4, 5, 6]
    );
    const dayOrder = [1, 2, 3, 4, 5, 6, 0];
    const dayShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    body.innerHTML = `
      <form id="modal-form" class="form-grid">
        <div class="field">
          <label for="f-title">Study Block Name</label>
          <input id="f-title" class="input" required maxlength="200" value="${escapeHtml(initial.title || '')}" placeholder="e.g., Morning Deep Study, Afternoon Revision" />
        </div>
        <div class="form-row-2">
          <div class="field">
            <label for="f-start">Start Time</label>
            <input id="f-start" class="input mono" type="time" required value="${escapeHtml(initial.startTime || '09:00')}" />
          </div>
          <div class="field">
            <label for="f-end">End Time</label>
            <input id="f-end" class="input mono" type="time" required value="${escapeHtml(initial.endTime || '10:30')}" />
          </div>
        </div>
        <div class="form-row-2">
          <div class="field">
            <label for="f-subject">Subject / Focus Tag</label>
            <input id="f-subject" class="input" maxlength="80" value="${escapeHtml(initial.subject || '')}" placeholder="Math, Coding, Revision..." />
          </div>
          <div class="field">
            <label for="f-color">Tag Color</label>
            <select id="f-color" class="select">
              ${[
                ['blue', 'Ocean Sapphire'],
                ['purple', 'Royal Amethyst'],
                ['teal', 'Lagoon Teal'],
                ['rose', 'Rose Quartz'],
                ['yellow', 'Champagne Amber'],
                ['green', 'Emerald Jade'],
                ['indigo', 'Royal Indigo'],
                ['orange', 'Sunset Coral']
              ]
                .map(([v, l]) => `<option value="${v}" ${(initial.color || 'blue') === v ? 'selected' : ''}>${l}</option>`)
                .join('')}
            </select>
          </div>
        </div>
        <div class="field">
          <label>Active Days</label>
          <div class="day-checkbox-group" id="f-study-days">
            ${dayOrder
              .map(
                (d) => `<button type="button" class="day-chip-toggle ${activeDays.has(d) ? 'selected' : ''}" data-day-chip="${d}">${dayShort[d]}</button>`
              )
              .join('')}
          </div>
        </div>
        <div class="field">
          <label for="f-notes">Study Notes / Rules (optional)</label>
          <textarea id="f-notes" class="textarea" maxlength="2000" placeholder="e.g., Phone outside room, Pomodoro 50/10...">${escapeHtml(initial.notes || '')}</textarea>
        </div>
        <div class="modal-footer">
          ${isEdit ? `<button type="button" id="modal-del-btn" class="btn btn-danger" style="margin-right:auto;">Delete</button>` : ''}
          <button type="button" class="btn btn-ghost" data-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Study Block'}</button>
        </div>
      </form>
    `;
    wireCommonCancel(body, dialog);
    body.querySelectorAll('[data-day-chip]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const d = Number(chip.dataset.dayChip);
        if (activeDays.has(d) && activeDays.size > 1) activeDays.delete(d);
        else activeDays.add(d);
        chip.classList.toggle('selected', activeDays.has(d));
      });
    });
    body.querySelector('#modal-del-btn')?.addEventListener('click', () => {
      store.remove('studyBlocks', initial.id);
      dialog.close();
      showToast('Study block deleted');
    });
    body.querySelector('#modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      store.upsert('studyBlocks', {
        id: initial.id || uid('std'),
        title: body.querySelector('#f-title').value.trim(),
        subject: body.querySelector('#f-subject').value.trim(),
        startTime: body.querySelector('#f-start').value,
        endTime: body.querySelector('#f-end').value,
        days: Array.from(activeDays).sort((a, b) => a - b),
        color: body.querySelector('#f-color').value,
        completions: initial.completions || {},
        notes: body.querySelector('#f-notes').value.trim()
      });
      dialog.close();
      showToast(isEdit ? 'Study block updated' : 'Study block added');
    });
  } else if (kind === 'googleHealthConnect') {
    titleEl.textContent = 'Connect Google Health';
    const cfg = googleHealth.config;
    const origin = window.location.origin;
    body.innerHTML = `
      <div class="form-grid" style="gap:16px;">
        <div class="callout" style="padding:12px 14px;">
          <span class="callout-icon">❤️</span>
          <div style="font-size:12.5px;">
            <strong>Fetch Steps, Calories, Heart Rate, Sleep, Weight & Workouts</strong>
            <div class="muted" style="margin-top:3px;">
              Connect live via Google OAuth 2.0 (<strong>Google Health API v4</strong> or legacy <strong>Google Fit</strong>), or import your <strong>Google Takeout / Health Connect CSV/JSON</strong> directly below with zero setup.
            </div>
          </div>
        </div>

        <form id="gh-connect-form" class="form-grid">
          <div class="field">
            <label for="gh-provider">API Endpoint</label>
            <select id="gh-provider" class="select">
              <option value="google_health" ${cfg.provider === 'google_health' ? 'selected' : ''}>Google Health API v4 (health.googleapis.com — Recommended)</option>
              <option value="google_fit" ${cfg.provider === 'google_fit' ? 'selected' : ''}>Google Fit REST API (Legacy, if already enabled)</option>
            </select>
          </div>
          <div class="field">
            <label for="gh-client-id">Google OAuth 2.0 Web Client ID</label>
            <input id="gh-client-id" class="input mono" style="font-size:12.5px;" value="${escapeHtml(cfg.clientId || '')}" placeholder="1234567890-abcdefg.apps.googleusercontent.com" />
            <div class="field-hint">
              In Google Cloud Console → Credentials → OAuth Web Client, add <code class="mono">${escapeHtml(origin)}</code> to <strong>Authorized JavaScript origins</strong> and add your Google account under OAuth Consent → Test Users.
            </div>
          </div>
          <div id="gh-status-msg" class="muted" style="font-size:12.5px;"></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="submit" id="gh-auth-fetch-btn" class="btn btn-primary">Connect & Fetch Last 14 Days</button>
            <button type="button" id="gh-save-only-btn" class="btn btn-secondary">Save ID Only</button>
            ${cfg.clientId ? `<button type="button" id="gh-disconnect-btn" class="btn btn-ghost" style="margin-left:auto;color:var(--danger);">Disconnect</button>` : ''}
          </div>
        </form>

        <div style="border-top:1px solid var(--border-hairline);padding-top:14px;">
          <div style="font-weight:600;font-size:13px;margin-bottom:6px;">Option 2: Instant Import (Google Takeout / Android Health Connect)</div>
          <p class="muted" style="font-size:12px;margin:0 0 10px;">
            Android Health Connect stores data strictly on-device with no direct browser API. Export <code>Daily activity metrics.csv</code> from Google Takeout (or JSON from a Health Connect exporter) and load it here — it automatically syncs to your Firebase workspace!
          </p>
          <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
            📂 Choose CSV or JSON Export
            <input id="gh-modal-file-input" type="file" accept=".csv,.json,text/csv,application/json" hidden />
          </label>
        </div>

        <div class="modal-footer" style="margin-top:4px;">
          <button type="button" class="btn btn-ghost" data-cancel>Close</button>
        </div>
      </div>
    `;
    wireCommonCancel(body, dialog);

    const statusMsg = body.querySelector('#gh-status-msg');
    const persistCfg = () => {
      const clientId = body.querySelector('#gh-client-id').value.trim();
      const provider = body.querySelector('#gh-provider').value;
      googleHealth.saveConfig({ clientId, provider });
      return clientId;
    };

    body.querySelector('#gh-save-only-btn')?.addEventListener('click', () => {
      persistCfg();
      showToast('Google Health settings saved');
    });

    body.querySelector('#gh-disconnect-btn')?.addEventListener('click', () => {
      googleHealth.disconnect();
      googleHealth.saveConfig({ clientId: '' });
      showToast('Google Health disconnected');
      dialog.close();
    });

    body.querySelector('#gh-connect-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const clientId = persistCfg();
      if (!clientId) {
        statusMsg.textContent = 'Please paste your Google OAuth Web Client ID first.';
        statusMsg.style.color = 'var(--danger)';
        return;
      }
      const btn = body.querySelector('#gh-auth-fetch-btn');
      btn.disabled = true;
      btn.textContent = 'Authorizing & Fetching...';
      statusMsg.style.color = 'var(--text-secondary)';
      statusMsg.textContent = 'Opening Google sign-in consent popup...';
      try {
        await googleHealth.authorize({ prompt: 'consent' });
        statusMsg.textContent = 'Authorized! Fetching steps, calories, heart rate, sleep, weight & workouts...';
        const res = await googleHealth.syncAll(store, { days: 14 });
        if (res.savedDays > 0 || res.importedWorkouts > 0) {
          showToast(`Fetched ${res.savedDays} days & ${res.importedWorkouts} workouts from Google Health!`);
        } else {
          showToast('Connected to Google Health! No records found in the last 14 days.', 4000);
        }
        dialog.close();
      } catch (err) {
        statusMsg.style.color = 'var(--danger)';
        statusMsg.textContent = err.message || 'Could not complete Google Health fetch.';
      } finally {
        btn.disabled = false;
        btn.textContent = 'Connect & Fetch Last 14 Days';
      }
    });

    body.querySelector('#gh-modal-file-input')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const txt = await file.text();
        const recs = parseHealthImportFile(file.name, txt);
        if (!recs.length) throw new Error('No dated health records found in file.');
        for (const r of recs) store.upsert('healthMetrics', r);
        showToast(`Imported ${recs.length} days of health metrics!`);
        dialog.close();
      } catch (err) {
        statusMsg.style.color = 'var(--danger)';
        statusMsg.textContent = 'Import failed: ' + err.message;
      }
    });
  } else if (kind === 'healthMetric') {
    titleEl.textContent = isEdit ? 'Edit Daily Health Metrics' : 'Log Daily Health Metrics';
    body.innerHTML = `
      <form id="modal-form" class="form-grid">
        <div class="form-row-2">
          <div class="field">
            <label for="f-date">Date</label>
            <input id="f-date" class="input" type="date" required value="${escapeHtml(initial.date || toISODate())}" ${isEdit ? 'readonly' : ''} />
          </div>
          <div class="field">
            <label for="f-steps">Steps</label>
            <input id="f-steps" class="input mono" type="number" min="0" max="500000" value="${Number(initial.steps || 0)}" />
          </div>
        </div>
        <div class="form-row-2">
          <div class="field">
            <label for="f-cal">Calories Burned (kcal)</label>
            <input id="f-cal" class="input mono" type="number" min="0" max="50000" value="${Number(initial.calories || 0)}" />
          </div>
          <div class="field">
            <label for="f-active">Active Minutes</label>
            <input id="f-active" class="input mono" type="number" min="0" max="1440" value="${Number(initial.activeMinutes || 0)}" />
          </div>
        </div>
        <div class="form-row-2">
          <div class="field">
            <label for="f-hr">Avg Heart Rate (bpm)</label>
            <input id="f-hr" class="input mono" type="number" min="0" max="300" value="${Number(initial.heartRateAvg || 0)}" />
          </div>
          <div class="field">
            <label for="f-sleep">Sleep (hours)</label>
            <input id="f-sleep" class="input mono" type="number" step="0.1" min="0" max="24" value="${Number(initial.sleepHours || 0)}" />
          </div>
        </div>
        <div class="field">
          <label for="f-weight">Body Weight (kg)</label>
          <input id="f-weight" class="input mono" type="number" step="0.1" min="0" max="500" value="${Number(initial.weightKg || 0)}" />
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-ghost" data-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">Save Metrics</button>
        </div>
      </form>
    `;
    wireCommonCancel(body, dialog);
    body.querySelector('#modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const date = body.querySelector('#f-date').value;
      const rec = { id: date, date, source: 'manual' };
      const steps = Number(body.querySelector('#f-steps').value);
      const calories = Number(body.querySelector('#f-cal').value);
      const activeMinutes = Number(body.querySelector('#f-active').value);
      const heartRateAvg = Number(body.querySelector('#f-hr').value);
      const sleepHours = Number(body.querySelector('#f-sleep').value);
      const weightKg = Number(body.querySelector('#f-weight').value);
      if (steps > 0) rec.steps = Math.round(steps);
      if (calories > 0) rec.calories = Math.round(calories);
      if (activeMinutes > 0) rec.activeMinutes = Math.round(activeMinutes);
      if (heartRateAvg > 0) rec.heartRateAvg = Math.round(heartRateAvg);
      if (sleepHours > 0) rec.sleepHours = Number(sleepHours.toFixed(1));
      if (weightKg > 0) rec.weightKg = Number(weightKg.toFixed(1));
      store.upsert('healthMetrics', rec);
      dialog.close();
      showToast('Health metrics saved');
    });
  } else if (kind === 'workoutTemplate') {
    titleEl.textContent = 'New Workout Split Template';
    body.innerHTML = `
      <form id="modal-form" class="form-grid">
        <div class="form-row-2">
          <div class="field">
            <label for="f-name">Template Name</label>
            <input id="f-name" class="input" required maxlength="200" placeholder="e.g., Upper Body Strength" />
          </div>
          <div class="field">
            <label for="f-split">Split Tag</label>
            <input id="f-split" class="input" maxlength="60" value="Upper" placeholder="Push, Pull, Legs, Cardio..." />
          </div>
        </div>
        <div class="field">
          <label for="f-exercises">Exercises (one per line)</label>
          <textarea id="f-exercises" class="textarea" required placeholder="Bench Press&#10;Barbell Row&#10;Lateral Raises"></textarea>
          <div class="field-hint">Each exercise starts with 3 default sets you can customize during your session.</div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-ghost" data-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">Create Template</button>
        </div>
      </form>
    `;
    wireCommonCancel(body, dialog);
    body.querySelector('#modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const lines = body
        .querySelector('#f-exercises')
        .value.split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      store.upsert('workouts', {
        id: uid('tpl'),
        name: body.querySelector('#f-name').value.trim(),
        kind: 'template',
        split: body.querySelector('#f-split').value.trim() || 'Custom',
        date: '',
        durationMin: 60,
        completed: false,
        notes: '',
        exercises: lines.map((name) => ({
          name,
          muscle: '',
          sets: [
            { reps: 10, weight: 20, done: false },
            { reps: 10, weight: 20, done: false },
            { reps: 10, weight: 20, done: false }
          ]
        }))
      });
      dialog.close();
      showToast('Workout template created');
    });
  }

  dialog.showModal();
}

function wireCommonCancel(body, dialog) {
  body.querySelector('[data-cancel]')?.addEventListener('click', () => dialog.close());
}

/**
 * Settings & Firebase Cloud Sync Modal
 */
export function openSettingsModal(ctx) {
  const {
    store,
    syncEngine,
    setThemeMode,
    getSavedThemePref,
    advanceLuminousBackdrop,
    selectLuminousBackdrop,
    getAllLuminousThemes,
    getCurrentLuminousInfo
  } = ctx;
  const dialog = document.getElementById('settings-dialog');
  const body = document.getElementById('settings-dialog-body');
  const profile = store.state.profile;
  const savedCfg = syncEngine.getSavedConfig();

  const renderInner = () => {
    const user = syncEngine.user;
    const cfgJson = savedCfg ? JSON.stringify(savedCfg, null, 2) : '';
    const activeTheme = getSavedThemePref ? getSavedThemePref() : (profile.theme || 'light');
    const lumInfo = getCurrentLuminousInfo ? getCurrentLuminousInfo() : null;

    body.innerHTML = `
      <div class="form-grid" style="gap:20px;">
        <!-- Personal Preferences -->
        <section class="card" style="padding:15px;">
          <h3 class="section-title" style="margin-bottom:12px;">👤 Workspace Preferences</h3>
          <div class="form-row-2">
            <div class="field">
              <label for="set-name">Your Name</label>
              <input id="set-name" class="input" maxlength="100" value="${escapeHtml(profile.displayName || '')}" />
            </div>
            <div class="field">
              <label for="set-unit">Weight Unit</label>
              <select id="set-unit" class="select">
                <option value="kg" ${(profile.weightUnit || 'kg') === 'kg' ? 'selected' : ''}>Kilograms (kg)</option>
                <option value="lbs" ${profile.weightUnit === 'lbs' ? 'selected' : ''}>Pounds (lbs)</option>
              </select>
            </div>
          </div>
          <div class="field" style="margin-top:12px;">
            <label>Appearance (3 Themes)</label>
            <div class="theme-mode-grid" role="group" aria-label="Theme selection">
              <button type="button" class="theme-mode-btn ${activeTheme === 'light' ? 'active' : ''}" data-pick-theme="light">
                <span class="tm-ico">☀️</span>
                <span>Light</span>
              </button>
              <button type="button" class="theme-mode-btn ${activeTheme === 'dark' ? 'active' : ''}" data-pick-theme="dark">
                <span class="tm-ico">🌙</span>
                <span>Dark</span>
              </button>
              <button type="button" class="theme-mode-btn ${activeTheme === 'luminous' ? 'active' : ''}" data-pick-theme="luminous">
                <span class="tm-ico">✨</span>
                <span>Luminous</span>
              </button>
            </div>
            ${
              activeTheme === 'luminous' && lumInfo
                ? `
                  <div class="luminous-swatch-bar">
                    <div style="font-size:12px;">
                      <strong>✨ Active Backdrop (${lumInfo.idx + 1}/${lumInfo.total}):</strong>
                      <span class="muted">${escapeHtml(lumInfo.name)}</span>
                      <div class="muted" style="font-size:11px;">Automatically shifts to the next artwork on every refresh — or pick any of all ${lumInfo.total} below.</div>
                    </div>
                    <button type="button" id="next-luminous-btn" class="btn btn-secondary btn-sm">Next Backdrop →</button>
                  </div>
                  ${
                    getAllLuminousThemes
                      ? `
                        <div class="luminous-gallery-grid" role="list" aria-label="Luminous Backdrops">
                          ${getAllLuminousThemes()
                            .map(
                              (bg, idx) => `
                                <button
                                  type="button"
                                  class="luminous-thumb-btn ${idx === lumInfo.idx ? 'active' : ''}"
                                  data-pick-luminous="${idx}"
                                  title="${idx + 1}. ${escapeHtml(bg.name)}"
                                  aria-label="${escapeHtml(bg.name)}"
                                >
                                  <img src="${escapeHtml(bg.file)}" alt="${escapeHtml(bg.name)}" loading="lazy" decoding="async" />
                                  <span class="lt-name">${escapeHtml(bg.name)}</span>
                                </button>
                              `
                            )
                            .join('')}
                        </div>
                      `
                      : ''
                  }
                `
                : `<div class="field-hint" style="margin-top:6px;">Choose <strong>Luminous</strong> to automatically cycle through all 36 curated aesthetic backgrounds on every refresh or app open.</div>`
            }
          </div>
          <div style="margin-top:12px;display:flex;justify-content:flex-end;">
            <button id="save-prefs-btn" class="btn btn-primary btn-sm">Save Preferences</button>
          </div>
        </section>

        <!-- Firebase Cloud Sync -->
        <section class="card" style="padding:15px;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <h3 class="section-title">☁️ Firebase Cloud Sync (Phone + PC)</h3>
            <span class="tag tag-${syncEngine.status === 'synced' ? 'green' : syncEngine.status === 'error' ? 'red' : 'gray'}">${escapeHtml(syncEngine.statusText)}</span>
          </div>
          <p class="muted" style="font-size:12.5px;margin:0 0 12px;">
            Connect your free Firebase project to sync your timetable, workouts, habits, pages, and goals in real time across phone and desktop.
          </p>

          ${
            user
              ? `
                <div class="callout" style="margin-bottom:12px;align-items:center;justify-content:space-between;">
                  <div>
                    <strong>Signed in as ${escapeHtml(user.displayName || user.email)}</strong>
                    <div class="muted" style="font-size:12px;">Real-time Firestore sync is active for your private account.</div>
                  </div>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button id="fb-push-now" class="btn btn-secondary btn-sm">Sync Now</button>
                    <button id="fb-signout" class="btn btn-secondary btn-sm">Sign Out</button>
                    <button id="fb-signout-wipe" class="btn btn-danger btn-sm" title="Sign out and erase local data from this browser">Sign Out & Wipe Device</button>
                  </div>
                </div>
              `
              : `
                ${
                  savedCfg
                    ? `
                      <div style="margin-bottom:14px;">
                        <div style="font-size:12.5px;font-weight:600;color:var(--text-secondary);margin-bottom:8px;">Sign in on both Phone & PC with the same account for instant live sync:</div>
                        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
                          <button id="fb-google-btn" class="btn btn-primary">Continue with Google</button>
                        </div>
                        <form id="fb-email-form" class="form-row-2" style="align-items:end;">
                          <div class="field">
                            <label for="fb-email">Email</label>
                            <input id="fb-email" class="input" type="email" required placeholder="you@example.com" />
                          </div>
                          <div class="field">
                            <label for="fb-pass">Password</label>
                            <input id="fb-pass" class="input" type="password" required minlength="6" placeholder="••••••" />
                          </div>
                          <div style="grid-column:1 / -1;display:flex;gap:8px;">
                            <button type="submit" data-auth-mode="signin" class="btn btn-secondary btn-sm">Sign In with Email</button>
                          </div>
                        </form>
                      </div>
                      <details style="border-top:1px solid var(--border-hairline);padding-top:10px;">
                        <summary class="muted" style="cursor:pointer;font-size:12px;">Advanced: View / override Firebase config (${escapeHtml(savedCfg.projectId)})</summary>
                        <div class="field" style="margin:10px 0;">
                          <textarea id="fb-config-json" class="textarea mono" style="font-size:12px;min-height:110px;">${escapeHtml(cfgJson)}</textarea>
                        </div>
                        <div style="display:flex;gap:8px;flex-wrap:wrap;">
                          <button id="fb-save-cfg" class="btn btn-secondary btn-sm">Update Config</button>
                          <button id="fb-clear-cfg" class="btn btn-ghost btn-sm">Reset Override</button>
                        </div>
                      </details>
                    `
                    : `
                      <div class="field" style="margin-bottom:10px;">
                        <label for="fb-config-json">1. Paste Firebase Web Config JSON (from Firebase Console → Project Settings)</label>
                        <textarea id="fb-config-json" class="textarea mono" style="font-size:12px;min-height:110px;" placeholder='{"apiKey": "...", "authDomain": "...", "projectId": "...", "appId": "..."}'>${escapeHtml(cfgJson)}</textarea>
                      </div>
                      <div style="display:flex;gap:8px;flex-wrap:wrap;">
                        <button id="fb-save-cfg" class="btn btn-secondary btn-sm">Save Config & Connect</button>
                      </div>
                    `
                }
              `
          }
          ${syncEngine.lastError ? `<div style="color:var(--danger);font-size:12px;margin-top:8px;">Error: ${escapeHtml(syncEngine.lastError)}</div>` : ''}
        </section>

        <!-- Backup & Reset -->
        <section class="card" style="padding:15px;">
          <h3 class="section-title" style="margin-bottom:10px;">💾 Backup & Data Portability</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button id="export-json-btn" class="btn btn-secondary btn-sm">Export JSON Backup</button>
            <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
              Import JSON
              <input id="import-json-input" type="file" accept="application/json" hidden />
            </label>
            <button id="reset-demo-btn" class="btn btn-danger btn-sm" style="margin-left:auto;">Reset Demo Data</button>
          </div>
        </section>
      </div>
    `;

    // Instant 3-Theme Switcher buttons (Light / Dark / Luminous)
    body.querySelectorAll('[data-pick-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.pickTheme;
        if (setThemeMode) setThemeMode(mode);
        if (mode === 'luminous' && getCurrentLuminousInfo) {
          const info = getCurrentLuminousInfo();
          showToast(`✨ Luminous Mode (${info.idx + 1}/${info.total} · ${info.name})`);
        } else {
          showToast(mode === 'dark' ? '🌙 Dark Theme' : '☀️ Light Theme');
        }
        renderInner();
      });
    });

    body.querySelector('#next-luminous-btn')?.addEventListener('click', () => {
      if (advanceLuminousBackdrop) {
        const info = advanceLuminousBackdrop();
        showToast(`✨ Backdrop ${info.idx + 1}/${info.total}: ${info.name}`);
        renderInner();
      }
    });

    body.querySelectorAll('[data-pick-luminous]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.pickLuminous, 10);
        if (!Number.isNaN(idx) && selectLuminousBackdrop) {
          const info = selectLuminousBackdrop(idx);
          showToast(`✨ Backdrop ${info.idx + 1}/${info.total}: ${info.name}`);
          renderInner();
        }
      });
    });

    // Wire preferences
    body.querySelector('#save-prefs-btn')?.addEventListener('click', () => {
      const displayName = body.querySelector('#set-name').value.trim() || 'Friend';
      const weightUnit = body.querySelector('#set-unit').value;
      store.updateProfile({ displayName, weightUnit });
      showToast('Preferences saved');
    });

    // Wire Firebase config save
    body.querySelector('#fb-save-cfg')?.addEventListener('click', async () => {
      try {
        const raw = body.querySelector('#fb-config-json').value.trim();
        const parsed = parseLooseFirebaseConfig(raw);
        syncEngine.saveRuntimeConfig(parsed);
        await syncEngine.init(parsed);
        showToast('Firebase connected! Now sign in to sync.');
        openSettingsModal(ctx);
      } catch (err) {
        showToast(err.message || 'Invalid Firebase JSON config');
      }
    });

    body.querySelector('#fb-clear-cfg')?.addEventListener('click', () => {
      syncEngine.clearRuntimeConfig();
      showToast('Cloud config cleared');
      openSettingsModal(ctx);
    });

    body.querySelector('#fb-google-btn')?.addEventListener('click', async () => {
      try {
        await syncEngine.signInWithGoogle();
        dialog.close();
      } catch (err) {
        showToast(err.message || 'Google sign-in failed');
      }
    });

    body.querySelector('#fb-email-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await syncEngine.signInEmail(
          body.querySelector('#fb-email').value.trim(),
          body.querySelector('#fb-pass').value,
          false
        );
        dialog.close();
      } catch (err) {
        showToast(err.message || 'Sign-in failed');
      }
    });

    body.querySelector('#fb-signup-btn')?.addEventListener('click', async () => {
      const email = body.querySelector('#fb-email').value.trim();
      const pass = body.querySelector('#fb-pass').value;
      if (!email || pass.length < 6) {
        showToast('Enter a valid email and 6+ character password');
        return;
      }
      try {
        await syncEngine.signInEmail(email, pass, true);
        dialog.close();
      } catch (err) {
        showToast(err.message || 'Sign-up failed');
      }
    });

    body.querySelector('#fb-push-now')?.addEventListener('click', async () => {
      await syncEngine.pushFullState(store.state);
      showToast('Workspace synced to cloud!');
    });

    body.querySelector('#fb-signout')?.addEventListener('click', async () => {
      await syncEngine.signOutUser();
      openSettingsModal(ctx);
    });

    body.querySelector('#fb-signout-wipe')?.addEventListener('click', async () => {
      await syncEngine.signOutUser();
      store.wipeLocalData();
      showToast('Signed out & wiped local data from this device');
      dialog.close();
    });

    // Backup & Reset
    body.querySelector('#export-json-btn')?.addEventListener('click', () => {
      const blob = new Blob([store.exportJSON()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `life-os-backup-${toISODate()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup exported');
    });

    body.querySelector('#import-json-input')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        showToast('Backup file too large (max 5 MB)');
        return;
      }
      try {
        const text = await file.text();
        store.importJSON(text);
        showToast('Workspace imported!');
        dialog.close();
      } catch (err) {
        showToast('Import failed: ' + err.message);
      }
    });

    body.querySelector('#reset-demo-btn')?.addEventListener('click', () => {
      store.resetDemoData();
      showToast('Reset to starter workspace');
      dialog.close();
    });
  };

  renderInner();
  if (!dialog.open) dialog.showModal();
}

/**
 * Allows pasting either strict JSON OR the JS object snippet straight from Firebase Console!
 */
function parseLooseFirebaseConfig(input) {
  if (!input) throw new Error('Please paste your Firebase config object.');
  try {
    return JSON.parse(input);
  } catch {
    // Extract key: "value" pairs safely without eval
    const keys = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId', 'measurementId'];
    const result = {};
    for (const k of keys) {
      const m = input.match(new RegExp(`["']?${k}["']?\\s*:\\s*["']([^"']+)["']`));
      if (m) result[k] = m[1];
    }
    if (!result.apiKey || !result.projectId) {
      throw new Error('Could not find apiKey and projectId in pasted config.');
    }
    return result;
  }
}

/**
 * Global Search / Command Palette (Ctrl+K)
 */
export function openSearchModal(ctx) {
  const { store, navigate, createPage } = ctx;
  const dialog = document.getElementById('search-dialog');
  const input = document.getElementById('global-search-input');
  const resultsEl = document.getElementById('global-search-results');

  const renderResults = (query = '') => {
    const q = query.trim().toLowerCase();
    const items = [];

    // Navigation shortcuts (every route verified active!)
    const quickNav = [
      { icon: '🏠', title: 'Home (Study OS, Life OS & UPSC Summary)', type: 'View', action: () => navigate('home') },
      { icon: '📚', title: 'Study OS — 6 Daily Blocks & Live UPSC Schedule', type: 'Study OS', action: () => { setActiveStudyTab('blocks'); navigate('study'); } },
      { icon: '🎯', title: 'UPSC Tracker — Today, Topics, Forecasts & Backlog', type: 'UPSC Plan', action: () => { setActiveStudyTab('upsc', 'schedule'); navigate('study'); } },
      { icon: '⚠️', title: 'Error Log & Maths Formula Vault', type: 'UPSC Vault', action: () => { setActiveStudyTab('upsc', 'errors'); navigate('study'); } },
      { icon: '📜', title: 'Official UPSC Syllabus (Prelims, GS I–IV, Maths I & II)', type: 'Syllabus', action: () => { setActiveStudyTab('syllabus'); navigate('study'); } },
      { icon: '🧮', title: 'UPSC Prelims Mock Calculator & Mains Answer Counter', type: 'Exams', action: () => { setActiveStudyTab('exams'); navigate('study'); } },
      { icon: '⏱️', title: 'Focus Timer — Pomodoro & Deep Work', type: 'Study OS', action: () => { setActiveStudyTab('focus'); navigate('study'); } },
      { icon: '📊', title: 'Study Report — Weekly & Monthly Hours Averages', type: 'Study OS', action: () => { setActiveStudyTab('report'); navigate('study'); } },
      { icon: '🏋️', title: 'Life OS — SHARP Workout Tracker & Daily BMI', type: 'Life OS', action: () => navigate('workouts') }
    ];

    for (const n of quickNav) {
      if (!q || n.title.toLowerCase().includes(q) || n.type.toLowerCase().includes(q)) items.push(n);
    }

    for (const sb of store.state.studyBlocks || []) {
      if (q && `${sb.title} ${sb.subject || ''}`.toLowerCase().includes(q)) {
        items.push({
          icon: '🧱',
          title: `${sb.title} (${sb.startTime}–${sb.endTime})`,
          type: 'Study Block',
          action: () => { setActiveStudyTab('blocks'); navigate('study'); }
        });
      }
    }

    if (q) {
      for (const topic of UPSC_TOPIC_CATALOG) {
        if (`${topic.name} ${topic.stream} ${topic.notesChecklist || ''}`.toLowerCase().includes(q)) {
          items.push({
            icon: topic.stream === 'Maths' ? '📐' : '📖',
            title: `${topic.name} (${topic.plannedStart.slice(0, 7)})`,
            type: `UPSC ${topic.stream}`,
            action: () => { setActiveStudyTab('upsc', 'topics'); navigate('study'); }
          });
        }
      }

      for (const syl of OFFICIAL_UPSC_SYLLABUS) {
        if (`${syl.paper} ${syl.area} ${syl.detail || ''}`.toLowerCase().includes(q)) {
          items.push({
            icon: '📜',
            title: `${syl.unit || syl.paper}: ${syl.area}`,
            type: syl.paper,
            action: () => { setActiveStudyTab('syllabus'); navigate('study'); }
          });
        }
      }
    }

    for (const w of store.state.workouts) {
      if (q && `${w.name} ${w.split || ''}`.toLowerCase().includes(q)) {
        items.push({
          icon: '🏋️',
          title: w.name,
          type: w.kind === 'template' ? 'SHARP Split' : 'Workout Log',
          action: () => navigate('workouts')
        });
      }
    }

    resultsEl.innerHTML = items.length
      ? items
          .slice(0, 14)
          .map(
            (it, idx) => `
            <button class="search-result-item" data-sr-idx="${idx}">
              <span style="display:flex;align-items:center;gap:10px;min-width:0;">
                <span>${escapeHtml(it.icon)}</span>
                <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.title)}</span>
              </span>
              <span class="tag">${escapeHtml(it.type)}</span>
            </button>`
          )
          .join('')
      : `<div class="muted" style="padding:18px;text-align:center;">No results found for “${escapeHtml(query)}”.</div>`;

    resultsEl.querySelectorAll('[data-sr-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        dialog.close();
        items[Number(btn.dataset.srIdx)].action();
      });
    });
  };

  input.value = '';
  renderResults('');
  input.oninput = () => renderResults(input.value);
  dialog.showModal();
  input.focus();
}
