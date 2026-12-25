/**
 * Life OS — Main Application Controller
 * Routes views, manages nested Notion sidebar tree, theme, rest timer,
 * keyboard shortcuts, and Firebase Cloud Sync.
 */

import { store } from './store.js';
import { FirebaseSyncEngine } from './firebase-sync.js';
import { escapeHtml, uid, showToast } from './utils.js';
import { renderHomeView } from './views/home.js';
import { renderTimetableView } from './views/timetable.js';
import { renderStudyView } from './views/study.js';
import { renderWorkoutsView } from './views/workouts.js';
import { renderTasksView } from './views/tasks.js';
import { renderPageView } from './views/pages.js';
import { renderCalendarView } from './views/calendar.js';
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

function applyTheme(themePref = 'light') {
  let effective = themePref;
  if (themePref === 'system') {
    effective = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.setAttribute('data-theme', effective);
  const icon = document.getElementById('theme-toggle-icon');
  if (icon) icon.textContent = effective === 'dark' ? '☀️' : '🌙';
}

function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const next = cur === 'dark' ? 'light' : 'dark';
  store.updateProfile({ theme: next });
  applyTheme(next);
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
  startRestTimer,
  openModal: (kind, initial) => openEditorModal(kind, initial, ctx)
};

function navigate(route, opts = {}) {
  currentRoute = route;
  // Close mobile sidebar drawer on navigate
  document.getElementById('app')?.classList.remove('mobile-sidebar-open');
  renderAll(opts);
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

// Reactive store re-rendering (skip full page re-render while actively typing inside a page block!)
store.subscribe((_state, changed) => {
  renderSidebar();
  renderBreadcrumbs();
  const activeEl = document.activeElement;
  const typingInPageEditor =
    currentRoute.startsWith('page:') &&
    changed === 'pages' &&
    activeEl &&
    (activeEl.classList.contains('block-input') || activeEl.id === 'page-title-input');
  if (!typingInPageEditor) {
    renderView();
  }
});

// Wire global UI shell controls
function initShell() {
  applyTheme(store.state.profile.theme || 'light');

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

  // Scroll-triggered ambient background color transition (60fps rAF)
  const viewContainer = document.getElementById('view-container');
  if (viewContainer) {
    let scrollRaf = 0;
    const updateScrollTint = () => {
      scrollRaf = 0;
      const maxScroll = Math.max(1, viewContainer.scrollHeight - viewContainer.clientHeight);
      const p = Math.max(0, Math.min(1, viewContainer.scrollTop / maxScroll));
      // Smoothly cross-fade from Cool Indigo (0) -> Magenta/Coral (0.5) -> Emerald/Cyan (1.0)
      const mid = p <= 0.5 ? p * 2 : (1 - p) * 2;
      const deep = Math.max(0, (p - 0.42) / 0.58);
      document.documentElement.style.setProperty('--scroll-mid', mid.toFixed(3));
      document.documentElement.style.setProperty('--scroll-deep', deep.toFixed(3));
    };
    viewContainer.addEventListener(
      'scroll',
      () => {
        if (!scrollRaf) scrollRaf = requestAnimationFrame(updateScrollTint);
      },
      { passive: true }
    );
  }

  // Register PWA service worker for offline gym access & phone install prompt
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

initShell();
