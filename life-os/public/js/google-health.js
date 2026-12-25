/**
 * Google Health API v4 + Legacy Google Fit REST API + Google Takeout CSV/JSON Importer
 *
 * Uses Google Identity Services (GIS) OAuth 2.0 browser Token Client so you can
 * connect your Google account directly from the web app without a backend secret.
 */

import { toISODate, addDays, uid } from './utils.js';

const GH_SETTINGS_KEY = 'life_os_google_health_cfg_v1';
const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

export const GOOGLE_HEALTH_SCOPES = [
  'https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly',
  'https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly',
  'https://www.googleapis.com/auth/googlehealth.sleep.readonly'
].join(' ');

export const GOOGLE_FIT_SCOPES = [
  'https://www.googleapis.com/auth/fitness.activity.read',
  'https://www.googleapis.com/auth/fitness.heart_rate.read',
  'https://www.googleapis.com/auth/fitness.sleep.read',
  'https://www.googleapis.com/auth/fitness.body.read'
].join(' ');

let gisLoadPromise = null;

function loadGoogleIdentityServices() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gisLoadPromise) return gisLoadPromise;
  gisLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services script. Check internet connection.'));
    document.head.appendChild(script);
  });
  return gisLoadPromise;
}

export class GoogleHealthClient {
  constructor() {
    this.accessToken = null;
    this.tokenExpiry = 0;
    this.config = this.loadConfig();
    this.lastSyncAt = this.config.lastSyncAt || null;
  }

  loadConfig() {
    try {
      const raw = localStorage.getItem(GH_SETTINGS_KEY);
      if (!raw) return { clientId: '', provider: 'google_health', lastSyncAt: null };
      const parsed = JSON.parse(raw);
      return {
        clientId: parsed.clientId || '',
        provider: parsed.provider === 'google_fit' ? 'google_fit' : 'google_health',
        lastSyncAt: parsed.lastSyncAt || null
      };
    } catch {
      return { clientId: '', provider: 'google_health', lastSyncAt: null };
    }
  }

  saveConfig(patch) {
    this.config = { ...this.config, ...patch };
    localStorage.setItem(GH_SETTINGS_KEY, JSON.stringify(this.config));
  }

  isTokenValid() {
    return Boolean(this.accessToken && Date.now() < this.tokenExpiry - 30_000);
  }

  disconnect() {
    if (this.accessToken && window.google?.accounts?.oauth2) {
      try {
        window.google.accounts.oauth2.revoke(this.accessToken);
      } catch {}
    }
    this.accessToken = null;
    this.tokenExpiry = 0;
  }

