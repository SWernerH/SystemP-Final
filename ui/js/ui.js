// ============================================================================
// ui.js — View Layer (Observer)
// ============================================================================
//
// LAYER RULES (same as the tourism project):
//   1. This is the ONLY file allowed to touch the DOM.
//   2. This file MUST NOT fetch data or filter/transform anything.
//      It only renders what the dataService emits.
//   3. Communicate with the service ONLY through its public methods.
//
// ============================================================================

export function createUI(eventBus, dataService, rootEl) {

  // -------------------------------------------------------------------------
  // DOM element cache — resolved on mount, using data-role attributes.
  // -------------------------------------------------------------------------
  const els = {
    todayIcon:     null,
    todayTitle:    null,
    todayMsg:      null,
    todayBadge:    null,
    nextOccasion:  null,
    nextDate:      null,
    status:        null,
    statusText:    null,
    tabs:          null,   // NodeList of all tab buttons
    panels:        null,   // NodeList of all panel sections
  };

  const subscriptions = [];

  // -------------------------------------------------------------------------
  // RENDERERS — each one receives a payload from the dataService event.
  // -------------------------------------------------------------------------

  function renderToday({ isHoliday, occasion, message }) {
    if (isHoliday) {
      els.todayIcon.textContent  = '🎉';
      els.todayTitle.textContent = occasion;
      els.todayMsg.textContent   = message;
      els.todayBadge.textContent = 'Holiday Today ✓';
      els.todayBadge.className   = 'today-badge badge-yes';
    } else {
      els.todayIcon.textContent  = '💼';
      els.todayTitle.textContent = 'Not a holiday today';
      els.todayMsg.textContent   = message;
      els.todayBadge.textContent = 'Working Day';
      els.todayBadge.className   = 'today-badge badge-no';
    }
  }

  function renderNext({ occasion, date }) {
    els.nextOccasion.textContent = occasion;
    els.nextDate.textContent     = date;
  }

  // Render a grid of holiday cards into the target panel container.
  // Uses document.createElement — no innerHTML, no textContent shortcuts on structure.
  function renderHolidayGrid(panelRole, holidays) {
    const container = rootEl.querySelector(`[data-role="grid-${panelRole}"]`);
    if (!container) return;

    container.replaceChildren();

    if (!holidays || holidays.length === 0) {
      const empty = document.createElement('p');
      empty.className   = 'empty-state';
      empty.textContent = 'No holidays this period.';
      container.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    holidays.forEach((h) => fragment.appendChild(buildHolidayCard(h)));
    container.appendChild(fragment);
  }

  // Build one holiday card element from a holiday object.
  function buildHolidayCard(holiday) {
    const card = document.createElement('div');
    card.className = 'holiday-card';

    const occasion = document.createElement('div');
    occasion.className   = 'h-occasion';
    occasion.textContent = holiday.occasion;

    const date = document.createElement('div');
    date.className   = 'h-date';
    date.textContent = formatDate(holiday.date);

    const day = document.createElement('div');
    day.className   = 'h-day';
    day.textContent = holiday.day;

    card.appendChild(occasion);
    card.appendChild(date);
    card.appendChild(day);
    return card;
  }

  // Render a simple numbered list into the target list element.
  function renderSimpleList(listRole, items) {
    const list = rootEl.querySelector(`[data-role="list-${listRole}"]`);
    if (!list) return;

    list.replaceChildren();

    if (!items || items.length === 0) {
      const empty = document.createElement('p');
      empty.className   = 'empty-state';
      empty.textContent = 'Nothing found.';
      list.parentElement.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    items.forEach((text) => {
      const li = document.createElement('li');
      li.textContent = text;
      fragment.appendChild(li);
    });
    list.appendChild(fragment);
  }

  function showStatus(message, opts = {}) {
    els.statusText.textContent = message;
    els.status.classList.toggle('is-error', Boolean(opts.error));
  }

  // -------------------------------------------------------------------------
  // Pure helper — date formatting stays in UI since it only affects display.
  // -------------------------------------------------------------------------
  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-BZ', {
      day: 'numeric', month: 'long', year: 'numeric',
    });
  }

  // -------------------------------------------------------------------------
  // DOM EVENT HANDLERS — user input → service method calls
  // -------------------------------------------------------------------------

  function onTabClick(domEvent) {
    const tab = domEvent.target.closest('[data-role="tab"]');
    if (!tab) return;

    const panelId = tab.dataset.panel;

    // Update active tab styling.
    els.tabs.forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');

    // Show the matching panel, hide the rest.
    els.panels.forEach((p) => {
      if (p.id === panelId) {
        p.classList.add('active');
      } else {
        p.classList.remove('active');
      }
    });

    // Ask the service to load this panel (no-op if already loaded).
    dataService.loadPanel(panelId);
  }

  // -------------------------------------------------------------------------
  // SUBSCRIPTION WIRING
  // -------------------------------------------------------------------------

  function subscribe(eventName, handler) {
    eventBus.on(eventName, handler);
    subscriptions.push({ eventName, handler });
  }

  function wireSubscriptions() {
    subscribe('data:loading', () => {
      showStatus('Loading holiday data…');
    });

    subscribe('data:loadFailed', ({ message }) => {
      showStatus(`Failed to load: ${message}`, { error: true });
    });

    subscribe('data:loaded', () => {
      showStatus('Holiday data ready.');
    });

    subscribe('today:ready', (payload) => {
      renderToday(payload);
    });

    subscribe('next:ready', (payload) => {
      renderNext(payload);
    });

    subscribe('panel:ready', ({ panel, holidays }) => {
      renderHolidayGrid(panel, holidays);
    });

    subscribe('list:ready', ({ list, items }) => {
      renderSimpleList(list, items);
    });
  }

  // -------------------------------------------------------------------------
  // LIFECYCLE
  // -------------------------------------------------------------------------

  function mount() {
    els.todayIcon    = rootEl.querySelector('[data-role="today-icon"]');
    els.todayTitle   = rootEl.querySelector('[data-role="today-title"]');
    els.todayMsg     = rootEl.querySelector('[data-role="today-msg"]');
    els.todayBadge   = rootEl.querySelector('[data-role="today-badge"]');
    els.nextOccasion = rootEl.querySelector('[data-role="next-occasion"]');
    els.nextDate     = rootEl.querySelector('[data-role="next-date"]');
    els.status       = rootEl.querySelector('[data-role="status"]');
    els.statusText   = rootEl.querySelector('[data-role="status-text"]');
    els.tabs         = rootEl.querySelectorAll('[data-role="tab"]');
    els.panels       = rootEl.querySelectorAll('[data-role="panel"]');

    // Single delegated listener on the tabs nav.
    const tabsNav = rootEl.querySelector('.tabs');
    tabsNav.addEventListener('click', onTabClick);

    wireSubscriptions();
  }

  function unmount() {
    const tabsNav = rootEl.querySelector('.tabs');
    tabsNav.removeEventListener('click', onTabClick);

    subscriptions.forEach(({ eventName, handler }) => {
      eventBus.off(eventName, handler);
    });
    subscriptions.length = 0;
  }

  return Object.freeze({ mount, unmount });
}
