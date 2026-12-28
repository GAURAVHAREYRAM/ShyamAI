/**
 * UPSC Combined GS + Mathematics Optional Planner View (inside Study OS)
 * Sub-tabs:
 *   1. Today & Schedule   — 3 daily windows (GS AM, Maths, GS PM), End-of-window confirmation, Carryover/Backlog
 *   2. Topics & Syllabus  — 4-stage mastery tracker, Topic History, Official UPSC Syllabus gap comparison
 *   3. Forecasts          — Separate GS & Maths pace forecasts vs 25 May 2028 & 29 Oct 2028 milestones
 *   4. Import & Review    — Idempotent PDF import summary & flagged entries needing user review
 */

import {
  escapeHtml,
  addDays,
  formatTime12h,
  showToast
} from '../utils.js';
import { uiIcon } from '../components/icons.js';
import { UPSC_IMPORT_SUMMARY } from '../data/upsc-plan-2027.js';
import {
  UPSC_PLAN_START,
  UPSC_PLAN_END,
  UPSC_MATHS_FIRST_PASS_MILESTONE,
  UPSC_STATUS_META,
  getIstNow,
  formatShortDate,
  ensureUpscPlanImported,
  importUpscPlanIdempotent,
  getUpscMeta,
  getSessionsForDate,
  saveUpscSessionUpdate,
  carryForwardSession,
  findNextCatchUpDate,
  shiftFutureSubjectForward,
  upsertTopicRecord,
  updateOfficialSyllabusArea,
  computeUpscDashboardSummary
} from '../upsc-engine.js';
import { startFocusForUpscSession } from './study-modules.js';

let activeUpscSubTab = 'schedule'; // 'schedule' | 'topics' | 'forecasts' | 'import'
let selectedPlanDate = '';
let topicFilter = 'all'; // 'all' | 'GS' | 'Maths' | 'official'
let topicSearch = '';
let expandedSessionId = '';
let expandedTopicKey = '';
let editingReqTopicKey = '';

export function jumpToUpscSubTab(subTab, dateIso = '') {
  if (subTab) activeUpscSubTab = subTab;
  if (dateIso) selectedPlanDate = dateIso;
}

export function renderUpscPlannerView(el, ctx, { switchToFocusTab, rerenderStudy }) {
  const { store } = ctx;
  ensureUpscPlanImported(store);

  const nowIst = getIstNow();
  const summary = computeUpscDashboardSummary(store, nowIst);
  if (!selectedPlanDate) {
    selectedPlanDate = summary.activeDate;
  }

  const rerender = () => renderUpscPlannerView(el, ctx, { switchToFocusTab, rerenderStudy });

  const launchFocus = (session) => {
    startFocusForUpscSession(session);
    if (switchToFocusTab) switchToFocusTab();
    else rerenderStudy();
  };

  el.innerHTML = `
    <!-- UPSC Header & Sub-Navigation -->
    <section class="card upsc-banner-card" style="margin-bottom:16px;">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:14px;flex-wrap:wrap;">
        <div style="min-width:0;flex:1;">
          <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-bottom:6px;">
            <span class="tag tag-${summary.overallTag}">${escapeHtml(summary.overallStatus)}</span>
            <span class="tag tag-purple mono">Asia/Kolkata · ${escapeHtml(nowIst.readableDate)} · ${escapeHtml(nowIst.time12)}</span>
            ${
              summary.isBeforeStart
                ? `<span class="tag tag-blue mono">Starts 20 Jan 2027 (in ${summary.daysUntilStart}d)</span>`
                : ''
            }
          </div>
          <h2 style="margin:0;font-size:21px;font-weight:800;display:flex;align-items:center;gap:9px;">
            ${uiIcon('upsc', 20)} <span>UPSC Combined GS + Maths Optional Plan</span>
          </h2>
          <div class="muted" style="font-size:12.5px;margin-top:4px;">
            GS Morning 5:00–7:00 AM · Maths Optional 7:30–10:20 AM · GS Afternoon 1:20–3:30 PM · Milestones: Maths 1st Pass (25 May 2028) & Horizon (29 Oct 2028)
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <div class="upsc-mini-stat">
            <span class="muted">PDF Plan</span>
            <strong class="mono">${summary.pdfPlanPct}%</strong>
          </div>
          <div class="upsc-mini-stat">
            <span class="muted">Official UPSC</span>
            <strong class="mono">${summary.syllabus.coveragePct}%</strong>
          </div>
          <div class="upsc-mini-stat">
            <span class="muted">Carryovers</span>
            <strong class="mono">${summary.counts.carriedOver}</strong>
          </div>
        </div>
      </div>

      <div style="margin-top:14px;">
        <div class="tabs">
          <button class="tab-btn ${activeUpscSubTab === 'schedule' ? 'active' : ''}" data-utab="schedule">
            ${uiIcon('blocks', 15)}<span>Today & Schedule</span>
          </button>
          <button class="tab-btn ${activeUpscSubTab === 'topics' ? 'active' : ''}" data-utab="topics">
            ${uiIcon('syllabus', 15)}<span>Topics & Syllabus</span>
          </button>
          <button class="tab-btn ${activeUpscSubTab === 'forecasts' ? 'active' : ''}" data-utab="forecasts">
            ${uiIcon('forecast', 15)}<span>Forecasts</span>
          </button>
          <button class="tab-btn ${activeUpscSubTab === 'import' ? 'active' : ''}" data-utab="import">
            ${uiIcon('report', 15)}<span>Import & Review (${UPSC_IMPORT_SUMMARY.reviewGroups.length})</span>
          </button>
        </div>
      </div>
    </section>

    <div id="upsc-sub-content"></div>
  `;

  el.querySelectorAll('[data-utab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeUpscSubTab = btn.dataset.utab;
      rerender();
    });
  });

  const body = el.querySelector('#upsc-sub-content');
  if (activeUpscSubTab === 'schedule') {
    renderScheduleSubTab(body, { store, summary, nowIst }, { rerender, launchFocus });
  } else if (activeUpscSubTab === 'topics') {
    renderTopicsSubTab(body, { store, summary, nowIst }, { rerender });
  } else if (activeUpscSubTab === 'forecasts') {
    renderForecastsSubTab(body, { summary }, { rerender });
  } else {
    renderImportReviewSubTab(body, { store }, { rerender });
  }
}

/* ==========================================================================
   SUB-TAB 1: TODAY & SCHEDULE + CONFIRMATIONS + CARRYOVER BACKLOG
   ========================================================================== */

