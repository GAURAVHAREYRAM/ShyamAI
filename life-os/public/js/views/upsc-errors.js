/**
 * Centralized UPSC Error Log & Maths Formula Vault (inside UPSC Tracker)
 * - Auto-collects every mistake logged inside any UPSC session (all 649 days)
 * - Lets you add standalone GS/Maths Error Log entries & Maths Theorems/Formulas
 *   using existing Firestore-validated `studyItems` (kind: 'flashcard') records!
 */

import { escapeHtml, toISODate, uid, showToast } from '../utils.js';
import { uiIcon } from '../components/icons.js';
import {
  getAllMergedSessions,
  saveUpscSessionUpdate,
  formatShortDate
} from '../upsc-engine.js';

let vaultFilter = 'all'; // 'all' | 'open_errors' | 'cleared' | 'formulas' | 'gs' | 'maths'
let vaultSearch = '';
let addFormType = ''; // '' | 'error' | 'formula'

const CLEARED_PREFIX = '[Cleared] ';

export function renderUpscErrorAndFormulaVault(el, store, rerender) {
  const today = toISODate();
  const allSessions = getAllMergedSessions(store);

  // 1. Pull every mistake logged inside any UPSC daily session
  const sessionMistakes = allSessions
    .filter((s) => s.mistakes && s.mistakes.trim().length > 0)
    .map((s) => {
      const raw = s.mistakes.trim();
      const cleared = raw.startsWith(CLEARED_PREFIX);
      const cleanText = cleared ? raw.slice(CLEARED_PREFIX.length).trim() : raw;
      return {
        source: 'session',
        id: s.id,
        session: s,
        stream: s.stream,
        subject: s.subject,
        title: `${s.subject}${s.lectureRef ? ` · ${s.lectureRef}` : ''}: ${s.topic}`,
        body: cleanText,
        date: s.date,
        cleared,
        entryType: 'error'
      };
    });

  // 2. Pull standalone Error Log & Formula Vault items stored in studyItems (kind: 'flashcard')
  const standaloneCards = (store.state.studyItems || [])
    .filter((i) => i.kind === 'flashcard' && (String(i.subject || '').startsWith('Error · ') || String(i.subject || '').startsWith('Formula · ')))
    .map((c) => {
      const isFormula = String(c.subject || '').startsWith('Formula · ');
      const cleanSubj = String(c.subject || '').replace(/^(Error|Formula)\s*·\s*/, '');
      const isMaths = /maths|algebra|calculus|ode|pde|geometry|analysis|dynamics|statics|fluid|lpp|vector|numerical/i.test(cleanSubj);
      return {
        source: 'card',
        id: c.id,
        card: c,
        stream: isMaths ? 'Maths' : 'GS',
        subject: cleanSubj || (isFormula ? 'Maths Optional' : 'General Studies'),
        title: c.front || c.title || 'Untitled',
        body: c.back || '',
        date: c.date || today,
        cleared: c.mastery === 'known',
        entryType: isFormula ? 'formula' : 'error'
      };
    });

  const allEntries = [...standaloneCards, ...sessionMistakes].sort((a, b) =>
    String(b.date || '').localeCompare(String(a.date || ''))
  );

  const openErrorsCount = allEntries.filter((x) => x.entryType === 'error' && !x.cleared).length;
  const clearedErrorsCount = allEntries.filter((x) => x.entryType === 'error' && x.cleared).length;
  const formulasCount = allEntries.filter((x) => x.entryType === 'formula').length;

  const q = vaultSearch.trim().toLowerCase();
  const filtered = allEntries.filter((e) => {
    if (vaultFilter === 'open_errors' && (e.entryType !== 'error' || e.cleared)) return false;
    if (vaultFilter === 'cleared' && !e.cleared) return false;
    if (vaultFilter === 'formulas' && e.entryType !== 'formula') return false;
    if (vaultFilter === 'gs' && e.stream !== 'GS') return false;
    if (vaultFilter === 'maths' && e.stream !== 'Maths') return false;
    if (q) {
      const hay = `${e.subject} ${e.title} ${e.body} ${e.stream}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  el.innerHTML = `
    <!-- Vault KPI Strip -->
    <div class="kpi-grid" style="margin-bottom:14px;">
      <div class="kpi-card">
        <div class="kpi-label">Open Mistakes</div>
        <div class="kpi-value mono">${openErrorsCount}</div>
        <div class="kpi-foot">Auto-synced from daily UPSC blocks + quick logs</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Cleared Mistakes ✓</div>
        <div class="kpi-value mono" style="color:var(--success);">${clearedErrorsCount}</div>
        <div class="kpi-foot">Reviewed &amp; resolved before exams</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Maths Formulas &amp; Theorems</div>
        <div class="kpi-value mono">${formulasCount}</div>
        <div class="kpi-foot">Quick-recall theorems, identities &amp; tricks</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Total Vault Items</div>
        <div class="kpi-value mono">${allEntries.length}</div>
        <div class="kpi-foot">Cloud synced across PC &amp; Phone</div>
      </div>
    </div>

    <!-- Action Bar -->
    <div class="card" style="margin-bottom:14px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
      <div class="tabs" style="width:auto;">
        <button class="tab-btn ${vaultFilter === 'all' ? 'active' : ''}" data-vf="all">All (${allEntries.length})</button>
        <button class="tab-btn ${vaultFilter === 'open_errors' ? 'active' : ''}" data-vf="open_errors">Open Errors (${openErrorsCount})</button>
        <button class="tab-btn ${vaultFilter === 'formulas' ? 'active' : ''}" data-vf="formulas">📐 Formulas (${formulasCount})</button>
        <button class="tab-btn ${vaultFilter === 'gs' ? 'active' : ''}" data-vf="gs">GS</button>
        <button class="tab-btn ${vaultFilter === 'maths' ? 'active' : ''}" data-vf="maths">Maths</button>
        <button class="tab-btn ${vaultFilter === 'cleared' ? 'active' : ''}" data-vf="cleared">✓ Cleared (${clearedErrorsCount})</button>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input id="vault-search-inp" class="input" style="width:200px;" placeholder="Search mistake or theorem..." value="${escapeHtml(vaultSearch)}" />
        <button class="btn btn-secondary btn-sm" id="vault-add-err-btn">+ Log Mistake</button>
        <button class="btn btn-primary btn-sm" id="vault-add-form-btn">+ Add Formula</button>
      </div>
    </div>

    <!-- Quick Inline Add Form -->
    ${
      addFormType
        ? `
          <form id="vault-quick-form" class="card" style="margin-bottom:16px;border-color:${addFormType === 'formula' ? 'rgba(139,92,246,0.4)' : 'rgba(244,63,94,0.36)'};">
            <div class="section-head" style="margin-bottom:10px;">
              <h3 class="section-title">${addFormType === 'formula' ? '📐 Add Maths Theorem / Formula Sheet Entry' : '⚠️ Log UPSC Mistake / Weak Concept'}</h3>
              <button type="button" class="btn btn-ghost btn-sm" id="vault-cancel-add">Cancel</button>
            </div>
            <div class="form-row-2" style="margin-bottom:10px;">
              <div class="field">
                <label>Subject / Chapter</label>
                <input class="input" name="subject" required maxlength="65" placeholder="${addFormType === 'formula' ? 'e.g., Linear Algebra, ODE, Real Analysis, Fluid Dynamics' : 'e.g., Modern History, Indian Polity, Maths Algebra'}" />
              </div>
              <div class="field">
                <label>${addFormType === 'formula' ? 'Theorem / Formula Name' : 'Mistake / Trap Headline'}</label>
                <input class="input" name="front" required maxlength="400" placeholder="${addFormType === 'formula' ? 'e.g., Cayley-Hamilton Theorem / Serret-Frenet Formulae' : 'e.g., Confused Article 123 vs 213 ordinance power'}" />
              </div>
            </div>
            <div class="field" style="margin-bottom:10px;">
              <label>${addFormType === 'formula' ? 'Exact Formula, Conditions & Key Trick' : 'Correct Concept / How to Avoid Next Time'}</label>
              <textarea class="textarea" name="back" rows="3" required maxlength="2500" placeholder="${addFormType === 'formula' ? 'Write the exact formula, edge cases, and when to apply it...' : 'Write the crisp fix so you never repeat this slip in Prelims/Mains...'}"></textarea>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px;">
              <button type="submit" class="btn btn-primary btn-sm">✓ Save to Vault</button>
            </div>
          </form>`
        : ''
    }

    <!-- Vault Cards -->
    <div class="study-blocks-grid">
      ${
        filtered.length
          ? filtered
              .map((item) => {
                const accent = item.entryType === 'formula' ? 'purple' : item.cleared ? 'green' : item.stream === 'Maths' ? 'indigo' : 'rose';
                return `
                  <article class="study-block-card accent-${accent}">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                      <div style="min-width:0;flex:1;">
                        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:5px;">
                          <span class="tag tag-${item.entryType === 'formula' ? 'purple' : item.cleared ? 'green' : 'rose'}">
                            ${item.entryType === 'formula' ? '📐 Formula / Theorem' : item.cleared ? '✓ Cleared' : '⚠️ Open Mistake'}
                          </span>
                          <span class="tag tag-${item.stream === 'Maths' ? 'indigo' : 'blue'}">${escapeHtml(item.subject)}</span>
                          <span class="tag mono">${escapeHtml(formatShortDate(item.date))}</span>
                          ${item.source === 'session' ? `<span class="tag">From Daily Block</span>` : ''}
                        </div>
                        <h3 style="margin:0;font-size:15.5px;font-weight:800;line-height:1.35;">${escapeHtml(item.title)}</h3>
                      </div>
                      ${
                        item.source === 'card'
                          ? `<button class="icon-btn xs danger" data-v-del="${escapeHtml(item.id)}" title="Delete">✕</button>`
                          : ''
                      }
                    </div>

                    <div class="upsc-inline-editor" style="margin-top:0;white-space:pre-wrap;font-size:13px;line-height:1.55;">${escapeHtml(item.body)}</div>

                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                      <span class="muted" style="font-size:11.5px;">${item.entryType === 'formula' ? (item.cleared ? 'Mastered ✓' : 'Keep revising') : item.cleared ? 'Resolved & verified ✓' : 'Revise before Sunday quiz'}</span>
                      <button class="btn btn-sm ${item.cleared ? 'btn-ghost' : 'btn-primary'}" data-v-toggle="${escapeHtml(item.source)}::${escapeHtml(item.id)}">
                        ${item.cleared ? '↺ Reopen' : item.entryType === 'formula' ? '✓ Mark Mastered' : '✓ Mark Cleared'}
                      </button>
                    </div>
                  </article>
                `;
              })
              .join('')
          : `<div class="callout" style="grid-column:1 / -1;">
              <div style="flex-shrink:0;">${uiIcon('syllabus', 20)}</div>
              <div>
                <strong>Your Error Log &amp; Maths Formula Vault is ready!</strong>
                <div class="muted" style="font-size:12.5px;margin-top:2px;">
                  Every mistake you type in any daily UPSC block automatically appears here — or click <strong>+ Log Mistake</strong> / <strong>+ Add Formula</strong> above to save key theorems (like Cayley-Hamilton, Serret-Frenet, or Polity traps) for Sunday &amp; pre-exam revision.
                </div>
              </div>
            </div>`
      }
    </div>
  `;

  el.querySelectorAll('[data-vf]').forEach((btn) => {
    btn.addEventListener('click', () => {
      vaultFilter = btn.dataset.vf;
      rerender();
    });
  });

  const searchInp = el.querySelector('#vault-search-inp');
  if (searchInp) {
    searchInp.addEventListener('input', (e) => {
      vaultSearch = e.target.value;
      const pos = e.target.selectionStart;
      rerender();
      const ref = document.getElementById('vault-search-inp');
      if (ref) {
        ref.focus();
        if (typeof pos === 'number') ref.setSelectionRange(pos, pos);
      }
    });
  }

  el.querySelector('#vault-add-err-btn')?.addEventListener('click', () => {
    addFormType = addFormType === 'error' ? '' : 'error';
    rerender();
  });
  el.querySelector('#vault-add-form-btn')?.addEventListener('click', () => {
    addFormType = addFormType === 'formula' ? '' : 'formula';
    rerender();
  });
  el.querySelector('#vault-cancel-add')?.addEventListener('click', () => {
    addFormType = '';
    rerender();
  });

  el.querySelector('#vault-quick-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const subj = String(fd.get('subject') || '').trim();
    const front = String(fd.get('front') || '').trim();
    const back = String(fd.get('back') || '').trim();
    if (!front || !back) return;
    const prefix = addFormType === 'formula' ? 'Formula · ' : 'Error · ';
    store.upsert('studyItems', {
      id: uid('fc'),
      kind: 'flashcard',
      date: today,
      subject: `${prefix}${subj}`.slice(0, 80),
      title: front.slice(0, 250),
      front: front.slice(0, 1500),
      back: back.slice(0, 3000),
      mastery: 'learning'
    });
    addFormType = '';
    showToast(prefix.startsWith('Formula') ? 'Saved to Maths Formula Vault!' : 'Logged in UPSC Error Log!');
    rerender();
  });

  el.querySelectorAll('[data-v-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [src, id] = btn.dataset.vToggle.split('::');
      if (src === 'card') {
        const card = (store.state.studyItems || []).find((i) => i.id === id);
        if (!card) return;
        const next = card.mastery === 'known' ? 'learning' : 'known';
        store.upsert('studyItems', { ...card, mastery: next });
        showToast(next === 'known' ? 'Marked Cleared ✓' : 'Reopened for revision');
      } else {
        const sess = allSessions.find((s) => s.id === id);
        if (!sess) return;
        const raw = (sess.mistakes || '').trim();
        const nextMistakes = raw.startsWith(CLEARED_PREFIX)
          ? raw.slice(CLEARED_PREFIX.length)
          : `${CLEARED_PREFIX}${raw}`;
        saveUpscSessionUpdate(store, sess, { mistakes: nextMistakes });
        showToast(nextMistakes.startsWith(CLEARED_PREFIX) ? 'Mistake marked Cleared ✓' : 'Mistake reopened');
      }
      rerender();
    });
  });

  el.querySelectorAll('[data-v-del]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.remove('studyItems', btn.dataset.vDel);
      showToast('Removed from Vault');
      rerender();
    });
  });
}
