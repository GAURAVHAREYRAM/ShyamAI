/**
 * Ultra-Modern Liquid Glass Study OS (Unified with UPSC Combined GS + Maths Optional Plan)
 * Tabs:
 *   1. Blocks    — Your 6 daily study blocks; Slots 1 (5:00–7:00 AM), 2 (7:30–10:20 AM) & 4 (1:20–3:30 PM)
 *                  automatically display that day's exact UPSC PDF Subject, Topic & Lecture No.,
 *                  50% attention/carryover rule, and single-tap sync (zero double-ticking!).
 *   2. UPSC Plan — Topics & Official UPSC Syllabus, Pace Forecasts, Backlog Queue & PDF Import Review
 *   3. Focus     — Pomodoro / Deep Work circular timer linked directly to UPSC or regular blocks
 *   4. Syllabus  — Spaced-Revision cards & Active-Recall Flashcards
 *   5. Exams     — Exam Countdowns & Mock Score Progression
 *   6. Report    — Total Hours, Weekly Average, Monthly Average & 6-Week Trend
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
  startFocusForUpscSession,
  renderFocusTimerTab,
  renderSyllabusAndCardsTab,
  renderExamsTab,
  renderWeeklyReportTab
} from './study-modules.js';
import { renderUpscPlannerView, jumpToUpscSubTab } from './upsc.js';
import {
  BLOCK_TO_UPSC_SLOT,
  UPSC_PLAN_START,
  UPSC_PLAN_END,
  UPSC_STATUS_META,
  getIstNow,
  formatShortDate,
  ensureUpscPlanImported,
  getSessionsForDate,
  getSundayWeeklyRecap,
  saveUpscSessionUpdate,
  carryForwardSession,
  findNextCatchUpDate,
  getPendingWindowConfirmations
} from '../upsc-engine.js';
import { uiIcon } from '../components/icons.js';

const MISSED_REASONS = ['📱 Phone', '😴 Tired', '🌀 Overwhelmed', '🏠 Busy'];

// Curated distinct classy Liquid Glass themes for each of the 6 Study Blocks
const BLOCK_DISTINCT_COLORS = {
  std_topic1: 'blue',     // 5:00–7:00 AM GS Morning -> Ocean Sapphire Glass
  std_class1: 'purple',   // 7:30–10:20 AM Maths Optional -> Royal Amethyst Glass
  std_class2: 'teal',     // 10:40–12:00 PM Class IInd -> Lagoon Teal Glass
  std_class3: 'rose',     // 1:20–3:30 PM GS Afternoon -> Rose Quartz Glass
  std_revision: 'yellow', // 3:50–5:45 PM Revision -> Champagne Amber Glass
  std_class4: 'green'     // 8:00–10:30 PM Night Class -> Emerald Jade Glass
};
const FALLBACK_BLOCK_PALETTE = ['blue', 'purple', 'teal', 'rose', 'yellow', 'green', 'indigo', 'orange'];

function resolveBlockAccent(block, idx) {
  if (BLOCK_DISTINCT_COLORS[block.id]) return BLOCK_DISTINCT_COLORS[block.id];
  if (block.color && FALLBACK_BLOCK_PALETTE.includes(block.color)) return block.color;
  return FALLBACK_BLOCK_PALETTE[idx % FALLBACK_BLOCK_PALETTE.length];
}

let activeStudyTab = 'blocks'; // 'blocks' | 'upsc' | 'focus' | 'syllabus' | 'exams' | 'report'
let weekOffset = 0;
let blocksUpscDate = ''; // Defaults to Today (IST) or Day 1 (2027-01-20) when before plan start
let expandedUpscBlockId = '';

export function setActiveStudyTab(tab, upscSubTab = '', upscDate = '') {
  if (tab) activeStudyTab = tab;
  if (upscDate) blocksUpscDate = upscDate;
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
  const { store } = ctx;
  ensureUpscPlanImported(store);

  const nowIst = getIstNow();
  const today = nowIst.isoDate;
  const isBeforePlanStart = today < UPSC_PLAN_START;
  if (!blocksUpscDate) {
    blocksUpscDate = isBeforePlanStart ? UPSC_PLAN_START : (today > UPSC_PLAN_END ? UPSC_PLAN_END : today);
  }

  // Upgrade Class Ist endTime smoothly to 10:20 (matching UPSC Maths 7:30-10:20 window) if still 10:15
  const rawBlocks = store.state.studyBlocks || [];
  const cls1 = rawBlocks.find((b) => b.id === 'std_class1' && b.endTime === '10:15');
  if (cls1) {
    store.upsert('studyBlocks', { ...cls1, endTime: '10:20', subject: 'UPSC Maths Optional' });
  }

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
                <span class="tag tag-${delta >= 0 ? 'green' : 'yellow'} mono">${delta >= 0 ? `↗ +${delta}%` : `↘ ${delta}%`} WoW</span>
              </div>
              <h1 class="view-title gradient-title-study" style="font-size:34px;">Study OS</h1>
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:8px;margin-top:12px;flex-wrap:wrap;">
            <div class="tabs">
              <button class="tab-btn ${activeStudyTab === 'blocks' ? 'active' : ''}" data-stab="blocks">${uiIcon('blocks', 16)}<span>Blocks</span></button>
              <button class="tab-btn ${activeStudyTab === 'upsc' ? 'active' : ''}" data-stab="upsc">${uiIcon('upsc', 16)}<span>UPSC Tracker</span></button>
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

  if (activeStudyTab === 'blocks') {
    renderDailyBlocksTab(body, { blocks, curStats, prevStats, selectedMonday, today, nowIst, isBeforePlanStart }, ctx, rerender);
  } else if (activeStudyTab === 'upsc') {
    renderUpscPlannerView(body, ctx, {
      switchToFocusTab: () => {
        activeStudyTab = 'focus';
        rerender();
      },
      rerenderStudy: rerender
    });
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

function renderDailyBlocksTab(el, { blocks, curStats, prevStats, selectedMonday, today, nowIst, isBeforePlanStart }, ctx, rerender) {
  const { store, openModal } = ctx;

  // Fetch the UPSC PDF sessions (primary + any carried-forward work!) for the active UPSC date
  const upscDay = getSessionsForDate(store, blocksUpscDate);
  const sundayRecap = getSundayWeeklyRecap(store, blocksUpscDate);
  const pendingConf = getPendingWindowConfirmations(store, nowIst);

  const rankedBlocks = curStats.perBlock
    .filter((x) => x.scheduled > 0)
    .sort((a, b) => a.pct - b.pct || b.missed - a.missed);
  const weakestBlock = rankedBlocks[0] || null;
  const attentionBlocks = rankedBlocks.filter((x) => x.pct < 60);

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

  // Daily Current Affairs & CSAT Gap-Filler Habits (stored cleanly under chk_YYYY-MM-DD.missedReasons with ca_* keys)
  const CA_ITEMS = [
    { key: 'ca_news',      icon: '📰', label: 'Newspaper' },
    { key: 'ca_editorial', icon: '✍️', label: 'Editorial / PIB' },
    { key: 'ca_mcqs',      icon: '✅', label: '10 Prelims MCQs' },
    { key: 'ca_csat',      icon: '🧮', label: 'CSAT Practice' }
  ];
  const caDoneCount = CA_ITEMS.filter((x) => (todayCheckin.missedReasons || {})[x.key] === 'done').length;
  const last7Dates = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  const allCheckins = (store.state.studyItems || []).filter((i) => i.kind === 'checkin');
  const caWeekDays = last7Dates.filter((d) => {
    const ch = allCheckins.find((c) => c.id === `chk_${d}`);
    return ch && CA_ITEMS.some((x) => (ch.missedReasons || {})[x.key] === 'done');
  }).length;

  const activeDateSessions = (store.state.studyItems || []).filter((i) => i.kind === 'session' && i.date === blocksUpscDate);
  const todaySessions = (store.state.studyItems || []).filter((i) => i.kind === 'session' && i.date === today);
  const totalTodayLoggedMins = todaySessions.reduce((s, x) => s + (Number(x.minutes) || 0), 0);
  const totalTodayPlannedMins = blocks
    .filter((b) => isBlockScheduledOnDate(b, today))
    .reduce((s, b) => s + Math.max(15, timeToMinutes(b.endTime) - timeToMinutes(b.startTime)), 0);
  const todayTimePct = totalTodayPlannedMins
    ? Math.min(100, Math.round((totalTodayLoggedMins / totalTodayPlannedMins) * 100))
    : 0;

  // Map each UPSC slot to primary session + carryovers for blocksUpscDate
  const upscBySlot = {
    gs_am: {
      primary: upscDay.gs_am.find((s) => !s.isCarryover) || upscDay.gs_am[0] || null,
      carryovers: upscDay.gs_am.filter((s) => s.isCarryover)
    },
    maths: {
      primary: upscDay.maths.find((s) => !s.isCarryover) || upscDay.maths[0] || null,
      carryovers: upscDay.maths.filter((s) => s.isCarryover)
    },
    gs_pm: {
      primary: upscDay.gs_pm.find((s) => !s.isCarryover) || upscDay.gs_pm[0] || null,
      carryovers: upscDay.gs_pm.filter((s) => s.isCarryover)
    }
  };

  el.innerHTML = `
    <!-- Unified UPSC Date Navigator + Week Navigator -->
    <div class="card study-date-bar-card" style="margin-bottom:16px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        ${uiIcon('upsc', 18)}
        <strong style="font-size:13.5px;">UPSC Day Schedule:</strong>
        <button class="btn btn-secondary btn-sm" id="blk-upsc-prev">←</button>
        <input type="date" id="blk-upsc-date" class="input mono" style="width:auto;padding:4px 9px;font-size:12.5px;" min="${UPSC_PLAN_START}" max="${UPSC_PLAN_END}" value="${escapeHtml(blocksUpscDate)}" />
        <button class="btn btn-secondary btn-sm" id="blk-upsc-next">→</button>
        ${
          isBeforePlanStart && blocksUpscDate === UPSC_PLAN_START
            ? `<span class="tag tag-blue">Day 1 Preview (Starts 20 Jan 2027)</span>`
            : `<button class="btn btn-ghost btn-sm" id="blk-upsc-reset">${isBeforePlanStart ? 'Day 1 (20 Jan 2027)' : 'Today (IST)'}</button>`
        }
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <div class="tabs" style="width:auto;">
          <button class="tab-btn" id="study-prev-wk" style="flex:0 0 auto;">←</button>
          <button class="tab-btn active" id="study-this-wk" style="flex:1 1 auto;">${escapeHtml(weekLabel)}</button>
          <button class="tab-btn" id="study-next-wk" style="flex:0 0 auto;${weekOffset >= 0 ? 'opacity:0.4;cursor:not-allowed;' : ''}" ${weekOffset >= 0 ? 'disabled' : ''}>→</button>
        </div>
        <button class="btn btn-primary btn-sm" id="add-study-block-btn">+ Add Block</button>
      </div>
    </div>

    <!-- Persistent End-of-Window UPSC Confirmation Banner -->
    ${
      pendingConf.length
        ? `
          <section class="card upsc-confirm-banner" style="margin-bottom:16px;">
            <div class="section-head" style="margin-bottom:8px;">
              <h3 class="section-title">${uiIcon('clock', 16)} End-of-Window Check-In (${pendingConf.length} due)</h3>
              <span class="tag tag-yellow">Confirm completion or carry unfinished work to next day</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${pendingConf
                .slice(0, 3)
                .map((p) => {
                  const rem = Math.max(15, (Number(p.plannedMinutes) || 120) - (Number(p.actualMinutes) || 0));
                  return `
                    <div class="upsc-confirm-row">
                      <div style="min-width:0;flex:1;">
                        <div style="font-size:13px;font-weight:700;">
                          ${escapeHtml(formatShortDate(p.date))} · ${escapeHtml(p.subject)} — ${escapeHtml(p.lectureRef || p.topic)}
                        </div>
                        <div class="muted mono" style="font-size:11px;">${p.startTime}–${p.endTime} · Logged ${p.actualMinutes || 0}/${p.plannedMinutes}m</div>
                      </div>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        <button class="btn btn-primary btn-sm" data-blk-conf-done="${escapeHtml(p.id)}">✓ Completed</button>
                        <button class="btn btn-secondary btn-sm" data-blk-conf-partial="${escapeHtml(p.id)}">◑ Carry ${rem}m</button>
                        <button class="btn btn-ghost btn-sm" data-blk-conf-missed="${escapeHtml(p.id)}">Missed</button>
                      </div>
                    </div>`;
                })
                .join('')}
            </div>
          </section>`
        : ''
    }

    <!-- Today's Study Hours Summary Strip -->
    ${
      weekOffset === 0
        ? `
          <div class="card study-time-summary-card" style="margin-bottom:16px;padding:14px 16px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
              <div style="display:flex;align-items:center;gap:10px;">
                ${uiIcon('clock', 18)}
                <div>
                  <div style="font-size:13.5px;font-weight:700;">Today's Study Time Logged</div>
                  <div class="muted" style="font-size:11.5px;">Single-tap tick & minutes sync directly with UPSC Topics, Carryover & Report averages. Entering &lt;50% on UPSC slots carries remaining minutes to next day.</div>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="tag tag-purple mono">${(totalTodayLoggedMins / 60).toFixed(1)}h / ${(totalTodayPlannedMins / 60).toFixed(1)}h</span>
                <span class="tag tag-${todayTimePct >= 75 ? 'green' : todayTimePct >= 40 ? 'blue' : 'yellow'} mono">${totalTodayLoggedMins} min (${todayTimePct}%)</span>
              </div>
            </div>
            <div class="progress-track"><div class="progress-fill ${todayTimePct >= 75 ? 'green' : ''}" style="width:${todayTimePct}%"></div></div>
          </div>

          <!-- Daily Current Affairs & CSAT Mini-Tracker (Fills Official Syllabus PDF Gaps) -->
          <div class="card ca-mini-strip" style="margin-bottom:16px;padding:12px 15px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:9px;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="font-size:15px;">📰</span>
                <strong style="font-size:13.5px;">Daily Current Affairs &amp; CSAT</strong>
                <span class="tag tag-teal mono">${caDoneCount}/${CA_ITEMS.length} today</span>
                <span class="tag tag-blue mono">${caWeekDays}/7d active</span>
              </div>
              <span class="muted" style="font-size:11.5px;">Covers official syllabus areas outside timetable PDF</span>
            </div>
            <div style="display:flex;gap:7px;flex-wrap:wrap;">
              ${CA_ITEMS.map((ci) => {
                const isDone = (todayCheckin.missedReasons || {})[ci.key] === 'done';
                return `
                  <button type="button" class="ca-chip-btn ${isDone ? 'done' : ''}" data-ca-toggle="${ci.key}">
                    <span>${isDone ? '✓' : ci.icon}</span>
                    <span>${ci.label}</span>
                  </button>`;
              }).join('')}
            </div>
          </div>`
        : ''
    }

    <!-- Calm Schedule Attention Radar -->
    ${
      weakestBlock && weakestBlock.pct < 75
        ? `
          <div class="card" style="margin-bottom:16px;border-color:rgba(245,158,11,0.36);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div style="display:flex;gap:10px;align-items:center;flex:1;min-width:0;">
              ${uiIcon('carryover', 20)}
              <div>
                <strong style="font-size:14px;">Needs Attention — Lowest Consistency Slot This Week</strong>
                <div class="muted" style="margin-top:2px;font-size:12.5px;">
                  <strong>${escapeHtml(weakestBlock.block.title)}</strong> (<span class="mono">${escapeHtml(formatTime12h(weakestBlock.block.startTime))}</span>):
                  ${weakestBlock.followed}/${weakestBlock.scheduled} days completed (${weakestBlock.pct}%).
                  ${weakestDay && weakestDay.pct < 75 ? ` Quietest day: <strong>${DAY_NAMES[weakestDay.dow]}</strong> (${weakestDay.pct}%).` : ''}
                </div>
              </div>
            </div>
            <span class="tag tag-yellow">${attentionBlocks.length} slot${attentionBlocks.length === 1 ? '' : 's'} need attention</span>
          </div>`
        : ''
    }

    <!-- 6 Daily Study Block Cards (Slots 1, 2 & 4 powered live by UPSC PDF Plan!) -->
    <div class="study-blocks-grid">
      ${curStats.perBlock
        .map((entry, idx) => {
          const b = entry.block;
          const upscSlotKey = BLOCK_TO_UPSC_SLOT[b.id] || null;
          const upscSlotData = upscSlotKey ? upscBySlot[upscSlotKey] : null;
          const upscItem = upscSlotData?.primary || null;
          const upscCarryovers = upscSlotData?.carryovers || [];

          const prevEntry = prevStats.perBlock[idx];
          const bDelta =
            entry.pct !== null && prevEntry && prevEntry.pct !== null ? entry.pct - prevEntry.pct : null;
          const isTodaySched = isBlockScheduledOnDate(b, today);
          const isTodayDone = upscItem
            ? upscItem.status === 'completed'
            : Boolean(b.completions && b.completions[today]);
          const currentReason = (todayCheckin.missedReasons || {})[b.id] || '';
          const barCls =
            entry.pct === null ? '' : entry.pct >= 80 ? 'green' : entry.pct >= 55 ? 'orange' : 'red';

          const plannedMin = upscItem
            ? Number(upscItem.plannedMinutes) || 120
            : Math.max(15, timeToMinutes(b.endTime) - timeToMinutes(b.startTime));

          // Logged minutes: for UPSC block read directly from upscItem; for regular block read from studyItems
          const manualLogId = `blklog_${today}_${b.id}`;
          const manualDoc = todaySessions.find((s) => s.id === manualLogId);
          const manualMin = upscItem
            ? Number(upscItem.actualMinutes) || 0
            : (manualDoc ? Number(manualDoc.minutes) || 0 : 0);
          const timerMin = upscItem
            ? 0
            : todaySessions
                .filter((s) => s.blockId === b.id && s.id !== manualLogId)
                .reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);
          const loggedMin = manualMin + timerMin;
          const halfThreshold = Math.ceil(plannedMin * 0.5);
          const upscStatusMeta = upscItem ? (UPSC_STATUS_META[upscItem.status] || UPSC_STATUS_META.not_started) : null;
          const upscPct = upscItem ? Math.min(100, Math.round((loggedMin / Math.max(1, plannedMin)) * 100)) : 0;
          const isExpanded = upscItem && expandedUpscBlockId === upscItem.id;

          // Build headline: exact UPSC Subject + Lecture No. + Topic for linked slots!
          const displayTitle = upscItem
            ? `${upscItem.subject}${upscItem.lectureRef && !upscItem.topic.includes(upscItem.lectureRef) ? ` · ${upscItem.lectureRef}` : ''}: ${upscItem.topic}`
            : b.title;
          const cardAccent = resolveBlockAccent(b, idx);

          return `
            <article class="study-block-card accent-${escapeHtml(cardAccent)} ${upscItem?.flaggedAttention ? 'upsc-attention-border' : ''}">
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                <div style="min-width:0;flex:1;">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px;">
                    <span class="tag tag-${escapeHtml(cardAccent)} mono">${escapeHtml(formatTime12h(b.startTime))} – ${escapeHtml(formatTime12h(b.endTime))}</span>
                    <span class="tag mono">${plannedMin}m slot</span>
                    ${
                      upscItem
                        ? `<span class="tag tag-${upscStatusMeta.tag}">${escapeHtml(upscStatusMeta.label)}</span>
                           <span class="tag tag-purple">${escapeHtml(upscItem.slotLabel)} · ${escapeHtml(formatShortDate(upscItem.date).replace(/ \d{4}$/, ''))}</span>
                           ${upscItem.partTag ? `<span class="tag tag-blue mono">${escapeHtml(upscItem.partTag)}</span>` : ''}
                           ${upscItem.flaggedAttention ? `<span class="tag tag-yellow">&lt;50% attention</span>` : ''}`
                        : b.subject
                        ? `<span class="tag">${escapeHtml(b.subject)}</span>`
                        : ''
                    }
                  </div>
                  <h3 style="margin:0;font-size:16.5px;font-weight:800;line-height:1.3;">${escapeHtml(displayTitle)}</h3>
                  ${
                    upscItem
                      ? `<p class="muted" style="margin:5px 0 0;font-size:12px;line-height:1.45;">${escapeHtml(upscItem.plannedWork)}</p>`
                      : ''
                  }
                  ${
                    upscItem && sundayRecap && upscItem.activityType === 'sunday_revision' && !upscItem.isCarryover
                      ? (() => {
                          const list = upscItem.stream === 'Maths' ? sundayRecap.maths : sundayRecap.gs;
                          if (!list.length) return '';
                          return `
                            <div class="sunday-recap-box">
                              <div style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:4px;">
                                🔁 Mon–Sat ${upscItem.stream} Topics to Recall (${list.length})
                              </div>
                              <div style="display:flex;flex-direction:column;gap:2.5px;">
                                ${list
                                  .map(
                                    (r) =>
                                      `<div style="font-size:11.5px;display:flex;gap:5px;align-items:baseline;">
                                        <span class="mono" style="opacity:.75;">${r.status === 'completed' ? '✓' : '○'} ${escapeHtml(r.date.slice(5))}</span>
                                        <span><strong>${escapeHtml(r.subject)}</strong> — ${escapeHtml(r.topic)}</span>
                                      </div>`
                                  )
                                  .join('')}
                              </div>
                            </div>`;
                        })()
                      : ''
                  }
                  ${
                    upscItem?.needsReview
                      ? `<div class="upsc-note-strip" style="margin-top:6px;">Review note (p.${upscItem.page}): ${escapeHtml(upscItem.reviewReason)}</div>`
                      : ''
                  }
                </div>
                <div style="display:flex;gap:4px;flex-shrink:0;">
                  <button class="btn btn-secondary btn-sm" style="padding:4px 8px;font-size:11.5px;" ${
                    upscItem
                      ? `data-launch-upsc-focus="${escapeHtml(upscItem.id)}"`
                      : `data-launch-focus="${escapeHtml(b.id)}"`
                  } title="Start Focus Timer">▶ Focus</button>
                  ${
                    upscItem
                      ? `<button class="icon-btn xs" data-toggle-upsc-edit="${escapeHtml(upscItem.id)}" title="Edit topic, PYQs & mistakes">✎</button>`
                      : `<button class="icon-btn xs" data-edit-study="${escapeHtml(b.id)}" title="Edit">✎</button>
                         <button class="icon-btn xs danger" data-del-study="${escapeHtml(b.id)}" title="Delete">✕</button>`
                  }
                </div>
              </div>

              <!-- Carried Forward from Previous Day (Shown right inside this same block without overwriting today!) -->
              ${
                upscCarryovers.length
                  ? upscCarryovers
                      .map((co) => {
                        const nextCatch = findNextCatchUpDate(store, co.stream, co.date || blocksUpscDate);
                        return `
                          <div class="upsc-confirm-row" style="border-color:rgba(245,158,11,0.45);background:rgba(245,158,11,0.10);">
                            <div style="min-width:0;flex:1;">
                              <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:2px;">
                                <span class="tag tag-orange">Carried Forward (${escapeHtml(formatShortDate(co.carriedFromDate).replace(/ \d{4}$/, ''))})</span>
                                <span class="tag tag-${co.status === 'completed' ? 'green' : 'yellow'} mono">${co.status === 'completed' ? 'Done ✓' : `${co.plannedMinutes}m left`}</span>
                              </div>
                              <div style="font-size:12.5px;font-weight:700;">${escapeHtml(co.subject)}: ${escapeHtml(co.topic)}</div>
                            </div>
                            <div style="display:flex;gap:4px;flex-wrap:wrap;">
                              ${
                                co.status !== 'completed'
                                  ? `<button class="btn btn-primary btn-sm" style="padding:4px 8px;font-size:11px;" data-launch-upsc-focus="${escapeHtml(co.id)}">▶ Resume</button>
                                     <button class="btn btn-secondary btn-sm" style="padding:4px 8px;font-size:11px;" data-blk-co-done="${escapeHtml(co.id)}">✓ Done</button>
                                     <button class="btn btn-ghost btn-sm" style="padding:4px 7px;font-size:10.5px;" data-blk-co-move="${escapeHtml(co.id)}::${nextCatch.date}::${nextCatch.slot}" title="Move to next catch-up slot">Catch-up</button>`
                                  : ''
                              }
                            </div>
                          </div>`;
                      })
                      .join('')
                  : ''
              }

              <!-- Single-Tap Complete / Tick Toggle -->
              ${
                upscItem
                  ? `<button class="study-today-toggle ${isTodayDone ? 'done' : ''}" data-upsc-toggle-done="${escapeHtml(upscItem.id)}">
                      <span>${isTodayDone ? '✓ Completed (Synced with UPSC & Week)' : '○ Mark this scheduled topic completed'}</span>
                      <span class="tag tag-${isTodayDone ? 'green' : 'blue'}">${isTodayDone ? 'Completed' : 'Tick ✓'}</span>
                    </button>`
                  : weekOffset === 0 && isTodaySched
                  ? `<button class="study-today-toggle ${isTodayDone ? 'done' : ''}" data-tick-study="${escapeHtml(b.id)}:${today}">
                      <span>${isTodayDone ? '✓ Followed Today!' : '○ Did you follow this block today?'}</span>
                      <span class="tag tag-${isTodayDone ? 'green' : 'blue'}">${isTodayDone ? 'Done' : 'Tick ✓'}</span>
                    </button>`
                  : ''
              }

              <!-- Minutes Logged + 50% Rule Carryover Input Bar -->
              ${
                upscItem || (weekOffset === 0 && isTodaySched)
                  ? `<form class="block-minutes-bar" ${
                      upscItem
                        ? `data-upsc-min-form="${escapeHtml(upscItem.id)}" data-planned="${plannedMin}"`
                        : `data-min-form="${escapeHtml(b.id)}" data-planned="${plannedMin}"`
                    }>
                      <div style="display:flex;align-items:center;gap:7px;min-width:0;">
                        ${uiIcon('clock', 15)}
                        <div style="min-width:0;">
                          <div style="font-size:12px;font-weight:700;line-height:1.2;">Studied (min)</div>
                          <div class="muted mono" style="font-size:10.5px;">
                            ${loggedMin} / ${plannedMin}m${upscItem ? ` · 50% = ${halfThreshold}m` : timerMin > 0 ? ` (+${timerMin}m timer)` : ''}
                          </div>
                        </div>
                      </div>
                      <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                        <input class="block-min-input" type="number" min="0" max="600" step="5" placeholder="${plannedMin}" value="${manualMin || ''}" aria-label="Minutes studied" />
                        <button type="submit" class="btn btn-primary btn-sm" style="padding:5px 10px;font-size:11.5px;">Save</button>
                        <button type="button" class="btn btn-secondary btn-sm" style="padding:5px 8px;font-size:11px;" ${
                          upscItem
                            ? `data-upsc-fill-full="${escapeHtml(upscItem.id)}:${plannedMin}"`
                            : `data-fill-full="${escapeHtml(b.id)}:${plannedMin}"`
                        } title="Log full ${plannedMin} min & mark complete">Full</button>
                      </div>
                    </form>`
                  : ''
              }

              <!-- UPSC Quick Carryover Actions & 50% Marker -->
              ${
                upscItem
                  ? `
                    <div class="upsc-progress-wrap">
                      <div class="progress-track" style="position:relative;">
                        <div class="progress-fill ${isTodayDone ? 'green' : upscPct >= 50 ? '' : 'orange'}" style="width:${upscPct}%"></div>
                        <span class="upsc-half-marker" title="50% threshold (${halfThreshold}m) — below 50% carries remaining minutes to next day"></span>
                      </div>
                    </div>
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                      <div style="display:flex;gap:5px;flex-wrap:wrap;">
                        ${
                          !isTodayDone && !upscItem.carriedToId
                            ? `<button class="btn btn-secondary btn-sm" style="padding:4px 9px;font-size:11px;" data-blk-carry-partial="${escapeHtml(upscItem.id)}">◑ Carry Remaining (${Math.max(15, plannedMin - loggedMin)}m)</button>
                               <button class="btn btn-ghost btn-sm" style="padding:4px 8px;font-size:11px;" data-blk-carry-missed="${escapeHtml(upscItem.id)}">Missed → Tomorrow</button>`
                            : upscItem.carriedToId
                            ? `<span class="tag tag-purple">Remaining carried forward →</span>`
                            : `<span class="tag tag-green">No carryover needed</span>`
                        }
                      </div>
                      <button class="btn btn-ghost btn-sm" style="padding:4px 8px;font-size:11px;" data-toggle-upsc-edit="${escapeHtml(upscItem.id)}">${isExpanded ? '▲ Close' : '✎ PYQs / Mistakes / Edit'}</button>
                    </div>`
                  : ''
              }

              <!-- Collapsible UPSC Inline Editor right inside this Block -->
              ${
                isExpanded
                  ? `
                    <form class="upsc-inline-editor" data-blk-upsc-edit-form="${escapeHtml(upscItem.id)}">
                      <div class="form-row-2">
                        <div class="field">
                          <label>Topic / Lecture Title</label>
                          <input class="input" name="topic" value="${escapeHtml(upscItem.topic)}" />
                        </div>
                        <div class="field">
                          <label>Status</label>
                          <select class="select" name="status">
                            ${Object.entries(UPSC_STATUS_META)
                              .map(([k, v]) => `<option value="${k}" ${upscItem.status === k ? 'selected' : ''}>${v.label}</option>`)
                              .join('')}
                          </select>
                        </div>
                      </div>
                      <div class="form-row-2">
                        <div class="field">
                          <label>PYQs / Questions Solved</label>
                          <input class="input mono" type="number" name="questionsSolved" min="0" max="5000" value="${upscItem.questionsSolved || 0}" />
                        </div>
                        <div class="field">
                          <label>Questions Correct</label>
                          <input class="input mono" type="number" name="questionsCorrect" min="0" max="5000" value="${upscItem.questionsCorrect || 0}" />
                        </div>
                      </div>
                      <div class="field">
                        <label>Mistakes / Error Log</label>
                        <textarea class="textarea" rows="2" name="mistakes" placeholder="Log conceptual mistakes or weak points...">${escapeHtml(upscItem.mistakes || '')}</textarea>
                      </div>
                      <div class="field">
                        <label>Notes / Course Player Video Title</label>
                        <textarea class="textarea" rows="2" name="notes" placeholder="Notes or exact course player video title...">${escapeHtml(upscItem.notes || '')}</textarea>
                      </div>
                      <div style="display:flex;justify-content:flex-end;gap:8px;">
                        <button type="submit" class="btn btn-primary btn-sm">✓ Save Details</button>
                      </div>
                    </form>`
                  : ''
              }

              <!-- 1-Tap Skipped Reason Logger (shown when block isn't completed yet) -->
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
    <section class="card study-discipline-card">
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

  const findUpscOnPage = (id) =>
    upscDay.all.find((x) => x.id === id) || pendingConf.find((x) => x.id === id) || null;

  // UPSC Date Bar Controls
  el.querySelector('#blk-upsc-prev')?.addEventListener('click', () => {
    const prev = addDays(blocksUpscDate, -1);
    blocksUpscDate = prev < UPSC_PLAN_START ? UPSC_PLAN_START : prev;
    rerender();
  });
  el.querySelector('#blk-upsc-next')?.addEventListener('click', () => {
    const nxt = addDays(blocksUpscDate, 1);
    blocksUpscDate = nxt > UPSC_PLAN_END ? UPSC_PLAN_END : nxt;
    rerender();
  });
  el.querySelector('#blk-upsc-date')?.addEventListener('change', (e) => {
    if (e.target.value) {
      blocksUpscDate = e.target.value;
      rerender();
    }
  });
  el.querySelector('#blk-upsc-reset')?.addEventListener('click', () => {
    blocksUpscDate = isBeforePlanStart ? UPSC_PLAN_START : today;
    rerender();
  });

  // Daily Current Affairs & CSAT 1-Tap Toggles
  el.querySelectorAll('[data-ca-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.caToggle;
      const reasons = { ...(todayCheckin.missedReasons || {}) };
      if (reasons[k] === 'done') delete reasons[k];
      else reasons[k] = 'done';
      store.upsert('studyItems', { ...todayCheckin, missedReasons: reasons });
    });
  });

  // Week Navigator & Add Block
  el.querySelector('#study-prev-wk')?.addEventListener('click', () => { weekOffset -= 1; rerender(); });
  el.querySelector('#study-this-wk')?.addEventListener('click', () => { weekOffset = 0; rerender(); });
  el.querySelector('#study-next-wk')?.addEventListener('click', () => { if (weekOffset < 0) { weekOffset += 1; rerender(); } });
  el.querySelector('#add-study-block-btn')?.addEventListener('click', () => openModal('studyBlock', {}));

  // End-of-window confirmation actions
  el.querySelectorAll('[data-blk-conf-done]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = findUpscOnPage(btn.dataset.blkConfDone);
      if (!item) return;
      saveUpscSessionUpdate(store, item, { status: 'completed', confirmedAt: Date.now() });
      showToast(`Confirmed completed: ${item.subject}`);
      rerender();
    });
  });
  el.querySelectorAll('[data-blk-conf-partial]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = findUpscOnPage(btn.dataset.blkConfPartial);
      if (!item) return;
      const res = carryForwardSession(store, item, { mode: 'partial', actualMinutes: item.actualMinutes || 0 });
      showToast(res.carried ? `Carried ${res.remainingMin}m forward. ${res.placementNote}` : res.reason, 4000);
      rerender();
    });
  });
  el.querySelectorAll('[data-blk-conf-missed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = findUpscOnPage(btn.dataset.blkConfMissed);
      if (!item) return;
      const res = carryForwardSession(store, item, { mode: 'missed', actualMinutes: 0 });
      showToast(res.carried ? `Carried ${res.remainingMin}m to next day. ${res.placementNote}` : res.reason, 4000);
      rerender();
    });
  });

  // Launch Focus Timer (UPSC or Regular Block)
  el.querySelectorAll('[data-launch-upsc-focus]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = findUpscOnPage(btn.dataset.launchUpscFocus);
      if (!item) return;
      startFocusForUpscSession(item);
      activeStudyTab = 'focus';
      rerender();
    });
  });
  el.querySelectorAll('[data-launch-focus]').forEach((btn) => {
    btn.addEventListener('click', () => {
      startFocusForBlock(btn.dataset.launchFocus, 50, '50/10 Deep');
      activeStudyTab = 'focus';
      rerender();
    });
  });

  // Single-Tap Unified UPSC Completion Toggle (updates UPSC session + Block tick together!)
  el.querySelectorAll('[data-upsc-toggle-done]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = findUpscOnPage(btn.dataset.upscToggleDone);
      if (!item) return;
      if (item.status === 'completed') {
        saveUpscSessionUpdate(store, item, {
          status: item.actualMinutes > 0 ? 'partial' : 'not_started',
          completedAt: ''
        });
        showToast('Reopened session');
      } else {
        saveUpscSessionUpdate(store, item, { status: 'completed', confirmedAt: Date.now() });
        showToast(`Completed: ${item.subject} — ${item.lectureRef || item.topic} ✓`);
      }
      rerender();
    });
  });

  // UPSC Block Minutes Input with <50% Automatic Safe Carryover!
  el.querySelectorAll('[data-upsc-min-form]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const item = findUpscOnPage(form.dataset.upscMinForm);
      if (!item) return;
      const raw = form.querySelector('.block-min-input')?.value;
      const mins = Math.max(0, Math.min(1440, Math.round(Number(raw) || 0)));
      const planned = Number(item.plannedMinutes) || 120;
      const half = Math.ceil(planned * 0.5);

      if (mins === 0) {
        if (!item.carriedToId) {
          const res = carryForwardSession(store, item, { mode: 'missed', actualMinutes: 0 });
          showToast(res.carried ? `0m logged — carried full ${res.remainingMin}m forward. ${res.placementNote}` : 'Cleared minutes', 4200);
        } else {
          saveUpscSessionUpdate(store, item, { actualMinutes: 0, status: 'missed' });
        }
        rerender();
        return;
      }

      if (mins < half) {
        // Less than half completed -> mark Partial, flag attention, and carry remaining unfinished minutes forward!
        if (!item.carriedToId) {
          const res = carryForwardSession(store, item, { mode: 'partial', actualMinutes: mins });
          showToast(
            `Logged ${mins}m (<50% of ${planned}m). Remaining ${res.remainingMin}m carried forward! ${res.placementNote}`,
            4800
          );
        } else {
          saveUpscSessionUpdate(store, item, { actualMinutes: mins, status: 'partial', flaggedAttention: true });
          showToast(`Updated to ${mins}m (Partial · remaining already carried forward)`);
        }
      } else {
        // >= 50% studied -> NEVER auto-complete! Keep Partial until user taps Complete (or Full)
        const nextStatus = item.status === 'completed' ? 'completed' : 'partial';
        saveUpscSessionUpdate(store, item, { actualMinutes: mins, status: nextStatus, flaggedAttention: false });
        showToast(
          nextStatus === 'completed'
            ? `Saved ${mins}m for ${item.subject} ✓`
            : `Saved ${mins}m (${Math.round((mins / planned) * 100)}%). Click "Mark completed" when finished, or carry remaining ${Math.max(0, planned - mins)}m.`,
          4200
        );
      }
      rerender();
    });
  });

  // UPSC "Full" 1-tap button -> logs full planned minutes AND marks Completed
  el.querySelectorAll('[data-upsc-fill-full]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [id, plannedStr] = btn.dataset.upscFillFull.split(':');
      const item = findUpscOnPage(id);
      if (!item) return;
      const mins = Number(plannedStr) || item.plannedMinutes;
      saveUpscSessionUpdate(store, item, { actualMinutes: mins, status: 'completed', confirmedAt: Date.now() });
      showToast(`Logged full ${mins}m and marked ${item.subject} Completed ✓`);
      rerender();
    });
  });

  // UPSC Quick Carryover Buttons on Block Card
  el.querySelectorAll('[data-blk-carry-partial]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = findUpscOnPage(btn.dataset.blkCarryPartial);
      if (!item) return;
      const res = carryForwardSession(store, item, { mode: 'partial', actualMinutes: item.actualMinutes || 0 });
      showToast(res.carried ? `Carried ${res.remainingMin}m forward. ${res.placementNote}` : res.reason, 4200);
      rerender();
    });
  });
  el.querySelectorAll('[data-blk-carry-missed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = findUpscOnPage(btn.dataset.blkCarryMissed);
      if (!item) return;
      const res = carryForwardSession(store, item, { mode: 'missed', actualMinutes: 0 });
      showToast(res.carried ? `Marked missed; carried ${res.remainingMin}m to next day. ${res.placementNote}` : res.reason, 4200);
      rerender();
    });
  });

  // Carryover sub-row actions inside block
  el.querySelectorAll('[data-blk-co-done]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const co = findUpscOnPage(btn.dataset.blkCoDone);
      if (!co) return;
      saveUpscSessionUpdate(store, co, { status: 'completed', actualMinutes: co.actualMinutes || co.plannedMinutes, confirmedAt: Date.now() });
      showToast(`Completed carried-forward work: ${co.subject} ✓`);
      rerender();
    });
  });
  el.querySelectorAll('[data-blk-co-move]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [id, date, slot] = btn.dataset.blkCoMove.split('::');
      const co = findUpscOnPage(id);
      if (!co) return;
      saveUpscSessionUpdate(store, co, { date, slot });
      showToast(`Moved carryover to catch-up slot on ${formatShortDate(date)}`);
      rerender();
    });
  });

  // Inline UPSC Editor Toggle & Submit
  el.querySelectorAll('[data-toggle-upsc-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      expandedUpscBlockId = expandedUpscBlockId === btn.dataset.toggleUpscEdit ? '' : btn.dataset.toggleUpscEdit;
      rerender();
    });
  });
  el.querySelectorAll('[data-blk-upsc-edit-form]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const item = findUpscOnPage(form.dataset.blkUpscEditForm);
      if (!item) return;
      const fd = new FormData(form);
      saveUpscSessionUpdate(store, item, {
        topic: String(fd.get('topic') || item.topic).trim(),
        status: String(fd.get('status') || item.status),
        questionsSolved: Number(fd.get('questionsSolved')) || 0,
        questionsCorrect: Number(fd.get('questionsCorrect')) || 0,
        mistakes: String(fd.get('mistakes') || '').trim(),
        notes: String(fd.get('notes') || '').trim()
      });
      expandedUpscBlockId = '';
      showToast('Saved topic details, PYQs & notes');
      rerender();
    });
  });

  // Regular (non-UPSC) Block Minutes Input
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

  // Week Pill Tick (also syncs to UPSC session if clicking a UPSC block's pill!)
  el.querySelectorAll('[data-tick-study]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [id, date] = btn.dataset.tickStudy.split(':');
      const block = (store.state.studyBlocks || []).find((b) => b.id === id);
      if (!block) return;
      const completions = { ...(block.completions || {}) };
      const nextDone = !completions[date];
      if (nextDone) completions[date] = true;
      else delete completions[date];
      store.upsert('studyBlocks', { ...block, completions });

      // Two-way sync if this block maps to a UPSC PDF session on `date`
      const slotKey = BLOCK_TO_UPSC_SLOT[id];
      if (slotKey && date >= UPSC_PLAN_START && date <= UPSC_PLAN_END) {
        const day = getSessionsForDate(store, date);
        const target = (day[slotKey] || []).find((s) => !s.isCarryover);
        if (target) {
          saveUpscSessionUpdate(store, target, {
            status: nextDone ? 'completed' : (target.actualMinutes > 0 ? 'partial' : 'not_started'),
            completedAt: nextDone ? date : ''
          });
        }
      }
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
