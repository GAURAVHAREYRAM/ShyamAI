/**
 * Life OS — Main Application Controller
 * Routes views, manages nested Notion sidebar tree, theme, rest timer,
 * keyboard shortcuts, and Firebase Cloud Sync.
 */

import { store } from './store.js';
import { FirebaseSyncEngine } from './firebase-sync.js';
import { escapeHtml, uid, showToast } from './utils.js';
import { renderHomeView } from './views/home.js';
import { renderStudyView } from './views/study.js';
import { renderWorkoutsView } from './views/workouts.js';
import {
  bindDialogLightDismiss,
  openEditorModal,
  openSettingsModal,
  openSearchModal
} from './components/modals.js';

let currentRoute = 'home';
const expandedPages = new Set(['pg_welcome']);
let restInterval = null;
let restRemaining = 0;

// Initialize Firebase Sync Engine
const syncEngine = new FirebaseSyncEngine(store, (info) => {
  updateSyncUI(info);
});
store.setSyncAdapter(syncEngine);

function updateSyncUI({ status, text, user }) {
  const dots = [document.getElementById('sidebar-sync-dot'), document.getElementById('topbar-sync-dot')];
  const cls = status === 'synced' ? 'synced' : status === 'syncing' ? 'syncing' : status === 'error' ? 'error' : '';
  dots.forEach((d) => {
    if (d) d.className = `sync-dot ${cls}`;
  });

  const topText = document.getElementById('topbar-sync-text');
  const sideLabel = document.getElementById('sidebar-sync-label');
  const sideSub = document.getElementById('sidebar-sync-sub');

  if (topText) topText.textContent = text;
  if (sideLabel) sideLabel.textContent = user ? `${user.displayName || user.email}` : text === 'Local Only' ? 'Connect Cloud Sync' : text;
  if (sideSub) sideSub.textContent = user ? 'Cloud Synced' : 'Local Workspace';
}

const THEME_PREF_KEY = 'gaurav_os_theme_pref_v1';
const LUMINOUS_IDX_KEY = 'gaurav_os_luminous_idx_v1';

const LUMINOUS_THEMES = [
  { file: './assets/luminous/lum-16.jpg', name: 'Rose Quartz Dawn', tone: 'light' },
  { file: './assets/luminous/lum-32.jpg', name: 'Emerald Silk Flow', tone: 'rich' },
  { file: './assets/luminous/lum-29.jpg', name: 'Velvet Indigo Flow', tone: 'rich' },
  { file: './assets/luminous/lum-37.jpg', name: 'Coral Blush Haze', tone: 'rich' },
  { file: './assets/luminous/lum-03.jpg?v=23', name: 'Peony Peach Bloom', tone: 'light' },
  { file: './assets/luminous/lum-38.jpg', name: 'Sapphire Mist Haze', tone: 'rich' },
  { file: './assets/luminous/lum-24.jpg', name: 'Frosted Eucalyptus', tone: 'light' },
  { file: './assets/luminous/lum-33.jpg', name: 'Rosewood Silk Flow', tone: 'rich' },
  { file: './assets/luminous/lum-20.jpg', name: 'Lavender Dusk Grain', tone: 'rich' },
  { file: './assets/luminous/lum-39.jpg', name: 'Olive Pistachio Mist', tone: 'light' },
  { file: './assets/luminous/lum-13.jpg?v=23', name: 'Ocean Silk Contours', tone: 'light' },
  { file: './assets/luminous/lum-34.jpg', name: 'Amber Honey Silk', tone: 'light' },
  { file: './assets/luminous/lum-22.jpg', name: 'Sunset Coral Silk', tone: 'rich' },
  { file: './assets/luminous/lum-41.jpg', name: 'Ocean Mint Haze', tone: 'rich' },
  { file: './assets/luminous/lum-02.jpg?v=23', name: 'Azure Cloud Drift', tone: 'light' },
  { file: './assets/luminous/lum-36.jpg', name: 'Plum Berry Silk', tone: 'rich' },
  { file: './assets/luminous/lum-21.jpg', name: 'Matcha Cream Frost', tone: 'light' },
  { file: './assets/luminous/lum-07.jpg?v=23', name: 'Violet Silk Flow', tone: 'rich' },
  { file: './assets/luminous/lum-40.jpg', name: 'Sunset Peach Haze', tone: 'rich' },
  { file: './assets/luminous/lum-26.jpg', name: 'Champagne Amber Silk', tone: 'light' },
  { file: './assets/luminous/lum-23.jpg', name: 'Nordic Fjord Haze', tone: 'rich' },
  { file: './assets/luminous/lum-35.jpg', name: 'Teal Lagoon Silk', tone: 'rich' },
  { file: './assets/luminous/lum-30.jpg', name: 'Blush Contour Waves', tone: 'light' },
  { file: './assets/luminous/lum-19.jpg', name: 'Mint Breeze Aurora', tone: 'light' },
  { file: './assets/luminous/lum-12.jpg?v=23', name: 'Terracotta Dawn Grain', tone: 'rich' },
  { file: './assets/luminous/lum-31.jpg', name: 'Aqua Prism Ribbon', tone: 'light' },
  { file: './assets/luminous/lum-09.jpg?v=23', name: 'Cerulean Glass Wave', tone: 'rich' },
  { file: './assets/luminous/lum-01.jpg?v=23', name: 'Sakura Mist Aurora', tone: 'light' },
  { file: './assets/luminous/lum-27.jpg', name: 'Morning Dew Glass', tone: 'light' },
  { file: './assets/luminous/lum-11.jpg?v=23', name: 'Eucalyptus Cloud Grain', tone: 'rich' },
  { file: './assets/luminous/lum-18.jpg', name: 'Golden Apricot Glow', tone: 'light' },
  { file: './assets/luminous/lum-14.jpg?v=23', name: 'Sage Gold Contours', tone: 'light' },
  { file: './assets/luminous/lum-17.jpg', name: 'Glacier Iris Mist', tone: 'light' },
  { file: './assets/luminous/lum-10.jpg?v=23', name: 'Misty Lilac Haze', tone: 'rich' },
  { file: './assets/luminous/lum-04.jpg?v=23', name: 'Lagoon Jade Mist', tone: 'light' },
  { file: './assets/luminous/lum-08.jpg?v=23', name: 'Opal Rose Ribbon', tone: 'light' }
];

