/**
 * Reactive local-first workspace store with pluggable Firestore cloud sync hooks.
 */

import { toISODate, addDays, getDayOfWeek, uid } from './utils.js';

const STORAGE_KEY = 'life_os_workspace_v1';
const TIMETABLE_MIGRATION_VERSION = 4;

export const COLLECTIONS = [
  'schedule',
  'studyBlocks',
  'studyItems',
  'upscRecords',
  'workouts',
  'healthMetrics',
  'tasks',
  'habits',
  'pages',
  'goals',
  'events'
];

export function buildUserStudyBlocks(now = Date.now()) {
  const allDays = [0, 1, 2, 3, 4, 5, 6];
  return [
    {
      id: 'std_topic1',
      title: 'Topic Ist',
      subject: 'Topic 1',
      startTime: '05:00',
      endTime: '07:00',
      days: allDays,
      color: 'blue',
      completions: {},
      notes: 'Early morning deep focus — 5:00 AM to 7:00 AM',
      updatedAt: now
    },
    {
      id: 'std_class1',
      title: 'Class Ist',
      subject: 'UPSC Maths Optional',
      startTime: '07:30',
      endTime: '10:20',
      days: allDays,
      color: 'purple',
      completions: {},
      notes: 'UPSC Mathematics Optional window — 7:30 AM to 10:20 AM',
      updatedAt: now
    },
    {
      id: 'std_class2',
      title: 'Class IInd',
      subject: 'Class 2',
      startTime: '10:40',
      endTime: '12:00',
      days: allDays,
      color: 'teal',
      completions: {},
      notes: 'Second class session — 10:40 AM to 12:00 PM',
      updatedAt: now
    },
    {
      id: 'std_class3',
      title: 'Class IIIrd',
      subject: 'Class 3',
      startTime: '13:20',
      endTime: '15:30',
      days: allDays,
      color: 'rose',
      completions: {},
      notes: 'Post-rest afternoon class — 1:20 PM to 3:30 PM',
      updatedAt: now
    },
    {
      id: 'std_revision',
      title: 'Revision / Topic Class',
      subject: 'Revision',
      startTime: '15:50',
      endTime: '17:45',
      days: allDays,
      color: 'yellow',
      completions: {},
      notes: 'Revision & topic class before Gym — 3:50 PM to 5:45 PM',
      updatedAt: now
    },
    {
      id: 'std_class4',
      title: 'Night Class (8:00 – 10:30 PM)',
      subject: 'Class 4',
      startTime: '20:00',
      endTime: '22:30',
      days: allDays,
      color: 'green',
      completions: {},
      notes: 'Post-dinner evening & night class block — 8:00 PM to 10:30 PM',
      updatedAt: now
    }
  ];
}

