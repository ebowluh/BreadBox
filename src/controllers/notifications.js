import { appState } from '../core/state.js';

const VALID_TONES = new Set(['peach', 'sage', 'sand', 'rose', 'lavender', 'neutral']);
const MAX_VISIBLE = 4;
const DEFAULT_DURATION = 7000;

export function initNotifications() {
  const appEl = document.getElementById('app') || document.body;
  let stackEl = document.getElementById('dfNotifyStack');

  if (!stackEl) {
    stackEl = document.createElement('div');
    stackEl.id = 'dfNotifyStack';
    stackEl.className = 'df-notify-stack';
    stackEl.setAttribute('aria-live', 'polite');
    stackEl.setAttribute('aria-relevant', 'additions text');
    appEl.appendChild(stackEl);
  }

  const activeItems = new Map();
  let autoIdSeq = 0;

  function dismissNotification(id) {
    const entry = activeItems.get(id);
    if (!entry || entry.closing) return;
    entry.closing = true;
    clearTimeout(entry.timer);

    const { el } = entry;
    el.classList.add('is-leaving');

    let removed = false;
    const finalize = () => {
      if (removed) return;
      removed = true;
      activeItems.delete(id);
      el.remove();
    };

    el.addEventListener('transitionend', finalize, { once: true });
    setTimeout(finalize, 260);
  }

  function clearNotifications() {
    Array.from(activeItems.keys()).forEach((id) => dismissNotification(id));
  }

  function scheduleTimer(entry, duration) {
    clearTimeout(entry.timer);
    if (!duration || duration <= 0) return;

    entry.timer = setTimeout(() => {
      dismissNotification(entry.id);
    }, duration);

    if (entry.progressEl) {
      entry.progressEl.style.transition = 'none';
      entry.progressEl.style.transform = 'scaleX(1)';
      void entry.progressEl.offsetWidth;
      entry.progressEl.style.transition = `transform ${duration}ms linear`;
      entry.progressEl.style.transform = 'scaleX(0)';
    }
  }

  function showNotification(input = {}) {
    const opts = typeof input === 'string' ? { message: input } : input || {};
    const tone = VALID_TONES.has(opts.tone) ? opts.tone : 'peach';
    const duration = typeof opts.duration === 'number' ? opts.duration : DEFAULT_DURATION;
    const dismissible = opts.dismissible !== false;
    const id = opts.id ? String(opts.id) : `df_note_${++autoIdSeq}`;

    // Deduplicate by id: refresh content, tone, and pop animation instead of stacking duplicates
    const existing = activeItems.get(id);
    if (existing && !existing.closing) {
      existing.el.className = `df-notify-card tone-${tone}`;
      const titleEl = existing.el.querySelector('.df-notify-title');
      const msgEl = existing.el.querySelector('.df-notify-msg');
      if (titleEl) {
        titleEl.textContent = opts.title || '';
        titleEl.classList.toggle('hidden', !opts.title);
      }
      if (msgEl) {
        msgEl.textContent = opts.message || '';
        msgEl.classList.toggle('hidden', !opts.message);
      }
      existing.duration = duration;
      existing.el.classList.remove('is-pulsing');
      void existing.el.offsetWidth;
      existing.el.classList.add('is-pulsing');
      scheduleTimer(existing, duration);
      return id;
    }

    // Keep stack tidy
    while (activeItems.size >= MAX_VISIBLE) {
      const oldestKey = activeItems.keys().next().value;
      if (!oldestKey) break;
      dismissNotification(oldestKey);
      if (activeItems.get(oldestKey)?.closing) {
        activeItems.delete(oldestKey);
      }
    }

    const card = document.createElement('div');
    card.className = `df-notify-card tone-${tone} is-entering`;
    card.setAttribute('role', 'status');

    const content = document.createElement('div');
    content.className = 'df-notify-content';

    const titleEl = document.createElement('div');
    titleEl.className = `df-notify-title${opts.title ? '' : ' hidden'}`;
    titleEl.textContent = opts.title || '';

    const msgEl = document.createElement('div');
    msgEl.className = `df-notify-msg${opts.message ? '' : ' hidden'}`;
    msgEl.textContent = opts.message || '';

    content.appendChild(titleEl);
    content.appendChild(msgEl);

    if (opts.action && opts.action.label && typeof opts.action.onClick === 'function') {
      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = 'df-notify-action';
      actionBtn.textContent = opts.action.label;
      actionBtn.addEventListener('click', () => {
        opts.action.onClick();
        if (opts.action.dismissOnClick !== false) {
          dismissNotification(id);
        }
      });
      content.appendChild(actionBtn);
    }

    card.appendChild(content);

    if (dismissible) {
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'df-notify-close';
      closeBtn.title = 'Dismiss';
      closeBtn.setAttribute('aria-label', 'Dismiss notification');
      closeBtn.innerHTML = `
        <svg viewBox="0 0 12 12" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
          <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />
        </svg>
      `;
      closeBtn.addEventListener('click', () => dismissNotification(id));
      card.appendChild(closeBtn);
    }

    let progressEl = null;
    if (duration > 0) {
      const track = document.createElement('div');
      track.className = 'df-notify-progress-track';
      progressEl = document.createElement('div');
      progressEl.className = 'df-notify-progress-bar';
      track.appendChild(progressEl);
      card.appendChild(track);
    }

    const entry = {
      id,
      el: card,
      progressEl,
      duration,
      timer: 0,
      closing: false,
    };

    activeItems.set(id, entry);
    stackEl.prepend(card);

    requestAnimationFrame(() => {
      card.classList.remove('is-entering');
      scheduleTimer(entry, duration);
    });

    return id;
  }

  appState.actions.showNotification = showNotification;
  appState.actions.dismissNotification = dismissNotification;
  appState.actions.clearNotifications = clearNotifications;

  return { showNotification, dismissNotification, clearNotifications };
}