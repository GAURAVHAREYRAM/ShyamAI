/**
 * Notion-Style Block Page Editor with /Slash Commands & Nested Sub-Pages
 */

import { escapeHtml, uid, showToast } from '../utils.js';

const COVERS = ['', 'cover-slate', 'cover-sunset', 'cover-forest', 'cover-ocean', 'cover-ink'];
const QUICK_EMOJIS = ['📄', '✨', '📓', '🧠', '🏋️', '🥗', '🚀', '🎯', '📚', '💡', '🔥', '🗓️'];

const SLASH_COMMANDS = [
  { type: 'p', icon: 'T', name: 'Text', desc: 'Plain paragraph block' },
  { type: 'h1', icon: 'H1', name: 'Heading 1', desc: 'Large section heading' },
  { type: 'h2', icon: 'H2', name: 'Heading 2', desc: 'Medium section heading' },
  { type: 'h3', icon: 'H3', name: 'Heading 3', desc: 'Small section heading' },
  { type: 'todo', icon: '☑', name: 'To-do List', desc: 'Track tasks with checkboxes' },
  { type: 'bullet', icon: '•', name: 'Bulleted List', desc: 'Simple bullet point' },
  { type: 'callout', icon: '💡', name: 'Callout', desc: 'Highlighted info box' },
  { type: 'quote', icon: '❝', name: 'Quote', desc: 'Styled quote block' },
  { type: 'code', icon: '</>', name: 'Code Block', desc: 'Monospace snippet' },
  { type: 'divider', icon: '—', name: 'Divider', desc: 'Horizontal rule' }
];

let slashState = { open: false, blockIndex: -1, filter: '', selectedIdx: 0, pageId: null };
let saveDebounce = null;

