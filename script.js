/**
 * script.js — To-Do List Life Dashboard
 *
 * Module structure (IIFE pattern):
 *   1. uuid             — unique ID helper
 *   2. StorageService   — localStorage wrapper (get / set / remove)
 *   3. ThemeModule      — reads/writes theme key, toggles data-theme on <html>
 *   4. GreetingModule   — (added in later task)
 *   5. TimerModule      — (added in later task)
 *   6. TaskModule       — (added in later task)
 *   7. QuickLinksModule — (added in later task)
 *   8. App              — (added in later task)
 */

'use strict';

/* =============================================================
   1. UUID Helper
   Uses crypto.randomUUID() when available; falls back to a
   timestamp + random base-36 string for older environments.
   ============================================================= */
const uuid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2);


/* =============================================================
   2. StorageService
   Thin wrapper around localStorage with JSON serialisation.
   All three methods are wrapped in try/catch so the app
   continues to work (in-memory only) when localStorage is
   unavailable or returns malformed JSON. (Requirement 7.4)
   ============================================================= */
const StorageService = (() => {
  /**
   * Retrieve and JSON-parse a value from localStorage.
   * Returns `fallback` when the key is absent or JSON is malformed.
   *
   * @param {string} key
   * @param {*} fallback
   * @returns {*}
   */
  const get = (key, fallback = null) => {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  };

  /**
   * JSON-stringify `value` and write it to localStorage.
   * Fails silently when localStorage is unavailable.
   *
   * @param {string} key
   * @param {*} value
   */
  const set = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* localStorage unavailable — fail silently */
    }
  };

  /**
   * Remove a key from localStorage.
   * Fails silently when localStorage is unavailable.
   *
   * @param {string} key
   */
  const remove = (key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      /* localStorage unavailable — fail silently */
    }
  };

  return { get, set, remove };
})();


/* =============================================================
   3. ThemeModule
   Manages the light/dark colour scheme.
   - init(): reads stored theme (default "light"), applies it to
     <html data-theme>, updates the toggle button icon, and wires
     the #theme-toggle click event.
   - toggle(): flips the active theme, persists the new value via
     StorageService, and updates the DOM.
   (Requirements 6.1 – 6.5)
   ============================================================= */
const ThemeModule = (() => {
  const STORAGE_KEY = 'theme';
  const DEFAULT_THEME = 'light';

  /**
   * Set data-theme on <html> and update the toggle button icon.
   * ☀️ is shown when dark mode is active (click to switch to light).
   * 🌙 is shown when light mode is active (click to switch to dark).
   *
   * @param {'light'|'dark'} theme
   */
  const applyTheme = (theme) => {
    document.documentElement.dataset.theme = theme;
    const btn = document.getElementById('theme-toggle');
    if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
  };

  /**
   * Read the persisted theme preference and apply it; wire the
   * toggle button click event. (Requirements 6.1, 6.3)
   */
  const init = () => {
    const saved = StorageService.get(STORAGE_KEY, DEFAULT_THEME);
    applyTheme(saved);
    const btn = document.getElementById('theme-toggle');
    if (btn) btn.addEventListener('click', toggle);
  };

  /**
   * Flip the active theme between "light" and "dark", persist the
   * new value, and update the DOM. (Requirements 6.2, 6.4, 6.5)
   */
  const toggle = () => {
    const current = document.documentElement.dataset.theme || DEFAULT_THEME;
    const next = current === 'light' ? 'dark' : 'light';
    StorageService.set(STORAGE_KEY, next);
    applyTheme(next);
  };

  return { init, toggle };
})();


/* =============================================================
   4. GreetingModule
   Drives the live clock, date display, and contextual greeting.
   - formatTime(date): returns padded "HH:MM:SS" string.
   - formatDate(date): returns full locale date string (en-GB).
   - getGreeting(hour): lookup table returning one of four greetings.
   - tick(): updates #clock, #date-display, and #greeting in the DOM.
   - init(): runs tick() immediately, then schedules a 1 000 ms interval.
   (Requirements 1.1 – 1.6)
   ============================================================= */