let currentLuminousIdx = 0;

function getSavedThemePref() {
  try {
    const saved = localStorage.getItem(THEME_PREF_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'luminous') return saved;
  } catch {}
  return store.state.profile.theme || 'light';
}

function selectLuminousBackdrop(idx) {
  const n = LUMINOUS_THEMES.length;
  currentLuminousIdx = ((idx % n) + n) % n;
  try {
    localStorage.setItem(LUMINOUS_IDX_KEY, String(currentLuminousIdx));
  } catch {}
  const item = LUMINOUS_THEMES[currentLuminousIdx];
  document.documentElement.style.setProperty('--luminous-bg-url', `url("${item.file}")`);
  document.documentElement.setAttribute('data-luminous-tone', item.tone || 'rich');
  const btn = document.getElementById('theme-toggle-btn');
  if (btn && document.documentElement.getAttribute('data-theme') === 'luminous') {
    btn.title = `Luminous (${currentLuminousIdx + 1}/${n} · ${item.name}) — click to switch`;
  }
  return { idx: currentLuminousIdx, total: n, ...item };
}

function advanceLuminousBackdrop() {
  let prev = -1;
  try {
    const raw = localStorage.getItem(LUMINOUS_IDX_KEY);
    if (raw !== null && raw !== '') prev = parseInt(raw, 10);
    if (Number.isNaN(prev)) prev = -1;
  } catch {}
  return selectLuminousBackdrop(prev + 1);
}

function getAllLuminousThemes() {
  return LUMINOUS_THEMES;
}

function getCurrentLuminousInfo() {
  const item = LUMINOUS_THEMES[currentLuminousIdx] || LUMINOUS_THEMES[0];
  return { idx: currentLuminousIdx, total: LUMINOUS_THEMES.length, ...item };
}

