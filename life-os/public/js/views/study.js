/**
 * Ultra-Modern Liquid Glass Study OS
 * - Colorful Bento Study Block Cards (instead of plain table!)
 * - One-tap "Followed Today" glass toggle + interactive Mon–Sun day pills per block
 * - Animated SVG Discipline Ring + 6-Week Gradient Progression Chart
 * - Automatic Weak / Lazy Zone Radar + Day-of-Week Focus Bars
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

let weekOffset = 0;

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

  const selectedMonday = getMondayOfWeek(today, weekOffset);
  const prevMonday = getMondayOfWeek(today, weekOffset - 1);

  const curStats = computeWeekStats(blocks, selectedMonday, today);
  const prevStats = computeWeekStats(blocks, prevMonday, today);
  const delta = curStats.overallPct - prevStats.overallPct;

  // 6-Week Progression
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

  // Weak / Lazy Time Detection
  const rankedBlocks = curStats.perBlock
    .filter((x) => x.scheduled > 0)
    .sort((a, b) => a.pct - b.pct || b.missed - a.missed);

  const weakestBlock = rankedBlocks[0] || null;
  const lazyBlocks = rankedBlocks.filter((x) => x.pct < 60);

  const evaluatedDays = curStats.perDay.filter((d) => d.scheduled > 0);
  const weakestDay = evaluatedDays.length
    ? [...evaluatedDays].sort((a, b) => a.pct - b.pct)[0]
    : null;

  const todayBlocks = blocks.filter((b) => isBlockScheduledOnDate(b, today));
  const todayDone = todayBlocks.filter((b) => b.completions && b.completions[today]).length;

  const weekLabel =
    weekOffset === 0
      ? `This Week · ${formatWeekRange(selectedMonday)}`
      : weekOffset === -1
      ? `Last Week · ${formatWeekRange(selectedMonday)}`
      : formatWeekRange(selectedMonday);

  // Hero discipline ring geometry
  const ringR = 39;
  const ringC = 2 * Math.PI * ringR;
  const ringOff = ringC * (1 - curStats.overallPct / 100);

  // 6-Week SVG gradient bars
  const chartBars = sixWeeks
    .map((w, idx) => {
      const barH = Math.max(8, Math.round((w.pct / 100) * 102));
      const x = 18 + idx * 78;
      const y = 122 - barH;
      const gradId = w.pct >= 75 ? 'url(#barGreen)' : w.pct >= 50 ? 'url(#barIndigo)' : 'url(#barRose)';
      return `
        <g>
          <rect x="${x}" y="${y}" width="46" height="${barH}" rx="10" fill="${gradId}" opacity="${idx === 5 ? '1' : '0.8'}"></rect>
          <text x="${x + 23}" y="${y - 6}" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--text-primary)" font-family="var(--font-mono)">${w.pct}%</text>
          <text x="${x + 23}" y="142" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--text-muted)" font-family="var(--font-mono)">${escapeHtml(w.label)}</text>
        </g>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="page-wrap wide">
      <!-- Modern Liquid Glass Hero Banner -->
      <section class="study-hero-glass">
        <div style="position:relative;z-index:2;">
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:6px;">
            <img class="hero-brand-logo" src="./assets/logo-study.jpg" alt="Study OS Logo" />
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                <span class="tag tag-purple">Dedicated Study Space</span>
                <span class="tag tag-orange">🔥 “Do it tired, Do it bored.”</span>
                <span class="tag tag-${delta >= 0 ? 'green' : 'red'} mono">${delta >= 0 ? `↗ +${delta}%` : `↘ ${delta}%`} vs last wk</span>
              </div>
              <h1 class="view-title gradient-title-study" style="font-size:34px;">Study OS</h1>
            </div>
          </div>
          <p class="view-subtitle" style="max-width:480px;">
            Tick every study block you complete, track week-by-week momentum, and eliminate your lazy time slots.
          </p>
          <div style="display:flex;align-items:center;gap:10px;margin-top:14px;flex-wrap:wrap;">
            <div class="tabs">
              <button class="tab-btn" id="study-prev-wk" title="Previous week">←</button>
              <button class="tab-btn active" id="study-this-wk">${escapeHtml(weekLabel)}</button>
              <button class="tab-btn" id="study-next-wk" ${weekOffset >= 0 ? 'disabled style="opacity:0.4;cursor:not-allowed;"' : ''} title="Next week">→</button>
            </div>
            <button class="btn btn-primary btn-sm" id="add-study-block-btn">+ Add Study Block</button>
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
              <div class="study-ring-lbl">Score</div>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            <div>
              <div style="font-size:11.5px;color:var(--text-muted);font-weight:600;">TODAY'S BLOCKS</div>
              <div class="mono" style="font-size:20px;font-weight:800;">${todayDone} / ${todayBlocks.length} <span style="font-size:12px;font-weight:500;color:var(--text-secondary);">followed</span></div>
            </div>
            <div>
              <div style="font-size:11.5px;color:var(--text-muted);font-weight:600;">THIS WEEK</div>
              <div class="mono" style="font-size:14px;font-weight:700;color:var(--text-secondary);">${curStats.followedCount} followed · ${curStats.scheduledCount - curStats.followedCount} missed</div>
            </div>
          </div>
        </div>
      </section>

      <!-- Lazy Zone / Discipline Radar Banner -->
      ${
        weakestBlock && weakestBlock.pct < 75
          ? `
            <div class="lazy-zone-card">
              <div style="display:flex;gap:12px;align-items:flex-start;flex:1;min-width:240px;">
                <span style="font-size:24px;line-height:1.1;">⚠️</span>
                <div>
                  <strong style="font-size:15px;">Lazy Zone Radar — Your Weakest Study Window</strong>
                  <div style="margin-top:4px;font-size:13.5px;">
                    You skipped <strong>${escapeHtml(weakestBlock.block.title)}</strong>
                    (<span class="mono">${escapeHtml(formatTime12h(weakestBlock.block.startTime))} – ${escapeHtml(formatTime12h(weakestBlock.block.endTime))}</span>)
                    <strong>${weakestBlock.missed} of ${weakestBlock.scheduled}</strong> scheduled days (${weakestBlock.pct}%).
                    ${
                      weakestDay && weakestDay.pct < 75
                        ? ` Laziest day this week: <strong>${DAY_NAMES[weakestDay.dow]}</strong> (${weakestDay.pct}%).`
                        : ''
                    }
                  </div>
                </div>
              </div>
              <span class="tag tag-red">${lazyBlocks.length} weak block${lazyBlocks.length === 1 ? '' : 's'}</span>
            </div>
          `
          : blocks.length
          ? `
            <div class="lazy-zone-card strong">
              <div style="display:flex;gap:12px;align-items:center;">
                <span style="font-size:22px;">🔥</span>
                <div>
                  <strong>Elite Consistency!</strong>
                  <span style="margin-left:6px;">Every study block is above 75% adherence this week (${curStats.overallPct}% overall).</span>
                </div>
              </div>
            </div>
          `
          : ''
      }

      <!-- COLORFUL LIQUID GLASS STUDY BLOCKS GRID -->
      <div class="section-head" style="margin-bottom:14px;">
        <h2 class="section-title">🧱 Your Study Blocks — Tick Each Block You Follow</h2>
        <span class="muted" style="font-size:12px;">Green ✓ = Followed · Red ✕ = Missed · Tap any day pill to toggle</span>
      </div>

      ${
        blocks.length
          ? `<div class="study-blocks-grid">
              ${curStats.perBlock
                .map((entry, idx) => {
                  const b = entry.block;
                  const prevEntry = prevStats.perBlock[idx];
                  const bDelta =
                    entry.pct !== null && prevEntry && prevEntry.pct !== null
                      ? entry.pct - prevEntry.pct
                      : null;
                  const isLazy = entry.pct !== null && entry.pct < 55;
                  const isTodaySched = isBlockScheduledOnDate(b, today);
                  const isTodayDone = Boolean(b.completions && b.completions[today]);
                  const barCls =
                    entry.pct === null ? '' : entry.pct >= 80 ? 'green' : entry.pct >= 55 ? 'orange' : 'red';
                  const statusBadge =
                    entry.pct === null
                      ? '<span class="tag">Upcoming</span>'
                      : entry.pct >= 80
                      ? '<span class="tag tag-green">🔥 Strong</span>'
                      : entry.pct >= 55
                      ? '<span class="tag tag-yellow">⚡ Inconsistent</span>'
                      : '<span class="tag tag-red">⚠️ Lazy Zone</span>';

                  return `
                    <article class="study-block-card accent-${escapeHtml(b.color || 'blue')} ${isLazy ? 'is-lazy' : ''}">
                      <!-- Block Header -->
                      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">
                        <div style="min-width:0;cursor:pointer;" data-edit-study="${escapeHtml(b.id)}">
                          <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-bottom:5px;">
                            <span class="tag tag-${escapeHtml(b.color || 'blue')} mono">${escapeHtml(formatTime12h(b.startTime))} – ${escapeHtml(formatTime12h(b.endTime))}</span>
                            ${b.subject ? `<span class="tag">${escapeHtml(b.subject)}</span>` : ''}
                            ${statusBadge}
                          </div>
                          <h3 style="margin:0;font-size:17px;font-weight:700;letter-spacing:-0.015em;">${escapeHtml(b.title)}</h3>
                          ${b.notes ? `<div class="muted" style="font-size:12px;margin-top:3px;">${escapeHtml(b.notes)}</div>` : ''}
                        </div>
                        <div style="display:flex;gap:3px;flex-shrink:0;">
                          <button class="icon-btn xs" data-edit-study="${escapeHtml(b.id)}" title="Edit block">✎</button>
                          <button class="icon-btn xs danger" data-del-study="${escapeHtml(b.id)}" title="Delete block">✕</button>
                        </div>
                      </div>

                      <!-- One-Tap Today Toggle (when viewing current week & scheduled today) -->
                      ${
                        weekOffset === 0 && isTodaySched
                          ? `<button class="study-today-toggle ${isTodayDone ? 'done' : ''}" data-tick-study="${escapeHtml(b.id)}:${today}">
                              <span>${isTodayDone ? '✓ Followed Today — Great Discipline!' : '○ Did you follow this block today?'}</span>
                              <span class="tag tag-${isTodayDone ? 'green' : 'blue'}">${isTodayDone ? 'Done' : 'Tick ✓'}</span>
                            </button>`
                          : ''
                      }

                      <!-- Interactive Mon–Sun Day Pills -->
                      <div class="study-week-pills">
                        ${curStats.dates
                          .map((d) => {
                            const scheduled = isBlockScheduledOnDate(b, d);
                            const dayLbl = DAY_NAMES[getDayOfWeek(d)].slice(0, 3);
                            if (!scheduled) {
                              return `<div class="study-day-pill off-day" title="Rest / not scheduled">
                                <span class="dp-lbl">${dayLbl}</span>
                                <span class="dp-icon">·</span>
                              </div>`;
                            }
                            const done = Boolean(b.completions && b.completions[d]);
                            const pastMissed = !done && d < today;
                            const cls = done ? 'followed' : pastMissed ? 'missed' : '';
                            const icon = done ? '✓' : pastMissed ? '✕' : '○';
                            return `
                              <button class="study-day-pill ${cls} ${d === today ? 'is-today' : ''}" data-tick-study="${escapeHtml(b.id)}:${d}" title="${d}: ${done ? 'Followed' : 'Click to tick'}">
                                <span class="dp-lbl">${dayLbl}</span>
                                <span class="dp-icon">${icon}</span>
                              </button>`;
                          })
                          .join('')}
                      </div>

                      <!-- Adherence Progress Footer -->
                      <div>
                        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;margin-bottom:5px;">
                          <span class="muted">Followed <strong>${entry.followed}/${entry.scheduled}</strong> · Missed <strong>${entry.missed}x</strong></span>
                          <span class="mono" style="font-weight:700;">
                            ${entry.pct !== null ? `${entry.pct}%` : '—'}
                            ${bDelta !== null ? `<span class="muted" style="font-weight:500;"> (${bDelta >= 0 ? `+${bDelta}%` : `${bDelta}%`})</span>` : ''}
                          </span>
                        </div>
                        <div class="progress-track">
                          <div class="progress-fill ${barCls}" style="width:${entry.pct ?? 0}%"></div>
                        </div>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>`
          : `<div class="callout" style="margin-bottom:22px;"><span class="callout-icon">📚</span><div>No study blocks yet. Click <strong>+ Add Study Block</strong> to create your daily study schedule!</div></div>`
      }

      <!-- Bottom Analytics Row: 6-Week Progression + Weekday Discipline -->
      <div class="dashboard-grid">
        <section class="card">
          <div class="section-head">
            <h2 class="section-title">📈 Week-by-Week Progression (6 Weeks)</h2>
            <span class="tag tag-${delta >= 0 ? 'green' : 'red'} mono">${delta >= 0 ? `+${delta}%` : `${delta}%`} WoW</span>
          </div>
          <svg class="volume-chart" viewBox="0 0 490 155" preserveAspectRatio="xMinYMid meet">
            <defs>
              <linearGradient id="barGreen" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#10b981"/>
                <stop offset="100%" stop-color="#06b6d4"/>
              </linearGradient>
              <linearGradient id="barIndigo" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#6366f1"/>
                <stop offset="100%" stop-color="#a855f7"/>
              </linearGradient>
              <linearGradient id="barRose" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#f43f5e"/>
                <stop offset="100%" stop-color="#f97316"/>
              </linearGradient>
            </defs>
            <line x1="12" y1="20" x2="478" y2="20" stroke="var(--border-hairline)" stroke-dasharray="3 3"/>
            <line x1="12" y1="70" x2="478" y2="70" stroke="var(--border-hairline)" stroke-dasharray="3 3"/>
            <line x1="12" y1="122" x2="478" y2="122" stroke="var(--border-strong)"/>
            ${chartBars}
          </svg>
        </section>

        <section class="card">
          <div class="section-head">
            <h2 class="section-title">🗓️ Day-by-Day Consistency</h2>
            <span class="muted" style="font-size:12px;">Spot your laziest weekdays</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:9px;">
            ${curStats.perDay
              .map((d) => {
                const pct = d.pct ?? 0;
                const cls = d.pct === null ? '' : pct >= 80 ? 'green' : pct >= 50 ? 'orange' : 'red';
                return `
                  <div style="display:grid;grid-template-columns:44px 1fr 48px;align-items:center;gap:10px;">
                    <span class="mono" style="font-size:12px;font-weight:${d.date === today ? '800' : '600'};color:${d.date === today ? 'var(--accent)' : 'var(--text-secondary)'};">
                      ${DAY_NAMES[d.dow]}
                    </span>
                    <div class="progress-track">
                      <div class="progress-fill ${cls}" style="width:${pct}%"></div>
                    </div>
                    <span class="mono" style="font-size:12px;font-weight:700;text-align:right;color:${d.pct === null ? 'var(--text-muted)' : 'var(--text-primary)'};">
                      ${d.pct !== null ? `${pct}%` : '—'}
                    </span>
                  </div>`;
              })
              .join('')}
          </div>
        </section>
      </div>
    </div>
  `;

  // Wire controls
  container.querySelector('#study-prev-wk')?.addEventListener('click', () => {
    weekOffset -= 1;
    renderStudyView(container, ctx);
  });
  container.querySelector('#study-this-wk')?.addEventListener('click', () => {
    weekOffset = 0;
    renderStudyView(container, ctx);
  });
  container.querySelector('#study-next-wk')?.addEventListener('click', () => {
    if (weekOffset < 0) {
      weekOffset += 1;
      renderStudyView(container, ctx);
    }
  });

  container.querySelector('#add-study-block-btn')?.addEventListener('click', () => {
    openModal('studyBlock', {});
  });

  container.querySelectorAll('[data-tick-study]').forEach((btn) => {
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

  container.querySelectorAll('[data-edit-study]').forEach((el) => {
    el.addEventListener('click', () => {
      const block = (store.state.studyBlocks || []).find((b) => b.id === el.dataset.editStudy);
      if (block) openModal('studyBlock', block);
    });
  });

  container.querySelectorAll('[data-del-study]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.remove('studyBlocks', btn.dataset.delStudy);
      showToast('Study block deleted');
    });
  });
}
