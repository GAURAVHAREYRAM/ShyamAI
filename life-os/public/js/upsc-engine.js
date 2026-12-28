/**
 * UPSC Planner Core Engine (Asia/Kolkata)
 * Handles:
 *  - Idempotent PDF plan import & original-entry preservation
 *  - Merged daily 3-window schedule (GS AM 05:00-07:00, Maths 07:30-10:20, GS PM 13:20-15:30)
 *  - Session tracking, 50% attention threshold (never auto-completes), end-of-window confirmations
 *  - Safe, non-destructive carryover & backlog placement (never overwrites tomorrow, never double-counts, preserves Maths Part A/B split)
 *  - Topic & 4-stage mastery tracker + Official UPSC CSE Syllabus coverage gap tracker
 *  - Pace-based completion forecasts (separate GS & Maths pace, minimum data guard, calm warnings)
 */

import {
  UPSC_IMPORT_SUMMARY,
  UPSC_TOPIC_CATALOG,
  getCanonicalUpscPlan,
  getCanonicalById
} from './data/upsc-plan-2027.js';
import { uid, addDays, getDayOfWeek } from './utils.js';

export const UPSC_TIMEZONE = 'Asia/Kolkata';
export const UPSC_PLAN_START = '2027-01-20';
export const UPSC_MATHS_FIRST_PASS_MILESTONE = '2028-05-25';
export const UPSC_PLAN_END = '2028-10-29';

// Direct 1-to-1 mapping between Gaurav OS Study Blocks and the 3 daily UPSC PDF windows
export const BLOCK_TO_UPSC_SLOT = {
  std_topic1: 'gs_am',  // 05:00–07:00 AM  (was Topic Ist)
  std_class1: 'maths',  // 07:30–10:20 AM  (was Class Ist)
  std_class3: 'gs_pm'   // 13:20–15:30 PM  (was Class IIIrd)
};

export const UPSC_SLOT_TO_BLOCK = {
  gs_am: 'std_topic1',
  maths: 'std_class1',
  gs_pm: 'std_class3'
};

export const UPSC_STATUS_META = {
  not_started: { label: 'Not started', tag: 'gray' },
  in_progress: { label: 'In progress', tag: 'blue' },
  partial:     { label: 'Partial', tag: 'yellow' },
  completed:   { label: 'Completed', tag: 'green' },
  missed:      { label: 'Missed', tag: 'red' },
  rescheduled: { label: 'Rescheduled', tag: 'purple' }
};

export const DEFAULT_TOPIC_REQUIREMENTS = {
  firstPass: true,
  minPyqs: 20,
  minRevisions: 2,
  notesCheck: true
};

/**
 * Official UPSC CSE Syllabus Areas (Prelims + Mains + Maths Optional Paper I & II)
 * Explicitly distinguishes areas covered by the imported PDF plan vs areas with NO matching PDF entries.
 */
export const OFFICIAL_UPSC_SYLLABUS = [
  // Prelims & General
  { id: 'usyl_prelims_ca', paper: 'Prelims & Mains', area: 'Current Events of National & International Importance', pdfSubjects: [], inPdfPlan: false },
  { id: 'usyl_csat', paper: 'Prelims Paper II (CSAT)', area: 'Comprehension, Logical Reasoning, Quantitative Aptitude & Decision Making', pdfSubjects: [], inPdfPlan: false },
  { id: 'usyl_essay', paper: 'Mains Essay Paper', area: 'Philosophical, Socio-Economic & Governance Essay Writing Practice', pdfSubjects: [], inPdfPlan: false },

  // GS Paper I
  { id: 'usyl_gs1_art', paper: 'GS Paper I', area: 'Indian Heritage & Culture (Art, Architecture, Literature — Dedicated Coverage)', pdfSubjects: [], inPdfPlan: false },
  { id: 'usyl_gs1_ancient', paper: 'GS Paper I', area: 'Ancient Indian History', pdfSubjects: ['GS::Ancient India'], inPdfPlan: true },
  { id: 'usyl_gs1_medieval', paper: 'GS Paper I', area: 'Medieval Indian History', pdfSubjects: ['GS::Medieval India'], inPdfPlan: true },
  { id: 'usyl_gs1_modern', paper: 'GS Paper I', area: 'Modern Indian History & Freedom Struggle', pdfSubjects: ['GS::Modern Indian History'], inPdfPlan: true },
  { id: 'usyl_gs1_postind', paper: 'GS Paper I', area: 'Post-Independence Consolidation & Reorganization', pdfSubjects: [], inPdfPlan: false },
  { id: 'usyl_gs1_world', paper: 'GS Paper I', area: 'History of the World (18th Century Onwards)', pdfSubjects: [], inPdfPlan: false },
  { id: 'usyl_gs1_society', paper: 'GS Paper I', area: 'Indian Society, Diversity, Women, Urbanization & Globalization', pdfSubjects: ['GS::Indian Society & Social Justice'], inPdfPlan: true },
  { id: 'usyl_gs1_geo', paper: 'GS Paper I', area: 'Physical, Indian & World Geography + Resources', pdfSubjects: ['GS::Geography'], inPdfPlan: true },

  // GS Paper II
  { id: 'usyl_gs2_polity', paper: 'GS Paper II', area: 'Indian Constitution, Polity, Parliament, Judiciary & Federalism', pdfSubjects: ['GS::Indian Polity'], inPdfPlan: true },
  { id: 'usyl_gs2_gov', paper: 'GS Paper II', area: 'Governance, Transparency, E-Governance & Civil Services', pdfSubjects: ['GS::Governance'], inPdfPlan: true },
  { id: 'usyl_gs2_sj', paper: 'GS Paper II', area: 'Social Justice, Welfare Schemes, Health & Education', pdfSubjects: ['GS::Indian Society & Social Justice'], inPdfPlan: true },
  { id: 'usyl_gs2_ir', paper: 'GS Paper II', area: 'International Relations, Bilateral/Regional Groupings & Indian Diaspora', pdfSubjects: [], inPdfPlan: false },

  // GS Paper III
  { id: 'usyl_gs3_econ', paper: 'GS Paper III', area: 'Indian Economy, Budgeting, Agriculture, Infrastructure & Growth', pdfSubjects: ['GS::Indian Economy'], inPdfPlan: true },
  { id: 'usyl_gs3_st', paper: 'GS Paper III', area: 'Science & Technology, Space, IT, Biotech & Indigenization', pdfSubjects: ['GS::Science & Technology'], inPdfPlan: true },
  { id: 'usyl_gs3_env', paper: 'GS Paper III', area: 'Environment, Biodiversity, Climate Change & EIA', pdfSubjects: ['GS::Environment & Ecology'], inPdfPlan: true },
  { id: 'usyl_gs3_dm', paper: 'GS Paper III', area: 'Disaster & Disaster Management', pdfSubjects: ['GS::Disaster Management'], inPdfPlan: true },
  { id: 'usyl_gs3_sec', paper: 'GS Paper III', area: 'Internal Security, Cyber Security, Border Management & Extremism', pdfSubjects: ['GS::Internal Security'], inPdfPlan: true },

  // GS Paper IV
  { id: 'usyl_gs4_ethics', paper: 'GS Paper IV', area: 'Ethics, Integrity, Aptitude, Emotional Intelligence & Case Studies', pdfSubjects: ['GS::Ethics'], inPdfPlan: true },

  // Maths Optional Paper I & II
  { id: 'usyl_m1_la_ag', paper: 'Maths Optional Paper I', area: 'Linear Algebra & Analytic Geometry', pdfSubjects: ['Maths::Linear Algebra foundations', 'Maths::Analytic Geometry'], inPdfPlan: true },
  { id: 'usyl_m1_calc', paper: 'Maths Optional Paper I', area: 'Calculus (Differential & Integral) + Vector Analysis', pdfSubjects: ['Maths::CH04 Differential Calculus', 'Maths::CH05 Integral Calculus', 'Maths::Vector Calculus bridge', 'Maths::CH06 Vector Calculus'], inPdfPlan: true },
  { id: 'usyl_m1_ode_sd', paper: 'Maths Optional Paper I', area: 'Ordinary Differential Equations, Statics & Dynamics', pdfSubjects: ['Maths::Ordinary Differential Equations', 'Maths::Statics', 'Maths::Dynamics and Motion'], inPdfPlan: true },
  { id: 'usyl_m2_alg_ana', paper: 'Maths Optional Paper II', area: 'Number Theory, Modern Algebra, Real Analysis & Complex Analysis', pdfSubjects: ['Maths::Number Theory and Modern Algebra', 'Maths::Real Analysis', 'Maths::Complex Analysis'], inPdfPlan: true },
  { id: 'usyl_m2_lp_pde', paper: 'Maths Optional Paper II', area: 'Linear Programming, Partial Differential Equations, Numerical Analysis & Fluid Dynamics', pdfSubjects: ['Maths::Linear Programming', 'Maths::Partial Differential Equations', 'Maths::Numerical Analysis', 'Maths::Fluid Dynamics'], inPdfPlan: true }
];