function applyTheme(themePref = 'light', { advance = false } = {}) {
  let effective = themePref;
  if (themePref === 'system') {
    effective = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  if (effective !== 'light' && effective !== 'dark' && effective !== 'luminous') {
    effective = 'light';
  }

  try {
    localStorage.setItem(THEME_PREF_KEY, effective);
  } catch {}

  document.documentElement.setAttribute('data-theme', effective);

  if (effective === 'luminous') {
    if (advance || !document.documentElement.style.getPropertyValue('--luminous-bg-url')) {
      advanceLuminousBackdrop();
    } else {
      const item = LUMINOUS_THEMES[currentLuminousIdx] || LUMINOUS_THEMES[0];
      document.documentElement.setAttribute('data-luminous-tone', item.tone || 'rich');
    }
  } else {
    document.documentElement.style.removeProperty('--luminous-bg-url');
    document.documentElement.removeAttribute('data-luminous-tone');
  }

  const icon = document.getElementById('theme-toggle-icon');
  const btn = document.getElementById('theme-toggle-btn');
  if (icon) {
    icon.textContent = effective === 'light' ? '☀️' : effective === 'dark' ? '🌙' : '✨';
  }
  if (btn) {
    const label =
      effective === 'luminous'
        ? `Luminous (${currentLuminousIdx + 1}/${LUMINOUS_THEMES.length}) — click to switch`
        : effective === 'dark'
          ? 'Dark Theme — click for Luminous'
          : 'Light Theme — click for Dark';
    btn.title = label;
  }
  syncScrollColorShift(true);
}

function setThemeMode(mode) {
  // Keep Firestore profile.theme compatible with existing deployed rules ('light' | 'dark' | 'system')
  // while persisting full 3-way preference ('light' | 'dark' | 'luminous') locally!
  if (mode === 'light' || mode === 'dark') {
    store.updateProfile({ theme: mode });
  }
  applyTheme(mode, { advance: mode === 'luminous' });
}

function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') || 'light';
  const next = cur === 'light' ? 'dark' : cur === 'dark' ? 'luminous' : 'light';
  setThemeMode(next);
  if (next === 'luminous') {
    const info = getCurrentLuminousInfo();
    showToast(`✨ Luminous Mode (${info.idx + 1}/${info.total} · ${info.name})`);
  } else {
    showToast(next === 'dark' ? '🌙 Dark Theme' : '☀️ Light Theme');
  }
}

// Rest Timer with Web Audio chime
function startRestTimer(seconds = 90) {
  clearInterval(restInterval);
  restRemaining = seconds;
  const pill = document.getElementById('rest-timer-pill');
  const display = document.getElementById('rest-timer-display');
  pill.hidden = false;

  const paint = () => {
    const m = Math.floor(restRemaining / 60);
    const s = restRemaining % 60;
    display.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };
  paint();
  showToast(`Rest timer started (${seconds}s)`);

  restInterval = setInterval(() => {
    restRemaining -= 1;
    if (restRemaining <= 0) {
      stopRestTimer();
      playSoftChime();
      showToast('Rest complete — time for your next set! 💪', 3500);
    } else {
      paint();
    }
  }, 1000);
}

function stopRestTimer() {
  clearInterval(restInterval);
  restInterval = null;
  restRemaining = 0;
  const pill = document.getElementById('rest-timer-pill');
  if (pill) pill.hidden = true;
}

function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ac = new AudioCtx();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ac.currentTime + 0.16);
    gain.gain.setValueAtTime(0.08, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + 0.36);
  } catch {}
}

function createPage(parentId = null) {
  const page = store.upsert('pages', {
    id: uid('pg'),
    title: 'Untitled',
    icon: '📄',
    cover: '',
    parentId: parentId || null,
    favorite: false,
    blocks: [{ id: uid('blk'), type: 'p', content: '', checked: false }]
  });
  if (parentId) expandedPages.add(parentId);
  navigate(`page:${page.id}`);
  showToast('New page created');
}

const ctx = {
  store,
  syncEngine,
  navigate,
  createPage,
  applyTheme,
  setThemeMode,
  getSavedThemePref,
  advanceLuminousBackdrop,
  selectLuminousBackdrop,
  getAllLuminousThemes,
  getCurrentLuminousInfo,
  startRestTimer,
  openModal: (kind, initial) => openEditorModal(kind, initial, ctx)
};

let lastScrollTintP = -1;

