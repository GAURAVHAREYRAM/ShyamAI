/**
 * Interactive Official UPSC CSE Syllabus Explorer (Prelims + Mains GS I–IV + Maths Optional I & II)
 * Used in both:
 *   1. Study OS -> Syllabus -> Official UPSC Syllabus
 *   2. Study OS -> UPSC Plan -> Topics & Official Syllabus -> Official Syllabus & Gaps
 *
 * All status & note updates persist cleanly to `upscRecords` (kind: 'syllabus') and sync to Firestore.
 */

import { escapeHtml, toISODate, uid, showToast } from '../utils.js';
import { uiIcon } from '../components/icons.js';
import {
  UPSC_SYLLABUS_PAPERS,
  UPSC_PREP_STRATEGY
} from '../data/upsc-official-syllabus.js';
import {
  computeOfficialSyllabusState,
  updateOfficialSyllabusArea
} from '../upsc-engine.js';

let selectedPaperKey = 'all'; // 'all' | 'gaps' | paper.key
let selectedStatusFilter = 'all'; // 'all' | 'not_started' | 'in_progress' | 'covered' | 'revised'
let syllabusSearch = '';
let expandedNoteId = '';

const STATUS_META = {
  not_started: { label: 'Not started', tag: 'gray' },
  in_progress: { label: 'In progress', tag: 'blue' },
  covered: { label: 'Covered', tag: 'green' },
  revised: { label: 'Revised', tag: 'purple' }
};