function renderScheduleSubTab(el, { store, summary, nowIst }, { rerender, launchFocus }) {
  const dayPlan = getSessionsForDate(store, selectedPlanDate);
  const pending = summary.pendingConfirmations;
  const backlog = summary.backlog;
  const na = summary.nextAction;

  const isViewingToday = selectedPlanDate === nowIst.isoDate;
  const isViewingStart = selectedPlanDate === UPSC_PLAN_START;

  const renderWindowSection = (slotKey, heading, timeRange, accent, items) => {
    return `
      <div class="upsc-window-group">
        <div class="upsc-window-head">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="tag tag-${accent} mono">${escapeHtml(timeRange)}</span>
            <h3 style="margin:0;font-size:15.5px;font-weight:800;">${escapeHtml(heading)}</h3>
          </div>
          <span class="muted mono" style="font-size:11.5px;">${items.length} item${items.length === 1 ? '' : 's'}</span>
        </div>
        ${
          items.length
            ? items.map((item) => renderSessionCard(item)).join('')
            : `<div class="card muted" style="font-size:13px;">No sessions scheduled in this window for ${escapeHtml(formatShortDate(selectedPlanDate))}.</div>`
        }
      </div>
    `;
  };

  const renderSessionCard = (item) => {
    const st = UPSC_STATUS_META[item.status] || UPSC_STATUS_META.not_started;
    const planned = Number(item.plannedMinutes) || 120;
    const actual = Number(item.actualMinutes) || 0;
    const pct = Math.min(100, Math.round((actual / Math.max(1, planned)) * 100));
    const thresholdMin = Math.ceil(planned * 0.5);
    const isExpanded = expandedSessionId === item.id;
    const accent = item.stream === 'Maths' ? 'purple' : item.slot === 'gs_am' ? 'blue' : 'green';
    const remainingMin = Math.max(0, planned - actual);

    return `
      <article class="study-block-card accent-${accent} ${item.flaggedAttention ? 'upsc-attention-border' : ''}" data-session-card="${escapeHtml(item.id)}">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
              <span class="tag tag-${st.tag}">${escapeHtml(st.label)}</span>
              <span class="tag tag-${item.isCarryover ? 'orange' : 'gray'}">${item.isCarryover ? `Carryover (${escapeHtml(formatShortDate(item.carriedFromDate))})` : 'Original Plan'}</span>
              ${item.lectureRef ? `<span class="tag tag-purple mono">${escapeHtml(item.lectureRef)}</span>` : ''}
              ${item.partTag ? `<span class="tag tag-blue mono">${escapeHtml(item.partTag)}</span>` : ''}
              ${item.hasCatchUp ? `<span class="tag tag-green">Includes Catch-up (3:10–3:30 PM)</span>` : ''}
              ${item.isBuffer ? `<span class="tag tag-green">Buffer Day</span>` : ''}
              ${item.flaggedAttention ? `<span class="tag tag-yellow">Needs attention (&lt;50%)</span>` : ''}
              ${item.needsReview ? `<span class="tag tag-orange" title="${escapeHtml(item.reviewReason)}">Review note</span>` : ''}
            </div>
            <div class="muted" style="font-size:12px;font-weight:700;">${escapeHtml(item.subject)}</div>
            <h4 style="margin:2px 0 4px;font-size:16px;font-weight:800;line-height:1.3;">${escapeHtml(item.topic)}</h4>
            <p class="muted" style="margin:0;font-size:12.5px;line-height:1.5;">${escapeHtml(item.plannedWork)}</p>
            ${
              item.needsReview
                ? `<div class="upsc-note-strip" style="margin-top:6px;">Check note (p.${item.page}): ${escapeHtml(item.reviewReason)}</div>`
                : ''
            }
            ${
              item.wasEdited && item.originalPlan
                ? `<div class="muted" style="font-size:11px;margin-top:5px;">
                    Original PDF entry: ${escapeHtml(formatShortDate(item.originalPlan.date))} · ${escapeHtml(item.originalPlan.topic)} (${item.originalPlan.plannedMinutes}m)
                  </div>`
                : ''
            }
          </div>

          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0;">
            <div class="mono" style="font-size:13px;font-weight:800;">
              ${actual} / ${planned} min
            </div>
            ${
              item.videoTodayMin
                ? `<span class="muted mono" style="font-size:11px;">Video today: ${Math.floor(item.videoTodayMin / 60)}h ${item.videoTodayMin % 60}m</span>`
                : ''
            }
            ${
              item.questionsSolved > 0
                ? `<span class="tag tag-green mono">PYQs: ${item.questionsCorrect}/${item.questionsSolved}</span>`
                : ''
            }
          </div>
        </div>

        <!-- Progress bar with explicit 50% threshold marker -->
        <div class="upsc-progress-wrap">
          <div class="progress-track" style="position:relative;">
            <div class="progress-fill ${item.status === 'completed' ? 'green' : pct >= 50 ? '' : 'orange'}" style="width:${pct}%"></div>
            <span class="upsc-half-marker" title="50% attention/carryover threshold (${thresholdMin} min) — does not auto-complete"></span>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:11px;margin-top:3px;" class="muted mono">
            <span>${pct}% time logged</span>
            <span>50% threshold: ${thresholdMin}m (confirm to complete)</span>
          </div>
        </div>

        <!-- Quick Action Row -->
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm" data-u-start="${escapeHtml(item.id)}">▶ Start Focus</button>
          ${
            item.status !== 'completed'
              ? `<button class="btn btn-secondary btn-sm" data-u-complete="${escapeHtml(item.id)}" title="Mark completed even if studied less than planned">✓ Mark Complete</button>`
              : `<button class="btn btn-ghost btn-sm" data-u-reopen="${escapeHtml(item.id)}">↺ Reopen</button>`
          }
          ${
            item.status !== 'completed' && !item.carriedToId
              ? `<button class="btn btn-secondary btn-sm" data-u-partial="${escapeHtml(item.id)}">◑ Partial & Carry (${remainingMin}m)</button>
                 <button class="btn btn-ghost btn-sm" data-u-missed="${escapeHtml(item.id)}">Missed → Carry</button>`
              : item.carriedToId
              ? `<span class="tag tag-purple">Unfinished carried forward</span>`
              : ''
          }
          <button class="btn btn-ghost btn-sm" data-u-toggle-edit="${escapeHtml(item.id)}">${isExpanded ? '▲ Close Details' : '✎ Edit / Log PYQs & Notes'}</button>
        </div>

        <!-- Collapsible Inline Editor: Minutes, Status, Date, Topic, PYQs, Mistakes, Notes -->
        ${
          isExpanded
            ? `
              <form class="upsc-inline-editor" data-u-edit-form="${escapeHtml(item.id)}">
                <div class="form-row-2">
                  <div class="field">
                    <label>Actual Minutes Studied</label>
                    <input class="input mono" type="number" name="actualMinutes" min="0" max="1440" value="${actual}" />
                  </div>
                  <div class="field">
                    <label>Status</label>
                    <select class="select" name="status">
                      ${Object.entries(UPSC_STATUS_META)
                        .map(([k, v]) => `<option value="${k}" ${item.status === k ? 'selected' : ''}>${v.label}</option>`)
                        .join('')}
                    </select>
                  </div>
                </div>
                <div class="form-row-2">
                  <div class="field">
                    <label>Scheduled Date</label>
                    <input class="input mono" type="date" name="date" value="${escapeHtml(item.date)}" />
                  </div>
                  <div class="field">
                    <label>Planned Duration (min)</label>
                    <input class="input mono" type="number" name="plannedMinutes" min="15" max="600" value="${planned}" />
                  </div>
                </div>
                <div class="field">
                  <label>Topic / Activity Title</label>
                  <input class="input" type="text" name="topic" value="${escapeHtml(item.topic)}" />
                </div>
                <div class="form-row-2">
                  <div class="field">
                    <label>Questions / PYQs Solved</label>
                    <input class="input mono" type="number" name="questionsSolved" min="0" max="5000" value="${item.questionsSolved}" />
                  </div>
                  <div class="field">
                    <label>Questions Correct</label>
                    <input class="input mono" type="number" name="questionsCorrect" min="0" max="5000" value="${item.questionsCorrect}" />
                  </div>
                </div>
                <div class="field">
                  <label>Mistakes / Error Log</label>
                  <textarea class="textarea" rows="2" name="mistakes" placeholder="Record conceptual slips, calculation errors, or weak facts...">${escapeHtml(item.mistakes)}</textarea>
                </div>
                <div class="field">
                  <label>Session Notes</label>
                  <textarea class="textarea" rows="2" name="notes" placeholder="Key takeaways or course-player exact title...">${escapeHtml(item.notes)}</textarea>
                </div>
                <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;">
                  ${
                    item.originalPlan && !item.isCarryover
                      ? `<button type="button" class="btn btn-ghost btn-sm" data-u-reset-orig="${escapeHtml(item.id)}">↺ Restore Original PDF Details</button>`
                      : '<span></span>'
                  }
                  <button type="submit" class="btn btn-primary btn-sm">✓ Save Session</button>
                </div>
              </form>`
            : ''
        }
      </article>
    `;
  };

  el.innerHTML = `
    <!-- 1. "What Should I Do Next?" Action Card -->
    <section class="callout upsc-next-action" style="margin-bottom:16px;">
      <div style="flex-shrink:0;">${uiIcon('focus', 22)}</div>
      <div style="flex:1;min-width:0;">
        <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:var(--accent);">What Should I Do Next?</div>
        <div style="font-size:15px;font-weight:800;margin-top:2px;">${escapeHtml(na.title)}</div>
        <div class="muted" style="font-size:12.5px;margin-top:3px;">${escapeHtml(na.detail)}</div>
      </div>
      <button class="btn btn-primary btn-sm" id="upsc-next-action-btn">${escapeHtml(na.buttonLabel)}</button>
    </section>

    <!-- 2. Persistent End-of-Window Confirmation Queue -->
    ${
      pending.length
        ? `
          <section class="card upsc-confirm-banner" style="margin-bottom:16px;">
            <div class="section-head" style="margin-bottom:8px;">
              <h3 class="section-title">${uiIcon('clock', 16)} End-of-Window Confirmation (${pending.length} due)</h3>
              <span class="tag tag-yellow">Confirm completion or carry unfinished work safely</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:10px;">
              ${pending
                .slice(0, 4)
                .map((p) => {
                  const rem = Math.max(15, (Number(p.plannedMinutes) || 120) - (Number(p.actualMinutes) || 0));
                  return `
                    <div class="upsc-confirm-row">
                      <div style="min-width:0;flex:1;">
                        <div style="font-size:13px;font-weight:700;">
                          ${escapeHtml(formatShortDate(p.date))} · ${escapeHtml(p.slotLabel)} — ${escapeHtml(p.subject)}: ${escapeHtml(p.lectureRef || p.topic)}
                        </div>
                        <div class="muted mono" style="font-size:11.5px;">
                          Logged ${p.actualMinutes || 0} / ${p.plannedMinutes} min · Window ${p.startTime}–${p.endTime}
                        </div>
                      </div>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                        <input type="number" class="block-min-input" style="width:66px;" min="0" max="600" value="${p.actualMinutes || ''}" placeholder="min" data-conf-min="${escapeHtml(p.id)}" aria-label="Actual minutes" />
                        <button class="btn btn-primary btn-sm" data-conf-done="${escapeHtml(p.id)}">✓ Completed</button>
                        <button class="btn btn-secondary btn-sm" data-conf-partial="${escapeHtml(p.id)}">◑ Partial (Carry ${rem}m)</button>
                        <button class="btn btn-ghost btn-sm" data-conf-missed="${escapeHtml(p.id)}">Missed</button>
                      </div>
                    </div>`;
                })
                .join('')}
              ${pending.length > 4 ? `<div class="muted" style="font-size:12px;">+${pending.length - 4} more past windows waiting confirmation.</div>` : ''}
            </div>
          </section>`
        : ''
    }

    <!-- 3. Date Navigator -->
    <div class="card" style="margin-bottom:16px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <button class="btn btn-secondary btn-sm" id="u-prev-day">← Prev</button>
        <input type="date" id="u-date-picker" class="input mono" style="width:auto;padding:5px 10px;" min="${UPSC_PLAN_START}" max="${UPSC_PLAN_END}" value="${escapeHtml(selectedPlanDate)}" />
        <button class="btn btn-secondary btn-sm" id="u-next-day">Next →</button>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <button class="btn btn-sm ${isViewingToday ? 'btn-primary' : 'btn-ghost'}" id="u-jump-today">Today (IST)</button>
        <button class="btn btn-sm ${isViewingStart ? 'btn-primary' : 'btn-ghost'}" id="u-jump-start">Day 1 (20 Jan 2027)</button>
        <button class="btn btn-sm btn-ghost" id="u-jump-m1">Maths Pass End (25 May 2028)</button>
      </div>
    </div>

    <!-- 4. Three Daily Study Windows -->
    <div style="display:flex;flex-direction:column;gap:18px;margin-bottom:22px;">
      ${renderWindowSection('gs_am', 'UPSC General Studies — Morning', '05:00 – 07:00 AM', 'blue', dayPlan.gs_am)}
      ${renderWindowSection('maths', 'UPSC Mathematics Optional', '07:30 – 10:20 AM', 'purple', dayPlan.maths)}
      ${renderWindowSection('gs_pm', 'UPSC General Studies — Afternoon', '13:20 – 15:30 PM', 'green', dayPlan.gs_pm)}
    </div>

    <!-- 5. Carryover & Backlog Safe Placement Panel -->
    <section class="card">
      <div class="section-head">
        <h3 class="section-title">${uiIcon('carryover', 17)} Carryover & Unfinished Work Queue (${backlog.length})</h3>
        <span class="tag tag-${backlog.length ? 'yellow' : 'green'}">${backlog.length ? 'Non-destructive queue' : 'All clear'}</span>
      </div>
      ${
        backlog.length
          ? `<div style="display:flex;flex-direction:column;gap:10px;">
              ${backlog
                .map((b) => {
                  const nextCatch = findNextCatchUpDate(store, b.stream, b.carriedFromDate || nowIst.isoDate);
                  return `
                    <div class="upsc-confirm-row">
                      <div style="min-width:0;flex:1;">
                        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:3px;">
                          <span class="tag tag-orange">${escapeHtml(b.stream)} · ${b.plannedMinutes}m left</span>
                          <span class="tag tag-${b.date ? 'blue' : 'yellow'}">${b.date ? `Scheduled: ${escapeHtml(formatShortDate(b.date))}` : 'In Backlog (Pick date)'}</span>
                          <span class="muted mono" style="font-size:11px;">From ${escapeHtml(formatShortDate(b.carriedFromDate))}</span>
                        </div>
                        <div style="font-size:13.5px;font-weight:700;">${escapeHtml(b.subject)} — ${escapeHtml(b.topic)}</div>
                      </div>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                        <button class="btn btn-primary btn-sm" data-u-start="${escapeHtml(b.id)}">▶ Start</button>
                        <button class="btn btn-secondary btn-sm" data-co-catchup="${escapeHtml(b.id)}::${nextCatch.date}::${nextCatch.slot}" title="${escapeHtml(nextCatch.reason)}">
                          Use Catch-up (${escapeHtml(nextCatch.date.slice(5))})
                        </button>
                        <input type="date" class="input mono" style="width:136px;padding:4px 7px;font-size:11.5px;" min="${UPSC_PLAN_START}" max="${UPSC_PLAN_END}" value="${escapeHtml(b.date || nextCatch.date)}" data-co-date-inp="${escapeHtml(b.id)}" />
                        <button class="btn btn-ghost btn-sm" data-co-setdate="${escapeHtml(b.id)}">Move</button>
                        <button class="btn btn-ghost btn-sm" data-co-shift="${escapeHtml(b.stream)}::${escapeHtml(b.subject)}::${escapeHtml(b.carriedFromDate || selectedPlanDate)}" title="Shift future unstarted sessions of this subject forward by 1 study day">Shift Subject +1d</button>
                        <button class="btn btn-ghost btn-sm" data-u-complete="${escapeHtml(b.id)}">✓ Done</button>
                      </div>
                    </div>`;
                })
                .join('')}
            </div>`
          : `<div class="muted" style="font-size:13px;">No unfinished work in the backlog. If a session is missed or partially finished, only the unfinished minutes will be carried forward here without overwriting tomorrow's scheduled work.</div>`
      }
    </section>
  `;

  const findItem = (id) =>
    dayPlan.all.find((x) => x.id === id) ||
    pending.find((x) => x.id === id) ||
    backlog.find((x) => x.id === id) ||
    summary.nextSession;

  // Next Action Button
  el.querySelector('#upsc-next-action-btn')?.addEventListener('click', () => {
    if (na.actionType === 'start_focus') {
      const target = findItem(na.targetId);
      if (target) launchFocus(target);
    } else if (na.actionType === 'confirm') {
      const target = pending.find((p) => p.id === na.targetId);
      if (target) {
        selectedPlanDate = target.date;
        rerender();
      }
    } else if (na.actionType === 'open_topics') {
      activeUpscSubTab = 'topics';
      expandedTopicKey = na.targetId;
      rerender();
    } else {
      selectedPlanDate = UPSC_PLAN_START;
      rerender();
    }
  });

  // Date nav
  el.querySelector('#u-prev-day')?.addEventListener('click', () => {
    const prev = addDays(selectedPlanDate, -1);
    selectedPlanDate = prev < UPSC_PLAN_START ? UPSC_PLAN_START : prev;
    rerender();
  });
  el.querySelector('#u-next-day')?.addEventListener('click', () => {
    const nxt = addDays(selectedPlanDate, 1);
    selectedPlanDate = nxt > UPSC_PLAN_END ? UPSC_PLAN_END : nxt;
    rerender();
  });
  el.querySelector('#u-date-picker')?.addEventListener('change', (e) => {
    if (e.target.value) {
      selectedPlanDate = e.target.value;
      rerender();
    }
  });
  el.querySelector('#u-jump-today')?.addEventListener('click', () => {
    selectedPlanDate = nowIst.isoDate < UPSC_PLAN_START ? UPSC_PLAN_START : nowIst.isoDate;
    rerender();
  });
  el.querySelector('#u-jump-start')?.addEventListener('click', () => {
    selectedPlanDate = UPSC_PLAN_START;
    rerender();
  });
  el.querySelector('#u-jump-m1')?.addEventListener('click', () => {
    selectedPlanDate = UPSC_MATHS_FIRST_PASS_MILESTONE;
    rerender();
  });

  // End-of-window confirmation buttons
  el.querySelectorAll('[data-conf-done]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = pending.find((x) => x.id === btn.dataset.confDone);
      if (!item) return;
      const inp = el.querySelector(`[data-conf-min="${CSS.escape(item.id)}"]`);
      const mins = inp && inp.value !== '' ? Number(inp.value) : item.actualMinutes;
      saveUpscSessionUpdate(store, item, { actualMinutes: mins, status: 'completed', confirmedAt: Date.now() });
      showToast(`Confirmed completed: ${item.subject}`);
      rerender();
    });
  });

  el.querySelectorAll('[data-conf-partial]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = pending.find((x) => x.id === btn.dataset.confPartial);
      if (!item) return;
      const inp = el.querySelector(`[data-conf-min="${CSS.escape(item.id)}"]`);
      const mins = inp && inp.value !== '' ? Number(inp.value) : item.actualMinutes;
      const res = carryForwardSession(store, item, { mode: 'partial', actualMinutes: mins });
      showToast(res.carried ? `Carried ${res.remainingMin}m forward. ${res.placementNote}` : res.reason, 4000);
      rerender();
    });
  });

  el.querySelectorAll('[data-conf-missed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = pending.find((x) => x.id === btn.dataset.confMissed);
      if (!item) return;
      const res = carryForwardSession(store, item, { mode: 'missed', actualMinutes: 0 });
      showToast(res.carried ? `Marked missed; carried ${res.remainingMin}m safely.` : res.reason, 3600);
      rerender();
    });
  });

  // Session card actions
  el.querySelectorAll('[data-u-start]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = findItem(btn.dataset.uStart);
      if (item) launchFocus(item);
    });
  });

  el.querySelectorAll('[data-u-complete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = findItem(btn.dataset.uComplete);
      if (!item) return;
      saveUpscSessionUpdate(store, item, { status: 'completed', confirmedAt: Date.now() });
      showToast(`Marked Completed: ${item.subject} — ${item.lectureRef || item.topic}`);
      rerender();
    });
  });

  el.querySelectorAll('[data-u-reopen]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = findItem(btn.dataset.uReopen);
      if (!item) return;
      saveUpscSessionUpdate(store, item, { status: item.actualMinutes > 0 ? 'in_progress' : 'not_started', completedAt: '' });
      showToast('Session reopened');
      rerender();
    });
  });

  el.querySelectorAll('[data-u-partial]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = findItem(btn.dataset.uPartial);
      if (!item) return;
      const entered = window.prompt(
        `How many minutes did you study for "${item.subject}: ${item.topic}" (planned ${item.plannedMinutes}m)?\nOnly the remaining unfinished minutes will be carried forward.`,
        String(item.actualMinutes || Math.min(45, Math.floor(item.plannedMinutes / 2)))
      );
      if (entered === null) return;
      const mins = Math.max(0, Math.min(item.plannedMinutes, Math.round(Number(entered) || 0)));
      const res = carryForwardSession(store, item, { mode: mins === 0 ? 'missed' : 'partial', actualMinutes: mins });
      showToast(res.carried ? `Saved ${mins}m studied · Carried ${res.remainingMin}m forward. ${res.placementNote}` : res.reason, 4200);
      rerender();
    });
  });

  el.querySelectorAll('[data-u-missed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = findItem(btn.dataset.uMissed);
      if (!item) return;
      const res = carryForwardSession(store, item, { mode: 'missed', actualMinutes: 0 });
      showToast(res.carried ? `Carried ${res.remainingMin}m forward. ${res.placementNote}` : res.reason, 3800);
      rerender();
    });
  });

  el.querySelectorAll('[data-u-toggle-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      expandedSessionId = expandedSessionId === btn.dataset.uToggleEdit ? '' : btn.dataset.uToggleEdit;
      rerender();
    });
  });

  el.querySelectorAll('[data-u-edit-form]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const item = findItem(form.dataset.uEditForm);
      if (!item) return;
      const fd = new FormData(form);
      const nextStatus = fd.get('status');
      const nextDate = String(fd.get('date') || item.date);
      saveUpscSessionUpdate(store, item, {
        actualMinutes: Number(fd.get('actualMinutes')) || 0,
        status: nextDate !== item.date && nextStatus === 'not_started' ? 'rescheduled' : nextStatus,
        date: nextDate,
        plannedMinutes: Number(fd.get('plannedMinutes')) || item.plannedMinutes,
        topic: String(fd.get('topic') || item.topic).trim(),
        questionsSolved: Number(fd.get('questionsSolved')) || 0,
        questionsCorrect: Number(fd.get('questionsCorrect')) || 0,
        mistakes: String(fd.get('mistakes') || '').trim(),
        notes: String(fd.get('notes') || '').trim()
      });
      expandedSessionId = '';
      showToast('Session updated (original PDF record preserved)');
      rerender();
    });
  });

  el.querySelectorAll('[data-u-reset-orig]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = findItem(btn.dataset.uResetOrig);
      if (!item || !item.originalPlan) return;
      saveUpscSessionUpdate(store, item, {
        date: item.originalPlan.date,
        topic: item.originalPlan.topic,
        plannedMinutes: item.originalPlan.plannedMinutes
      });
      showToast('Restored original PDF topic, date & duration (your study logs preserved)');
      rerender();
    });
  });

  // Carryover placement actions
  el.querySelectorAll('[data-co-catchup]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [id, date, slot] = btn.dataset.coCatchup.split('::');
      const item = backlog.find((b) => b.id === id);
      if (!item) return;
      saveUpscSessionUpdate(store, item, { date, slot });
      showToast(`Scheduled carryover into catch-up slot on ${formatShortDate(date)}`);
      rerender();
    });
  });

  el.querySelectorAll('[data-co-setdate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.coSetdate;
      const item = backlog.find((b) => b.id === id);
      const inp = el.querySelector(`[data-co-date-inp="${CSS.escape(id)}"]`);
      if (!item || !inp?.value) return;
      saveUpscSessionUpdate(store, item, { date: inp.value });
      showToast(`Moved carryover to ${formatShortDate(inp.value)}`);
      rerender();
    });
  });

  el.querySelectorAll('[data-co-shift]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [stream, subject, fromDate] = btn.dataset.coShift.split('::');
      const count = shiftFutureSubjectForward(store, stream, subject, fromDate);
      showToast(`Shifted ${count} upcoming unstarted ${subject} sessions forward by 1 study day (completed records preserved).`, 4000);
      rerender();
    });
  });
}

/* ==========================================================================
   SUB-TAB 2: TOPICS & OFFICIAL UPSC SYLLABUS COVERAGE
   ========================================================================== */

function renderTopicsSubTab(el, { store, summary, nowIst }, { rerender }) {
  const { topics, syllabus } = summary;
  const q = topicSearch.trim().toLowerCase();

  const filteredTopics = topics.filter((t) => {
    if (topicFilter === 'GS' && t.stream !== 'GS') return false;
    if (topicFilter === 'Maths' && t.stream !== 'Maths') return false;
    if (q && !t.name.toLowerCase().includes(q) && !t.notesChecklist.toLowerCase().includes(q)) return false;
    return true;
  });

  el.innerHTML = `
    <!-- Dual Progress Comparison: PDF Plan vs Official UPSC Syllabus -->
    <div class="dashboard-grid" style="margin-bottom:16px;">
      <section class="card">
        <div class="section-head">
          <h3 class="section-title">${uiIcon('blocks', 16)} Imported PDF Plan Progress</h3>
          <span class="tag tag-purple mono">${summary.pdfPlanPct}% (${summary.origCompleted}/${summary.totalOrig})</span>
        </div>
        <div class="progress-track" style="margin-bottom:8px;"><div class="progress-fill" style="width:${summary.pdfPlanPct}%"></div></div>
        <div class="muted" style="font-size:12px;">
          Tracks completion across the 649-day imported GS + Maths PDF timetable. Completing the PDF plan does <strong>not</strong> automatically cover unmapped Official UPSC areas.
        </div>
      </section>

      <section class="card">
        <div class="section-head">
          <h3 class="section-title">${uiIcon('upsc', 16)} Official UPSC CSE Syllabus Coverage</h3>
          <span class="tag tag-green mono">${syllabus.coveragePct}% (${syllabus.coveredCount}/${syllabus.totalAreas})</span>
        </div>
        <div class="progress-track" style="margin-bottom:8px;"><div class="progress-fill green" style="width:${syllabus.coveragePct}%"></div></div>
        <div class="muted" style="font-size:12px;">
          <strong>${syllabus.unmappedCount} official UPSC areas</strong> have no matching PDF plan entries (e.g., Essay, CSAT, World History, Post-Independence, IR, Art & Culture, Current Affairs).
        </div>
      </section>
    </div>

    <!-- Filter & Search -->
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:16px;">
      <div class="tabs">
        <button class="tab-btn ${topicFilter === 'all' ? 'active' : ''}" data-tfilt="all">All PDF Topics (${topics.length})</button>
        <button class="tab-btn ${topicFilter === 'GS' ? 'active' : ''}" data-tfilt="GS">GS Subjects</button>
        <button class="tab-btn ${topicFilter === 'Maths' ? 'active' : ''}" data-tfilt="Maths">Maths Optional</button>
        <button class="tab-btn ${topicFilter === 'official' ? 'active' : ''}" data-tfilt="official">Official Syllabus & Gaps (${syllabus.unmappedCount} gaps)</button>
      </div>
      ${
        topicFilter !== 'official'
          ? `<input id="upsc-topic-search" class="input" style="max-width:240px;" placeholder="Filter topic or chapter..." value="${escapeHtml(topicSearch)}" />`
          : ''
      }
    </div>

    ${
      topicFilter === 'official'
        ? renderOfficialSyllabusPanel(syllabus)
        : `
          <div class="study-blocks-grid">
            ${filteredTopics.map((t) => renderTopicCard(t, nowIst)).join('')}
          </div>`
    }
  `;

  el.querySelectorAll('[data-tfilt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      topicFilter = btn.dataset.tfilt;
      rerender();
    });
  });

  el.querySelector('#upsc-topic-search')?.addEventListener('input', (e) => {
    topicSearch = e.target.value;
    rerender();
  });

  // Wire Official Syllabus status updates
  el.querySelectorAll('[data-syl-status]').forEach((sel) => {
    sel.addEventListener('change', () => {
      const area = syllabus.areas.find((a) => a.id === sel.dataset.sylStatus);
      if (!area) return;
      const val = sel.value;
      updateOfficialSyllabusArea(store, area, {
        status: val,
        covered: val === 'covered' || val === 'revised'
      });
      showToast(`Updated ${area.area}`);
      rerender();
    });
  });

  // Wire 4-stage track toggles & topic actions
  const findT = (key) => topics.find((x) => x.key === key);

  el.querySelectorAll('[data-t-stage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [key, stage] = btn.dataset.tStage.split('::');
      const t = findT(key);
      if (!t) return;
      if (stage === 'firstPass') {
        const next = !t.firstPassDone;
        upsertTopicRecord(
          store, t.key, t.stream, t.name,
          { firstPassDone: next, firstPassDate: next ? nowIst.isoDate : '' },
          { event: next ? 'First pass marked done' : 'First pass reopened', detail: t.name }
        );
      } else if (stage === 'practice') {
        const next = !t.practiceDone;
        upsertTopicRecord(
          store, t.key, t.stream, t.name,
          { practiceDone: next },
          { event: next ? 'Practice & PYQs marked done' : 'Practice reopened', detail: `${t.pyqsAttempted} PYQs logged` }
        );
      } else if (stage === 'revision') {
        const next = !t.revisionDone;
        upsertTopicRecord(
          store, t.key, t.stream, t.name,
          { revisionDone: next },
          { event: next ? 'Revision stage marked done' : 'Revision reopened', detail: `${t.revisions.length} revisions recorded` }
        );
      } else if (stage === 'examReady') {
        if (!t.examReady && !t.canBeExamReady) {
          const ok = window.confirm(
            `Not all completion requirements are met yet for ${t.name} (First pass: ${t.firstPassDone ? 'Yes' : 'No'}, PYQs: ${t.pyqsAttempted}/${t.requirements.minPyqs}, Revisions: ${t.revisions.length}/${t.requirements.minRevisions}).\n\nMark Exam-Ready anyway, or cancel and edit requirements first?`
          );
          if (!ok) return;
        }
        const next = !t.examReady;
        upsertTopicRecord(
          store, t.key, t.stream, t.name,
          { examReady: next },
          { event: next ? 'Marked Exam-Ready' : 'Removed Exam-Ready status', detail: t.name }
        );
      }
      rerender();
    });
  });

  el.querySelectorAll('[data-t-conf]').forEach((sel) => {
    sel.addEventListener('change', () => {
      const t = findT(sel.dataset.tConf);
      if (!t) return;
      upsertTopicRecord(store, t.key, t.stream, t.name, { confidence: sel.value });
      showToast(`Confidence updated for ${t.name}`);
      rerender();
    });
  });

  el.querySelectorAll('[data-t-log-rev]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = findT(btn.dataset.tLogRev);
      if (!t) return;
      const note = window.prompt(`Revision note for ${t.name} (optional):`, `Revision #${t.revisions.length + 1}`);
      if (note === null) return;
      const nextRevs = [...t.revisions, { date: nowIst.isoDate, note: note.trim() }];
      const intervals = [3, 7, 14, 30];
      const gap = intervals[Math.min(intervals.length - 1, nextRevs.length - 1)];
      const nextDate = addDays(nowIst.isoDate, gap);
      upsertTopicRecord(
        store, t.key, t.stream, t.name,
        { revisions: nextRevs, nextRevisionDate: nextDate, revisionDone: nextRevs.length >= (t.requirements.minRevisions || 2) },
        { event: `Revision #${nextRevs.length} completed`, detail: `${note.trim() || 'Reviewed'} · Next due ${nextDate}` }
      );
      showToast(`Logged revision #${nextRevs.length}! Next spaced revision: ${formatShortDate(nextDate)}`);
      rerender();
    });
  });

  el.querySelectorAll('[data-t-log-pyq]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = findT(btn.dataset.tLogPyq);
      if (!t) return;
      const att = window.prompt(`How many new PYQs/questions did you attempt for ${t.name}?`, '10');
      if (att === null) return;
      const aNum = Math.max(0, Math.round(Number(att) || 0));
      if (!aNum) return;
      const corr = window.prompt(`How many out of ${aNum} were correct?`, String(Math.round(aNum * 0.7)));
      if (corr === null) return;
      const cNum = Math.max(0, Math.min(aNum, Math.round(Number(corr) || 0)));
      const rec = store.state.upscRecords.find((r) => r.kind === 'topic' && r.topicKey === t.key);
      const nextManualAtt = (Number(rec?.pyqsAttempted) || 0) + aNum;
      const nextManualCorr = (Number(rec?.pyqsCorrect) || 0) + cNum;
      upsertTopicRecord(
        store, t.key, t.stream, t.name,
        { pyqsAttempted: nextManualAtt, pyqsCorrect: nextManualCorr },
        { event: `Logged ${aNum} PYQs (${cNum} correct)`, detail: t.name }
      );
      showToast(`Added ${aNum} PYQs (${cNum} correct) to ${t.name}`);
      rerender();
    });
  });

  el.querySelectorAll('[data-t-hist]').forEach((btn) => {
    btn.addEventListener('click', () => {
      expandedTopicKey = expandedTopicKey === btn.dataset.tHist ? '' : btn.dataset.tHist;
      rerender();
    });
  });

  el.querySelectorAll('[data-t-req-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      editingReqTopicKey = editingReqTopicKey === btn.dataset.tReqToggle ? '' : btn.dataset.tReqToggle;
      rerender();
    });
  });

  el.querySelectorAll('[data-t-req-form]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const t = findT(form.dataset.tReqForm);
      if (!t) return;
      const fd = new FormData(form);
      upsertTopicRecord(
        store, t.key, t.stream, t.name,
        {
          requirements: {
            firstPass: fd.get('firstPass') === 'on',
            minPyqs: Math.max(0, Math.round(Number(fd.get('minPyqs')) || 0)),
            minRevisions: Math.max(0, Math.round(Number(fd.get('minRevisions')) || 0)),
            notesCheck: true
          }
        },
        { event: 'Updated exam-ready requirements', detail: `Min PYQs: ${fd.get('minPyqs')}, Min Revisions: ${fd.get('minRevisions')}` }
      );
      editingReqTopicKey = '';
      showToast(`Saved completion requirements for ${t.name}`);
      rerender();
    });
  });
}