function syncScrollColorShift(force = false) {
  const viewContainer = document.getElementById('view-container');
  const tintMidEl = document.getElementById('scroll-tint-mid');
  const tintDeepEl = document.getElementById('scroll-tint-deep');
  if (!viewContainer || !tintMidEl || !tintDeepEl) return;

  const maxScroll = Math.max(1, viewContainer.scrollHeight - viewContainer.clientHeight);
  const p = Math.max(0, Math.min(1, viewContainer.scrollTop / maxScroll));
  if (!force && Math.abs(p - lastScrollTintP) < 0.008) return;
  lastScrollTintP = p;

  const isLuminous = document.documentElement.getAttribute('data-theme') === 'luminous';
  const maxIntensity = isLuminous ? 0.88 : 1;

  // Smooth bell wave peaking mid-page, gliding seamlessly into deep-scroll hue
  const mid = Math.sin(p * Math.PI) * maxIntensity;
  const deepRaw = Math.max(0, (p - 0.34) / 0.66);
  const deep = (deepRaw * deepRaw * (3 - 2 * deepRaw)) * maxIntensity;

  // Subtle GPU-composited sliding drift across the backdrop as you scroll
  const midX = (-3.2 * p).toFixed(2);
  const midY = (4.5 - 9.5 * p).toFixed(2);
  const deepX = (3.4 - 5.8 * p).toFixed(2);
  const deepY = (6.0 - 10.5 * p).toFixed(2);

  tintMidEl.style.opacity = mid.toFixed(3);
  tintMidEl.style.transform = `translate3d(${midX}%, ${midY}%, 0)`;
  tintDeepEl.style.opacity = deep.toFixed(3);
  tintDeepEl.style.transform = `translate3d(${deepX}%, ${deepY}%, 0)`;
}

function navigate(route, opts = {}) {
  currentRoute = route;
  // Close mobile sidebar drawer on navigate
  document.getElementById('app')?.classList.remove('mobile-sidebar-open');
  const vc = document.getElementById('view-container');
  if (vc) vc.scrollTop = 0;
  renderAll(opts);
  syncScrollColorShift(true);
}

function renderSidebar() {
  const state = store.state;
  const name = state.profile.displayName || 'Life OS';
  const wsName = document.getElementById('workspace-name');
  if (wsName) wsName.textContent = `${name}'s OS`;

  // Active nav highlight (desktop & mobile)
  document.querySelectorAll('[data-route]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.route === currentRoute);
  });

  // Open tasks badge
  const openCount = state.tasks.filter((t) => t.status !== 'done' && !t.completed).length;
  const badge = document.getElementById('nav-tasks-badge');
  if (badge) {
    badge.hidden = openCount === 0;
    badge.textContent = String(openCount);
  }

  // Favorites section
  const favs = state.pages.filter((p) => p.favorite);
  const favSec = document.getElementById('favorites-section');
  const favList = document.getElementById('sidebar-favorites-list');
  if (favSec && favList) {
    favSec.hidden = favs.length === 0;
    favList.innerHTML = favs
      .map(
        (p) => `
        <button class="nav-item ${currentRoute === `page:${p.id}` ? 'active' : ''}" data-nav-page="${escapeHtml(p.id)}">
          <span class="nav-icon">${escapeHtml(p.icon || '📄')}</span>
          <span class="nav-label">${escapeHtml(p.title || 'Untitled')}</span>
        </button>`
      )
      .join('');
    favList.querySelectorAll('[data-nav-page]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(`page:${btn.dataset.navPage}`));
    });
  }

  // Nested pages tree
  const treeEl = document.getElementById('sidebar-pages-tree');
  if (treeEl) {
    const pagesByParent = new Map();
    for (const p of state.pages) {
      const pid = p.parentId || '__root__';
      if (!pagesByParent.has(pid)) pagesByParent.set(pid, []);
      pagesByParent.get(pid).push(p);
    }

    const renderBranch = (parentKey, depth = 0) => {
      const list = pagesByParent.get(parentKey) || [];
      return list
        .map((p) => {
          const children = pagesByParent.get(p.id) || [];
          const hasChildren = children.length > 0;
          const isOpen = expandedPages.has(p.id);
          const isActive = currentRoute === `page:${p.id}`;
          return `
            <div>
              <div class="tree-row ${isActive ? 'active' : ''}" style="padding-left:${depth * 14}px;">
                <button class="tree-toggle ${hasChildren ? (isOpen ? 'open' : '') : 'leaf'}" data-tree-toggle="${escapeHtml(p.id)}" aria-label="Expand subpages">▶</button>
                <button class="tree-link" data-nav-page="${escapeHtml(p.id)}">
                  <span>${escapeHtml(p.icon || '📄')}</span>
                  <span class="nav-label">${escapeHtml(p.title || 'Untitled')}</span>
                </button>
                <button class="icon-btn xs tree-add-child" data-add-child="${escapeHtml(p.id)}" title="Add sub-page">+</button>
              </div>
              ${hasChildren && isOpen ? renderBranch(p.id, depth + 1) : ''}
            </div>
          `;
        })
        .join('');
    };

    treeEl.innerHTML = renderBranch('__root__', 0) || `<div class="muted" style="padding:6px 10px;font-size:12px;">No pages yet</div>`;

    treeEl.querySelectorAll('[data-nav-page]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(`page:${btn.dataset.navPage}`));
    });
    treeEl.querySelectorAll('[data-tree-toggle]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.treeToggle;
        if (expandedPages.has(id)) expandedPages.delete(id);
        else expandedPages.add(id);
        renderSidebar();
      });
    });
    treeEl.querySelectorAll('[data-add-child]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        createPage(btn.dataset.addChild);
      });
    });
  }
}