  async authorize({ prompt = 'consent' } = {}) {
    const clientId = (this.config.clientId || '').trim();
    if (!clientId) {
      throw new Error('Enter your Google OAuth Web Client ID first.');
    }
    await loadGoogleIdentityServices();

    const scope = this.config.provider === 'google_fit' ? GOOGLE_FIT_SCOPES : GOOGLE_HEALTH_SCOPES;

    return new Promise((resolve, reject) => {
      try {
        const tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope,
          callback: (resp) => {
            if (resp.error) {
              reject(new Error(resp.error_description || resp.error));
              return;
            }
            this.accessToken = resp.access_token;
            const expiresInSec = Number(resp.expires_in) || 3500;
            this.tokenExpiry = Date.now() + expiresInSec * 1000;
            resolve(resp.access_token);
          },
          error_callback: (err) => {
            reject(new Error(err?.message || 'Google sign-in popup was closed or blocked.'));
          }
        });
        tokenClient.requestAccessToken({ prompt });
      } catch (err) {
        reject(err);
      }
    });
  }

  /**
   * Fetch last `days` (default 14) of fitness & health metrics + workout sessions
   * and merge them cleanly into the workspace store.
   */
  async syncAll(store, { days = 14 } = {}) {
    if (!this.isTokenValid()) {
      await this.authorize({ prompt: '' });
    }

    const result =
      this.config.provider === 'google_fit'
        ? await this.fetchFromGoogleFit(days)
        : await this.fetchFromGoogleHealthV4(days);

    let savedDays = 0;
    for (const metric of result.metrics) {
      const existing = (store.state.healthMetrics || []).find((m) => m.id === metric.date);
      store.upsert('healthMetrics', {
        ...(existing || {}),
        ...metric,
        id: metric.date,
        date: metric.date,
        source: this.config.provider
      });
      savedDays++;
    }

    let importedWorkouts = 0;
    for (const sess of result.sessions) {
      const exists = store.state.workouts.some((w) => w.id === sess.id);
      if (!exists) {
        store.upsert('workouts', sess);
        importedWorkouts++;
      }
    }

    this.lastSyncAt = Date.now();
    this.saveConfig({ lastSyncAt: this.lastSyncAt });

    return {
      savedDays,
      importedWorkouts,
      warnings: result.warnings
    };
  }

  /**
   * Google Health API v4 (https://health.googleapis.com/v4/users/me/dataTypes/...)
   * Uses official :dailyRollUp (civil time ranges) + AIP-160 `filter` queries.
   * Handles partial consent and empty date ranges gracefully.
   */
  async fetchFromGoogleHealthV4(days = 14) {
    const today = toISODate();
    const startDate = addDays(today, -(days - 1));
    const endExclusiveDate = addDays(today, 1);
    const startIso = `${startDate}T00:00:00Z`;
    const endIso = `${endExclusiveDate}T00:00:00Z`;

    const headers = {
      Authorization: `Bearer ${this.accessToken}`,
      Accept: 'application/json'
    };
    const base = 'https://health.googleapis.com/v4/users/me/dataTypes';
    const byDate = new Map();
    const warnings = [];
    const sessions = [];
    let anySuccess = false;

    const ensureDay = (isoDate) => {
      if (!byDate.has(isoDate)) {
        byDate.set(isoDate, { date: isoDate });
      }
      return byDate.get(isoDate);
    };

    const toCivilDateTime = (isoDate) => {
      const [year, month, day] = isoDate.split('-').map(Number);
      return {
        date: { year, month, day },
        time: { hours: 0, minutes: 0, seconds: 0, nanos: 0 }
      };
    };

    const civilToIso = (civil) => {
      const d = civil?.date;
      if (!d?.year || !d?.month || !d?.day) return null;
      return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
    };

    const safeDailyRollUp = async (dataType) => {
      const url = `${base}/${encodeURIComponent(dataType)}/dataPoints:dailyRollUp`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          range: {
            start: toCivilDateTime(startDate),
            end: toCivilDateTime(endExclusiveDate)
          },
          windowSizeDays: 1
        })
      });
      if (res.ok) {
        anySuccess = true;
        return res.json();
      }
      const errJson = await res.json().catch(() => null);
      const msg = errJson?.error?.message || `HTTP ${res.status}`;
      warnings.push(`${dataType} (rollUp): ${msg}`);
      return null;
    };

    const safeList = async (dataType, filterExpr, pageSize = 1000) => {
      const qs = new URLSearchParams();
      if (filterExpr) qs.set('filter', filterExpr);
      if (pageSize) qs.set('pageSize', String(pageSize));
      const url = `${base}/${encodeURIComponent(dataType)}/dataPoints?${qs.toString()}`;
      const res = await fetch(url, { headers });
      if (res.ok) {
        anySuccess = true;
        return res.json();
      }
      const errJson = await res.json().catch(() => null);
      const msg = errJson?.error?.message || `HTTP ${res.status}`;
      warnings.push(`${dataType}: ${msg}`);
      return null;
    };

    // 1. Daily rollups for high-frequency interval metrics (avoids raw pagination & UTC bucket bugs)
    const [stepsRoll, calRoll, distRoll, hrRoll] = await Promise.all([
      safeDailyRollUp('steps'),
      safeDailyRollUp('total-calories'),
      safeDailyRollUp('distance'),
      safeDailyRollUp('heart-rate')
    ]);

    // 2. AIP-160 filtered list queries for session & sample metrics
    // Note: path uses kebab-case; filter uses snake_case; sleep filters by end_time; sleep/exercise max pageSize=25.
    const [sleepList, weightList, exList] = await Promise.all([
      safeList('sleep', `sleep.interval.end_time >= "${startIso}" AND sleep.interval.end_time < "${endIso}"`, 25),
      safeList('weight', `weight.sample_time.physical_time >= "${startIso}" AND weight.sample_time.physical_time < "${endIso}"`, 100),
      safeList('exercise', `exercise.interval.start_time >= "${startIso}" AND exercise.interval.start_time < "${endIso}"`, 25)
    ]);

    // Parse steps rollup (fallback to list if rollup failed)
    if (stepsRoll?.rollupDataPoints?.length) {
      for (const rp of stepsRoll.rollupDataPoints) {
        const d = civilToIso(rp.civilStartTime);
        const val = Number(rp?.steps?.countSum ?? rp?.steps?.count ?? 0);
        if (d && val > 0) ensureDay(d).steps = Math.round(val);
      }
    } else if (!stepsRoll) {
      const fallback = await safeList('steps', `steps.interval.start_time >= "${startIso}" AND steps.interval.start_time < "${endIso}"`, 1000);
      for (const pt of fallback?.dataPoints || []) {
        const ts = pt?.steps?.interval?.startTime || pt?.interval?.startTime;
        const d = ts ? toISODate(new Date(ts)) : null;
        const val = Number(pt?.steps?.count ?? 0);
        if (d && val > 0) ensureDay(d).steps = Math.round((ensureDay(d).steps || 0) + val);
      }
    }

    // Parse total-calories rollup
    for (const rp of calRoll?.rollupDataPoints || []) {
      const d = civilToIso(rp.civilStartTime);
      const c = rp?.totalCalories || rp?.calories || {};
      const val = Number(c.kcalSum ?? c.kilocaloriesSum ?? c.caloriesSum ?? c.energySum?.kilocalories ?? c.kcal ?? 0);
      if (d && val > 0) ensureDay(d).calories = Math.round(val);
    }

    // Parse distance rollup (millimeters -> km)
    for (const rp of distRoll?.rollupDataPoints || []) {
      const d = civilToIso(rp.civilStartTime);
      const dist = rp?.distance || {};
      const mm = Number(dist.millimetersSum ?? 0);
      const km = mm > 0 ? mm / 1_000_000 : Number(dist.kilometersSum ?? (dist.metersSum ? dist.metersSum / 1000 : 0));
      if (d && km > 0) ensureDay(d).distanceKm = Number(km.toFixed(2));
    }

    // Parse heart-rate rollup
    for (const rp of hrRoll?.rollupDataPoints || []) {
      const d = civilToIso(rp.civilStartTime);
      const hr = rp?.heartRate || {};
      const avg = Number(hr.beatsPerMinuteAvg ?? hr.bpmAvg ?? 0);
      const min = Number(hr.beatsPerMinuteMin ?? hr.bpmMin ?? 0);
      if (d && avg > 25 && avg < 240) ensureDay(d).heartRateAvg = Math.round(avg);
      if (d && min > 25 && min < 240) ensureDay(d).heartRateResting = Math.round(min);
    }

    // Parse sleep sessions
    for (const pt of sleepList?.dataPoints || []) {
      const s = pt?.sleep || pt;
      const start = s?.interval?.startTime || pt?.interval?.startTime;
      const end = s?.interval?.endTime || pt?.interval?.endTime;
      if (start && end) {
        const d = toISODate(new Date(end));
        const hrs = Math.max(0, (new Date(end) - new Date(start)) / 3_600_000);
        if (hrs > 0 && hrs <= 24) {
          const rec = ensureDay(d);
          rec.sleepHours = Number(((rec.sleepHours || 0) + hrs).toFixed(1));
        }
      }
    }

    // Parse weight samples
    for (const pt of weightList?.dataPoints || []) {
      const w = pt?.weight || pt;
      const ts = w?.sampleTime?.physicalTime || pt?.sampleTime?.physicalTime;
      const d = ts ? toISODate(new Date(ts)) : null;
      const grams = Number(w?.weightGrams ?? w?.grams ?? 0);
      const kg = grams > 0 ? grams / 1000 : Number(w?.kilograms ?? 0);
      if (d && kg > 20 && kg < 350) {
        ensureDay(d).weightKg = Number(kg.toFixed(1));
      }
    }

    // Parse exercise sessions
    for (const pt of exList?.dataPoints || []) {
      const ex = pt?.exercise || pt;
      const start = ex?.interval?.startTime || pt?.interval?.startTime;
      const end = ex?.interval?.endTime || pt?.interval?.endTime;
      const d = start ? toISODate(new Date(start)) : null;
      if (!d) continue;
      const durMin = start && end ? Math.max(1, Math.round((new Date(end) - new Date(start)) / 60_000)) : 30;
      const rec = ensureDay(d);
      rec.activeMinutes = (rec.activeMinutes || 0) + durMin;

      const label = ex?.displayName || ex?.exerciseType || 'Google Health Workout';
      const safeId = `gh_${d}_${Math.abs(hashCode(`${start}_${label}`))}`;
      sessions.push({
        id: safeId,
        name: String(label).slice(0, 180),
        kind: 'log',
        split: 'Google Health',
        date: d,
        durationMin: Math.min(1440, durMin),
        completed: true,
        notes: 'Synced automatically from Google Health',
        exercises: [{ name: String(label).slice(0, 120), muscle: 'Cardio / Activity', sets: [{ reps: durMin, weight: 0, done: true }] }]
      });
    }

    if (!anySuccess && warnings.length) {
      throw new Error(`Google Health API error: ${warnings[0]}`);
    }

    return {
      metrics: Array.from(byDate.values()),
      sessions,
      warnings
    };
  }

  /**
   * Legacy Google Fit REST API (https://www.googleapis.com/fitness/v1/users/me/...)
   */
  async fetchFromGoogleFit(days = 14) {
    const today = toISODate();
    const startDate = addDays(today, -(days - 1));
    const [sy, sm, sd] = startDate.split('-').map(Number);
    const startMs = new Date(sy, sm - 1, sd, 0, 0, 0).getTime();
    const endMs = Date.now();

    const headers = {
      Authorization: `Bearer ${this.accessToken}`,
      'Content-Type': 'application/json'
    };

    const byDate = new Map();
    const warnings = [];
    const sessions = [];

    const ensureDay = (isoDate) => {
      if (!byDate.has(isoDate)) byDate.set(isoDate, { date: isoDate });
      return byDate.get(isoDate);
    };

    const aggRes = await fetch('https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        aggregateBy: [
          { dataTypeName: 'com.google.step_count.delta' },
          { dataTypeName: 'com.google.calories.expended' },
          { dataTypeName: 'com.google.active_minutes' },
          { dataTypeName: 'com.google.heart_rate.bpm' },
          { dataTypeName: 'com.google.weight' },
          { dataTypeName: 'com.google.distance.delta' }
        ],
        bucketByTime: { durationMillis: 86_400_000 },
        startTimeMillis: startMs,
        endTimeMillis: endMs
      })
    });

    if (!aggRes.ok) {
      const errTxt = await aggRes.text().catch(() => '');
      throw new Error(`Google Fit API error (HTTP ${aggRes.status}): ${errTxt.slice(0, 140)}`);
    }

    const aggData = await aggRes.json();
    for (const bucket of aggData.bucket || []) {
      const iso = toISODate(new Date(Number(bucket.startTimeMillis)));
      const rec = ensureDay(iso);

      for (const ds of bucket.dataset || []) {
        const src = ds.dataSourceId || '';
        for (const pt of ds.point || []) {
          const v = pt.value?.[0];
          const num = Number(v?.intVal ?? v?.fpVal ?? 0);
          if (!num) continue;
          if (src.includes('step_count')) rec.steps = Math.round((rec.steps || 0) + num);
          else if (src.includes('calories')) rec.calories = Math.round((rec.calories || 0) + num);
          else if (src.includes('active_minutes')) rec.activeMinutes = Math.round((rec.activeMinutes || 0) + num);
          else if (src.includes('heart_rate')) rec.heartRateAvg = Math.round(num);
          else if (src.includes('weight')) rec.weightKg = Number(num.toFixed(1));
          else if (src.includes('distance')) rec.distanceKm = Number(((rec.distanceKm || 0) + num / 1000).toFixed(2));
        }
      }
    }

    // Fetch Sleep & Workout Sessions
    try {
      const sessRes = await fetch(
        `https://www.googleapis.com/fitness/v1/users/me/sessions?startTime=${encodeURIComponent(new Date(startMs).toISOString())}&endTime=${encodeURIComponent(new Date(endMs).toISOString())}`,
        { headers }
      );
      if (sessRes.ok) {
        const sData = await sessRes.json();
        for (const s of sData.session || []) {
          const durMin = Math.max(1, Math.round((Number(s.endTimeMillis) - Number(s.startTimeMillis)) / 60_000));
          const iso = toISODate(new Date(Number(s.endTimeMillis)));
          if (Number(s.activityType) === 72) {
            // 72 = Sleep
            const rec = ensureDay(iso);
            rec.sleepHours = Number(((rec.sleepHours || 0) + durMin / 60).toFixed(1));
          } else {
            const label = s.name || 'Google Fit Activity';
            sessions.push({
              id: `gf_${iso}_${Math.abs(hashCode(`${s.id || s.startTimeMillis}_${label}`))}`,
              name: String(label).slice(0, 180),
              kind: 'log',
              split: 'Google Fit',
              date: iso,
              durationMin: Math.min(1440, durMin),
              completed: true,
              notes: s.description || 'Synced from Google Fit',
              exercises: [{ name: String(label).slice(0, 120), muscle: 'Activity', sets: [{ reps: durMin, weight: 0, done: true }] }]
            });
          }
        }
      }
    } catch {
      warnings.push('Could not fetch Google Fit sessions');
    }

    return {
      metrics: Array.from(byDate.values()),
      sessions,
      warnings
    };
  }
}