function renderTopicCard(t, nowIst) {
  const showHistory = expandedTopicKey === t.key;
  const showReqEdit = editingReqTopicKey === t.key;
  const accuracy = t.pyqsAttempted > 0 ? Math.round((t.pyqsCorrect / t.pyqsAttempted) * 100) : null;
  const revDue = t.nextRevisionDate && t.nextRevisionDate <= nowIst.isoDate;

  return `
    <article class="study-block-card accent-${t.stream === 'Maths' ? 'purple' : 'blue'}">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
        <div style="min-width:0;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:5px;">
            <span class="tag tag-${t.stream === 'Maths' ? 'purple' : 'blue'}">${escapeHtml(t.stream)}</span>
            <span class="tag tag-${t.statusTag}">${escapeHtml(t.statusLabel)}</span>
            ${revDue ? `<span class="tag tag-orange">Revision Due</span>` : ''}
          </div>
          <h3 style="margin:0;font-size:16px;font-weight:800;">${escapeHtml(t.name)}</h3>
          ${t.notesChecklist ? `<div class="muted" style="font-size:11.5px;margin-top:3px;">${escapeHtml(t.notesChecklist)}</div>` : ''}
        </div>
        <select class="select" style="width:auto;padding:4px 8px;font-size:11.5px;" data-t-conf="${escapeHtml(t.key)}" aria-label="Confidence">
          <option value="low" ${t.confidence === 'low' ? 'selected' : ''}>Low conf.</option>
          <option value="medium" ${t.confidence === 'medium' ? 'selected' : ''}>Medium conf.</option>
          <option value="high" ${t.confidence === 'high' ? 'selected' : ''}>High conf.</option>
        </select>
      </div>

      <!-- Dates & Session Metrics -->
      <div class="upsc-topic-meta-grid">
        <div><span class="muted">Planned</span><strong class="mono">${escapeHtml(t.plannedStart.slice(2))} → ${escapeHtml(t.plannedEnd.slice(2))}</strong></div>
        <div><span class="muted">First / Last Studied</span><strong class="mono">${t.firstStudiedDate ? escapeHtml(t.firstStudiedDate.slice(5)) : '—'} / ${t.lastStudiedDate ? escapeHtml(t.lastStudiedDate.slice(5)) : '—'}</strong></div>
        <div><span class="muted">Sessions</span><strong class="mono">${t.completedSessions}/${t.plannedSessions} done · ${t.partialSessions} part · ${t.missedSessions} miss</strong></div>
        <div><span class="muted">Minutes</span><strong class="mono">${t.actualMinutes}m / ${t.plannedMinutes}m (${t.remainingSessions} rem)</strong></div>
        <div><span class="muted">PYQs / Questions</span><strong class="mono">${t.pyqsAttempted} att${accuracy !== null ? ` · ${t.pyqsCorrect} ok (${accuracy}%)` : ''}</strong></div>
        <div><span class="muted">Revisions / Next</span><strong class="mono">${t.revisions.length}x · ${t.nextRevisionDate ? escapeHtml(t.nextRevisionDate.slice(5)) : '—'}</strong></div>
      </div>

      <div class="progress-track"><div class="progress-fill ${t.planPct >= 80 ? 'green' : ''}" style="width:${t.planPct}%"></div></div>

      <!-- 4 Separate Mastery Tracks (Exam-ready is NEVER auto-set from lectures alone!) -->
      <div class="upsc-stages-grid">
        <button class="upsc-stage-pill ${t.firstPassDone ? 'done' : ''}" data-t-stage="${escapeHtml(t.key)}::firstPass">
          <span>${t.firstPassDone ? '✓' : '○'} 1. First Pass</span>
          <small class="mono">${t.firstPassDate ? t.firstPassDate.slice(5) : `${t.planPct}%`}</small>
        </button>
        <button class="upsc-stage-pill ${t.practiceDone ? 'done' : ''}" data-t-stage="${escapeHtml(t.key)}::practice">
          <span>${t.practiceDone ? '✓' : '○'} 2. Practice & PYQs</span>
          <small class="mono">${t.pyqsAttempted}/${t.requirements.minPyqs}</small>
        </button>
        <button class="upsc-stage-pill ${t.revisionDone ? 'done' : ''}" data-t-stage="${escapeHtml(t.key)}::revision">
          <span>${t.revisionDone ? '✓' : '○'} 3. Revision</span>
          <small class="mono">${t.revisions.length}/${t.requirements.minRevisions}x</small>
        </button>
        <button class="upsc-stage-pill ${t.examReady ? 'done' : ''}" data-t-stage="${escapeHtml(t.key)}::examReady">
          <span>${t.examReady ? '✓' : '○'} 4. Exam-Ready</span>
          <small class="mono">${t.examReady ? 'Verified' : t.canBeExamReady ? 'Ready to mark' : 'Req pending'}</small>
        </button>
      </div>

      <!-- Topic Actions -->
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
        <button class="btn btn-secondary btn-sm" data-t-log-pyq="${escapeHtml(t.key)}">+ Log PYQs</button>
        <button class="btn btn-secondary btn-sm" data-t-log-rev="${escapeHtml(t.key)}">+ Log Revision</button>
        <button class="btn btn-ghost btn-sm" data-t-req-toggle="${escapeHtml(t.key)}">⚙ Requirements</button>
        <button class="btn btn-ghost btn-sm" data-t-hist="${escapeHtml(t.key)}">${showHistory ? '▲ Hide History' : `History (${t.history.length})`}</button>
      </div>

      ${
        showReqEdit
          ? `
            <form class="upsc-inline-editor" data-t-req-form="${escapeHtml(t.key)}">
              <div style="font-size:12px;font-weight:700;margin-bottom:6px;">Exam-Ready Completion Requirements</div>
              <div class="form-row-2">
                <div class="field">
                  <label>Minimum PYQs / Problems</label>
                  <input class="input mono" type="number" name="minPyqs" min="0" max="1000" value="${t.requirements.minPyqs}" />
                </div>
                <div class="field">
                  <label>Minimum Revisions</label>
                  <input class="input mono" type="number" name="minRevisions" min="0" max="50" value="${t.requirements.minRevisions}" />
                </div>
              </div>
              <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:8px;">
                <input type="checkbox" name="firstPass" ${t.requirements.firstPass ? 'checked' : ''} />
                Require First Pass completion
              </label>
              <button type="submit" class="btn btn-primary btn-sm">Save Requirements</button>
            </form>`
          : ''
      }

      ${
        showHistory
          ? `
            <div class="upsc-inline-editor">
              <div style="font-size:12px;font-weight:700;margin-bottom:6px;">Topic Completion & Revision History</div>
              ${
                t.history.length
                  ? `<div class="mini-list">
                      ${t.history
                        .slice(0, 10)
                        .map(
                          (h) => `
                          <div class="mini-item">
                            <span class="tag mono">${escapeHtml(h.date)}</span>
                            <span class="mini-title"><strong>${escapeHtml(h.event)}</strong>${h.detail ? ` — ${escapeHtml(h.detail)}` : ''}</span>
                          </div>`
                        )
                        .join('')}
                    </div>`
                  : `<div class="muted" style="font-size:12px;">No events recorded yet. Complete sessions, log PYQs, or record a revision to build history.</div>`
              }
            </div>`
          : ''
      }
    </article>
  `;
}