const GreetingModule = (() => {
  /**
   * Format a Date as a zero-padded HH:MM:SS string.
   * Each component is padded to 2 digits. (Requirement 1.1)
   *
   * @param {Date} date
   * @returns {string}  e.g. "09:05:03"
   */
  const formatTime = (date) => {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    const ss = String(date.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  };

  /**
   * Format a Date as a full locale date string (en-GB).
   * Example output: "Monday, 14 July 2025". (Requirement 1.2)
   *
   * @param {Date} date
   * @returns {string}
   */
  const formatDate = (date) =>
    date.toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

  /**
   * Derive the contextual greeting from the current hour (0–23).
   * Lookup table:
   *   05–11 → "Good Morning"   (Requirement 1.3)
   *   12–16 → "Good Afternoon" (Requirement 1.4)
   *   17–20 → "Good Evening"   (Requirement 1.5)
   *   21–23, 0–4 → "Good Night" (Requirement 1.6)
   *
   * @param {number} hour  Integer in [0, 23]
   * @returns {string}
   */
  const getGreeting = (hour) => {
    if (hour >= 5  && hour <= 11) return 'Good Morning';
    if (hour >= 12 && hour <= 16) return 'Good Afternoon';
    if (hour >= 17 && hour <= 20) return 'Good Evening';
    return 'Good Night'; // covers 21-23 and 0-4
  };

  /**
   * Read the current time, update #clock, #date-display, and #greeting.
   * Called once immediately on init and then every 1 000 ms.
   */
  const tick = () => {
    const now = new Date();
    const clockEl = document.getElementById('clock');
    const dateEl  = document.getElementById('date-display');
    const greetEl = document.getElementById('greeting');

    if (clockEl) clockEl.textContent = formatTime(now);
    if (dateEl)  dateEl.textContent  = formatDate(now);
    if (greetEl) greetEl.textContent = getGreeting(now.getHours());
  };

  /**
   * Kick off the clock: run one tick immediately so the display is
   * populated before the first interval fires, then schedule
   * subsequent ticks at 1 000 ms intervals. (Requirements 1.1 – 1.6)
   */
  const init = () => {
    tick();
    setInterval(tick, 1000);
  };

  return { init, formatTime, formatDate, getGreeting };
})();


/* =============================================================
   5. TimerModule
   Manages a countdown timer with a three-state machine:
     idle ──[start]──► running ──[stop]──► paused
      ▲                   │                  │
      └──────[reset]──────┘   ──[start]──► running
      └──────────────────[reset]────────────┘
     running ──[00:00 reached]──► idle + notification/alert

   Public API: { init, start, stop, reset, formatDisplay }
   (Requirements 2.1, 2.3, 2.4, 2.5, 2.6, 2.7)
   ============================================================= */
const TimerModule = (() => {
  const STORAGE_KEY = 'timerDuration';
  const DEFAULT_DURATION_MIN = 25;

  /* ── internal state ── */
  let state = 'idle';          // 'idle' | 'running' | 'paused'
  let configuredDuration = DEFAULT_DURATION_MIN; // minutes, from storage
  let remainingSeconds = configuredDuration * 60;
  let intervalId = null;

  /* ── helpers ── */

  /**
   * Convert a non-negative integer number of seconds to a "MM:SS" string.
   * Both parts are zero-padded to two digits.
   *
   * @param {number} totalSeconds  Non-negative integer
   * @returns {string}             e.g. "25:00", "09:07", "00:00"
   */
  const formatDisplay = (totalSeconds) => {
    const s = Math.max(0, Math.floor(totalSeconds));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  /**
   * Write `remainingSeconds` to `#timer-display`.
   */
  const updateDisplay = () => {
    const el = document.getElementById('timer-display');
    if (el) el.textContent = formatDisplay(remainingSeconds);
  };

  /**
   * Clear the running interval if one exists.
   */
  const clearTick = () => {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  };

  /* ── expiry ── */

  /**
   * Called when the countdown reaches 00:00.
   * Transitions to idle, clears the interval, and notifies the user.
   * (Requirement 2.7)
   */
  const onExpiry = () => {
    clearTick();
    state = 'idle';
    updateDisplay();

    if (typeof Notification !== 'undefined') {
      Notification.requestPermission().then((permission) => {
        if (permission === 'granted') {
          new Notification('Focus session complete!');
        } else {
          window.alert('Focus session complete!');
        }
      });
    } else {
      window.alert('Focus session complete!');
    }
  };

  /* ── public state-machine methods ── */

  /**
   * Transition from idle or paused → running.
   * Creates a 1 000 ms interval that decrements `remainingSeconds`.
   * (Requirement 2.4)
   */
  const start = () => {
    if (state === 'running') return; // already running — no-op
    state = 'running';
    intervalId = setInterval(() => {
      remainingSeconds -= 1;
      updateDisplay();
      if (remainingSeconds <= 0) {
        remainingSeconds = 0;
        onExpiry();
      }
    }, 1000);
  };

  /**
   * Pause the countdown; retain remaining time.
   * Transition: running → paused.
   * (Requirement 2.5)
   */
  const stop = () => {
    clearTick();
    state = 'paused';
  };

  /**
   * Stop the countdown and restore `remainingSeconds` to the full
   * configured duration. Transition: any → idle.
   * (Requirement 2.6)
   */
  const reset = () => {
    clearTick();
    remainingSeconds = configuredDuration * 60;
    state = 'idle';
    updateDisplay();
  };

  /* ── duration save ── */

  /**
   * Read the value from #timer-input, validate it as a positive integer,
   * and either persist it or display an inline error.
   *
   * Valid input:   save to StorageService, update configuredDuration,
   *                reset the display, clear any error message.
   * Invalid input: show "Please enter a positive whole number" in
   *                #timer-error; leave localStorage unchanged.
   * (Requirements 2.2, 2.8)
   */
  const saveDuration = () => {
    const input = document.getElementById('timer-input');
    const errorEl = document.getElementById('timer-error');
    const value = input ? input.value : '';

    if (Number.isInteger(Number(value)) && Number(value) > 0) {
      // Valid positive integer — persist and apply
      StorageService.set(STORAGE_KEY, Number(value));
      configuredDuration = Number(value);
      reset(); // restores remainingSeconds and updates display
      if (errorEl) errorEl.textContent = '';
      if (input)   input.value = '';
    } else {
      // Invalid input — show inline error, leave localStorage unchanged
      if (errorEl) errorEl.textContent = 'Please enter a positive whole number';
    }
  };

  /* ── init ── */

  /**
   * Load timer duration from StorageService, initialise `remainingSeconds`,
   * update the display, and wire the control buttons plus the duration-save
   * input and button.
   * (Requirements 2.1, 2.2, 2.3, 2.8)
   */
  const init = () => {
    configuredDuration = StorageService.get(STORAGE_KEY, DEFAULT_DURATION_MIN);
    // Guard against a stored non-positive or non-numeric value
    if (!Number.isInteger(Number(configuredDuration)) || Number(configuredDuration) <= 0) {
      configuredDuration = DEFAULT_DURATION_MIN;
    } else {
      configuredDuration = Number(configuredDuration);
    }

    remainingSeconds = configuredDuration * 60;
    updateDisplay();

    // Wire control buttons
    const btnStart = document.getElementById('timer-start');
    const btnStop  = document.getElementById('timer-stop');
    const btnReset = document.getElementById('timer-reset');

    if (btnStart) btnStart.addEventListener('click', start);
    if (btnStop)  btnStop.addEventListener('click', stop);
    if (btnReset) btnReset.addEventListener('click', reset);

    // Wire duration-save button and input
    const btnSave   = document.getElementById('timer-save');
    const timerInput = document.getElementById('timer-input');
    const errorEl    = document.getElementById('timer-error');

    if (btnSave)    btnSave.addEventListener('click', saveDuration);
    // Clear the error message as soon as the user starts changing the input
    if (timerInput) timerInput.addEventListener('input', () => {
      if (errorEl) errorEl.textContent = '';
    });
  };

  return { init, start, stop, reset, formatDisplay };
})();


/* =============================================================
   6. TaskModule
   CRUD for tasks with in-place editing, sort-view logic, and
   full LocalStorage persistence.

   Internal state:
     tasks[]    — loaded from storage on init; always kept in
                  insertion order for storage purposes.
     sortOrder  — 'none' | 'alpha' | 'status'; affects rendered
                  view only, never mutates tasks[].

   Public API: { init, add, toggle, edit, delete, getSorted }
   (Requirements 3.1 – 3.8, 4.1 – 4.5)
   ============================================================= */
const TaskModule = (() => {
  const STORAGE_KEY = 'tasks';
  let tasks = [];
  let sortOrder = 'none';

  /* ── persistence ── */

  /**
   * Write the current tasks array (in insertion order) to
   * LocalStorage. Called after every mutating operation.
   * (Requirement 3.8, 4.5)
   */
  const save = () => StorageService.set(STORAGE_KEY, tasks);

  /* ── sort / view ── */

  /**
   * Return a sorted copy of `tasks` according to `sortOrder`.
   * The original `tasks` array is never modified here.
   *
   * 'none'   — insertion order (identity copy)
   * 'alpha'  — case-insensitive ascending localeCompare
   * 'status' — incomplete (done===false) first; stable within groups
   *
   * (Requirements 4.1 – 4.5)
   *
   * @returns {Task[]}
   */
  const getSorted = () => {
    const copy = [...tasks];
    if (sortOrder === 'alpha') {
      copy.sort((a, b) =>
        a.label.toLowerCase().localeCompare(b.label.toLowerCase())
      );
    } else if (sortOrder === 'status') {
      // Stable sort: false (0) before true (1)
      copy.sort((a, b) => (a.done === b.done ? 0 : a.done ? 1 : -1));
    }
    // 'none' → return copy as-is (insertion order)
    return copy;
  };

  /* ── render ── */

  /**
   * Show or hide the inline error paragraph `#task-error`.
   *
   * @param {string} msg  Empty string clears the error.
   */
  const setError = (msg) => {
    const el = document.getElementById('task-error');
    if (el) el.textContent = msg;
  };

  /**
   * Build an editable label span for a task list item.
   * Double-clicking the span (or clicking the Edit button) replaces
   * it with a text input; blurring or pressing Enter commits the edit.
   *
   * @param {{ id: string, label: string, done: boolean }} task
   * @returns {HTMLSpanElement}
   */
  const buildLabelSpan = (task) => {
    const span = document.createElement('span');
    span.className = 'task__label';
    span.textContent = task.label;

    /**
     * Activate inline editing mode for this task item.
     * Replaces the span with an <input>; committing saves the edit.
     */
    const activateEdit = () => {
      const input = document.createElement('input');
      input.type = 'text';
      input.value = task.label;
      input.className = 'task__edit-input input';
      input.setAttribute('aria-label', 'Edit task label');

      const commit = () => {
        const newLabel = input.value.trim();
        if (newLabel && newLabel.toLowerCase() !== task.label.toLowerCase()) {
          edit(task.id, newLabel);
        } else if (newLabel === '') {
          // Empty → reject and restore; re-render will rebuild the span
          render();
        } else {
          // Unchanged or same case → just re-render without saving
          render();
        }
      };

      input.addEventListener('blur', commit);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          input.blur(); // triggers commit via blur handler
        } else if (e.key === 'Escape') {
          input.removeEventListener('blur', commit); // cancel
          render();
        }
      });

      span.replaceWith(input);
      input.focus();
      input.select();
    };

    span.addEventListener('dblclick', activateEdit);
    span.dataset.activateEdit = ''; // used by the edit button below

    // Attach activateEdit so the edit button can call it
    span._activateEdit = activateEdit;

    return span;
  };

  /**
   * Clear `#task-list` and rebuild it from `getSorted()`.
   *
   * Each <li> contains:
   *   • checkbox  — toggles done state
   *   • label span — double-click to edit in-place
   *   • edit button — same as double-clicking the label
   *   • delete button
   *
   * Completed tasks receive the class `task--done`. (Requirement 3.6)
   */
  const render = () => {
    const list = document.getElementById('task-list');
    if (!list) return;

    list.innerHTML = '';

    const sorted = getSorted();

    if (sorted.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'task-list__empty';
      empty.textContent = 'No tasks yet. Add one above!';
      list.appendChild(empty);
      return;
    }

    sorted.forEach((task) => {
      const li = document.createElement('li');
      li.className = 'task-item' + (task.done ? ' task--done' : '');
      li.dataset.id = task.id;

      /* ── checkbox ── */
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'task__checkbox';
      checkbox.checked = task.done;
      checkbox.setAttribute('aria-label', `Mark "${task.label}" as ${task.done ? 'incomplete' : 'complete'}`);
      checkbox.addEventListener('change', () => toggle(task.id));

      /* ── label span ── */
      const labelSpan = buildLabelSpan(task);

      /* ── edit button ── */
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn--small task__btn-edit';
      editBtn.textContent = '✏️';
      editBtn.setAttribute('aria-label', `Edit task: ${task.label}`);
      editBtn.addEventListener('click', () => {
        // Delegate to the span's activateEdit helper
        if (labelSpan._activateEdit) labelSpan._activateEdit();
      });

      /* ── delete button ── */
      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn--small task__btn-delete';
      deleteBtn.textContent = '🗑️';
      deleteBtn.setAttribute('aria-label', `Delete task: ${task.label}`);
      deleteBtn.addEventListener('click', () => del(task.id));

      li.appendChild(checkbox);
      li.appendChild(labelSpan);
      li.appendChild(editBtn);
      li.appendChild(deleteBtn);
      list.appendChild(li);
    });
  };

  /* ── CRUD operations ── */

  /**
   * Add a new task with the given label.
   *
   * Validation:
   *   1. Trim the label; if empty → show inline error, return.
   *   2. Case-insensitive duplicate check; if match → show
   *      "Task already exists", return.
   *   3. Create { id, label, done: false }, push, save, render.
   *
   * (Requirements 3.2, 3.3, 3.4)
   *
   * @param {string} label
   */
  const add = (label) => {
    const trimmed = label.trim();

    if (!trimmed) {
      setError('Please enter a task label.');
      return;
    }

    const lowerTrimmed = trimmed.toLowerCase();
    const duplicate = tasks.some((t) => t.label.toLowerCase() === lowerTrimmed);
    if (duplicate) {
      setError('Task already exists');
      return;
    }

    tasks.push({ id: uuid(), label: trimmed, done: false });
    save();
    render();
    setError('');
  };

  /**
   * Flip the `done` boolean on the task with the given id,
   * then save and re-render. (Requirement 3.6)
   *
   * @param {string} id
   */
  const toggle = (id) => {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    task.done = !task.done;
    save();
    render();
  };

  /**
   * Replace the label on the task with the given id, then
   * save and re-render. (Requirement 3.5)
   *
   * @param {string} id
   * @param {string} newLabel
   */
  const edit = (id, newLabel) => {
    const trimmed = newLabel.trim();
    if (!trimmed) return; // ignore blank edits
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    task.label = trimmed;
    save();
    render();
  };

  /**
   * Remove the task with the given id from the array,
   * then save and re-render. (Requirement 3.7)
   *
   * @param {string} id
   */
  const del = (id) => {
    tasks = tasks.filter((t) => t.id !== id);
    save();
    render();
  };

  /* ── init ── */

  /**
   * Load tasks from LocalStorage (default []), run an initial
   * render, and wire up all task-related DOM events:
   *   • #task-add click
   *   • #task-input keydown (Enter submits)
   *   • #task-input input (clears inline error)
   *   • #sort-select change (updates sortOrder, re-renders)
   *
   * (Requirements 3.1, 4.1)
   */
  const init = () => {
    tasks = StorageService.get(STORAGE_KEY, []);
    render();

    /* ── Add button ── */
    const addBtn = document.getElementById('task-add');
    const taskInput = document.getElementById('task-input');
    const sortSelect = document.getElementById('sort-select');
    const errorEl = document.getElementById('task-error');

    const submitTask = () => {
      if (!taskInput) return;
      add(taskInput.value);
      // Clear input on successful add (error check: error element is empty)
      if (errorEl && !errorEl.textContent) {
        taskInput.value = '';
      }
    };

    if (addBtn) {
      addBtn.addEventListener('click', submitTask);
    }

    /* ── Enter key in task input ── */
    if (taskInput) {
      taskInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitTask();
        }
      });

      /* ── Clear error while user is typing ── */
      taskInput.addEventListener('input', () => setError(''));
    }

    /* ── Sort select ── */
    if (sortSelect) {
      // Reflect any stored sort preference if persisted (defensive: default 'none')
      sortOrder = sortSelect.value || 'none';
      sortSelect.addEventListener('change', () => {
        sortOrder = sortSelect.value;
        render();
      });
    }
  };

  return { init, add, toggle, edit, delete: del, getSorted };
})();