export function buildUserDailyTimetable(now = Date.now()) {
  const dailyTemplate = [
    { key: 'topic1',   title: 'Topic Ist',              startTime: '05:00', endTime: '07:00', category: 'Study',    color: 'blue',   notes: 'Morning first topic block' },
    { key: 'morning',  title: 'Morning Routine',        startTime: '07:00', endTime: '07:30', category: 'Routine',  color: 'yellow', notes: 'Freshen up & get ready for Class Ist' },
    { key: 'class1',   title: 'Class Ist',              startTime: '07:30', endTime: '10:15', category: 'Study',    color: 'purple', notes: 'First class block' },
    { key: 'break1',   title: 'Break',                  startTime: '10:15', endTime: '10:40', category: 'Rest',     color: 'gray',   notes: '25-min recharge break' },
    { key: 'class2',   title: 'Class IInd',             startTime: '10:40', endTime: '12:00', category: 'Study',    color: 'blue',   notes: 'Second class block' },
    { key: 'lunch',    title: 'Lunch',                  startTime: '12:00', endTime: '12:40', category: 'Routine',  color: 'green',  notes: 'Lunch break' },
    { key: 'rest',     title: 'Rest',                   startTime: '12:40', endTime: '13:20', category: 'Rest',     color: 'red',    notes: 'Power nap / afternoon rest before Class IIIrd' },
    { key: 'class3',   title: 'Class IIIrd',            startTime: '13:20', endTime: '15:30', category: 'Study',    color: 'purple', notes: 'Third class block' },
    { key: 'break2',   title: 'Break',                  startTime: '15:30', endTime: '15:50', category: 'Rest',     color: 'gray',   notes: '20-min short break' },
    { key: 'revision', title: 'Revision / Topic Class', startTime: '15:50', endTime: '17:45', category: 'Study',    color: 'yellow', notes: 'Active revision & topic class' },
    { key: 'gym',      title: 'GYM',                    startTime: '17:45', endTime: '19:30', category: 'Workout',  color: 'red',    notes: 'Fitness / Gym session — tracked in Life OS' },
    { key: 'dinner',   title: 'Dinner',                 startTime: '19:30', endTime: '20:00', category: 'Routine',  color: 'green',  notes: 'Post-gym dinner' },
    { key: 'class4',   title: 'Class (8:00 – 10:30 PM)',startTime: '20:00', endTime: '22:30', category: 'Study',    color: 'blue',   notes: 'Combined evening & night class block' },
    { key: 'sleep',    title: 'Sleep',                  startTime: '22:30', endTime: '23:30', category: 'Rest',     color: 'gray',   notes: 'Lights out at 10:30 PM for 5:00 AM wake-up' }
  ];

  const items = [];
  for (let d = 0; d <= 6; d++) {
    for (const slot of dailyTemplate) {
      items.push({
        id: `sch_${slot.key}_d${d}`,
        title: slot.title,
        dayOfWeek: d,
        date: '',
        startTime: slot.startTime,
        endTime: slot.endTime,
        category: slot.category,
        color: slot.color,
        recurring: true,
        completed: false,
        completedDates: {},
        notes: slot.notes,
        updatedAt: now
      });
    }
  }
  return items;
}

function makeSets(count, defaultReps, defaultWeight = 0) {
  return Array.from({ length: count }, () => ({ reps: defaultReps, weight: defaultWeight, done: false }));
}

function buildSharpAbsExercises() {
  return [
    { name: '1. Reverse Crunch', muscle: 'Abs', group: 'Abs', targetReps: '15-20', rest: '45s', sets: makeSets(3, 18, 0) },
    { name: '2. Rope Crunch', muscle: 'Abs', group: 'Abs', targetReps: '15-20', rest: '45s', sets: makeSets(3, 18, 15) },
    { name: '3. Wood Chopper', muscle: 'Abs', group: 'Abs', targetReps: '15-20', rest: '45s', sets: makeSets(3, 18, 15) },
    { name: '4. Ab Roller or Planks', muscle: 'Abs', group: 'Abs', targetReps: '15-20', rest: '45s', sets: makeSets(3, 18, 0) }
  ];
}