function renderOfficialSyllabusPanel(syllabus) {
  const byPaper = new Map();
  for (const a of syllabus.areas) {
    if (!byPaper.has(a.paper)) byPaper.set(a.paper, []);
    byPaper.get(a.paper).push(a);
  }

  return `
    <div class="callout" style="margin-bottom:16px;">
      <div style="flex-shrink:0;">${uiIcon('exams', 20)}</div>
      <div>
        <strong>Official UPSC Syllabus vs Imported PDF Plan</strong>
        <div class="muted" style="font-size:12.5px;margin-top:2px;">
          Areas marked <span class="tag tag-orange">Not in PDF Plan</span> have no matching lectures in the uploaded PDF. Plan separate self-study / current affairs / essay / CSAT blocks for them so your official syllabus tracking stays honest.
        </div>
      </div>
    </div>

    <div style="display:flex;flex-direction:column;gap:14px;">
      ${Array.from(byPaper.entries())
        .map(
          ([paper, items]) => `
          <section class="card">
            <div class="section-head">
              <h3 class="section-title">${escapeHtml(paper)}</h3>
              <span class="tag mono">${items.filter((x) => x.covered).length}/${items.length} covered</span>
            </div>
            <div class="mini-list">
              ${items
                .map(
                  (a) => `
                  <div class="mini-item" style="flex-wrap:wrap;gap:8px;">
                    <div style="flex:1;min-width:200px;">
                      <div style="font-size:13.5px;font-weight:700;">${escapeHtml(a.area)}</div>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
                        ${
                          a.inPdfPlan
                            ? `<span class="tag tag-blue mono">Linked PDF Plan: ${a.pdfPct}%</span>`
                            : `<span class="tag tag-orange">Not in PDF Plan — No matching entries</span>`
                        }
                      </div>
                    </div>
                    <select class="select" style="width:auto;padding:5px 9px;font-size:12px;" data-syl-status="${escapeHtml(a.id)}">
                      <option value="not_started" ${a.status === 'not_started' ? 'selected' : ''}>Not started</option>
                      <option value="in_progress" ${a.status === 'in_progress' ? 'selected' : ''}>In progress</option>
                      <option value="covered" ${a.status === 'covered' ? 'selected' : ''}>Covered</option>
                      <option value="revised" ${a.status === 'revised' ? 'selected' : ''}>Revised</option>
                    </select>
                  </div>`
                )
                .join('')}
            </div>
          </section>`
        )
        .join('')}
    </div>
  `;
}