/* =============================================================
   7. QuickLinksModule
   CRUD for quick links with URL validation and full
   LocalStorage persistence.

   Internal state:
     links[]  — loaded from storage on init; kept in insertion order.

   Public API: { init, add, delete }
   (Requirements 5.1 – 5.5)
   ============================================================= */
const QuickLinksModule = (() => {
  const STORAGE_KEY = 'quickLinks';
  let links = [];

  /* ── persistence ── */

  /**
   * Write the current links array (in insertion order) to
   * LocalStorage. Called after every mutating operation.
   * (Requirement 5.1)
   */
  const save = () => StorageService.set(STORAGE_KEY, links);

  /* ── error helper ── */

  /**
   * Show or hide the inline error paragraph `#link-error`.
   *
   * @param {string} msg  Empty string clears the error.
   */
  const setError = (msg) => {
    const el = document.getElementById('link-error');
    if (el) el.textContent = msg;
  };

  /* ── render ── */

  /**
   * Clear `#link-list` and rebuild it from the current `links` array.
   *
   * Each <li> contains:
   *   • <a href="url" target="_blank" rel="noopener noreferrer">label</a>
   *   • a delete button
   *
   * (Requirements 5.4, 5.5)
   */
  const render = () => {
    const list = document.getElementById('link-list');
    if (!list) return;

    list.innerHTML = '';

    if (links.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'link-list__empty';
      empty.textContent = 'No links yet. Add one above!';
      list.appendChild(empty);
      return;
    }

    links.forEach((link) => {
      const li = document.createElement('li');
      li.className = 'link-item';
      li.dataset.id = link.id;

      /* ── anchor ── */
      const a = document.createElement('a');
      a.href = link.url;
      a.textContent = link.label;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'link__anchor';

      /* ── delete button ── */
      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn--small link__btn-delete';
      deleteBtn.textContent = '🗑️';
      deleteBtn.setAttribute('aria-label', `Delete link: ${link.label}`);
      deleteBtn.addEventListener('click', () => del(link.id));

      li.appendChild(a);
      li.appendChild(deleteBtn);
      list.appendChild(li);
    });
  };

  /* ── CRUD operations ── */

  /**
   * Add a new quick link with the given label and URL.
   *
   * Validation:
   *   1. Trim label; if empty → show inline error, return.
   *   2. Validate url via `new URL(url)`; if it throws → inline error, return.
   *   3. Create { id: uuid(), label, url }, push, save, render, clear error.
   *
   * (Requirements 5.2, 5.3)
   *
   * @param {string} label
   * @param {string} url
   */
  const add = (label, url) => {
    const trimmedLabel = (label || '').trim();

    if (!trimmedLabel) {
      setError('Please enter a link label.');
      return;
    }

    // Validate URL — new URL() throws on invalid/relative URLs
    try {
      new URL(url);
    } catch {
      setError('Please enter a valid URL (e.g. https://example.com).');
      return;
    }

    links.push({ id: uuid(), label: trimmedLabel, url });
    save();
    render();
    setError('');
  };

  /**
   * Remove the link with the given id from the array,
   * then save and re-render. (Requirement 5.5)
   *
   * @param {string} id
   */
  const del = (id) => {
    links = links.filter((l) => l.id !== id);
    save();
    render();
  };

  /* ── init ── */

  /**
   * Load links from LocalStorage (default []), run an initial
   * render, and wire up all link-related DOM events:
   *   • #link-add click
   *   • #link-label input (clears inline error)
   *   • #link-url   input (clears inline error)
   *
   * (Requirements 5.1, 5.2)
   */
  const init = () => {
    links = StorageService.get(STORAGE_KEY, []);
    render();

    const addBtn    = document.getElementById('link-add');
    const labelInput = document.getElementById('link-label');
    const urlInput   = document.getElementById('link-url');

    /* ── Add button ── */
    const submitLink = () => {
      const labelVal = labelInput ? labelInput.value : '';
      const urlVal   = urlInput   ? urlInput.value   : '';
      add(labelVal, urlVal);
      // Clear inputs only on success (error element is empty)
      const errorEl = document.getElementById('link-error');
      if (errorEl && !errorEl.textContent) {
        if (labelInput) labelInput.value = '';
        if (urlInput)   urlInput.value   = '';
      }
    };

    if (addBtn) addBtn.addEventListener('click', submitLink);

    /* ── Clear error while user is typing ── */
    if (labelInput) labelInput.addEventListener('input', () => setError(''));
    if (urlInput)   urlInput.addEventListener('input',   () => setError(''));
  };

  return { init, add, delete: del };
})();
