/**
 * Ultra-Modern Liquid Glass Study OS (Full Pro Suite)
 * Tabs:
 *   1. Daily Blocks — 6 daily blocks, 1-tap tick, ▶ Focus launch, Missed-Reason logger & 0-10 Daily Rating
 *   2. Focus Timer — Pomodoro / Deep Work circular countdown + Study Hours tracker
 *   3. Syllabus & Cards — Spaced-Revision Mastery + Tap-to-Flip Flashcards
 *   4. Exams & Mocks — Live Days Left Countdowns + Mock Score Progression Chart
 *   5. Weekly Report — Auto-graded S/A/B/C/D report + Distraction Killer + 6-Week Trend
 */

import {
  escapeHtml,
  toISODate,
  addDays,
  getDayOfWeek,
  DAY_NAMES,
  formatTime12h,
  timeToMinutes,
  showToast
} from '../utils.js';
import {
  startFocusForBlock,
  renderFocusTimerTab,
  renderSyllabusAndCardsTab,
  renderExamsTab,
  renderWeeklyReportTab
} from './study-modules.js';
import { renderUpscPlannerView, jumpToUpscSubTab } from './upsc.js';
import { uiIcon } from '../components/icons.js';

const MISSED_REASONS = ['📱 Phone', '😴 Tired', '🌀 Overwhelmed', '🏠 Busy'];

let activeStudyTab = 'upsc'; // 'upsc' | 'blocks' | 'focus' | 'syllabus' | 'exams' | 'report'
let weekOffset = 0;

export function setActiveStudyTab(tab, upscSubTab = '', upscDate = '') {
  if (tab) activeStudyTab = tab;
  if (upscSubTab || upscDate) jumpToUpscSubTab(upscSubTab, upscDate);
}

function getMondayOfWeek(referenceIso, offsetWeeks = 0) {
  const [y, m, d] = referenceIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dow = dt.getDay();
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  dt.setDate(dt.getDate() + diffToMon + offsetWeeks * 7);
  return toISODate(dt);
}

function getWeekDates(mondayIso) {
  return Array.from({ length: 7 }, (_, i) => addDays(mondayIso, i));
}

function isBlockScheduledOnDate(block, isoDate) {
  const days = Array.isArray(block.days) && block.days.length ? block.days.map(Number) : [0, 1, 2, 3, 4, 5, 6];
  return days.includes(getDayOfWeek(isoDate));
}

function computeWeekStats(blocks, mondayIso, todayIso) {
  const dates = getWeekDates(mondayIso);
  let scheduledCount = 0;
  let followedCount = 0;

  const perBlock = blocks.map((b) => {
    let bSched = 0;
    let bDone = 0;
    let bMissed = 0;
    for (const d of dates) {
      if (!isBlockScheduledOnDate(b, d)) continue;
      if (d <= todayIso) {
        bSched += 1;
        scheduledCount += 1;
        if (b.completions && b.completions[d]) {
          bDone += 1;
          followedCount += 1;
        } else {
          bMissed += 1;
        }
      }
    }
    const pct = bSched > 0 ? Math.round((bDone / bSched) * 100) : null;
    return { block: b, scheduled: bSched, followed: bDone, missed: bMissed, pct };
  });

  const perDay = dates.map((d) => {
    let dSched = 0;
    let dDone = 0;
    if (d <= todayIso) {
      for (const b of blocks) {
        if (!isBlockScheduledOnDate(b, d)) continue;
        dSched += 1;
        if (b.completions && b.completions[d]) dDone += 1;
      }
    }
    return {
      date: d,
      dow: getDayOfWeek(d),
      scheduled: dSched,
      followed: dDone,
      pct: dSched > 0 ? Math.round((dDone / dSched) * 100) : null
    };
  });

  const overallPct = scheduledCount > 0 ? Math.round((followedCount / scheduledCount) * 100) : 0;
  return { dates, scheduledCount, followedCount, overallPct, perBlock, perDay };
}