/* ==========================================================================
   SUB-TAB 3: COMPLETION FORECASTS & CALM WARNINGS
   ========================================================================== */

function renderForecastsSubTab(el, { summary }) {
  const { forecasts } = summary;
  const fmtDiff = (d) => {
    if (d === null || d === undefined) return '—';
    if (d === 0) return 'On plan date';
    return d > 0 ? `+${d} days after plan` : `${Math.abs(d)} days ahead`;
  };

  const renderMilestoneCard = (title, f, paceLabel) => `
    <section class="card">
      <div class="section-head">
        <h3 class="section-title">${uiIcon('forecast', 17)} ${escapeHtml(title)}</h3>
        <span class="tag tag-${f.statusTag}">${escapeHtml(f.status)}</span>
      </div>
      <div class="upsc-topic-meta-grid" style="margin-bottom:10px;">
        <div><span class="muted">Planned Milestone</span><strong class="mono">${escapeHtml(formatShortDate(f.plannedFinish))}</strong></div>
        <div><span class="muted">Projected Finish</span><strong class="mono">${f.hasEnoughData ? escapeHtml(formatShortDate(f.projectedFinish)) : 'Not enough progress data yet.'}</strong></div>
        <div><span class="muted">Difference vs Plan</span><strong class="mono">${f.hasEnoughData ? fmtDiff(f.diffDays) : '—'}</strong></div>
        <div><span class="muted">Remaining Items</span><strong class="mono">${f.remainingItems}</strong></div>
        <div><span class="muted">Pace Needed</span><strong class="mono">${f.neededWeeklyPace}/wk</strong></div>
        <div><span class="muted">Confidence</span><strong class="mono">${escapeHtml(f.confidence)}</strong></div>
      </div>
      <div class="muted" style="font-size:12px;">Data used: ${escapeHtml(f.dataUsed || paceLabel)}</div>
    </section>
  `;

  el.innerHTML = `
    <div class="dashboard-grid" style="margin-bottom:16px;">
      ${renderMilestoneCard('Maths First Video Pass Milestone', forecasts.mathsFirstPass, forecasts.mathsPace.dataUsed)}
      ${renderMilestoneCard('Full General Studies Plan Horizon', forecasts.gsFullPlan, forecasts.gsPace.dataUsed)}
    </div>

    <div class="card" style="margin-bottom:16px;">
      <div class="section-head">
        <h3 class="section-title">${uiIcon('upsc', 17)} Combined Plan Horizon (29 Oct 2028)</h3>
        <span class="tag tag-${forecasts.combined.statusTag}">${escapeHtml(forecasts.combined.status)}</span>
      </div>
      <div style="display:flex;gap:18px;flex-wrap:wrap;font-size:13.5px;">
        <div><span class="muted">Planned:</span> <strong class="mono">29 Oct 2028</strong></div>
        <div><span class="muted">Projected:</span> <strong class="mono">${forecasts.combined.hasEnoughData ? escapeHtml(formatShortDate(forecasts.combined.projectedFinish)) : 'Not enough progress data yet.'}</strong></div>
        <div><span class="muted">GS Pace:</span> <strong class="mono">${forecasts.gsPace.hasEnoughData ? `${forecasts.gsPace.itemsPerWeek}/wk` : 'Building baseline'}</strong></div>
        <div><span class="muted">Maths Pace:</span> <strong class="mono">${forecasts.mathsPace.hasEnoughData ? `${forecasts.mathsPace.itemsPerWeek}/wk` : 'Building baseline'}</strong></div>
      </div>
      <div class="muted" style="font-size:12px;margin-top:6px;">
        Milestones are plan targets, not guarantees. Forecasts activate separately for GS and Maths once at least 6 scheduled items are completed in that stream.
      </div>
    </div>

    ${
      forecasts.warnings.length || forecasts.catchUpPlan
        ? `
          <section class="card" style="margin-bottom:16px;border-color:rgba(245,158,11,0.38);">
            <div class="section-head">
              <h3 class="section-title">${uiIcon('carryover', 17)} Schedule Advisories & Realistic Catch-Up Plan</h3>
            </div>
            ${
              forecasts.warnings.length
                ? `<div style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px;">
                    ${forecasts.warnings.map((w) => `<div class="upsc-note-strip">${escapeHtml(w)}</div>`).join('')}
                  </div>`
                : ''
            }
            ${
              forecasts.catchUpPlan
                ? `<div style="font-size:13px;line-height:1.5;"><strong>Suggested catch-up approach:</strong> ${escapeHtml(forecasts.catchUpPlan)}</div>`
                : ''
            }
          </section>`
        : ''
    }

    <section class="card">
      <div class="section-head">
        <h3 class="section-title">Per-Subject & Maths Topic Forecasts</h3>
        <span class="muted mono" style="font-size:11.5px;">${forecasts.topicForecasts.length} tracked areas</span>
      </div>
      <div class="habit-table-wrap">
        <table class="habit-table">
          <thead>
            <tr>
              <th>Subject / Topic</th>
              <th>Planned Finish</th>
              <th>Projected</th>
              <th>Diff</th>
              <th>Remaining</th>
              <th>Needed Pace</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${forecasts.topicForecasts
              .map(
                (tf) => `
                <tr>
                  <td style="text-align:left;">
                    <span class="tag tag-${tf.stream === 'Maths' ? 'purple' : 'blue'}" style="margin-right:5px;">${tf.stream}</span>
                    <strong>${escapeHtml(tf.name)}</strong>
                  </td>
                  <td class="mono" style="font-size:12px;">${escapeHtml(formatShortDate(tf.plannedFinish))}</td>
                  <td class="mono" style="font-size:12px;">${tf.hasEnoughData ? escapeHtml(formatShortDate(tf.projectedFinish)) : 'Not enough data'}</td>
                  <td class="mono" style="font-size:12px;">${tf.hasEnoughData ? fmtDiff(tf.diffDays) : '—'}</td>
                  <td class="mono">${tf.remainingItems}</td>
                  <td class="mono">${tf.neededWeeklyPace}/wk</td>
                  <td><span class="tag tag-${tf.statusTag}">${escapeHtml(tf.status)}</span></td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

/* ==========================================================================
   SUB-TAB 4: IDEMPOTENT PDF IMPORT SUMMARY & ENTRIES NEEDING REVIEW
   ========================================================================== */

function renderImportReviewSubTab(el, { store }, { rerender }) {
  const meta = getUpscMeta(store);
  const s = UPSC_IMPORT_SUMMARY;

  const quickCheckLinks = [
    { label: 'Env Class 39 (No runtime)', date: '2027-11-23' },
    { label: 'Env Class 40 (No runtime)', date: '2027-11-25' },
    { label: 'S&T L43 Generic PD8 Title', date: '2028-01-28' },
    { label: 'Society Class 10 Pt 2 (0m PM)', date: '2028-03-28' },
    { label: 'Maths 1st Pass End (CH02 L18B)', date: '2028-05-25' },
    { label: 'Ancient India Self-Study Day 1', date: '2028-09-18' }
  ];

  el.innerHTML = `
    <section class="card" style="margin-bottom:16px;">
      <div class="section-head">
        <h3 class="section-title">${uiIcon('upsc', 18)} PDF Timetable Import Summary</h3>
        <button class="btn btn-primary btn-sm" id="upsc-reimport-btn">↻ Re-Import / Verify PDF (Idempotent)</button>
      </div>
      <div class="muted" style="font-size:12.5px;margin-bottom:12px;">
        Source: <code>${escapeHtml(s.sourceFile)}</code> · Timezone: <strong>${escapeHtml(s.timezone)}</strong> ·
        Import runs: <strong class="mono">${meta?.importCount || 1}</strong> (idempotent — zero duplicate entries created).
      </div>

      <div class="workout-stats-row">
        <div class="card" style="padding:12px 14px;">
          <div class="kpi-label"><span>GS Schedule Items</span></div>
          <div class="kpi-value">${s.gsEntries}</div>
          <div class="kpi-foot">${s.gsVideoDays} video days + ${s.gsAncientIndiaDays} Ancient India self-study</div>
        </div>
        <div class="card" style="padding:12px 14px;">
          <div class="kpi-label"><span>Maths Schedule Items</span></div>
          <div class="kpi-value">${s.mathsEntries}</div>
          <div class="kpi-foot">${s.mathsLectureSessions} Part A/B lecture sessions (ends 25 May 2028)</div>
        </div>
        <div class="card" style="padding:12px 14px;">
          <div class="kpi-label"><span>Plan Horizon</span></div>
          <div class="kpi-value">${s.totalDays}d</div>
          <div class="kpi-foot">20 Jan 2027 → 29 Oct 2028 (${s.totalPages} PDF pages)</div>
        </div>
        <div class="card" style="padding:12px 14px;">
          <div class="kpi-label"><span>Unparsed Rows</span></div>
          <div class="kpi-value">${s.unparsedRows}</div>
          <div class="kpi-foot">100% continuity verified</div>
        </div>
      </div>
    </section>

    <section class="card" style="margin-bottom:16px;">
      <div class="section-head">
        <h3 class="section-title">${uiIcon('exams', 17)} PDF Entries Flagged for Your Review</h3>
        <span class="tag tag-yellow">No details invented</span>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px;">
        ${s.reviewGroups
          .map(
            (g) => `
            <div class="upsc-confirm-row">
              <div style="flex:1;min-width:0;">
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:3px;">
                  <strong style="font-size:13.5px;">${escapeHtml(g.category)}</strong>
                  <span class="tag tag-yellow mono">${g.count} entries</span>
                  <span class="muted mono" style="font-size:11.5px;">${escapeHtml(g.dates)}</span>
                </div>
                <div class="muted" style="font-size:12.5px;">${escapeHtml(g.detail)}</div>
              </div>
            </div>`
          )
          .join('')}
      </div>

      <div style="font-size:12px;font-weight:700;margin-bottom:8px;">Jump directly to review dates:</div>
      <div style="display:flex;gap:7px;flex-wrap:wrap;">
        ${quickCheckLinks
          .map(
            (lk) =>
              `<button class="btn btn-secondary btn-sm" data-jump-review="${lk.date}">${escapeHtml(lk.label)} →</button>`
          )
          .join('')}
      </div>
    </section>
  `;

  el.querySelector('#upsc-reimport-btn')?.addEventListener('click', () => {
    const res = importUpscPlanIdempotent(store);
    showToast(
      `Verified ${res.summary.gsEntries} GS + ${res.summary.mathsEntries} Maths entries (Run #${res.meta.importCount}, 0 duplicates).`,
      3600
    );
    rerender();
  });

  el.querySelectorAll('[data-jump-review]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedPlanDate = btn.dataset.jumpReview;
      activeUpscSubTab = 'schedule';
      rerender();
    });
  });
}