export function renderPageView(container, pageId, ctx) {
  const { store, navigate, createPage } = ctx;
  const page = store.state.pages.find((p) => p.id === pageId);

  if (!page) {
    container.innerHTML = `
      <div class="page-wrap">
        <div class="callout">
          <span class="callout-icon">📄</span>
          <div>
            <strong>Page not found.</strong>
            <div class="muted">It may have been deleted. Create a new page from the sidebar.</div>
          </div>
        </div>
      </div>
    `;
    return;
  }

  const childPages = store.state.pages.filter((p) => p.parentId === page.id);
  const blocks = Array.isArray(page.blocks) && page.blocks.length
    ? page.blocks
    : [{ id: uid('blk'), type: 'p', content: '', checked: false }];

  // Keep local working copy for zero-lag typing
  let workingPage = { ...page, blocks: blocks.map((b) => ({ ...b })) };

  const persistPage = (immediate = false) => {
    clearTimeout(saveDebounce);
    const commit = () => store.upsert('pages', workingPage);
    if (immediate) commit();
    else saveDebounce = setTimeout(commit, 320);
  };

  container.innerHTML = `
    ${
      workingPage.cover
        ? `<div class="page-cover ${escapeHtml(workingPage.cover)}">
            <button class="btn btn-secondary btn-sm" id="cycle-cover-btn" style="backdrop-filter:blur(6px);">Change cover</button>
          </div>`
        : ''
    }
    <div class="page-wrap" style="max-width:780px;">
      <div class="page-header-controls">
        <button class="btn btn-ghost btn-sm" id="cycle-emoji-btn">Change icon</button>
        <button class="btn btn-ghost btn-sm" id="toggle-cover-btn">${workingPage.cover ? 'Change cover' : '+ Add cover'}</button>
        <button class="btn btn-ghost btn-sm" id="toggle-fav-btn">${workingPage.favorite ? '⭐ Favorited' : '☆ Favorite'}</button>
        <button class="btn btn-ghost btn-sm" id="add-subpage-btn">+ Sub-page</button>
        <button class="btn btn-ghost btn-sm" id="delete-page-btn" style="margin-left:auto;color:var(--danger);">Delete</button>
      </div>

      <div class="page-title-row">
        <button class="page-emoji-btn" id="page-emoji-trigger" title="Click to change icon">${escapeHtml(workingPage.icon || '📄')}</button>
        <input id="page-title-input" class="page-title-input" value="${escapeHtml(workingPage.title || '')}" placeholder="Untitled" />
      </div>

      ${
        childPages.length
          ? `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:18px;">
              ${childPages
                .map(
                  (cp) => `
                  <button class="btn btn-secondary btn-sm" data-open-child="${escapeHtml(cp.id)}">
                    <span>${escapeHtml(cp.icon || '📄')}</span>
                    <span>${escapeHtml(cp.title || 'Untitled')}</span>
                  </button>`
                )
                .join('')}
            </div>`
          : ''
      }

      <div id="blocks-list" class="blocks-list"></div>

      <div style="margin-top:14px;display:flex;gap:8px;align-items:center;">
        <button class="btn btn-ghost btn-sm" id="append-block-btn">+ Add block (or type / in any block)</button>
      </div>
    </div>
  `;

  const blocksContainer = container.querySelector('#blocks-list');

  function renderBlocks(focusIndex = null, caretAtEnd = true) {
    blocksContainer.innerHTML = workingPage.blocks
      .map((blk, idx) => {
        const placeholder =
          blk.type === 'h1' ? 'Heading 1' :
          blk.type === 'h2' ? 'Heading 2' :
          blk.type === 'h3' ? 'Heading 3' :
          blk.type === 'todo' ? 'To-do item...' :
          blk.type === 'bullet' ? 'List item...' :
          blk.type === 'callout' ? 'Callout text...' :
          blk.type === 'quote' ? 'Quote...' :
          blk.type === 'code' ? '// Code snippet...' :
          "Type '/' for commands...";

        const bodyInner =
          blk.type === 'divider'
            ? `<div class="block-divider-line"></div>`
            : `
              ${blk.type === 'todo' ? `<button class="notion-check ${blk.checked ? 'checked' : ''}" data-blk-check="${idx}" style="margin-top:4px;">${blk.checked ? '✓' : ''}</button>` : ''}
              ${blk.type === 'bullet' ? `<span class="block-bullet-dot">•</span>` : ''}
              ${blk.type === 'callout' ? `<span style="font-size:17px;line-height:1.5;">💡</span>` : ''}
              <textarea class="block-input" rows="1" data-blk-idx="${idx}" placeholder="${placeholder}">${escapeHtml(blk.content || '')}</textarea>
            `;

        return `
          <div class="block-row block-${escapeHtml(blk.type)} ${blk.checked ? 'checked' : ''}" data-row-idx="${idx}">
            <div class="block-controls">
              <button class="icon-btn xs" data-blk-slash="${idx}" title="Insert / change block type">+</button>
              <button class="icon-btn xs" data-blk-up="${idx}" title="Move up">↑</button>
              <button class="icon-btn xs danger" data-blk-del="${idx}" title="Delete block">✕</button>
            </div>
            <div class="block-body">${bodyInner}</div>
          </div>
        `;
      })
      .join('');

    // Auto-size all textareas and wire events
    blocksContainer.querySelectorAll('.block-input').forEach((ta) => {
      autoResize(ta);
      const idx = Number(ta.dataset.blkIdx);

      ta.addEventListener('input', () => {
        autoResize(ta);
        workingPage.blocks[idx].content = ta.value;
        persistPage(false);

        // Slash command detection
        if (ta.value.startsWith('/')) {
          const rect = ta.getBoundingClientRect();
          openSlashMenu(idx, ta.value.slice(1), rect);
        } else if (slashState.open && slashState.blockIndex === idx) {
          closeSlashMenu();
        }
      });

      ta.addEventListener('keydown', (e) => {
        // Slash menu keyboard navigation
        if (slashState.open && slashState.blockIndex === idx) {
          const opts = getFilteredSlashOptions();
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            slashState.selectedIdx = (slashState.selectedIdx + 1) % Math.max(1, opts.length);
            renderSlashMenu();
            return;
          }
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            slashState.selectedIdx = (slashState.selectedIdx - 1 + opts.length) % Math.max(1, opts.length);
            renderSlashMenu();
            return;
          }
          if (e.key === 'Enter' && opts.length) {
            e.preventDefault();
            applySlashCommand(idx, opts[slashState.selectedIdx].type);
            return;
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            closeSlashMenu();
            return;
          }
        }

        if (e.key === 'Enter' && !e.shiftKey && workingPage.blocks[idx].type !== 'code') {
          e.preventDefault();
          const cur = workingPage.blocks[idx];
          // Empty todo/bullet reverts to paragraph
          if ((cur.type === 'todo' || cur.type === 'bullet') && !cur.content.trim()) {
            cur.type = 'p';
            persistPage(true);
            renderBlocks(idx, true);
            return;
          }
          const nextType = cur.type === 'todo' || cur.type === 'bullet' ? cur.type : 'p';
          workingPage.blocks.splice(idx + 1, 0, {
            id: uid('blk'),
            type: nextType,
            content: '',
            checked: false
          });
          persistPage(true);
          renderBlocks(idx + 1, true);
        } else if (e.key === 'Backspace' && ta.value === '' && workingPage.blocks.length > 1) {
          e.preventDefault();
          workingPage.blocks.splice(idx, 1);
          persistPage(true);
          renderBlocks(Math.max(0, idx - 1), true);
        } else if (e.key === 'ArrowUp' && ta.selectionStart === 0 && idx > 0) {
          const prev = blocksContainer.querySelector(`textarea[data-blk-idx="${idx - 1}"]`);
          if (prev) {
            e.preventDefault();
            prev.focus();
          }
        } else if (e.key === 'ArrowDown' && ta.selectionStart === ta.value.length && idx < workingPage.blocks.length - 1) {
          const next = blocksContainer.querySelector(`textarea[data-blk-idx="${idx + 1}"]`);
          if (next) {
            e.preventDefault();
            next.focus();
          }
        }
      });
    });

    blocksContainer.querySelectorAll('[data-blk-check]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.blkCheck);
        workingPage.blocks[idx].checked = !workingPage.blocks[idx].checked;
        persistPage(true);
        renderBlocks();
      });
    });

    blocksContainer.querySelectorAll('[data-blk-slash]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.blkSlash);
        openSlashMenu(idx, '', btn.getBoundingClientRect());
      });
    });

    blocksContainer.querySelectorAll('[data-blk-up]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.blkUp);
        if (idx <= 0) return;
        const [moved] = workingPage.blocks.splice(idx, 1);
        workingPage.blocks.splice(idx - 1, 0, moved);
        persistPage(true);
        renderBlocks(idx - 1, true);
      });
    });

    blocksContainer.querySelectorAll('[data-blk-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.blkDel);
        if (workingPage.blocks.length <= 1) {
          workingPage.blocks[0] = { id: uid('blk'), type: 'p', content: '', checked: false };
        } else {
          workingPage.blocks.splice(idx, 1);
        }
        persistPage(true);
        renderBlocks(Math.max(0, idx - 1), true);
      });
    });

    if (focusIndex !== null) {
      const target = blocksContainer.querySelector(`textarea[data-blk-idx="${focusIndex}"]`);
      if (target) {
        target.focus();
        if (caretAtEnd) {
          const len = target.value.length;
          target.setSelectionRange(len, len);
        }
      }
    }
  }

  function getFilteredSlashOptions() {
    const q = slashState.filter.trim().toLowerCase();
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (c) => c.name.toLowerCase().includes(q) || c.type.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q)
    );
  }

  function openSlashMenu(blockIndex, filter, rect) {
    slashState = { open: true, blockIndex, filter, selectedIdx: 0, pageId: workingPage.id };
    const menu = document.getElementById('slash-menu');
    menu.hidden = false;
    const top = Math.min(window.innerHeight - 320, rect.bottom + 6);
    const left = Math.min(window.innerWidth - 280, Math.max(12, rect.left));
    menu.style.top = `${Math.max(12, top)}px`;
    menu.style.left = `${left}px`;
    renderSlashMenu();
  }

  function renderSlashMenu() {
    const menu = document.getElementById('slash-menu');
    const opts = getFilteredSlashOptions();
    if (!opts.length) {
      menu.innerHTML = `<div class="slash-menu-title">No matching block</div>`;
      return;
    }
    menu.innerHTML = `
      <div class="slash-menu-title">Turn into / Insert block</div>
      ${opts
        .map(
          (opt, i) => `
          <button class="slash-option ${i === slashState.selectedIdx ? 'selected' : ''}" data-slash-type="${opt.type}">
            <span class="slash-opt-icon">${opt.icon}</span>
            <div>
              <div class="slash-opt-name">${opt.name}</div>
              <div class="slash-opt-desc">${opt.desc}</div>
            </div>
          </button>`
        )
        .join('')}
    `;
    menu.querySelectorAll('[data-slash-type]').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        applySlashCommand(slashState.blockIndex, btn.dataset.slashType);
      });
    });
  }

  function applySlashCommand(blockIdx, type) {
    closeSlashMenu();
    const blk = workingPage.blocks[blockIdx];
    if (!blk) return;
    blk.type = type;
    if (blk.content.startsWith('/')) blk.content = '';
    if (type === 'divider') {
      blk.content = '';
      workingPage.blocks.splice(blockIdx + 1, 0, { id: uid('blk'), type: 'p', content: '', checked: false });
      persistPage(true);
      renderBlocks(blockIdx + 1, true);
      return;
    }
    persistPage(true);
    renderBlocks(blockIdx, true);
  }

  function closeSlashMenu() {
    slashState.open = false;
    const menu = document.getElementById('slash-menu');
    if (menu) menu.hidden = true;
  }

  // Page header controls
  const titleInput = container.querySelector('#page-title-input');
  titleInput?.addEventListener('input', () => {
    workingPage.title = titleInput.value;
    persistPage(false);
  });

  const cycleEmoji = () => {
    const idx = QUICK_EMOJIS.indexOf(workingPage.icon);
    workingPage.icon = QUICK_EMOJIS[(idx + 1) % QUICK_EMOJIS.length];
    persistPage(true);
  };
  container.querySelector('#cycle-emoji-btn')?.addEventListener('click', cycleEmoji);
  container.querySelector('#page-emoji-trigger')?.addEventListener('click', cycleEmoji);

  const cycleCover = () => {
    const idx = COVERS.indexOf(workingPage.cover || '');
    workingPage.cover = COVERS[(idx + 1) % COVERS.length];
    persistPage(true);
  };
  container.querySelector('#toggle-cover-btn')?.addEventListener('click', cycleCover);
  container.querySelector('#cycle-cover-btn')?.addEventListener('click', cycleCover);

  container.querySelector('#toggle-fav-btn')?.addEventListener('click', () => {
    workingPage.favorite = !workingPage.favorite;
    persistPage(true);
  });

  container.querySelector('#add-subpage-btn')?.addEventListener('click', () => {
    createPage(workingPage.id);
  });

  container.querySelectorAll('[data-open-child]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(`page:${btn.dataset.openChild}`));
  });

  container.querySelector('#delete-page-btn')?.addEventListener('click', () => {
    // Reparent children to this page's parent so nothing is orphaned
    for (const child of childPages) {
      store.upsert('pages', { ...child, parentId: workingPage.parentId || null });
    }
    store.remove('pages', workingPage.id);
    showToast('Page deleted');
    navigate('home');
  });

  container.querySelector('#append-block-btn')?.addEventListener('click', () => {
    workingPage.blocks.push({ id: uid('blk'), type: 'p', content: '', checked: false });
    persistPage(true);
    renderBlocks(workingPage.blocks.length - 1, true);
  });

  // Dismiss slash menu on outside click
  const onDocClick = (e) => {
    if (slashState.open && !e.target.closest('#slash-menu') && !e.target.closest('[data-blk-slash]')) {
      closeSlashMenu();
    }
  };
  document.addEventListener('click', onDocClick, { once: false });

  renderBlocks();
}

function autoResize(ta) {
  ta.style.height = 'auto';
  ta.style.height = `${ta.scrollHeight}px`;
}