function formatWeekRange(mondayIso) {
  const sundayIso = addDays(mondayIso, 6);
  const fmt = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };
  return `${fmt(mondayIso)} – ${fmt(sundayIso)}`;
}

export function renderStudyView(container, ctx) {
  const { store, openModal } = ctx;
  const today = toISODate();
  const blocks = [...(store.state.studyBlocks || [])].sort(
    (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
  );
  const studyItems = store.state.studyItems || [];

  const selectedMonday = getMondayOfWeek(today, weekOffset);
  const prevMonday = getMondayOfWeek(today, weekOffset - 1);
  const curStats = computeWeekStats(blocks, selectedMonday, today);
  const prevStats = computeWeekStats(blocks, prevMonday, today);
  const delta = curStats.overallPct - prevStats.overallPct;

  const sixWeeks = [];
  for (let i = 5; i >= 0; i--) {
    const mon = getMondayOfWeek(selectedMonday, -i);
    const st = computeWeekStats(blocks, mon, today);
    const label =
      mon === getMondayOfWeek(today, 0)
        ? 'This Wk'
        : mon === getMondayOfWeek(today, -1)
        ? 'Last Wk'
        : mon.slice(5);
    sixWeeks.push({ mon, label, pct: st.overallPct });
  }

  const todayBlocks = blocks.filter((b) => isBlockScheduledOnDate(b, today));
  const todayDone = todayBlocks.filter((b) => b.completions && b.completions[today]).length;
  const todayFocusMins = studyItems
    .filter((i) => i.kind === 'session' && i.date === today)
    .reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);
  const dueTopicsCount = studyItems.filter((i) => i.kind === 'topic' && (!i.nextReview || i.nextReview <= today)).length;

  const ringR = 39;
  const ringC = 2 * Math.PI * ringR;
  const ringOff = ringC * (1 - curStats.overallPct / 100);

  container.innerHTML = `
    <div class="page-wrap wide">
      <!-- Modern Liquid Glass Hero Banner -->
      <section class="study-hero-glass">
        <div style="position:relative;z-index:2;min-width:0;flex:1;">
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:6px;">
            <img class="hero-brand-logo" src="./assets/logo-study.jpg" alt="Study OS Logo" />
            <div style="min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
                <span class="tag tag-orange">🔥 “Do it tired, Do it bored.”</span>
                <span class="tag tag-${delta >= 0 ? 'green' : 'red'} mono">${delta >= 0 ? `↗ +${delta}%` : `↘ ${delta}%`} WoW</span>
              </div>
              <h1 class="view-title gradient-title-study" style="font-size:34px;">Study OS</h1>
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:8px;margin-top:12px;flex-wrap:wrap;">
            <div class="tabs">
              <button class="tab-btn ${activeStudyTab === 'upsc' ? 'active' : ''}" data-stab="upsc">${uiIcon('upsc', 16)}<span>UPSC Plan</span></button>
              <button class="tab-btn ${activeStudyTab === 'blocks' ? 'active' : ''}" data-stab="blocks">${uiIcon('blocks', 16)}<span>Blocks</span></button>
              <button class="tab-btn ${activeStudyTab === 'focus' ? 'active' : ''}" data-stab="focus">${uiIcon('focus', 16)}<span>Focus</span></button>
              <button class="tab-btn ${activeStudyTab === 'syllabus' ? 'active' : ''}" data-stab="syllabus">${uiIcon('syllabus', 16)}<span>Syllabus${dueTopicsCount ? ` (${dueTopicsCount})` : ''}</span></button>
              <button class="tab-btn ${activeStudyTab === 'exams' ? 'active' : ''}" data-stab="exams">${uiIcon('exams', 16)}<span>Exams</span></button>
              <button class="tab-btn ${activeStudyTab === 'report' ? 'active' : ''}" data-stab="report">${uiIcon('report', 16)}<span>Report</span></button>
            </div>
          </div>
        </div>

        <!-- Circular Weekly Discipline Ring -->
        <div class="study-hero-ring-wrap">
          <div class="study-ring-box">
            <svg width="96" height="96" viewBox="0 0 96 96">
              <defs>
                <linearGradient id="studyHeroGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#6366f1"/>
                  <stop offset="55%" stop-color="#a855f7"/>
                  <stop offset="100%" stop-color="#06b6d4"/>
                </linearGradient>
              </defs>
              <circle cx="48" cy="48" r="${ringR}" fill="none" stroke="rgba(129,140,248,0.18)" stroke-width="9"/>
              <circle cx="48" cy="48" r="${ringR}" fill="none" stroke="url(#studyHeroGrad)" stroke-width="9" stroke-linecap="round"
                stroke-dasharray="${ringC.toFixed(1)}" stroke-dashoffset="${ringOff.toFixed(1)}" transform="rotate(-90 48 48)"/>
            </svg>
            <div class="study-ring-center">
              <div class="study-ring-pct">${curStats.overallPct}%</div>
              <div class="study-ring-lbl">Week</div>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;">
            <div>
              <div style="font-size:10.5px;color:var(--text-muted);font-weight:700;">TODAY'S BLOCKS</div>
              <div class="mono" style="font-size:19px;font-weight:800;">${todayDone} / ${todayBlocks.length}</div>
            </div>
            <div>
              <div style="font-size:10.5px;color:var(--text-muted);font-weight:700;">STUDIED TODAY</div>
              <div class="mono" style="font-size:14px;font-weight:700;color:var(--accent);">${(todayFocusMins / 60).toFixed(1)} hrs (${todayFocusMins}m)</div>
            </div>
          </div>
        </div>
      </section>

      <div id="study-tab-content"></div>
    </div>
  `;

  container.querySelectorAll('[data-stab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeStudyTab = btn.dataset.stab;
      renderStudyView(container, ctx);
    });
  });

  const body = container.querySelector('#study-tab-content');
  const rerender = () => renderStudyView(container, ctx);

  if (activeStudyTab === 'upsc') {
    renderUpscPlannerView(body, ctx, {
      switchToFocusTab: () => {
        activeStudyTab = 'focus';
        rerender();
      },
      rerenderStudy: rerender
    });
  } else if (activeStudyTab === 'blocks') {
    renderDailyBlocksTab(body, { blocks, curStats, prevStats, selectedMonday, today }, ctx, rerender);
  } else if (activeStudyTab === 'focus') {
    renderFocusTimerTab(body, ctx, rerender);
  } else if (activeStudyTab === 'syllabus') {
    renderSyllabusAndCardsTab(body, ctx, rerender);
  } else if (activeStudyTab === 'exams') {
    renderExamsTab(body, ctx);
  } else {
    renderWeeklyReportTab(body, { curStats, prevStats, sixWeeks, delta, today }, ctx);
  }
}