export function buildSharpWorkoutTemplates(now = Date.now()) {
  return [
    {
      id: 'sharp_mon',
      name: 'Monday — Chest & Triceps (Heavy Day) + Abs',
      kind: 'template',
      split: 'Mon · Heavy + Abs',
      date: '1', // dayOfWeek 1 = Monday
      durationMin: 75,
      completed: false,
      notes: 'Strength Heavy Day: 2–3 min rest after each superset · 45 sec rest on Abs.',
      exercises: [
        { name: '1. Push Ups + Triceps Press Down (Light Weight)', muscle: 'Warm Up', group: 'Warm Up', targetReps: '20-25', rest: '—', sets: makeSets(2, 22, 0) },
        { name: '2A. Barbell Bench Press', muscle: 'Chest', group: 'Superset 2', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 50) },
        { name: '2B. Barbell Skull Crusher', muscle: 'Triceps', group: 'Superset 2', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 25) },
        { name: '3A. Incline Bench Press', muscle: 'Chest', group: 'Superset 3', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 45) },
        { name: '3B. Overhead DB Extension', muscle: 'Triceps', group: 'Superset 3', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 20) },
        { name: '4A. Weighted Push-Ups', muscle: 'Chest', group: 'Superset 4', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 10) },
        { name: '4B. Weighted Dips', muscle: 'Triceps', group: 'Superset 4', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 10) },
        ...buildSharpAbsExercises()
      ],
      updatedAt: now
    },
    {
      id: 'sharp_tue',
      name: 'Tuesday — Back & Biceps (Heavy Day) + Cardio',
      kind: 'template',
      split: 'Tue · Heavy + Cardio',
      date: '2', // Tuesday
      durationMin: 80,
      completed: false,
      notes: 'Strength Heavy Day: 2–3 min rest after each superset · Finish with 30 min Treadmill.',
      exercises: [
        { name: '1. Rows + DB Curl (Light Weight)', muscle: 'Warm Up', group: 'Warm Up', targetReps: '20-25', rest: '—', sets: makeSets(2, 22, 10) },
        { name: '2A. Wide Grip Lat Pulldown', muscle: 'Back', group: 'Superset 2', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 50) },
        { name: '2B. Barbell Curl', muscle: 'Biceps', group: 'Superset 2', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 25) },
        { name: '3A. Dumbbell Rows', muscle: 'Back', group: 'Superset 3', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 24) },
        { name: '3B. Dumbbell Hammer Curl', muscle: 'Biceps', group: 'Superset 3', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 14) },
        { name: '4A. T-Bar Rows', muscle: 'Back', group: 'Superset 4', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 45) },
        { name: '4B. Reverse Bar Curl', muscle: 'Biceps', group: 'Superset 4', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 20) },
        { name: 'Treadmill: 10 Min Walk + 20 Min Running', muscle: 'Cardio', group: 'Cardio', targetReps: '30 min', rest: '—', sets: makeSets(1, 30, 0) }
      ],
      updatedAt: now
    },
    {
      id: 'sharp_wed',
      name: 'Wednesday — Legs & Shoulders (Heavy Day) + Abs',
      kind: 'template',
      split: 'Wed · Heavy + Abs',
      date: '3', // Wednesday
      durationMin: 80,
      completed: false,
      notes: 'Strength Heavy Day: 2–3 min rest after each superset · 45 sec rest on Abs.',
      exercises: [
        { name: '1. Bodyweight Squat + Shoulder Press (Light)', muscle: 'Warm Up', group: 'Warm Up', targetReps: '20-25', rest: '—', sets: makeSets(2, 22, 0) },
        { name: '2A. Barbell Squat', muscle: 'Legs', group: 'Superset 2', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 70) },
        { name: '2B. Barbell Shoulder Press', muscle: 'Shoulders', group: 'Superset 2', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 35) },
        { name: '3A. Barbell Rack Deadlift', muscle: 'Legs', group: 'Superset 3', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 80) },
        { name: '3B. DB Front Raise', muscle: 'Shoulders', group: 'Superset 3', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 10) },
        { name: '4A. Standing Calf Raise', muscle: 'Calves', group: 'Superset 4', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 40) },
        { name: '4B. Barbell Shrugs', muscle: 'Traps', group: 'Superset 4', targetReps: '6-8', rest: '2-3m', sets: makeSets(5, 8, 50) },
        ...buildSharpAbsExercises()
      ],
      updatedAt: now
    },
    {
      id: 'sharp_thu',
      name: 'Thursday — Chest & Triceps (Light Day) + Cardio',
      kind: 'template',
      split: 'Thu · Light + Cardio',
      date: '4', // Thursday
      durationMin: 75,
      completed: false,
      notes: 'Endurance Light Day: 3–4 sets × 12–15 reps · 1–2 min rest after each superset · Finish with 30 min Treadmill.',
      exercises: [
        { name: '1. Push Ups + Triceps Press Down (Light Weight)', muscle: 'Warm Up', group: 'Warm Up', targetReps: '20-25', rest: '—', sets: makeSets(2, 22, 0) },
        { name: '2A. Dumbbell Incline Press', muscle: 'Chest', group: 'Superset 2', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 14, 18) },
        { name: '2B. Triceps Press Down', muscle: 'Triceps', group: 'Superset 2', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 14, 20) },
        { name: '3A. Dumbbell Fly', muscle: 'Chest', group: 'Superset 3', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 14, 12) },
        { name: '3B. Dumbbell Kickback', muscle: 'Triceps', group: 'Superset 3', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 14, 10) },
        { name: '4A. Cable Cross Over', muscle: 'Chest', group: 'Superset 4', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 14, 15) },
        { name: '4B. Bench Dips', muscle: 'Triceps', group: 'Superset 4', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 14, 0) },
        { name: 'Treadmill: 10 Min Walk + 20 Min Running', muscle: 'Cardio', group: 'Cardio', targetReps: '30 min', rest: '—', sets: makeSets(1, 30, 0) }
      ],
      updatedAt: now
    },
    {
      id: 'sharp_fri',
      name: 'Friday — Back & Biceps (Light Day) + Abs',
      kind: 'template',
      split: 'Fri · Light + Abs',
      date: '5', // Friday
      durationMin: 75,
      completed: false,
      notes: 'Endurance Light Day: 3–4 sets × 12–15 reps · 1–2 min rest after each superset · 45 sec rest on Abs.',
      exercises: [
        { name: '1. Rows + DB Curl (Light Weight)', muscle: 'Warm Up', group: 'Warm Up', targetReps: '20-25', rest: '—', sets: makeSets(2, 22, 10) },
        { name: '2A. Reverse Chin Ups', muscle: 'Back', group: 'Superset 2', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 12, 0) },
        { name: '2B. Cable Curl', muscle: 'Biceps', group: 'Superset 2', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 14, 20) },
        { name: '3A. Seated Rows', muscle: 'Back', group: 'Superset 3', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 14, 40) },
        { name: '3B. Frog Conc. Curl', muscle: 'Biceps', group: 'Superset 3', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 14, 10) },
        { name: '4A. DB Pull Over', muscle: 'Back', group: 'Superset 4', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 14, 18) },
        { name: '4B. High Angle Curl', muscle: 'Biceps', group: 'Superset 4', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 14, 15) },
        ...buildSharpAbsExercises()
      ],
      updatedAt: now
    },
    {
      id: 'sharp_sat',
      name: 'Saturday — Legs & Shoulders (Light Day) + Cardio',
      kind: 'template',
      split: 'Sat · Light + Cardio',
      date: '6', // Saturday
      durationMin: 80,
      completed: false,
      notes: 'Endurance Light Day: 3–4 sets × 12–15 reps · 1–2 min rest after each superset · Finish with 30 min Stationary Bike.',
      exercises: [
        { name: '1. Bodyweight Squat + Shoulder Press (Light)', muscle: 'Warm Up', group: 'Warm Up', targetReps: '20-25', rest: '—', sets: makeSets(2, 22, 0) },
        { name: '2A. DB Front Squat', muscle: 'Legs', group: 'Superset 2', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 14, 16) },
        { name: '2B. DB Press', muscle: 'Shoulders', group: 'Superset 2', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 14, 14) },
        { name: '3A. DB Split Squat', muscle: 'Legs', group: 'Superset 3', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 14, 12) },
        { name: '3B. DB Side Raise (Single Hand)', muscle: 'Shoulders', group: 'Superset 3', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 14, 8) },
        { name: '4A. Barbell Hip Thrust', muscle: 'Glutes', group: 'Superset 4', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 14, 50) },
        { name: '4B. DB Reverse Fly', muscle: 'Rear Delts', group: 'Superset 4', targetReps: '12-15', rest: '1-2m', sets: makeSets(4, 14, 8) },
        { name: 'Stationary Bike: 30 Min Paddling', muscle: 'Cardio', group: 'Cardio', targetReps: '30 min', rest: '—', sets: makeSets(1, 30, 0) }
      ],
      updatedAt: now
    }
  ];
}

