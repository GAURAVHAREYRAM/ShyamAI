/**
 * Unique Custom Duotone Gradient Glass SVG Icons
 * Replaces default OS emojis with sleek, bespoke jewel-toned vector badges.
 */

const ICON_DEFS = {
  blocks: {
    grad: ['#6366f1', '#06b6d4'],
    svg: `
      <rect x="3" y="3" width="8" height="8" rx="2.5" fill="url(#__G__)" opacity="0.92"/>
      <rect x="13" y="3" width="8" height="8" rx="2.5" fill="url(#__G__)" opacity="0.48"/>
      <rect x="3" y="13" width="8" height="8" rx="2.5" fill="url(#__G__)" opacity="0.48"/>
      <rect x="13" y="13" width="8" height="8" rx="2.5" fill="url(#__G__)" opacity="0.92"/>
    `
  },
  focus: {
    grad: ['#8b5cf6', '#ec4899'],
    svg: `
      <circle cx="12" cy="13" r="8" fill="url(#__G__)" opacity="0.22"/>
      <circle cx="12" cy="13" r="8" fill="none" stroke="url(#__G__)" stroke-width="2.1"/>
      <path d="M9.5 2.5h5M12 13l3.2-3.2M12 5v1.6" stroke="url(#__G__)" stroke-width="2.1" stroke-linecap="round"/>
      <circle cx="12" cy="13" r="1.4" fill="url(#__G__)"/>
    `
  },
  syllabus: {
    grad: ['#06b6d4', '#10b981'],
    svg: `
      <path d="M3.5 6.2C3.5 5.1 4.4 4.3 5.5 4.5c2.4.4 4.7 1.3 6.5 2.7 1.8-1.4 4.1-2.3 6.5-2.7 1.1-.2 2 .6 2 1.7v11.1c0 .9-.7 1.7-1.6 1.8-2.3.3-4.6 1.1-6.9 2.4-2.3-1.3-4.6-2.1-6.9-2.4-.9-.1-1.6-.9-1.6-1.8V6.2Z" fill="url(#__G__)" opacity="0.22" stroke="url(#__G__)" stroke-width="1.9" stroke-linejoin="round"/>
      <path d="M12 7.2v14.2M7 9.4l2.4.8M17 9.4l-2.4.8" stroke="url(#__G__)" stroke-width="1.8" stroke-linecap="round"/>
    `
  },
  exams: {
    grad: ['#f43f5e', '#f59e0b'],
    svg: `
      <circle cx="12" cy="12" r="9" fill="url(#__G__)" opacity="0.18" stroke="url(#__G__)" stroke-width="1.9"/>
      <circle cx="12" cy="12" r="5.2" fill="none" stroke="url(#__G__)" stroke-width="1.9" opacity="0.8"/>
      <circle cx="12" cy="12" r="2" fill="url(#__G__)"/>
      <path d="M16.5 7.5L20.5 3.5" stroke="url(#__G__)" stroke-width="2" stroke-linecap="round"/>
    `
  },
  report: {
    grad: ['#f59e0b', '#10b981'],
    svg: `
      <rect x="3.5" y="13" width="4" height="7.5" rx="1.6" fill="url(#__G__)" opacity="0.55"/>
      <rect x="10" y="8.5" width="4" height="12" rx="1.6" fill="url(#__G__)" opacity="0.8"/>
      <rect x="16.5" y="4" width="4" height="16.5" rx="1.6" fill="url(#__G__)"/>
      <path d="M4.5 9.5l5.5-4 4 2.2 5-4.2" fill="none" stroke="url(#__G__)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
    `
  },
  workout: {
    grad: ['#10b981', '#3b82f6'],
    svg: `
      <rect x="2.5" y="8.5" width="3.2" height="7" rx="1.4" fill="url(#__G__)" opacity="0.7"/>
      <rect x="5.7" y="6.2" width="3.2" height="11.6" rx="1.4" fill="url(#__G__)"/>
      <rect x="15.1" y="6.2" width="3.2" height="11.6" rx="1.4" fill="url(#__G__)"/>
      <rect x="18.3" y="8.5" width="3.2" height="7" rx="1.4" fill="url(#__G__)" opacity="0.7"/>
      <path d="M9 12h6" stroke="url(#__G__)" stroke-width="2.6" stroke-linecap="round"/>
    `
  },
  bmi: {
    grad: ['#06b6d4', '#10b981'],
    svg: `
      <rect x="3.5" y="4" width="17" height="16" rx="4.5" fill="url(#__G__)" opacity="0.2" stroke="url(#__G__)" stroke-width="1.9"/>
      <path d="M7.5 13.5a4.5 4.5 0 0 1 9 0" fill="none" stroke="url(#__G__)" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M12 13.5l2.6-3.2" stroke="url(#__G__)" stroke-width="2" stroke-linecap="round"/>
      <circle cx="12" cy="13.5" r="1.4" fill="url(#__G__)"/>
    `
  },
  split: {
    grad: ['#8b5cf6', '#3b82f6'],
    svg: `
      <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" fill="url(#__G__)" opacity="0.18" stroke="url(#__G__)" stroke-width="1.9"/>
      <path d="M3.5 9.8h17M8 3.2v3.2M16 3.2v3.2" stroke="url(#__G__)" stroke-width="1.9" stroke-linecap="round"/>
      <circle cx="8.5" cy="14" r="1.3" fill="url(#__G__)"/>
      <circle cx="12" cy="14" r="1.3" fill="url(#__G__)"/>
      <circle cx="15.5" cy="14" r="1.3" fill="url(#__G__)"/>
    `
  },
  trophy: {
    grad: ['#f59e0b', '#ec4899'],
    svg: `
      <path d="M7 4.5h10v5.5a5 5 0 0 1-10 0V4.5Z" fill="url(#__G__)" opacity="0.25" stroke="url(#__G__)" stroke-width="1.9" stroke-linejoin="round"/>
      <path d="M7 6.5H4.2a2.2 2.2 0 0 0 0 4.4H7M17 6.5h2.8a2.2 2.2 0 0 1 0 4.4H17M12 15v4M8.5 19.5h7" stroke="url(#__G__)" stroke-width="1.9" stroke-linecap="round"/>
    `
  },
  clock: {
    grad: ['#6366f1', '#ec4899'],
    svg: `
      <circle cx="12" cy="12" r="8.5" fill="url(#__G__)" opacity="0.2" stroke="url(#__G__)" stroke-width="1.9"/>
      <path d="M12 7.5V12l3.2 2" stroke="url(#__G__)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    `
  },
  upsc: {
    grad: ['#6366f1', '#10b981'],
    svg: `
      <path d="M12 3L3 7.5l9 4.5 9-4.5L12 3Z" fill="url(#__G__)" opacity="0.28" stroke="url(#__G__)" stroke-width="1.9" stroke-linejoin="round"/>
      <path d="M5.5 10.5v5.5c0 1.6 2.9 3 6.5 3s6.5-1.4 6.5-3v-5.5" fill="none" stroke="url(#__G__)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M20.5 8.5v5.5" stroke="url(#__G__)" stroke-width="1.9" stroke-linecap="round"/>
    `
  },
  forecast: {
    grad: ['#06b6d4', '#8b5cf6'],
    svg: `
      <path d="M3.5 17.5l5-5 4 3.5 7.5-8.5" fill="none" stroke="url(#__G__)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M15.5 7.5H20V12" fill="none" stroke="url(#__G__)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="8.5" cy="12.5" r="1.6" fill="url(#__G__)"/>
      <circle cx="12.5" cy="16" r="1.6" fill="url(#__G__)"/>
    `
  },
  carryover: {
    grad: ['#f59e0b', '#ec4899'],
    svg: `
      <path d="M4 12a8 8 0 0 1 13.6-5.7L20 8.5" fill="none" stroke="url(#__G__)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M20 4.5v4h-4" fill="none" stroke="url(#__G__)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M20 12a8 8 0 0 1-13.6 5.7L4 15.5" fill="none" stroke="url(#__G__)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    `
  }
};

let uidCounter = 0;

export function uiIcon(name, size = 18) {
  const def = ICON_DEFS[name] || ICON_DEFS.blocks;
  const gid = `ico_${name}_${++uidCounter}`;
  const body = def.svg.replaceAll('__G__', gid);
  return `<span class="ui-icon-chip" data-ico="${name}" style="--ico-size:${size}px;background:linear-gradient(135deg,${def.grad[0]}24,${def.grad[1]}1c);border-color:${def.grad[0]}45;"><svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><defs><linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${def.grad[0]}"/><stop offset="100%" stop-color="${def.grad[1]}"/></linearGradient></defs>${body}</svg></span>`;
}