/* ==========================================================================
   1. ASIA/KOLKATA DATE & TIME UTILITIES
   ========================================================================== */

export function getIstNow(nowDate = new Date()) {
  const dtf = new Intl.DateTimeFormat('en-CA', {
    timeZone: UPSC_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  const parts = {};
  for (const p of dtf.formatToParts(nowDate)) {
    parts[p.type] = p.value;
  }
  const isoDate = `${parts.year}-${parts.month}-${parts.day}`;
  const hour = Number(parts.hour === '24' ? 0 : parts.hour);
  const minute = Number(parts.minute);
  const minutesOfDay = hour * 60 + minute;
  const hhmm = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  const readableDate = new Intl.DateTimeFormat('en-IN', {
    timeZone: UPSC_TIMEZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(nowDate);
  const time12 = new Intl.DateTimeFormat('en-IN', {
    timeZone: UPSC_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  }).format(nowDate);
  return {
    isoDate,
    hour,
    minute,
    minutesOfDay,
    hhmm,
    time12,
    weekday: getDayOfWeek(isoDate),
    readableDate
  };
}

export function daysBetween(isoA, isoB) {
  if (!isoA || !isoB) return 0;
  const [y1, m1, d1] = isoA.split('-').map(Number);
  const [y2, m2, d2] = isoB.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

export function formatShortDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function hhmmToMin(hhmm = '05:00') {
  const [h, m] = String(hhmm).split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

export function slugifyTopicKey(key) {
  return 'utopic_' + String(key || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 80);
}

/* ==========================================================================
   2. IDEMPOTENT PDF IMPORT
   ========================================================================== */

export function getUpscRecords(store) {
  return Array.isArray(store.state.upscRecords) ? store.state.upscRecords : [];
}

export function getUpscMeta(store) {
  return getUpscRecords(store).find((r) => r.kind === 'meta' && r.id === 'upsc_plan_meta') || null;
}

export const UPSC_PLAN_VERSION = '2027-combined-v2';

export function importUpscPlanIdempotent(store) {
  const existing = getUpscMeta(store);
  const now = Date.now();
  const metaDoc = {
    id: 'upsc_plan_meta',
    kind: 'meta',
    sourceFile: UPSC_IMPORT_SUMMARY.sourceFile,
    timezone: UPSC_TIMEZONE,
    planVersion: UPSC_PLAN_VERSION,
    imported: true,
    importedAt: existing?.importedAt || now,
    lastImportedAt: now,
    importCount: (Number(existing?.importCount) || 0) + 1
  };
  store.upsert('upscRecords', metaDoc);
  return { meta: metaDoc, summary: UPSC_IMPORT_SUMMARY, alreadyExisted: Boolean(existing) };
}

export function ensureUpscPlanImported(store) {
  const existing = getUpscMeta(store);
  if (existing && existing.imported && existing.planVersion === UPSC_PLAN_VERSION) return existing;
  return importUpscPlanIdempotent(store).meta;
}

/* ==========================================================================
   3. MERGED SCHEDULE RESOLVER (PRESERVING ORIGINAL PDF PLAN)
   ========================================================================== */

function getSessionRecordMap(store) {
  const map = new Map();
  for (const r of getUpscRecords(store)) {
    if (r.kind === 'session') map.set(r.id, r);
  }
  return map;
}

export function buildMergedSession(canonical, overrideRec) {
  if (!overrideRec) {
    return {
      ...canonical,
      baseId: canonical.id,
      actualMinutes: 0,
      status: 'not_started',
      flaggedAttention: false,
      carryoverMinutes: 0,
      carriedToId: '',
      carriedFromDate: '',
      confirmedAt: 0,
      completedAt: '',
      notes: '',
      questionsSolved: 0,
      questionsCorrect: 0,
      mistakes: '',
      wasEdited: false,
      originalPlan: canonical
    };
  }
  const merged = {
    ...canonical,
    ...overrideRec,
    baseId: overrideRec.baseId || canonical?.id || overrideRec.id,
    originalDate: overrideRec.originalDate || canonical?.date || overrideRec.date,
    actualMinutes: Number(overrideRec.actualMinutes) || 0,
    plannedMinutes: Number(overrideRec.plannedMinutes || canonical?.plannedMinutes || 120),
    status: overrideRec.status || 'not_started',
    flaggedAttention: Boolean(overrideRec.flaggedAttention),
    isCarryover: Boolean(overrideRec.isCarryover),
    carryoverMinutes: Number(overrideRec.carryoverMinutes) || 0,
    carriedToId: overrideRec.carriedToId || '',
    carriedFromDate: overrideRec.carriedFromDate || '',
    confirmedAt: Number(overrideRec.confirmedAt) || 0,
    completedAt: overrideRec.completedAt || '',
    notes: overrideRec.notes || '',
    questionsSolved: Number(overrideRec.questionsSolved) || 0,
    questionsCorrect: Number(overrideRec.questionsCorrect) || 0,
    mistakes: overrideRec.mistakes || '',
    originalPlan: canonical || null,
    wasEdited: Boolean(
      canonical &&
      (overrideRec.date !== canonical.date ||
        overrideRec.topic !== canonical.topic ||
        Number(overrideRec.plannedMinutes) !== Number(canonical.plannedMinutes))
    )
  };
  return merged;
}

export function getAllMergedSessions(store) {
  const recMap = getSessionRecordMap(store);
  const canonList = getCanonicalUpscPlan();
  const seen = new Set();
  const out = [];

  for (const c of canonList) {
    const ov = recMap.get(c.id);
    seen.add(c.id);
    out.push(buildMergedSession(c, ov));
  }
  // Append carryovers and custom UPSC sessions
  for (const [id, rec] of recMap.entries()) {
    if (seen.has(id)) continue;
    const base = rec.baseId ? getCanonicalById().get(rec.baseId) || null : null;
    out.push(buildMergedSession(base ? { ...base, id: rec.id } : null, rec));
  }
  return out;
}

export function getSessionsForDate(store, isoDate) {
  const all = getAllMergedSessions(store);
  const onDate = all.filter((s) => s.date === isoDate);
  const slotOrder = { gs_am: 0, maths: 1, gs_pm: 2 };
  onDate.sort((a, b) => {
    const so = (slotOrder[a.slot] ?? 9) - (slotOrder[b.slot] ?? 9);
    if (so !== 0) return so;
    if (a.isCarryover !== b.isCarryover) return a.isCarryover ? 1 : -1;
    return (a.order ?? 99999) - (b.order ?? 99999);
  });

  return {
    date: isoDate,
    gs_am: onDate.filter((s) => s.slot === 'gs_am'),
    maths: onDate.filter((s) => s.slot === 'maths'),
    gs_pm: onDate.filter((s) => s.slot === 'gs_pm'),
    all: onDate
  };
}

export function getBacklogCarryovers(store) {
  return getAllMergedSessions(store)
    .filter((s) => s.isCarryover && s.status !== 'completed')
    .sort((a, b) => String(a.date || '9999-99-99').localeCompare(String(b.date || '9999-99-99')));
}

/* ==========================================================================
   4. SESSION PERSISTENCE, 50% THRESHOLD & SAFE CARRYOVER ENGINE
   ========================================================================== */

function sanitizeSessionForStore(item) {
  return {
    id: item.id,
    kind: 'session',
    baseId: String(item.baseId || item.id).slice(0, 100),
    date: String(item.date || '').slice(0, 20),
    originalDate: String(item.originalDate || item.date || '').slice(0, 20),
    slot: ['gs_am', 'maths', 'gs_pm'].includes(item.slot) ? item.slot : 'gs_am',
    stream: item.stream === 'Maths' ? 'Maths' : 'GS',
    startTime: String(item.startTime || '05:00').slice(0, 10),
    endTime: String(item.endTime || '07:00').slice(0, 10),
    subject: String(item.subject || '').slice(0, 120),
    topic: String(item.topic || '').slice(0, 300),
    lectureRef: String(item.lectureRef || '').slice(0, 120),
    partTag: String(item.partTag || '').slice(0, 40),
    activityType: String(item.activityType || 'lecture').slice(0, 40),
    plannedMinutes: Math.max(5, Math.min(1440, Math.round(Number(item.plannedMinutes) || 120))),
    plannedWork: String(item.plannedWork || '').slice(0, 2000),
    actualMinutes: Math.max(0, Math.min(1440, Math.round(Number(item.actualMinutes) || 0))),
    status: UPSC_STATUS_META[item.status] ? item.status : 'not_started',
    flaggedAttention: Boolean(item.flaggedAttention),
    isCarryover: Boolean(item.isCarryover),
    carryoverMinutes: Math.max(0, Math.min(1440, Math.round(Number(item.carryoverMinutes) || 0))),
    carriedToId: String(item.carriedToId || '').slice(0, 100),
    carriedFromDate: String(item.carriedFromDate || '').slice(0, 20),
    confirmedAt: Math.max(0, Math.round(Number(item.confirmedAt) || 0)),
    completedAt: String(item.completedAt || '').slice(0, 20),
    notes: String(item.notes || '').slice(0, 3000),
    questionsSolved: Math.max(0, Math.min(5000, Math.round(Number(item.questionsSolved) || 0))),
    questionsCorrect: Math.max(0, Math.min(5000, Math.round(Number(item.questionsCorrect) || 0))),
    mistakes: String(item.mistakes || '').slice(0, 3000)
  };
}

export function saveUpscSessionUpdate(store, item, patch = {}) {
  const merged = { ...item, ...patch };
  // Enforce 50% rule: NEVER auto-complete just because actualMinutes >= 50%.
  // Flag attention if partial/in-progress with < 50% of planned minutes.
  const threshold = Math.ceil((Number(merged.plannedMinutes) || 120) * 0.5);
  if (merged.status === 'completed') {
    merged.flaggedAttention = false;
    if (!merged.completedAt) merged.completedAt = getIstNow().isoDate;
    if (!merged.confirmedAt) merged.confirmedAt = Date.now();
  } else if (merged.status === 'partial') {
    merged.flaggedAttention = (Number(merged.actualMinutes) || 0) < threshold;
  } else if (merged.status === 'missed') {
    merged.flaggedAttention = true;
  }
  const clean = sanitizeSessionForStore(merged);
  store.upsert('upscRecords', clean);

  // Two-way sync with the matching Study OS Block (Topic Ist / Class Ist / Class IIIrd) & Report minutes
  // so you NEVER have to tick twice!
  const linkedBlockId = UPSC_SLOT_TO_BLOCK[clean.slot];
  if (linkedBlockId && clean.date && !clean.isCarryover) {
    const block = (store.state.studyBlocks || []).find((b) => b.id === linkedBlockId);
    if (block) {
      const completions = { ...(block.completions || {}) };
      const shouldBeTicked = clean.status === 'completed';
      const currentlyTicked = Boolean(completions[clean.date]);
      if (shouldBeTicked && !currentlyTicked) {
        completions[clean.date] = true;
        store.upsert('studyBlocks', { ...block, completions });
      } else if (!shouldBeTicked && currentlyTicked && (clean.status === 'not_started' || clean.status === 'missed')) {
        delete completions[clean.date];
        store.upsert('studyBlocks', { ...block, completions });
      }
    }
    // Sync logged minutes to Report's studyItems log (idempotent per day+block)
    const reportDocId = `blklog_${clean.date}_${linkedBlockId}`;
    if (clean.actualMinutes > 0) {
      store.upsert('studyItems', {
        id: reportDocId,
        kind: 'session',
        date: clean.date,
        blockId: linkedBlockId,
        title: `${clean.subject}: ${clean.lectureRef || clean.topic}`.slice(0, 200),
        minutes: Math.min(1440, clean.actualMinutes),
        mode: 'UPSC Block'
      });
    } else {
      const exists = (store.state.studyItems || []).some((x) => x.id === reportDocId);
      if (exists) store.remove('studyItems', reportDocId);
    }
  }

  // If completed, check if topic first pass is now complete (never auto-marks examReady!)
  if (clean.status === 'completed') {
    maybeRecordTopicFirstPass(store, `${clean.stream}::${clean.subject}`, clean);
  }
  return clean;
}

export function logFocusTimeToUpscSession(store, sessionId, addedMinutes, { markCompleted = false, markPartial = false } = {}) {
  const all = getAllMergedSessions(store);
  const item = all.find((s) => s.id === sessionId);
  if (!item) return null;

  const minsToAdd = Math.max(0, Math.round(Number(addedMinutes) || 0));
  const nextActual = Math.min(1440, (Number(item.actualMinutes) || 0) + minsToAdd);
  const threshold = Math.ceil((Number(item.plannedMinutes) || 120) * 0.5);

  let nextStatus = item.status;
  if (markCompleted) {
    nextStatus = 'completed';
  } else if (markPartial) {
    nextStatus = 'partial';
  } else if (nextStatus === 'not_started' && nextActual > 0) {
    nextStatus = 'in_progress';
  }

  return saveUpscSessionUpdate(store, item, {
    actualMinutes: nextActual,
    status: nextStatus,
    flaggedAttention: !markCompleted && nextActual < threshold && (markPartial || nextStatus === 'partial')
  });
}

/**
 * Find next available catch-up / buffer date for safe non-destructive carryover.
 */
export function findNextCatchUpDate(store, stream, afterDate) {
  const canon = getCanonicalUpscPlan();
  for (const c of canon) {
    if (c.date <= afterDate) continue;
    if (stream === 'GS' && (c.hasCatchUp || c.isBuffer)) {
      return { date: c.date, slot: c.slot, reason: c.isBuffer ? 'GS Recap Buffer Day' : 'Saturday GS Catch-up (3:10–3:30 PM)' };
    }
    if (stream === 'Maths' && c.activityType === 'consolidation') {
      return { date: c.date, slot: 'maths', reason: 'Maths Consolidation Window' };
    }
  }
  return { date: addDays(afterDate, 1), slot: stream === 'Maths' ? 'maths' : 'gs_pm', reason: 'Next day' };
}

/**
 * Carry unfinished work forward safely:
 * - If Missed (0 min studied): carry full plannedMinutes
 * - If Partial (>0 min studied): preserve progress, carry ONLY remaining (planned - actual)
 * - Never auto-roll Maths Part A just because Part B exists (only roll if Part A itself is incomplete!)
 * - Never delete/overwrite tomorrow's scheduled work, never create duplicate carryovers
 * - If tomorrow already has a full scheduled item and no targetDate chosen, place in Backlog Queue (date = '') with suggested catch-up date!
 */
export function carryForwardSession(store, item, { mode = 'partial', actualMinutes = null, targetDate = 'auto' } = {}) {
  if (item.status === 'completed') {
    return { carried: false, reason: 'Already completed — no carryover needed.' };
  }
  if (item.carriedToId) {
    return { carried: false, reason: 'Unfinished work from this item was already carried forward.' };
  }

  const loggedMin = actualMinutes !== null ? Math.max(0, Math.round(Number(actualMinutes) || 0)) : Number(item.actualMinutes) || 0;
  const planned = Number(item.plannedMinutes) || 120;
  const threshold = Math.ceil(planned * 0.5);
  const isMissed = mode === 'missed' || loggedMin === 0;
  const remainingMin = isMissed ? planned : Math.max(15, planned - loggedMin);

  // Determine placement safely without overwriting tomorrow
  const tomorrow = addDays(item.date || getIstNow().isoDate, 1);
  const tomorrowSlots = getSessionsForDate(store, tomorrow);
  const streamTomorrow = item.stream === 'Maths' ? tomorrowSlots.maths : (item.slot === 'gs_am' ? tomorrowSlots.gs_am : tomorrowSlots.gs_pm);
  const tomorrowIsSunday = getDayOfWeek(tomorrow) === 0;

  let chosenDate = '';
  let placementNote = '';
  let targetSlot = item.slot;

  if (targetDate && targetDate !== 'auto' && targetDate !== 'backlog') {
    chosenDate = targetDate;
    placementNote = `Carried forward to ${formatShortDate(targetDate)} (${item.slotLabel || item.stream} block).`;
  } else if (targetDate === 'backlog') {
    chosenDate = '';
    placementNote = 'Placed in Carryover Backlog so you can pick a date or catch-up slot.';
  } else {
    // Auto safe placement:
    // Place carryover on tomorrow's nearest same-subject slot (or Monday if tomorrow is Sunday for Maths,
    // so Sunday Maths revision is never replaced unless you explicitly choose Sunday!).
    // Tomorrow's scheduled lecture is NEVER deleted or overwritten — both show cleanly side-by-side inside that block!
    const tomorrowHasGsCatchup = item.stream === 'GS' && tomorrowSlots.all.some((x) => x.hasCatchUp || x.isBuffer);
    if (tomorrowHasGsCatchup) {
      chosenDate = tomorrow;
      targetSlot = 'gs_pm';
      placementNote = `Carried into tomorrow's planned GS catch-up slot (${formatShortDate(tomorrow)}) without overwriting scheduled work.`;
    } else if (item.stream === 'Maths' && tomorrowIsSunday) {
      // Keep Sunday Maths revision intact — place on Monday's Maths block!
      const monday = addDays(tomorrow, 1);
      chosenDate = monday;
      targetSlot = 'maths';
      placementNote = `Preserved Sunday Maths revision; carried forward to ${formatShortDate(monday)} Maths block (tomorrow's plan untouched).`;
    } else {
      chosenDate = tomorrow;
      targetSlot = item.slot;
      placementNote = `Carried forward to ${formatShortDate(tomorrow)} (${item.slotLabel || item.stream} block) alongside tomorrow's scheduled topic — nothing overwritten.`;
    }
  }

  const carryoverId = uid('co');
  const carryoverDoc = sanitizeSessionForStore({
    id: carryoverId,
    baseId: item.baseId || item.id,
    date: chosenDate,
    originalDate: item.originalDate || item.date,
    slot: targetSlot,
    stream: item.stream,
    startTime: item.startTime,
    endTime: item.endTime,
    subject: item.subject,
    topic: `${item.topic} (Unfinished ${remainingMin}m)`,
    lectureRef: item.lectureRef,
    partTag: item.partTag,
    activityType: item.activityType,
    plannedMinutes: remainingMin,
    plannedWork: `Carryover from ${formatShortDate(item.date)} (${isMissed ? 'full slot missed' : `${loggedMin}m already completed; finish remaining ${remainingMin}m`}). Original task: ${item.plannedWork}`,
    actualMinutes: 0,
    status: 'not_started',
    flaggedAttention: !isMissed && loggedMin < threshold,
    isCarryover: true,
    carryoverMinutes: remainingMin,
    carriedToId: '',
    carriedFromDate: item.date,
    confirmedAt: 0,
    completedAt: '',
    notes: item.notes || '',
    questionsSolved: 0,
    questionsCorrect: 0,
    mistakes: ''
  });

  store.upsert('upscRecords', carryoverDoc);

  // Update parent item cleanly (preserving logged progress and linking carriedToId)
  saveUpscSessionUpdate(store, item, {
    actualMinutes: loggedMin,
    status: isMissed ? 'missed' : 'partial',
    flaggedAttention: isMissed || loggedMin < threshold,
    carriedToId: carryoverId,
    confirmedAt: Date.now()
  });

  return {
    carried: true,
    carryoverDoc,
    remainingMin,
    placementNote,
    needsManualDate: !chosenDate
  };
}

/**
 * Shift later UNSTARTED scheduled sessions of the same subject forward by 1 study day
 * while preserving all completed/partial historical records and keeping originalDate visible!
 */
export function shiftFutureSubjectForward(store, stream, subject, fromDate) {
  const all = getAllMergedSessions(store)
    .filter(
      (s) =>
        !s.isCarryover &&
        s.stream === stream &&
        s.subject === subject &&
        s.date >= fromDate &&
        s.status === 'not_started'
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  let shifted = 0;
  // Cap single shift action to 14 upcoming study sessions so Firestore writes stay lightweight & snappy
  const batch = all.slice(0, 14);
  for (const s of batch) {
    let nextDate = addDays(s.date, 1);
    // For GS weekday lectures, skip Sat/Sun; for Maths lectures, skip Sun
    while (
      (stream === 'GS' && (getDayOfWeek(nextDate) === 0 || getDayOfWeek(nextDate) === 6)) ||
      (stream === 'Maths' && getDayOfWeek(nextDate) === 0)
    ) {
      nextDate = addDays(nextDate, 1);
    }
    saveUpscSessionUpdate(store, s, {
      date: nextDate,
      status: 'rescheduled'
    });
    shifted += 1;
  }
  return shifted;
}

/**
 * Pending End-of-Window Confirmations (Asia/Kolkata)
 * Never counts future items as missed! Only items whose scheduled window has already passed.
 */
export function getPendingWindowConfirmations(store, nowIst = getIstNow()) {
  if (nowIst.isoDate < UPSC_PLAN_START) return [];
  const all = getAllMergedSessions(store);
  const pending = [];
  for (const s of all) {
    if (!s.date) continue;
    if (s.date > nowIst.isoDate) continue;
    if (s.confirmedAt > 0) continue;
    if (!['not_started', 'in_progress'].includes(s.status)) continue;

    if (s.date < nowIst.isoDate) {
      pending.push(s);
    } else if (s.date === nowIst.isoDate) {
      const endMin = hhmmToMin(s.endTime);
      if (nowIst.minutesOfDay >= endMin) {
        pending.push(s);
      }
    }
  }
  pending.sort((a, b) => b.date.localeCompare(a.date) || hhmmToMin(b.endTime) - hhmmToMin(a.endTime));
  return pending;
}

/* ==========================================================================
   5. TOPIC PROGRESS, 4-STAGE MASTERY & OFFICIAL SYLLABUS TRACKER
   ========================================================================== */

export function getTopicRecord(store, topicKey) {
  const id = slugifyTopicKey(topicKey);
  return getUpscRecords(store).find((r) => r.kind === 'topic' && r.id === id) || null;
}

export function upsertTopicRecord(store, topicKey, stream, name, patch = {}, historyEvent = null) {
  const id = slugifyTopicKey(topicKey);
  const existing = getTopicRecord(store, topicKey) || {
    id,
    kind: 'topic',
    topicKey,
    stream,
    name,
    firstPassDone: false,
    firstPassDate: '',
    practiceDone: false,
    pyqsAttempted: 0,
    pyqsCorrect: 0,
    revisionDone: false,
    revisions: [],
    nextRevisionDate: '',
    examReady: false,
    confidence: 'medium',
    requirements: { ...DEFAULT_TOPIC_REQUIREMENTS },
    history: [],
    notes: ''
  };

  const nextHistory = Array.isArray(existing.history) ? [...existing.history] : [];
  if (historyEvent) {
    nextHistory.unshift({
      date: historyEvent.date || getIstNow().isoDate,
      event: String(historyEvent.event || 'Update').slice(0, 80),
      detail: String(historyEvent.detail || '').slice(0, 200)
    });
  }

  const doc = {
    ...existing,
    ...patch,
    id,
    kind: 'topic',
    topicKey,
    stream,
    name,
    requirements: { ...DEFAULT_TOPIC_REQUIREMENTS, ...(existing.requirements || {}), ...(patch.requirements || {}) },
    revisions: (patch.revisions || existing.revisions || []).slice(0, 200),
    history: nextHistory.slice(0, 300)
  };
  store.upsert('upscRecords', doc);
  return doc;
}

function maybeRecordTopicFirstPass(store, topicKey, completedSession) {
  const catalog = UPSC_TOPIC_CATALOG.find((t) => t.key === topicKey);
  if (!catalog) return;
  const all = getAllMergedSessions(store).filter(
    (s) => !s.isCarryover && `${s.stream}::${s.subject}` === topicKey && ['lecture', 'self_study'].includes(s.activityType)
  );
  if (!all.length) return;
  const allDone = all.every((s) => s.status === 'completed');
  const existing = getTopicRecord(store, topicKey);
  if (allDone && !existing?.firstPassDone) {
    upsertTopicRecord(
      store,
      topicKey,
      catalog.stream,
      catalog.name,
      {
        firstPassDone: true,
        firstPassDate: completedSession.completedAt || getIstNow().isoDate
        // NOTE: NEVER auto-set examReady here!
      },
      {
        date: completedSession.completedAt || getIstNow().isoDate,
        event: 'First pass completed',
        detail: `Completed final scheduled session (${completedSession.lectureRef || completedSession.topic}).`
      }
    );
  }
}

export function computeTopicsProgress(store, nowIst = getIstNow()) {
  const allSessions = getAllMergedSessions(store);
  const topicRecs = new Map(
    getUpscRecords(store)
      .filter((r) => r.kind === 'topic')
      .map((r) => [r.topicKey, r])
  );

  return UPSC_TOPIC_CATALOG.map((cat) => {
    const sessions = allSessions.filter((s) => `${s.stream}::${s.subject}` === cat.key);
    const origSessions = sessions.filter((s) => !s.isCarryover);
    const completed = origSessions.filter((s) => s.status === 'completed');
    const partial = origSessions.filter((s) => s.status === 'partial');
    const missed = origSessions.filter((s) => s.status === 'missed');
    const dueSessions = origSessions.filter((s) => s.date && s.date <= nowIst.isoDate);
    const remaining = origSessions.filter((s) => s.status !== 'completed');

    const studiedSessions = sessions.filter((s) => s.actualMinutes > 0 || s.status === 'completed' || s.status === 'partial');
    const studiedDates = studiedSessions.map((s) => s.completedAt || s.date).filter(Boolean).sort();
    const firstStudiedDate = studiedDates[0] || '';
    const lastStudiedDate = studiedDates[studiedDates.length - 1] || '';

    const plannedMinutes = origSessions.reduce((sum, s) => sum + (Number(s.plannedMinutes) || 0), 0);
    const actualMinutes = sessions.reduce((sum, s) => sum + (Number(s.actualMinutes) || 0), 0);
    const remainingMinutes = remaining.reduce(
      (sum, s) => sum + Math.max(0, (Number(s.plannedMinutes) || 0) - (Number(s.actualMinutes) || 0)),
      0
    );

    const sessionPyqsAttempted = sessions.reduce((sum, s) => sum + (Number(s.questionsSolved) || 0), 0);
    const sessionPyqsCorrect = sessions.reduce((sum, s) => sum + (Number(s.questionsCorrect) || 0), 0);

    const rec = topicRecs.get(cat.key) || null;
    const reqs = { ...DEFAULT_TOPIC_REQUIREMENTS, ...(rec?.requirements || {}) };
    const revisions = Array.isArray(rec?.revisions) ? rec.revisions : [];
    const pyqsAttempted = (Number(rec?.pyqsAttempted) || 0) + sessionPyqsAttempted;
    const pyqsCorrect = (Number(rec?.pyqsCorrect) || 0) + sessionPyqsCorrect;
    const firstPassDone = Boolean(rec?.firstPassDone || (origSessions.length > 0 && completed.length === origSessions.length));
    const firstPassDate = rec?.firstPassDate || (firstPassDone ? lastStudiedDate : '');
    const practiceDone = Boolean(rec?.practiceDone || (reqs.minPyqs > 0 && pyqsAttempted >= reqs.minPyqs));
    const revisionDone = Boolean(rec?.revisionDone || (reqs.minRevisions > 0 && revisions.length >= reqs.minRevisions));
    const examReady = Boolean(rec?.examReady);

    const requirementsMet = {
      firstPass: !reqs.firstPass || firstPassDone,
      pyqs: pyqsAttempted >= (Number(reqs.minPyqs) || 0),
      revisions: revisions.length >= (Number(reqs.minRevisions) || 0)
    };
    const canBeExamReady = requirementsMet.firstPass && requirementsMet.pyqs && requirementsMet.revisions;

    // Neutral status calculated strictly from due sessions (never counts future as missed!)
    const dueCompleted = dueSessions.filter((s) => s.status === 'completed').length;
    const dueMissedOrPartial = dueSessions.filter((s) => s.status === 'missed' || s.status === 'partial').length;
    let statusLabel = 'Not started';
    let statusTag = 'gray';
    if (examReady) {
      statusLabel = 'Exam-ready';
      statusTag = 'green';
    } else if (firstPassDone) {
      statusLabel = 'First pass done';
      statusTag = 'blue';
    } else if (dueSessions.length === 0) {
      statusLabel = studiedSessions.length > 0 ? 'On track' : 'Upcoming';
      statusTag = studiedSessions.length > 0 ? 'green' : 'gray';
    } else {
      const duePct = Math.round((dueCompleted / dueSessions.length) * 100);
      if (duePct >= 80 && dueMissedOrPartial <= 1) {
        statusLabel = 'On track';
        statusTag = 'green';
      } else if (duePct >= 55) {
        statusLabel = 'Needs attention';
        statusTag = 'yellow';
      } else {
        statusLabel = 'Behind plan';
        statusTag = 'orange';
      }
    }

    const planPct = origSessions.length ? Math.round((completed.length / origSessions.length) * 100) : 0;

    return {
      ...cat,
      plannedSessions: origSessions.length,
      completedSessions: completed.length,
      partialSessions: partial.length,
      missedSessions: missed.length,
      remainingSessions: remaining.length,
      dueSessionsCount: dueSessions.length,
      plannedMinutes,
      actualMinutes,
      remainingMinutes,
      firstStudiedDate,
      lastStudiedDate,
      firstPassDone,
      firstPassDate,
      practiceDone,
      pyqsAttempted,
      pyqsCorrect,
      revisionDone,
      revisions,
      nextRevisionDate: rec?.nextRevisionDate || '',
      examReady,
      canBeExamReady,
      requirements: reqs,
      requirementsMet,
      confidence: rec?.confidence || 'medium',
      history: Array.isArray(rec?.history) ? rec.history : [],
      notes: rec?.notes || '',
      statusLabel,
      statusTag,
      planPct
    };
  });
}

export function computeOfficialSyllabusState(store, topicsList = null) {
  const topics = topicsList || computeTopicsProgress(store);
  const topicByKey = new Map(topics.map((t) => [t.key, t]));
  const sylRecs = new Map(
    getUpscRecords(store)
      .filter((r) => r.kind === 'syllabus')
      .map((r) => [r.id, r])
  );

  const areas = OFFICIAL_UPSC_SYLLABUS.map((item) => {
    const rec = sylRecs.get(item.id) || null;
    const matchedTopics = item.pdfSubjects.map((k) => topicByKey.get(k)).filter(Boolean);
    const pdfPct = matchedTopics.length
      ? Math.round(matchedTopics.reduce((s, t) => s + t.planPct, 0) / matchedTopics.length)
      : 0;
    const status = rec?.status || (matchedTopics.some((t) => t.examReady) ? 'revised' : matchedTopics.some((t) => t.completedSessions > 0) ? 'in_progress' : 'not_started');
    const covered = Boolean(rec?.covered || status === 'covered' || status === 'revised');
    return {
      ...item,
      matchedTopics,
      pdfPct,
      status,
      covered,
      notes: rec?.notes || ''
    };
  });

  const coveredCount = areas.filter((a) => a.covered).length;
  const unmappedAreas = areas.filter((a) => !a.inPdfPlan);
  return {
    areas,
    totalAreas: areas.length,
    coveredCount,
    coveragePct: areas.length ? Math.round((coveredCount / areas.length) * 100) : 0,
    unmappedCount: unmappedAreas.length,
    unmappedAreas
  };
}

export function updateOfficialSyllabusArea(store, areaItem, patch) {
  const existing = getUpscRecords(store).find((r) => r.kind === 'syllabus' && r.id === areaItem.id) || {
    id: areaItem.id,
    kind: 'syllabus',
    paper: areaItem.paper,
    area: areaItem.area,
    covered: false,
    status: 'not_started',
    notes: ''
  };
  store.upsert('upscRecords', { ...existing, ...patch });
}

/* ==========================================================================
   6. PACE-BASED COMPLETION FORECASTS & CALM WARNINGS
   ========================================================================== */

function computeStreamPace(allSessions, stream, nowIst) {
  // Base pace strictly on completed scheduled items (lectures / practice / consolidation) over recent 28 days
  const windowStart = addDays(nowIst.isoDate, -27);
  const completedAll = allSessions.filter(
    (s) => !s.isCarryover && s.stream === stream && s.status === 'completed'
  );
  const recentCompleted = completedAll.filter((s) => {
    const d = s.completedAt || s.date;
    return d >= windowStart && d <= nowIst.isoDate;
  });

  // Require at least 6 completed items in this stream before issuing a confident forecast
  const hasEnoughData = completedAll.length >= 6;
  if (!hasEnoughData) {
    return {
      hasEnoughData: false,
      completedCount: completedAll.length,
      recentCount: recentCompleted.length,
      itemsPerWeek: 0,
      itemsPerCalendarDay: 0,
      confidence: 'Insufficient data',
      dataUsed: `${completedAll.length} completed ${stream} session${completedAll.length === 1 ? '' : 's'} (need at least 6 to project pace)`
    };
  }

  // Span of active tracking days (at least 7, capped at 28 for recent pace)
  const dates = (recentCompleted.length >= 4 ? recentCompleted : completedAll)
    .map((s) => s.completedAt || s.date)
    .filter(Boolean)
    .sort();
  const sampleCount = recentCompleted.length >= 4 ? recentCompleted.length : completedAll.length;
  const spanDays = Math.max(7, Math.min(28, daysBetween(dates[0], nowIst.isoDate) + 1));
  const itemsPerCalendarDay = sampleCount / spanDays;
  const itemsPerWeek = Number((itemsPerCalendarDay * 7).toFixed(1));
  const confidence = sampleCount >= 18 && spanDays >= 14 ? 'High' : sampleCount >= 10 ? 'Medium' : 'Low';

  return {
    hasEnoughData: true,
    completedCount: completedAll.length,
    recentCount: sampleCount,
    spanDays,
    itemsPerWeek,
    itemsPerCalendarDay,
    confidence,
    dataUsed: `${sampleCount} completed ${stream} sessions over ${spanDays} days (${itemsPerWeek}/wk)`
  };
}

function projectFinish(plannedFinishDate, remainingItems, pace, baselineDate) {
  if (remainingItems <= 0) {
    return {
      hasEnoughData: true,
      plannedFinish: plannedFinishDate,
      projectedFinish: baselineDate,
      diffDays: daysBetween(plannedFinishDate, baselineDate),
      remainingItems: 0,
      neededWeeklyPace: 0,
      confidence: 'Completed',
      status: 'On track',
      statusTag: 'green'
    };
  }
  const daysLeftToPlan = Math.max(1, daysBetween(baselineDate, plannedFinishDate));
  const neededWeeklyPace = Number(((remainingItems / daysLeftToPlan) * 7).toFixed(1));

  if (!pace.hasEnoughData || pace.itemsPerCalendarDay <= 0) {
    return {
      hasEnoughData: false,
      plannedFinish: plannedFinishDate,
      projectedFinish: '',
      diffDays: null,
      remainingItems,
      neededWeeklyPace,
      confidence: 'Insufficient data',
      dataUsed: pace.dataUsed,
      status: 'Needs data',
      statusTag: 'gray'
    };
  }

  const calDaysNeeded = Math.ceil(remainingItems / pace.itemsPerCalendarDay);
  const projectedFinish = addDays(baselineDate, calDaysNeeded);
  const diffDays = daysBetween(plannedFinishDate, projectedFinish); // positive = after plan

  let status = 'On track';
  let statusTag = 'green';
  if (diffDays > 14) {
    status = 'Behind plan';
    statusTag = 'orange';
  } else if (diffDays > 3) {
    status = 'Needs attention';
    statusTag = 'yellow';
  }

  return {
    hasEnoughData: true,
    plannedFinish: plannedFinishDate,
    projectedFinish,
    diffDays,
    remainingItems,
    neededWeeklyPace,
    currentWeeklyPace: pace.itemsPerWeek,
    confidence: pace.confidence,
    dataUsed: pace.dataUsed,
    status,
    statusTag
  };
}

export function computeForecasts(store, topicsList = null, nowIst = getIstNow()) {
  const allSessions = getAllMergedSessions(store);
  const topics = topicsList || computeTopicsProgress(store, nowIst);
  const baselineDate = nowIst.isoDate < UPSC_PLAN_START ? UPSC_PLAN_START : nowIst.isoDate;

  const gsPace = computeStreamPace(allSessions, 'GS', nowIst);
  const mathsPace = computeStreamPace(allSessions, 'Maths', nowIst);

  // Maths first video pass (all Maths lectures up to 2028-05-25)
  const mathsLectures = allSessions.filter((s) => !s.isCarryover && s.stream === 'Maths' && s.activityType === 'lecture');
  const mathsLecturesRem = mathsLectures.filter((s) => s.status !== 'completed').length;
  const mathsFirstPass = projectFinish(UPSC_MATHS_FIRST_PASS_MILESTONE, mathsLecturesRem, mathsPace, baselineDate);

  // Full GS plan (all GS slots up to 2028-10-29)
  const gsAll = allSessions.filter((s) => !s.isCarryover && s.stream === 'GS');
  const gsRem = gsAll.filter((s) => s.status !== 'completed').length;
  const gsFullPlan = projectFinish(UPSC_PLAN_END, gsRem, gsPace, baselineDate);

  // Full Maths plan (including consolidation up to 2028-10-29)
  const mathsAll = allSessions.filter((s) => !s.isCarryover && s.stream === 'Maths');
  const mathsRem = mathsAll.filter((s) => s.status !== 'completed').length;
  const mathsFullPlan = projectFinish(UPSC_PLAN_END, mathsRem, mathsPace, baselineDate);

  // Combined horizon finish = later of GS full plan & Maths full plan
  let combinedProjected = '';
  let combinedDiff = null;
  const combinedHasData = gsFullPlan.hasEnoughData && mathsFullPlan.hasEnoughData;
  if (combinedHasData) {
    combinedProjected = gsFullPlan.projectedFinish >= mathsFullPlan.projectedFinish
      ? gsFullPlan.projectedFinish
      : mathsFullPlan.projectedFinish;
    combinedDiff = daysBetween(UPSC_PLAN_END, combinedProjected);
  }

  // Per-topic forecasts
  const topicForecasts = topics.map((t) => {
    const pace = t.stream === 'Maths' ? mathsPace : gsPace;
    const startAnchor = t.plannedStart > baselineDate ? t.plannedStart : baselineDate;
    const proj = projectFinish(t.plannedEnd, t.remainingSessions, pace, startAnchor);
    let warning = '';
    if (proj.hasEnoughData && proj.diffDays > 3) {
      warning = `At your recent pace, ${t.name} may finish about ${proj.diffDays} days after the plan date. You have ${proj.remainingSessions} scheduled item${proj.remainingSessions === 1 ? '' : 's'} remaining.`;
    }
    return {
      key: t.key,
      stream: t.stream,
      name: t.name,
      ...proj,
      warning
    };
  });

  // Delay drivers & realistic catch-up suggestion (calm, neutral, never overloading a day)
  const backlog = getBacklogCarryovers(store);
  const delayedTopics = topics
    .filter((t) => t.missedSessions > 0 || t.partialSessions > 0)
    .sort((a, b) => (b.missedSessions + b.partialSessions) - (a.missedSessions + a.partialSessions))
    .slice(0, 4);

  const warnings = [];
  if (mathsFirstPass.hasEnoughData && mathsFirstPass.diffDays > 3) {
    warnings.push(
      `At your recent pace, the Maths first video pass may finish about ${mathsFirstPass.diffDays} days after the 25 May 2028 milestone (${mathsFirstPass.remainingItems} lecture sessions remaining).`
    );
  }
  if (gsFullPlan.hasEnoughData && gsFullPlan.diffDays > 3) {
    warnings.push(
      `At your recent pace, General Studies may finish about ${gsFullPlan.diffDays} days after the 29 Oct 2028 horizon (${gsFullPlan.remainingItems} sessions remaining).`
    );
  }
  for (const tf of topicForecasts) {
    if (tf.warning && warnings.length < 5) warnings.push(tf.warning);
  }

  let catchUpPlan = '';
  if (backlog.length > 0 || delayedTopics.length > 0) {
    const totalBacklogMin = backlog.reduce((s, b) => s + (Number(b.plannedMinutes) || 0), 0);
    const satSlotsNeeded = Math.max(1, Math.ceil(totalBacklogMin / 20));
    catchUpPlan = backlog.length
      ? `You have ${backlog.length} carried-over item${backlog.length === 1 ? '' : 's'} (${totalBacklogMin} min total). Use upcoming Saturday GS catch-up windows (3:10–3:30 PM) or spread 20–30 min on lighter days (~${satSlotsNeeded} catch-up blocks) rather than overloading a single day.`
      : `Focus first on clearing partial/missed work in ${delayedTopics.map((d) => d.name).slice(0, 2).join(' and ')} using Saturday catch-up and buffer days.`;
  }

  return {
    gsPace,
    mathsPace,
    mathsFirstPass,
    gsFullPlan,
    mathsFullPlan,
    combined: {
      hasEnoughData: combinedHasData,
      plannedFinish: UPSC_PLAN_END,
      projectedFinish: combinedProjected,
      diffDays: combinedDiff,
      remainingItems: gsRem + mathsRem,
      status: !combinedHasData ? 'Needs data' : combinedDiff > 14 ? 'Behind plan' : combinedDiff > 3 ? 'Needs attention' : 'On track',
      statusTag: !combinedHasData ? 'gray' : combinedDiff > 14 ? 'orange' : combinedDiff > 3 ? 'yellow' : 'green'
    },
    topicForecasts,
    delayedTopics,
    warnings,
    catchUpPlan
  };
}

/* ==========================================================================
   7. DASHBOARD SUMMARY & "WHAT SHOULD I DO NEXT?"
   ========================================================================== */

export function computeUpscDashboardSummary(store, nowIst = getIstNow()) {
  const isBeforeStart = nowIst.isoDate < UPSC_PLAN_START;
  const activeDate = isBeforeStart ? UPSC_PLAN_START : (nowIst.isoDate > UPSC_PLAN_END ? UPSC_PLAN_END : nowIst.isoDate);
  const todayPlan = getSessionsForDate(store, activeDate);
  const allSessions = getAllMergedSessions(store);
  const pendingConfirmations = getPendingWindowConfirmations(store, nowIst);
  const backlog = getBacklogCarryovers(store);
  const topics = computeTopicsProgress(store, nowIst);
  const syllabus = computeOfficialSyllabusState(store, topics);
  const forecasts = computeForecasts(store, topics, nowIst);

  // Due stats ONLY (never count future items as missed!)
  const dueOrig = allSessions.filter((s) => !s.isCarryover && s.date && s.date <= nowIst.isoDate);
  const completedCount = allSessions.filter((s) => s.status === 'completed').length;
  const partialCount = allSessions.filter((s) => s.status === 'partial').length;
  const missedCount = dueOrig.filter((s) => s.status === 'missed').length;
  const carriedOverCount = backlog.length;

  // Overall PDF plan completion
  const totalOrig = allSessions.filter((s) => !s.isCarryover).length;
  const origCompleted = allSessions.filter((s) => !s.isCarryover && s.status === 'completed').length;
  const pdfPlanPct = totalOrig ? Math.round((origCompleted / totalOrig) * 100) : 0;

  // Revisions due today
  const revisionsDue = topics.filter((t) => t.nextRevisionDate && t.nextRevisionDate <= nowIst.isoDate);

  // Determine Next Upcoming Session for today (or Plan Start if before start)
  let nextSession = null;
  if (isBeforeStart) {
    nextSession = todayPlan.all.find((s) => s.status !== 'completed') || todayPlan.all[0] || null;
  } else {
    nextSession =
      todayPlan.all.find((s) => s.status !== 'completed' && hhmmToMin(s.endTime) >= nowIst.minutesOfDay) ||
      todayPlan.all.find((s) => s.status !== 'completed') ||
      null;
  }

  // Upcoming tests & milestones
  const upcomingTests = allSessions
    .filter((s) => !s.isCarryover && s.date >= activeDate && s.activityType === 'test')
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);

  // Neutral overall status
  let overallStatus = 'On track';
  let overallTag = 'green';
  if (isBeforeStart) {
    overallStatus = 'Plan ready';
    overallTag = 'blue';
  } else if (pendingConfirmations.length >= 3 || missedCount >= 4 || forecasts.combined.status === 'Behind plan') {
    overallStatus = 'Behind plan';
    overallTag = 'orange';
  } else if (pendingConfirmations.length > 0 || carriedOverCount > 0 || forecasts.combined.status === 'Needs attention') {
    overallStatus = 'Needs attention';
    overallTag = 'yellow';
  }

  // Clear "What should I do next?" recommendation
  let nextAction = {
    title: 'Plan starts on 20 January 2027',
    detail: `Preview Day 1 (Modern Indian History Class 01 & Maths CH03 L04 Part A) or review flagged PDF entries ahead of launch.`,
    buttonLabel: 'Open Day 1 Plan',
    actionType: 'open_day1',
    targetId: todayPlan.all[0]?.id || ''
  };

  if (pendingConfirmations.length > 0) {
    const first = pendingConfirmations[0];
    nextAction = {
      title: `Confirm finished window: ${first.subject} (${first.lectureRef || first.topic})`,
      detail: `Window ${first.startTime}–${first.endTime} on ${formatShortDate(first.date)} has ended. Confirm whether you completed it or carry remaining work forward safely.`,
      buttonLabel: 'Confirm Now',
      actionType: 'confirm',
      targetId: first.id
    };
  } else if (!isBeforeStart && nextSession) {
    nextAction = {
      title: `Start ${nextSession.slotLabel}: ${nextSession.subject} — ${nextSession.lectureRef || nextSession.topic}`,
      detail: `${nextSession.startTime}–${nextSession.endTime} (${nextSession.plannedMinutes} min planned). ${nextSession.plannedWork.slice(0, 120)}`,
      buttonLabel: '▶ Start Focus Timer',
      actionType: 'start_focus',
      targetId: nextSession.id
    };
  } else if (backlog.length > 0) {
    const b = backlog[0];
    nextAction = {
      title: `Clear carryover: ${b.subject} (${b.plannedMinutes} min remaining)`,
      detail: `Carried forward from ${formatShortDate(b.carriedFromDate)}. Assign to a catch-up slot or start now.`,
      buttonLabel: '▶ Resume Carryover',
      actionType: 'start_focus',
      targetId: b.id
    };
  } else if (revisionsDue.length > 0) {
    nextAction = {
      title: `Revision due: ${revisionsDue[0].name}`,
      detail: `Scheduled revision date ${formatShortDate(revisionsDue[0].nextRevisionDate)}.`,
      buttonLabel: 'Open Topic',
      actionType: 'open_topics',
      targetId: revisionsDue[0].key
    };
  } else if (isBeforeStart && nextSession) {
    nextAction = {
      title: `Up next on Day 1 (20 Jan 2027): ${nextSession.subject} — ${nextSession.lectureRef || nextSession.topic}`,
      detail: `${daysBetween(nowIst.isoDate, UPSC_PLAN_START)} days until plan start. You can start a preview Focus session or inspect the full 649-day schedule now.`,
      buttonLabel: '▶ Start Preview Session',
      actionType: 'start_focus',
      targetId: nextSession.id
    };
  }

  return {
    nowIst,
    isBeforeStart,
    daysUntilStart: isBeforeStart ? daysBetween(nowIst.isoDate, UPSC_PLAN_START) : 0,
    activeDate,
    todayPlan,
    nextSession,
    pendingConfirmations,
    backlog,
    counts: {
      completed: completedCount,
      partial: partialCount,
      missed: missedCount,
      carriedOver: carriedOverCount,
      revisionsDue: revisionsDue.length,
      dueTotal: dueOrig.length
    },
    pdfPlanPct,
    origCompleted,
    totalOrig,
    topics,
    syllabus,
    forecasts,
    upcomingTests,
    overallStatus,
    overallTag,
    nextAction
  };
}