export function buildStarterStudyItems(today = toISODate(), now = Date.now()) {
  return [
    {
      id: 'top_transformers',
      kind: 'topic',
      subject: 'Deep Learning',
      title: 'Transformers, Self-Attention & Tokenization',
      status: 'revise',
      revisions: 2,
      lastRevised: addDays(today, -3),
      nextReview: today,
      notes: 'Review Q/K/V scaling and positional encoding',
      updatedAt: now
    },
    {
      id: 'top_rnn_lstm',
      kind: 'topic',
      subject: 'Deep Learning',
      title: 'Vanilla RNN vs GRU (3 gates) vs LSTM (4 gates)',
      status: 'weak',
      revisions: 1,
      lastRevised: addDays(today, -2),
      nextReview: today,
      notes: 'Compare hidden state vs cell state & vanishing gradients',
      updatedAt: now
    },
    {
      id: 'top_leakage',
      kind: 'topic',
      subject: 'Machine Learning',
      title: 'Data Leakage & Train/Test Split Hygiene',
      status: 'mastered',
      revisions: 3,
      lastRevised: addDays(today, -1),
      nextReview: addDays(today, 6),
      notes: 'Always fit scalers/imputers strictly on training fold',
      updatedAt: now
    },
    {
      id: 'fc_1',
      kind: 'flashcard',
      subject: 'Deep Learning',
      front: 'Why do ResNets and Transformers use Skip Connections?',
      back: 'Skip (residual) connections create a direct gradient highway during backpropagation, preventing vanishing gradients and making deep networks much easier to optimize.',
      mastery: 'learning',
      updatedAt: now
    },
    {
      id: 'fc_2',
      kind: 'flashcard',
      subject: 'Deep Learning',
      front: 'What is the main difference between GRU and LSTM?',
      back: 'LSTM uses 4 gate/cell operations with separate hidden + cell states; GRU merges them into a single hidden state with fewer parameters (3x vs 4x weights) and trains faster.',
      mastery: 'learning',
      updatedAt: now
    },
    {
      id: 'exm_1',
      kind: 'exam',
      title: 'Next Major Milestone / Exam',
      subject: 'Target',
      date: addDays(today, 21),
      isMock: false,
      notes: 'Edit this countdown to your exact exam or project deadline',
      updatedAt: now
    }
  ];
}