function renderDailyBlocksTab(el, { blocks, curStats, prevStats, selectedMonday, today }, ctx, rerender) {
  const { store, openModal } = ctx;
  const rankedBlocks = curStats.perBlock
    .filter((x) => x.scheduled > 0)
    .sort((a, b) => a.pct - b.pct || b.missed - a.missed);
  const weakestBlock = rankedBlocks[0] || null;
  const lazyBlocks = rankedBlocks.filter((x) => x.pct < 60);

  const evaluatedDays = curStats.perDay.filter((d) => d.scheduled > 0);
  const weakestDay = evaluatedDays.length
    ? [...evaluatedDays].sort((a, b) => a.pct - b.pct)[0]
    : null;

  const weekLabel =
    weekOffset === 0
      ? `This Week · ${formatWeekRange(selectedMonday)}`
      : weekOffset === -1
      ? `Last Week · ${formatWeekRange(selectedMonday)}`
      : formatWeekRange(selectedMonday);

  const todayCheckin = (store.state.studyItems || []).find((i) => i.kind === 'checkin' && i.id === `chk_${today}`) || {
    id: `chk_${today}`,
    kind: 'checkin',
    date: today,
    rating: 0,
    missedReasons: {},
    notes: ''
  };

  const todaySessions = (store.state.studyItems || []).filter((i) => i.kind === 'session' && i.date === today);
  const totalTodayLoggedMins = todaySessions.reduce((s, x) => s + (Number(x.minutes) || 0), 0);
  const totalTodayPlannedMins = blocks
    .filter((b) => isBlockScheduledOnDate(b, today))
    .reduce((s, b) => s + Math.max(15, timeToMinutes(b.endTime) - timeToMinutes(b.startTime)), 0);
  const todayTimePct = totalTodayPlannedMins
    ? Math.min(100, Math.round((totalTodayLoggedMins / totalTodayPlannedMins) * 100))
    : 0;

  el.innerHTML = `
    <!-- Week Navigator + Add Study Block -->
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:16px;">
      <div class="tabs" style="width:auto;">
        <button class="tab-btn" id="study-prev-wk" style="flex:0 0 auto;">←</button>
        <button class="tab-btn active" id="study-this-wk" style="flex:1 1 auto;">${escapeHtml(weekLabel)}</button>
        <button class="tab-btn" id="study-next-wk" style="flex:0 0 auto;${weekOffset >= 0 ? 'opacity:0.4;cursor:not-allowed;' : ''}" ${weekOffset >= 0 ? 'disabled' : ''}>→</button>
      </div>
      <button class="btn btn-primary btn-sm" id="add-study-block-btn">+ Add Study Block</button>
    </div>

    <!-- Today's Study Hours Summary Strip -->
    ${
      weekOffset === 0
        ? `
          <div class="card" style="margin-bottom:16px;padding:14px 16px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
              <div style="display:flex;align-items:center;gap:10px;">
                ${uiIcon('clock', 18)}
                <div>
                  <div style="font-size:13.5px;font-weight:700;">Today's Study Time Logged</div>
                  <div class="muted" style="font-size:11.5px;">Enter minutes studied in each block below · totals & weekly/monthly averages auto-update in Report</div>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="tag tag-purple mono">${(totalTodayLoggedMins / 60).toFixed(1)}h / ${(totalTodayPlannedMins / 60).toFixed(1)}h</span>
                <span class="tag tag-${todayTimePct >= 75 ? 'green' : todayTimePct >= 40 ? 'blue' : 'yellow'} mono">${totalTodayLoggedMins} min (${todayTimePct}%)</span>
              </div>
            </div>
            <div class="progress-track"><div class="progress-fill ${todayTimePct >= 75 ? 'green' : ''}" style="width:${todayTimePct}%"></div></div>
          </div>`
        : ''
    }

    <!-- Lazy Zone Radar -->
    ${
      weakestBlock && weakestBlock.pct < 75
        ? `
          <div class="lazy-zone-card">
            <div style="display:flex;gap:12px;align-items:flex-start;flex:1;min-width:0;">
              <span style="font-size:22px;line-height:1.1;">⚠️</span>
              <div>
                <strong style="font-size:14.5px;">Lazy Zone Radar — Weakest Study Slot</strong>
                <div style="margin-top:4px;font-size:13px;">
                  You skipped <strong>${escapeHtml(weakestBlock.block.title)}</strong>
                  (<span class="mono">${escapeHtml(formatTime12h(weakestBlock.block.startTime))}</span>)
                  <strong>${weakestBlock.missed}/${weakestBlock.scheduled}</strong> days (${weakestBlock.pct}%).
                  ${weakestDay && weakestDay.pct < 75 ? ` Weakest day: <strong>${DAY_NAMES[weakestDay.dow]}</strong> (${weakestDay.pct}%).` : ''}
                </div>
              </div>
            </div>
            <span class="tag tag-red">${lazyBlocks.length} weak slot${lazyBlocks.length === 1 ? '' : 's'}</span>
          </div>`
        : blocks.length
        ? `
          <div class="lazy-zone-card strong">
            <div style="display:flex;gap:10px;align-items:center;">
              <span style="font-size:20px;">🔥</span>
              <div><strong>Strong Discipline!</strong> Every block is above 75% this week (${curStats.overallPct}%).</div>
            </div>
          </div>`
        : ''
    }

    <!-- 6 Daily Study Block Cards -->
    <div class="study-blocks-grid">
      ${curStats.perBlock
        .map((entry, idx) => {
          const b = entry.block;
          const prevEntry = prevStats.perBlock[idx];
          const bDelta =
            entry.pct !== null && prevEntry && prevEntry.pct !== null ? entry.pct - prevEntry.pct : null;
          const isLazy = entry.pct !== null && entry.pct < 55;
          const isTodaySched = isBlockScheduledOnDate(b, today);
          const isTodayDone = Boolean(b.completions && b.completions[today]);
          const currentReason = (todayCheckin.missedReasons || {})[b.id] || '';
          const barCls =
            entry.pct === null ? '' : entry.pct >= 80 ? 'green' : entry.pct >= 55 ? 'orange' : 'red';
          const plannedMin = Math.max(15, timeToMinutes(b.endTime) - timeToMinutes(b.startTime));
          const manualLogId = `blklog_${today}_${b.id}`;
          const manualDoc = todaySessions.find((s) => s.id === manualLogId);
          const manualMin = manualDoc ? Number(manualDoc.minutes) || 0 : 0;
          const timerMin = todaySessions
            .filter((s) => s.blockId === b.id && s.id !== manualLogId)
            .reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);
          const loggedTodayMin = manualMin + timerMin;

          return `
            <article class="study-block-card accent-${escapeHtml(b.color || 'blue')} ${isLazy ? 'is-lazy' : ''}">
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                <div style="min-width:0;cursor:pointer;" data-edit-study="${escapeHtml(b.id)}">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px;">
                    <span class="tag tag-${escapeHtml(b.color || 'blue')} mono">${escapeHtml(formatTime12h(b.startTime))} – ${escapeHtml(formatTime12h(b.endTime))}</span>
                    <span class="tag mono">${plannedMin}m slot</span>
                    ${b.subject ? `<span class="tag">${escapeHtml(b.subject)}</span>` : ''}
                  </div>
                  <h3 style="margin:0;font-size:17px;font-weight:700;">${escapeHtml(b.title)}</h3>
                </div>
                <div style="display:flex;gap:4px;flex-shrink:0;">
                  <button class="btn btn-secondary btn-sm" style="padding:4px 8px;font-size:11.5px;" data-launch-focus="${escapeHtml(b.id)}" title="Start Focus Timer for this block">▶ Focus</button>
                  <button class="icon-btn xs" data-edit-study="${escapeHtml(b.id)}" title="Edit">✎</button>
                  <button class="icon-btn xs danger" data-del-study="${escapeHtml(b.id)}" title="Delete">✕</button>
                </div>
              </div>

              ${
                weekOffset === 0 && isTodaySched
                  ? `<button class="study-today-toggle ${isTodayDone ? 'done' : ''}" data-tick-study="${escapeHtml(b.id)}:${today}">
                      <span>${isTodayDone ? '✓ Followed Today!' : '○ Did you follow this block today?'}</span>
                      <span class="tag tag-${isTodayDone ? 'green' : 'blue'}">${isTodayDone ? 'Done' : 'Tick ✓'}</span>
                    </button>
                    <form class="block-minutes-bar" data-min-form="${escapeHtml(b.id)}" data-planned="${plannedMin}">
                      <div style="display:flex;align-items:center;gap:7px;min-width:0;">
                        ${uiIcon('clock', 15)}
                        <div style="min-width:0;">
                          <div style="font-size:12px;font-weight:700;line-height:1.2;">Studied (min)</div>
                          <div class="muted mono" style="font-size:10.5px;">${loggedTodayMin} / ${plannedMin}m${timerMin > 0 ? ` (+${timerMin}m timer)` : ''}</div>
                        </div>
                      </div>
                      <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                        <input class="block-min-input" type="number" min="0" max="600" step="5" placeholder="${plannedMin}" value="${manualMin || ''}" aria-label="Minutes studied for ${escapeHtml(b.title)}" />
                        <button type="submit" class="btn btn-primary btn-sm" style="padding:5px 10px;font-size:11.5px;">Save</button>
                        <button type="button" class="btn btn-secondary btn-sm" style="padding:5px 8px;font-size:11px;" data-fill-full="${escapeHtml(b.id)}:${plannedMin}" title="Log full ${plannedMin} min">Full</button>
                      </div>
                    </form>`
                  : ''
              }

              <!-- 1-Tap Missed Reason Logger (shown when today's block isn't ticked yet) -->
              ${
                weekOffset === 0 && isTodaySched && !isTodayDone
                  ? `<div class="reason-row">
                      <span class="muted" style="font-size:10.5px;font-weight:600;">Skipped? Why:</span>
                      ${MISSED_REASONS.map(
                        (r) =>
                          `<button class="reason-pill ${currentReason === r ? 'active' : ''}" data-miss-reason="${escapeHtml(b.id)}::${escapeHtml(r)}">${r}</button>`
                      ).join('')}
                    </div>`
                  : ''
              }

              <!-- Mon–Sun Interactive Pills -->
              <div class="study-week-pills">
                ${curStats.dates
                  .map((d) => {
                    const scheduled = isBlockScheduledOnDate(b, d);
                    const dayLbl = DAY_NAMES[getDayOfWeek(d)].slice(0, 3);
                    if (!scheduled) {
                      return `<div class="study-day-pill off-day"><span class="dp-lbl">${dayLbl}</span><span class="dp-icon">·</span></div>`;
                    }
                    const done = Boolean(b.completions && b.completions[d]);
                    const pastMissed = !done && d < today;
                    const cls = done ? 'followed' : pastMissed ? 'missed' : '';
                    return `
                      <button class="study-day-pill ${cls} ${d === today ? 'is-today' : ''}" data-tick-study="${escapeHtml(b.id)}:${d}">
                        <span class="dp-lbl">${dayLbl}</span>
                        <span class="dp-icon">${done ? '✓' : pastMissed ? '✕' : '○'}</span>
                      </button>`;
                  })
                  .join('')}
              </div>

              <div>
                <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px;">
                  <span class="muted">Followed <strong>${entry.followed}/${entry.scheduled}</strong> · Missed <strong>${entry.missed}x</strong></span>
                  <span class="mono" style="font-weight:700;">
                    ${entry.pct !== null ? `${entry.pct}%` : '—'}
                    ${bDelta !== null ? `<span class="muted"> (${bDelta >= 0 ? `+${bDelta}%` : `${bDelta}%`})</span>` : ''}
                  </span>
                </div>
                <div class="progress-track"><div class="progress-fill ${barCls}" style="width:${entry.pct ?? 0}%"></div></div>
              </div>
            </article>
          `;
        })
        .join('')}
    </div>

    <!-- Daily Self-Rating (0–10) & Reflection Check-in -->
    <section class="card">
      <div class="section-head">
        <h2 class="section-title">⭐ Rate Today's Discipline (0–10)</h2>
        <span class="tag tag-${todayCheckin.rating >= 8 ? 'green' : todayCheckin.rating >= 5 ? 'yellow' : 'gray'} mono">
          ${todayCheckin.rating ? `${todayCheckin.rating} / 10` : 'Not rated yet'}
        </span>
      </div>
      <div class="rating-strip" style="margin-bottom:12px;">
        ${Array.from({ length: 10 }, (_, i) => i + 1)
          .map(
            (n) =>
              `<button class="rating-pill ${Number(todayCheckin.rating) === n ? 'active' : ''}" data-rate-day="${n}">${n}</button>`
          )
          .join('')}
      </div>
      <form id="daily-reflection-form" style="display:flex;gap:8px;flex-wrap:wrap;">
        <input id="daily-reflection-input" class="input" style="flex:1;min-width:180px;" placeholder="Quick note: what helped or distracted you today?" value="${escapeHtml(todayCheckin.notes || '')}" />
        <button type="submit" class="btn btn-secondary btn-sm">Save Note</button>
      </form>
    </section>
  `;

  el.querySelector('#study-prev-wk')?.addEventListener('click', () => { weekOffset -= 1; rerender(); });
  el.querySelector('#study-this-wk')?.addEventListener('click', () => { weekOffset = 0; rerender(); });
  el.querySelector('#study-next-wk')?.addEventListener('click', () => { if (weekOffset < 0) { weekOffset += 1; rerender(); } });
  el.querySelector('#add-study-block-btn')?.addEventListener('click', () => openModal('studyBlock', {}));

  el.querySelectorAll('[data-launch-focus]').forEach((btn) => {
    btn.addEventListener('click', () => {
      startFocusForBlock(btn.dataset.launchFocus, 50, '50/10 Deep');
      activeStudyTab = 'focus';
      rerender();
    });
  });

  const saveBlockMinutes = (blockId, rawMins) => {
    const block = (store.state.studyBlocks || []).find((b) => b.id === blockId);
    if (!block) return;
    const mins = Math.max(0, Math.min(1440, Math.round(Number(rawMins) || 0)));
    const docId = `blklog_${today}_${block.id}`;
    if (mins === 0) {
      store.remove('studyItems', docId);
      showToast(`Cleared logged minutes for ${block.title}`);
      return;
    }
    store.upsert('studyItems', {
      id: docId,
      kind: 'session',
      date: today,
      blockId: block.id,
      title: block.title,
      minutes: mins,
      mode: 'Block Log'
    });
    if (!(block.completions && block.completions[today])) {
      const completions = { ...(block.completions || {}), [today]: true };
      store.upsert('studyBlocks', { ...block, completions });
    }
    showToast(`Logged ${mins} min (${(mins / 60).toFixed(1)}h) for ${block.title} ✓`);
  };

  el.querySelectorAll('[data-min-form]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = form.querySelector('.block-min-input');
      saveBlockMinutes(form.dataset.minForm, input?.value);
    });
  });

  el.querySelectorAll('[data-fill-full]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [blockId, planned] = btn.dataset.fillFull.split(':');
      saveBlockMinutes(blockId, Number(planned));
    });
  });

  el.querySelectorAll('[data-tick-study]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [id, date] = btn.dataset.tickStudy.split(':');
      const block = (store.state.studyBlocks || []).find((b) => b.id === id);
      if (!block) return;
      const completions = { ...(block.completions || {}) };
      if (completions[date]) delete completions[date];
      else completions[date] = true;
      store.upsert('studyBlocks', { ...block, completions });
    });
  });

  el.querySelectorAll('[data-miss-reason]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [blockId, reason] = btn.dataset.missReason.split('::');
      const missedReasons = { ...(todayCheckin.missedReasons || {}) };
      if (missedReasons[blockId] === reason) delete missedReasons[blockId];
      else missedReasons[blockId] = reason;
      store.upsert('studyItems', { ...todayCheckin, missedReasons });
      showToast(`Logged reason: ${reason}`);
    });
  });

  el.querySelectorAll('[data-rate-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rating = Number(btn.dataset.rateDay);
      store.upsert('studyItems', { ...todayCheckin, rating });
      showToast(`Rated today ${rating}/10`);
    });
  });

  el.querySelector('#daily-reflection-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const notes = el.querySelector('#daily-reflection-input').value.trim();
    store.upsert('studyItems', { ...todayCheckin, notes });
    showToast('Daily reflection saved');
  });

  el.querySelectorAll('[data-edit-study]').forEach((node) => {
    node.addEventListener('click', () => {
      const block = (store.state.studyBlocks || []).find((b) => b.id === node.dataset.editStudy);
      if (block) openModal('studyBlock', block);
    });
  });

  el.querySelectorAll('[data-del-study]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.remove('studyBlocks', btn.dataset.delStudy);
      showToast('Study block deleted');
    });
  });
}