export function renderOfficialSyllabusExplorer(containerEl, store, rerender, precomputedSyllabus = null) {
  const syllabus = precomputedSyllabus || computeOfficialSyllabusState(store);
  const paperMetaMap = new Map(UPSC_SYLLABUS_PAPERS.map((p) => [p.key, p]));

  const gsAreas = syllabus.areas.filter((a) => !a.paper.startsWith('Maths Optional'));
  const mathsAreas = syllabus.areas.filter((a) => a.paper.startsWith('Maths Optional'));
  const gsCovered = gsAreas.filter((a) => a.covered).length;
  const mathsCovered = mathsAreas.filter((a) => a.covered).length;
  const inProgressCount = syllabus.areas.filter((a) => a.status === 'in_progress').length;

  const q = syllabusSearch.trim().toLowerCase();
  const filteredAreas = syllabus.areas.filter((a) => {
    if (selectedPaperKey === 'gaps' && a.inPdfPlan) return false;
    if (selectedPaperKey !== 'all' && selectedPaperKey !== 'gaps' && a.paper !== selectedPaperKey) return false;
    if (selectedStatusFilter !== 'all' && a.status !== selectedStatusFilter) return false;
    if (q) {
      const hay = [
        a.paper,
        a.unit || '',
        a.area,
        a.detail || '',
        ...(Array.isArray(a.subtopics) ? a.subtopics : []),
        a.notes || ''
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // Group filtered areas by official paper order
  const grouped = new Map();
  for (const p of UPSC_SYLLABUS_PAPERS) grouped.set(p.key, []);
  for (const a of filteredAreas) {
    if (!grouped.has(a.paper)) grouped.set(a.paper, []);
    grouped.get(a.paper).push(a);
  }

  // Per-paper totals across all areas (unfiltered) for accurate badge counts
  const paperTotals = new Map();
  for (const a of syllabus.areas) {
    const cur = paperTotals.get(a.paper) || { total: 0, covered: 0 };
    cur.total += 1;
    if (a.covered) cur.covered += 1;
    paperTotals.set(a.paper, cur);
  }

  const existingTopicTitles = new Set(
    (store.state.studyItems || [])
      .filter((i) => i.kind === 'topic')
      .map((i) => String(i.title || '').toLowerCase())
  );

  containerEl.innerHTML = `
    <!-- KPI Summary Strip -->
    <div class="kpi-grid" style="margin-bottom:14px;">
      <div class="kpi-card">
        <div class="kpi-label">Official Syllabus</div>
        <div class="kpi-value mono">${syllabus.coveredCount}/${syllabus.totalAreas}</div>
        <div class="progress-track" style="margin-top:6px;"><div class="progress-fill green" style="width:${syllabus.coveragePct}%"></div></div>
        <div class="kpi-sub">${syllabus.coveragePct}% covered · ${inProgressCount} in progress</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Prelims + Mains GS</div>
        <div class="kpi-value mono">${gsCovered}/${gsAreas.length}</div>
        <div class="kpi-sub">Drishti IAS Prelims I/II & GS I–IV</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Maths Optional</div>
        <div class="kpi-value mono">${mathsCovered}/${mathsAreas.length}</div>
        <div class="kpi-sub">NEXT IAS Paper I (6) & Paper II (7 units)</div>
      </div>
      <div class="kpi-card" style="cursor:pointer;" id="upsc-syl-gaps-kpi" title="Filter to syllabus areas not in timetable PDF">
        <div class="kpi-label">Not in Timetable PDF</div>
        <div class="kpi-value mono" style="color:var(--warning);">${syllabus.unmappedCount}</div>
        <div class="kpi-sub">CSAT, CA, Art, World, IR, Comp Prog</div>
      </div>
    </div>

    <!-- Honest Gap Callout -->
    <div class="callout" style="margin-bottom:14px;">
      <div style="flex-shrink:0;">${uiIcon('exams', 20)}</div>
      <div style="flex:1;min-width:0;">
        <strong>Complete Official UPSC CSE Syllabus (Prelims + Mains GS I–IV + Maths Optional I &amp; II)</strong>
        <div class="muted" style="font-size:12.5px;margin-top:2px;">
          Linked areas automatically show your day-wise timetable progress. Areas tagged <span class="tag tag-orange">Not in PDF Plan</span> (such as Current Affairs, CSAT, Art &amp; Culture, World History, IR, and Maths Computer Programming) need dedicated self-study blocks.
        </div>
      </div>
    </div>

    <!-- Collapsible Strategy Notes from Drishti IAS PDF (pp. 16–18) -->
    <details class="card upsc-syl-strategy" style="margin-bottom:14px;">
      <summary style="cursor:pointer;font-weight:700;font-size:13.5px;display:flex;align-items:center;justify-content:space-between;gap:8px;list-style:none;">
        <span>📌 Prelims &amp; Mains Preparation Strategy Reference (from Syllabus PDF)</span>
        <span class="tag tag-blue">Tap to expand</span>
      </summary>
      <div class="dashboard-grid" style="margin-top:12px;">
        <div>
          <div style="font-size:12.5px;font-weight:800;margin-bottom:6px;">3 Golden Formulas for Prelims</div>
          <ul style="margin:0;padding-left:18px;font-size:12.5px;display:flex;flex-direction:column;gap:5px;">
            ${UPSC_PREP_STRATEGY.prelimsFormulas.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}
          </ul>
        </div>
        <div>
          <div style="font-size:12.5px;font-weight:800;margin-bottom:6px;">Core Prelims &amp; Mains Sequence</div>
          <ul style="margin:0;padding-left:18px;font-size:12.5px;display:flex;flex-direction:column;gap:5px;">
            ${UPSC_PREP_STRATEGY.prelimsSteps.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}
          </ul>
          <p class="muted" style="font-size:12px;margin:8px 0 0;">${escapeHtml(UPSC_PREP_STRATEGY.mainsNote)}</p>
        </div>
      </div>
    </details>

    <!-- Paper Filter Pills -->
    <div class="day-strip" style="margin-bottom:10px;">
      <button class="day-pill ${selectedPaperKey === 'all' ? 'active' : ''}" data-syl-paper="all">All (${syllabus.totalAreas})</button>
      ${UPSC_SYLLABUS_PAPERS.map((p) => {
        const st = paperTotals.get(p.key) || { total: 0, covered: 0 };
        return `<button class="day-pill ${selectedPaperKey === p.key ? 'active' : ''}" data-syl-paper="${escapeHtml(p.key)}">${escapeHtml(p.shortLabel)} <span class="mono" style="opacity:.75;">${st.covered}/${st.total}</span></button>`;
      }).join('')}
      <button class="day-pill ${selectedPaperKey === 'gaps' ? 'active' : ''}" data-syl-paper="gaps">⚠️ Gaps Only (${syllabus.unmappedCount})</button>
    </div>

    <!-- Search & Status Filter Bar -->
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-bottom:14px;">
      <input
        id="upsc-official-syl-search"
        type="search"
        class="input"
        style="flex:1;min-width:200px;max-width:420px;"
        placeholder="Search any topic, theorem, paper (e.g. Cayley-Hamilton, Polity, Cyber, PDE)..."
        value="${escapeHtml(syllabusSearch)}"
      />
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <select id="upsc-official-syl-status" class="select" style="width:auto;min-width:140px;" aria-label="Filter by status">
          <option value="all" ${selectedStatusFilter === 'all' ? 'selected' : ''}>All Statuses</option>
          <option value="not_started" ${selectedStatusFilter === 'not_started' ? 'selected' : ''}>Not started</option>
          <option value="in_progress" ${selectedStatusFilter === 'in_progress' ? 'selected' : ''}>In progress</option>
          <option value="covered" ${selectedStatusFilter === 'covered' ? 'selected' : ''}>Covered</option>
          <option value="revised" ${selectedStatusFilter === 'revised' ? 'selected' : ''}>Revised</option>
        </select>
        <span class="tag mono">${filteredAreas.length} shown</span>
      </div>
    </div>

    <!-- Paper Sections -->
    <div style="display:flex;flex-direction:column;gap:16px;">
      ${
        filteredAreas.length
          ? Array.from(grouped.entries())
              .filter(([, items]) => items.length > 0)
              .map(([paperKey, items]) => {
                const pMeta = paperMetaMap.get(paperKey) || { shortLabel: paperKey, subtitle: '', source: '' };
                const pt = paperTotals.get(paperKey) || { total: items.length, covered: items.filter((x) => x.covered).length };
                const pct = pt.total ? Math.round((pt.covered / pt.total) * 100) : 0;
                return `
                  <section class="card upsc-syl-paper-card paper-accent-${escapeHtml(pMeta.accent || 'blue')}">
                    <div class="section-head" style="margin-bottom:8px;">
                      <div style="min-width:0;">
                        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                          <h3 class="section-title" style="margin:0;">${escapeHtml(paperKey)}</h3>
                          ${pMeta.source ? `<span class="tag">${escapeHtml(pMeta.source)}</span>` : ''}
                        </div>
                        ${pMeta.subtitle ? `<div class="muted" style="font-size:12px;margin-top:3px;">${escapeHtml(pMeta.subtitle)}</div>` : ''}
                      </div>
                      <span class="tag tag-${pct === 100 ? 'green' : 'blue'} mono">${pt.covered}/${pt.total} (${pct}%)</span>
                    </div>
                    <div class="progress-track" style="margin-bottom:12px;"><div class="progress-fill ${pct >= 80 ? 'green' : ''}" style="width:${pct}%"></div></div>

                    <div class="upsc-syl-list">
                      ${items
                        .map((a) => {
                          const sm = STATUS_META[a.status] || STATUS_META.not_started;
                          const isNoteOpen = expandedNoteId === a.id;
                          const alreadyInSr = existingTopicTitles.has(String(a.area).toLowerCase());
                          const showDetail = a.detail && a.detail.trim() !== a.area.trim() && a.detail.trim() !== `${a.area.trim()}.`;
                          return `
                            <article class="upsc-syl-item ${a.covered ? 'is-covered' : ''}">
                              <div class="upsc-syl-item-top">
                                <div style="min-width:0;flex:1;">
                                  <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:5px;">
                                    ${a.unit ? `<span class="tag mono">${escapeHtml(a.unit)}</span>` : ''}
                                    <span class="tag tag-${sm.tag}">${escapeHtml(sm.label)}</span>
                                    ${
                                      a.inPdfPlan
                                        ? `<span class="tag tag-blue mono">Timetable Plan: ${a.pdfPct}%</span>`
                                        : `<span class="tag tag-orange">Not in PDF Plan</span>`
                                    }
                                    ${a.notes ? `<span class="tag tag-purple">📝 Notes</span>` : ''}
                                  </div>
                                  <div class="upsc-syl-title">${escapeHtml(a.area)}</div>
                                  ${showDetail ? `<p class="upsc-syl-detail">${escapeHtml(a.detail)}</p>` : ''}
                                  ${
                                    Array.isArray(a.subtopics) && a.subtopics.length
                                      ? `<div class="upsc-syl-subchips">
                                          ${a.subtopics.map((st) => `<span class="upsc-syl-chip">${escapeHtml(st)}</span>`).join('')}
                                        </div>`
                                      : ''
                                  }
                                  ${
                                    a.notes && !isNoteOpen
                                      ? `<div class="muted" style="font-size:12px;margin-top:6px;">📝 ${escapeHtml(a.notes)}</div>`
                                      : ''
                                  }
                                </div>

                                <div class="upsc-syl-controls">
                                  <button
                                    type="button"
                                    class="btn btn-sm ${a.covered ? 'btn-primary' : 'btn-secondary'}"
                                    data-syl-quick-toggle="${escapeHtml(a.id)}"
                                    title="${a.covered ? 'Mark as in progress' : 'Mark as covered'}"
                                  >${a.covered ? '✓ Covered' : '○ Mark Done'}</button>
                                  <select class="select upsc-syl-select" data-syl-status="${escapeHtml(a.id)}" aria-label="Syllabus item status">
                                    <option value="not_started" ${a.status === 'not_started' ? 'selected' : ''}>Not started</option>
                                    <option value="in_progress" ${a.status === 'in_progress' ? 'selected' : ''}>In progress</option>
                                    <option value="covered" ${a.status === 'covered' ? 'selected' : ''}>Covered</option>
                                    <option value="revised" ${a.status === 'revised' ? 'selected' : ''}>Revised</option>
                                  </select>
                                  <button type="button" class="btn btn-ghost btn-sm" data-syl-note-toggle="${escapeHtml(a.id)}">${isNoteOpen ? 'Close Note' : '📝 Note'}</button>
                                  <button
                                    type="button"
                                    class="btn btn-ghost btn-sm"
                                    data-syl-add-sr="${escapeHtml(a.id)}"
                                    ${alreadyInSr ? 'disabled title="Already in Spaced Revision"' : 'title="Add to Study OS Spaced Revision tracker"'}
                                  >${alreadyInSr ? '✓ In Revision' : '+ Spaced Rev'}</button>
                                </div>
                              </div>

                              ${
                                isNoteOpen
                                  ? `
                                    <form class="upsc-inline-editor" data-syl-note-form="${escapeHtml(a.id)}" style="margin-top:10px;">
                                      <div class="field" style="margin-bottom:8px;">
                                        <label>Personal Notes / Books / PYQ Observations (${escapeHtml(a.unit || a.paper)})</label>
                                        <textarea class="textarea" name="notes" rows="2" maxlength="2000" placeholder="Add reference books, weak areas, PYQ trends, or revision cues...">${escapeHtml(a.notes || '')}</textarea>
                                      </div>
                                      <div style="display:flex;gap:8px;justify-content:flex-end;">
                                        <button type="button" class="btn btn-ghost btn-sm" data-syl-note-toggle="${escapeHtml(a.id)}">Cancel</button>
                                        <button type="submit" class="btn btn-primary btn-sm">Save Note</button>
                                      </div>
                                    </form>`
                                  : ''
                              }
                            </article>
                          `;
                        })
                        .join('')}
                    </div>
                  </section>
                `;
              })
              .join('')
          : `<div class="callout"><span class="callout-icon">🔍</span><div>No syllabus topics match <strong>${escapeHtml(syllabusSearch || selectedPaperKey)}</strong>. Clear the filter to view all ${syllabus.totalAreas} official UPSC syllabus items.</div></div>`
      }
    </div>
  `;

  // Wire KPI quick filter to gaps
  containerEl.querySelector('#upsc-syl-gaps-kpi')?.addEventListener('click', () => {
    selectedPaperKey = selectedPaperKey === 'gaps' ? 'all' : 'gaps';
    rerender();
  });

  // Wire paper filter pills
  containerEl.querySelectorAll('[data-syl-paper]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedPaperKey = btn.dataset.sylPaper;
      rerender();
    });
  });

  // Wire live search (preserve focus cleanly)
  const searchInp = containerEl.querySelector('#upsc-official-syl-search');
  if (searchInp) {
    searchInp.addEventListener('input', (e) => {
      syllabusSearch = e.target.value;
      const pos = e.target.selectionStart;
      rerender();
      const refreshed = document.getElementById('upsc-official-syl-search');
      if (refreshed) {
        refreshed.focus();
        if (typeof pos === 'number') refreshed.setSelectionRange(pos, pos);
      }
    });
  }

  // Wire status filter
  containerEl.querySelector('#upsc-official-syl-status')?.addEventListener('change', (e) => {
    selectedStatusFilter = e.target.value;
    rerender();
  });

  const findArea = (id) => syllabus.areas.find((a) => a.id === id);

  // Wire quick Covered toggle
  containerEl.querySelectorAll('[data-syl-quick-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const area = findArea(btn.dataset.sylQuickToggle);
      if (!area) return;
      const nextCovered = !area.covered;
      updateOfficialSyllabusArea(store, area, {
        status: nextCovered ? 'covered' : 'in_progress',
        covered: nextCovered
      });
      showToast(nextCovered ? `Covered: ${area.area.slice(0, 56)}` : `Moved back to In progress`);
      rerender();
    });
  });

  // Wire status dropdown
  containerEl.querySelectorAll('[data-syl-status]').forEach((sel) => {
    sel.addEventListener('change', () => {
      const area = findArea(sel.dataset.sylStatus);
      if (!area) return;
      const val = sel.value;
      updateOfficialSyllabusArea(store, area, {
        status: val,
        covered: val === 'covered' || val === 'revised'
      });
      showToast(`Updated status: ${STATUS_META[val]?.label || val}`);
      rerender();
    });
  });

  // Wire inline note toggle & save
  containerEl.querySelectorAll('[data-syl-note-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.sylNoteToggle;
      expandedNoteId = expandedNoteId === id ? '' : id;
      rerender();
    });
  });

  containerEl.querySelectorAll('[data-syl-note-form]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const area = findArea(form.dataset.sylNoteForm);
      if (!area) return;
      const fd = new FormData(form);
      const notes = String(fd.get('notes') || '').trim().slice(0, 2000);
      updateOfficialSyllabusArea(store, area, { notes });
      expandedNoteId = '';
      showToast('Syllabus note saved & synced');
      rerender();
    });
  });

  // Wire "+ Spaced Rev" one-click add into Study OS Spaced Revision tracker
  containerEl.querySelectorAll('[data-syl-add-sr]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const area = findArea(btn.dataset.sylAddSr);
      if (!area) return;
      const today = toISODate();
      store.upsert('studyItems', {
        id: uid('top'),
        kind: 'topic',
        subject: area.paper.slice(0, 80),
        title: area.area.slice(0, 250),
        status: area.covered ? 'revise' : 'weak',
        revisions: 0,
        lastRevised: '',
        nextReview: today,
        notes: (area.detail || '').slice(0, 3000)
      });
      showToast(`Added "${area.area.slice(0, 46)}" to Spaced Revision!`);
      rerender();
    });
  });
}