function renderBreadcrumbs() {
  const el = document.getElementById('topbar-breadcrumbs');
  if (!el) return;

  const routeMeta = {
    home: ['./assets/logo-app.jpg', 'Home'],
    study: ['./assets/logo-study.jpg', 'Study OS'],
    workouts: ['./assets/logo-life.jpg', 'Life OS · Workouts & BMI']
  };

  if (currentRoute.startsWith('page:')) {
    const id = currentRoute.slice(5);
    const chain = [];
    let cur = store.state.pages.find((p) => p.id === id);
    let guard = 0;
    while (cur && guard++ < 8) {
      chain.unshift(cur);
      cur = cur.parentId ? store.state.pages.find((p) => p.id === cur.parentId) : null;
    }
    el.innerHTML = chain
      .map(
        (p, idx) => `
        ${idx > 0 ? '<span class="crumb-sep">/</span>' : ''}
        <button class="crumb-btn ${idx === chain.length - 1 ? 'current' : ''}" data-crumb-page="${escapeHtml(p.id)}">
          <span>${escapeHtml(p.icon || '📄')}</span>
          <span>${escapeHtml(p.title || 'Untitled')}</span>
        </button>`
      )
      .join('');
    el.querySelectorAll('[data-crumb-page]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(`page:${btn.dataset.crumbPage}`));
    });
    return;
  }

  const [logoSrc, label] = routeMeta[currentRoute] || ['./assets/logo-app.jpg', 'Home'];
  el.innerHTML = `<span class="crumb-btn current"><img class="nav-logo-img" src="${logoSrc}" alt="" /><span>${label}</span></span>`;
}

function renderView() {
  const container = document.getElementById('view-container');
  if (!container) return;

  if (currentRoute === 'home') renderHomeView(container, ctx);
  else if (currentRoute === 'study') renderStudyView(container, ctx);
  else if (currentRoute === 'workouts') renderWorkoutsView(container, ctx);
  else renderHomeView(container, ctx);
}

function renderAll(opts = {}) {
  renderSidebar();
  renderBreadcrumbs();
  renderView(opts);
}

// Reactive store re-rendering — RAF-batched & route-filtered so 11 Firebase snapshot bursts coalesce into 1 silky frame!
let pendingRenderRaf = 0;
let pendingNeedsView = false;

function isChangeRelevantToRoute(changed) {
  if (!changed || changed === 'all' || changed === 'profile') return true;
  if (currentRoute === 'home') {
    return changed === 'studyBlocks' || changed === 'upscRecords' || changed === 'workouts' || changed === 'healthMetrics';
  }
  if (currentRoute === 'study') {
    return changed === 'studyBlocks' || changed === 'studyItems' || changed === 'upscRecords';
  }
  if (currentRoute === 'workouts') {
    return changed === 'workouts' || changed === 'healthMetrics';
  }
  return true;
}