export function createSeedState() {
  const today = toISODate();
  const now = Date.now();

  return {
    meta: { timetableVersion: TIMETABLE_MIGRATION_VERSION },
    profile: {
      displayName: 'Gaurav',
      theme: 'light',
      weightUnit: 'kg',
      heightCm: 175,
      updatedAt: now
    },
    healthMetrics: [],
    studyBlocks: buildUserStudyBlocks(now),
    studyItems: buildStarterStudyItems(today, now),
    upscRecords: [],
    schedule: buildUserDailyTimetable(now),
    workouts: buildSharpWorkoutTemplates(now),
    tasks: [],
    habits: [],
    pages: [],
    goals: [],
    events: []
  };
}

class WorkspaceStore {
  constructor() {
    this.state = this.loadLocal();
    this.listeners = new Set();
    this.syncAdapter = null;
  }

  loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createSeedState();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
        return seed;
      }
      const parsed = JSON.parse(raw);
      const seed = createSeedState();
      const needsTimetableUpgrade =
        !parsed.meta || Number(parsed.meta.timetableVersion || 0) < TIMETABLE_MIGRATION_VERSION;

      const existingStudyById = new Map(
        (Array.isArray(parsed.studyBlocks) ? parsed.studyBlocks : []).map((b) => [b.id, b])
      );
      const upgradedStudyBlocks = seed.studyBlocks.map((b) => {
        const prev = existingStudyById.get(b.id);
        return prev?.completions ? { ...b, completions: prev.completions } : b;
      });

      const existingLogs = (Array.isArray(parsed.workouts) ? parsed.workouts : []).filter(
        (w) => w.kind === 'log' && !w.id?.startsWith('log_')
      );

      const hydrated = {
        meta: { timetableVersion: TIMETABLE_MIGRATION_VERSION },
        profile: { ...seed.profile, ...(parsed.profile || {}) },
        schedule: needsTimetableUpgrade
          ? seed.schedule
          : Array.isArray(parsed.schedule)
          ? parsed.schedule
          : seed.schedule,
        studyBlocks: needsTimetableUpgrade
          ? upgradedStudyBlocks
          : Array.isArray(parsed.studyBlocks)
          ? parsed.studyBlocks
          : seed.studyBlocks,
        studyItems: Array.isArray(parsed.studyItems) ? parsed.studyItems : seed.studyItems,
        upscRecords: Array.isArray(parsed.upscRecords) ? parsed.upscRecords : [],
        workouts: needsTimetableUpgrade
          ? [...seed.workouts, ...existingLogs]
          : Array.isArray(parsed.workouts)
          ? parsed.workouts
          : seed.workouts,
        healthMetrics: needsTimetableUpgrade ? [] : Array.isArray(parsed.healthMetrics) ? parsed.healthMetrics : [],
        tasks: needsTimetableUpgrade ? [] : Array.isArray(parsed.tasks) ? parsed.tasks : [],
        habits: needsTimetableUpgrade ? [] : Array.isArray(parsed.habits) ? parsed.habits : [],
        pages: needsTimetableUpgrade ? [] : Array.isArray(parsed.pages) ? parsed.pages : [],
        goals: needsTimetableUpgrade ? [] : Array.isArray(parsed.goals) ? parsed.goals : [],
        events: needsTimetableUpgrade ? [] : Array.isArray(parsed.events) ? parsed.events : []
      };
      if (needsTimetableUpgrade) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(hydrated));
      }
      return hydrated;
    } catch {
      return createSeedState();
    }
  }

  saveLocal() {
    if (this._saveTimer) clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null;
      this.flushLocal();
    }, 60);
  }

  flushLocal() {
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      console.warn('Failed to persist localStorage:', e);
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify(changed = 'all') {
    if (changed === 'upscRecords' || changed === 'all') {
      this.upscRevision = (this.upscRevision || 0) + 1;
    }
    this.saveLocal();
    for (const fn of this.listeners) {
      try {
        fn(this.state, changed);
      } catch (e) {
        console.error('Store listener error:', e);
      }
    }
  }

  setSyncAdapter(adapter) {
    this.syncAdapter = adapter;
  }

  updateProfile(patch, { fromRemote = false } = {}) {
    this.state.profile = {
      ...this.state.profile,
      ...patch,
      updatedAt: patch.updatedAt || Date.now()
    };
    this.notify('profile');
    if (!fromRemote && this.syncAdapter) {
      this.syncAdapter.pushProfile(this.state.profile);
    }
  }

  upsert(collectionName, item, { fromRemote = false } = {}) {
    if (!COLLECTIONS.includes(collectionName)) return item;
    const list = this.state[collectionName];
    const docItem = {
      ...item,
      id: item.id || uid(collectionName.slice(0, 3)),
      updatedAt: item.updatedAt || Date.now()
    };
    const idx = list.findIndex((x) => x.id === docItem.id);
    if (idx >= 0) {
      list[idx] = docItem;
    } else {
      list.unshift(docItem);
    }
    this.notify(collectionName);
    if (!fromRemote && this.syncAdapter) {
      this.syncAdapter.pushDoc(collectionName, docItem);
    }
    return docItem;
  }

  remove(collectionName, id, { fromRemote = false } = {}) {
    if (!COLLECTIONS.includes(collectionName)) return;
    this.state[collectionName] = this.state[collectionName].filter((x) => x.id !== id);
    this.notify(collectionName);
    if (!fromRemote && this.syncAdapter) {
      this.syncAdapter.deleteDoc(collectionName, id);
    }
  }

  applyRemoteCollection(collectionName, docs) {
    if (!COLLECTIONS.includes(collectionName)) return;
    this.state[collectionName] = docs;
    this.notify(collectionName);
  }

  exportJSON() {
    return JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        data: this.state
      },
      null,
      2
    );
  }

  importJSON(jsonText) {
    const parsed = JSON.parse(jsonText);
    const data = parsed.data || parsed;
    if (!data || typeof data !== 'object') throw new Error('Invalid backup format');
    this.state = {
      profile: { ...this.state.profile, ...(data.profile || {}) },
      schedule: Array.isArray(data.schedule) ? data.schedule : [],
      studyBlocks: Array.isArray(data.studyBlocks) ? data.studyBlocks : [],
      studyItems: Array.isArray(data.studyItems) ? data.studyItems : [],
      upscRecords: Array.isArray(data.upscRecords) ? data.upscRecords : [],
      workouts: Array.isArray(data.workouts) ? data.workouts : [],
      healthMetrics: Array.isArray(data.healthMetrics) ? data.healthMetrics : [],
      tasks: Array.isArray(data.tasks) ? data.tasks : [],
      habits: Array.isArray(data.habits) ? data.habits : [],
      pages: Array.isArray(data.pages) ? data.pages : [],
      goals: Array.isArray(data.goals) ? data.goals : [],
      events: Array.isArray(data.events) ? data.events : []
    };
    this.notify('all');
    if (this.syncAdapter) {
      this.syncAdapter.pushFullState(this.state);
    }
  }

  resetDemoData() {
    this.state = createSeedState();
    this.notify('all');
    if (this.syncAdapter) {
      this.syncAdapter.pushFullState(this.state);
    }
  }

  wipeLocalData() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('life_os_google_health_cfg_v1');
    } catch {}
    this.state = createSeedState();
    this.notify('all');
  }
}

export const store = new WorkspaceStore();

// Guarantee pending debounced localStorage writes flush before closing/hiding tab
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => store.flushLocal());
  window.addEventListener('beforeunload', () => store.flushLocal());
}