/**
 * Parse Google Takeout / Google Fit "Daily activity metrics.csv" OR JSON export
 */
export function parseHealthImportFile(filename, content) {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.json')) {
    const parsed = JSON.parse(content);
    const list = Array.isArray(parsed) ? parsed : parsed.healthMetrics || parsed.data || [];
    return list
      .filter((x) => x && x.date)
      .map((x) => ({
        id: String(x.date).slice(0, 10),
        date: String(x.date).slice(0, 10),
        steps: Number(x.steps || 0) || undefined,
        calories: Number(x.calories || 0) || undefined,
        activeMinutes: Number(x.activeMinutes || x.active_minutes || 0) || undefined,
        heartRateAvg: Number(x.heartRateAvg || x.heart_rate_avg || 0) || undefined,
        sleepHours: Number(x.sleepHours || x.sleep_hours || 0) || undefined,
        weightKg: Number(x.weightKg || x.weight_kg || 0) || undefined,
        distanceKm: Number(x.distanceKm || x.distance_km || 0) || undefined,
        source: 'takeout'
      }));
  }

  // CSV parser (supports Google Takeout "Daily activity metrics.csv")
  const lines = content.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) throw new Error('CSV file has no data rows.');

  const headers = splitCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const findCol = (...patterns) =>
    headers.findIndex((h) => patterns.some((p) => h.includes(p)));

  const dateCol = findCol('date');
  const stepsCol = findCol('step count', 'steps');
  const calCol = findCol('calories');
  const distCol = findCol('distance');
  const moveCol = findCol('move minutes', 'active minutes', 'heart minutes');
  const hrCol = findCol('average heart rate', 'heart rate');
  const weightCol = findCol('average weight', 'weight');
  const sleepCol = findCol('sleep');

  if (dateCol < 0) throw new Error('Could not find a "Date" column in this CSV.');

  const records = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const rawDate = (cols[dateCol] || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}/.test(rawDate)) continue;
    const date = rawDate.slice(0, 10);
    const numAt = (idx) => (idx >= 0 ? Number(cols[idx]) || 0 : 0);

    const rec = { id: date, date, source: 'takeout' };
    const steps = Math.round(numAt(stepsCol));
    const calories = Math.round(numAt(calCol));
    const distMeters = numAt(distCol);
    const activeMinutes = Math.round(numAt(moveCol));
    const hr = Math.round(numAt(hrCol));
    const weight = numAt(weightCol);
    const sleep = numAt(sleepCol);

    if (steps > 0) rec.steps = steps;
    if (calories > 0) rec.calories = calories;
    if (distMeters > 0) rec.distanceKm = Number((distMeters > 100 ? distMeters / 1000 : distMeters).toFixed(2));
    if (activeMinutes > 0) rec.activeMinutes = activeMinutes;
    if (hr > 25 && hr < 240) rec.heartRateAvg = hr;
    if (weight > 20 && weight < 350) rec.weightKg = Number(weight.toFixed(1));
    if (sleep > 0 && sleep <= 24) rec.sleepHours = Number(sleep.toFixed(1));

    if (Object.keys(rec).length > 3) records.push(rec);
  }
  return records;
}

function splitCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function hashCode(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h;
}

export const googleHealth = new GoogleHealthClient();