store.subscribe((_state, changed) => {
  const activeEl = document.activeElement;
  const typingInPageEditor =
    currentRoute.startsWith('page:') &&
    changed === 'pages' &&
    activeEl &&
    (activeEl.classList.contains('block-input') || activeEl.id === 'page-title-input');

  if (!typingInPageEditor && isChangeRelevantToRoute(changed)) {
    pendingNeedsView = true;
  }

  if (!pendingRenderRaf) {
    pendingRenderRaf = requestAnimationFrame(() => {
      pendingRenderRaf = 0;
      const shouldRenderView = pendingNeedsView;
      pendingNeedsView = false;
      renderSidebar();
      renderBreadcrumbs();
      if (shouldRenderView) {
        const vc = document.getElementById('view-container');
        const prevScroll = vc ? vc.scrollTop : 0;
        renderView();
        if (vc && prevScroll > 0) vc.scrollTop = prevScroll;
      }
    });
  }
});

// Wire global UI shell controls
function initShell() {
  const initialTheme = getSavedThemePref();
  // On every app open / refresh while in Luminous mode, automatically shift to the next artwork!
  applyTheme(initialTheme, { advance: initialTheme === 'luminous' });

  const appShell = document.getElementById('app');
  document.getElementById('sidebar-collapse-btn')?.addEventListener('click', () => {
    if (window.innerWidth <= 768) appShell.classList.remove('mobile-sidebar-open');
    else appShell.classList.add('sidebar-collapsed');
  });

  document.getElementById('sidebar-expand-btn')?.addEventListener('click', () => {
    if (window.innerWidth <= 768) appShell.classList.add('mobile-sidebar-open');
    else appShell.classList.remove('sidebar-collapsed');
  });

  document.getElementById('sidebar-backdrop')?.addEventListener('click', () => {
    appShell.classList.remove('mobile-sidebar-open');
  });

  document.querySelectorAll('[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const route = btn.dataset.route;
      navigate(route, route === 'workouts' ? { autoFetchHealth: true } : {});
    });
  });

  document.getElementById('add-root-page-btn')?.addEventListener('click', () => createPage(null));
  document.getElementById('theme-toggle-btn')?.addEventListener('click', toggleTheme);
  document.getElementById('open-search-btn')?.addEventListener('click', () => openSearchModal(ctx));
  document.getElementById('open-settings-btn')?.addEventListener('click', () => openSettingsModal(ctx));
  document.getElementById('workspace-switcher')?.addEventListener('click', () => openSettingsModal(ctx));
  document.getElementById('open-sync-btn')?.addEventListener('click', () => openSettingsModal(ctx));
  document.getElementById('topbar-sync-pill')?.addEventListener('click', () => openSettingsModal(ctx));
  document.getElementById('rest-timer-stop')?.addEventListener('click', stopRestTimer);

  document.getElementById('topbar-quick-add')?.addEventListener('click', () => {
    if (currentRoute === 'study') openEditorModal('studyBlock', {}, ctx);
    else if (currentRoute === 'workouts') openEditorModal('workoutTemplate', {}, ctx);
    else openEditorModal('studyBlock', {}, ctx);
  });

  // Light-dismiss for all native dialogs
  ['search-dialog', 'editor-dialog', 'settings-dialog'].forEach((id) => {
    const dlg = document.getElementById(id);
    if (dlg) bindDialogLightDismiss(dlg);
  });

  // Global keyboard shortcuts (Ctrl+K for search, Ctrl+\ for sidebar)
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearchModal(ctx);
    } else if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
      e.preventDefault();
      appShell.classList.toggle('sidebar-collapsed');
    }
  });

  // Live Home clock tick
  setInterval(() => {
    const clk = document.getElementById('home-live-clock');
    if (clk) clk.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }, 15000);

  renderAll();
  syncEngine.init();

  // GPU-composited sliding scroll-triggered color transition (works smoothly across Light, Dark & Luminous!)
  const viewContainer = document.getElementById('view-container');
  if (viewContainer) {
    let scrollRaf = 0;
    viewContainer.addEventListener(
      'scroll',
      () => {
        if (!scrollRaf) {
          scrollRaf = requestAnimationFrame(() => {
            scrollRaf = 0;
            syncScrollColorShift(false);
          });
        }
      },
      { passive: true }
    );
    syncScrollColorShift(true);
  }

  // Register PWA service worker for offline gym access & phone install prompt
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

initShell();
