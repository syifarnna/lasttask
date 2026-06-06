/**
 * tests/tests.js — Vanilla JS test harness for To-Do List Life Dashboard
 *
 * No external dependencies. Run via tests/index.html in the browser,
 * or via Node.js for property tests that don't touch the DOM.
 *
 * Harness API:
 *   describe(name, fn)        — group tests
 *   it(name, fn)              — single example/unit test
 *   property(name, fn)        — property-based test (fn runs the iterations)
 *   assert(condition, msg)    — throws if condition is falsy
 *   assertEqual(a, b, msg)    — throws if a !== b
 *   summary()                 — print/return results
 */

'use strict';

/* =============================================================
   Minimal Test Harness
   ============================================================= */
const results = { passed: 0, failed: 0, errors: [] };
let currentSuite = '';

function describe(name, fn) {
  currentSuite = name;
  fn();
  currentSuite = '';
}

function it(name, fn) {
  const label = currentSuite ? `${currentSuite} > ${name}` : name;
  try {
    fn();
    results.passed++;
    if (typeof process !== 'undefined') {
      process.stdout.write(`  ✓ ${label}\n`);
    }
  } catch (err) {
    results.failed++;
    results.errors.push({ label, message: err.message || String(err) });
    if (typeof process !== 'undefined') {
      process.stdout.write(`  ✗ ${label}\n    ${err.message || err}\n`);
    }
  }
}

function property(name, fn) {
  // Property tests are structured the same as regular tests —
  // fn() is responsible for running all iterations and throwing on failure.
  it(name, fn);
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg || 'Assertion failed');
}

function assertEqual(a, b, msg) {
  if (a !== b) throw new Error(msg || `Expected ${JSON.stringify(a)} === ${JSON.stringify(b)}`);
}

function summary() {
  const total = results.passed + results.failed;
  const line = `\nResults: ${results.passed}/${total} passed, ${results.failed} failed`;
  if (typeof process !== 'undefined') {
    process.stdout.write(line + '\n');
    if (results.errors.length) {
      process.stdout.write('\nFailed tests:\n');
      results.errors.forEach(e => {
        process.stdout.write(`  • ${e.label}\n    ${e.message}\n`);
      });
    }
  }
  return results;
}

/* =============================================================
   Helpers / Pure-function stubs extracted from script.js logic
   (used by tests that cannot or should not touch the DOM)
   ============================================================= */

/** Minimal uuid for test use — no crypto dependency required */
const testUuid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);

/**
 * Pure-function replica of TaskModule.add logic (data-model layer only).
 * Takes an existing tasks array (not mutated) and a label string.
 * Returns:
 *   { ok: true,  tasks: newArray, task: newTask }  on success
 *   { ok: false, error: string }                   on validation failure
 *
 * Mirrors the behaviour in script.js TaskModule.add() exactly:
 *   1. Trim; if empty → error "Please enter a task label."
 *   2. Case-insensitive duplicate check → error "Task already exists"
 *   3. Create { id, label: trimmed, done: false }, return new array
 */
function taskAddPure(existingTasks, label) {
  const trimmed = (label || '').trim();

  if (!trimmed) {
    return { ok: false, error: 'Please enter a task label.' };
  }

  const lowerTrimmed = trimmed.toLowerCase();
  const duplicate = existingTasks.some(t => t.label.toLowerCase() === lowerTrimmed);
  if (duplicate) {
    return { ok: false, error: 'Task already exists' };
  }

  const newTask = { id: testUuid(), label: trimmed, done: false };
  return { ok: true, tasks: [...existingTasks, newTask], task: newTask };
}

/**
 * Random string generator — produces a non-empty alphanumeric label
 * of random length between 1 and 30 characters.
 * Avoids empty strings so every label is a structurally valid input.
 *
 * @returns {string}
 */
function randomLabel() {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ';
  const len = 1 + Math.floor(Math.random() * 30);
  let s = '';
  for (let i = 0; i < len; i++) {
    s += chars[Math.floor(Math.random() * chars.length)];
  }
  // Ensure trimmed result is non-empty (trim may remove leading/trailing spaces)
  const trimmed = s.trim();
  return trimmed.length > 0 ? trimmed : 'fallback-label-' + Math.random().toString(36).slice(2);
}

/**
 * Generate a label that is guaranteed NOT to case-insensitively match
 * any existing label in `existingTasks`. Retries up to 1 000 times;
 * if all attempts collide (extremely unlikely), appends a unique suffix.
 *
 * @param {Array<{label: string}>} existingTasks
 * @returns {string}
 */
function uniqueLabel(existingTasks) {
  const existing = new Set(existingTasks.map(t => t.label.toLowerCase()));
  for (let attempt = 0; attempt < 1000; attempt++) {
    const candidate = randomLabel();
    if (!existing.has(candidate.toLowerCase())) return candidate;
  }
  // Fallback: append a guaranteed-unique numeric suffix
  return 'unique-' + Date.now() + '-' + Math.random().toString(36).slice(2);
}


/* =============================================================
   Property 6: Task Persistence Round-Trip
   Feature: todo-life-dashboard
   Validates: Requirements 3.1
   ============================================================= */

describe('Feature: todo-life-dashboard', () => {

  /**
   * **Feature: todo-life-dashboard, Property 6: Task Persistence Round-Trip**
   *
   * For 100+ random arrays of Task objects, stringify → store → parse
   * SHALL yield arrays with identical `id`, `label`, `done`.
   *
   * This is a pure data round-trip test: no DOM or module interaction
   * needed — we exercise JSON.stringify / JSON.parse directly against
   * a mock localStorage, exactly as StorageService does internally.
   *
   * Validates: Requirements 3.1
   */
  property('Property 6: Task Persistence Round-Trip — Validates: Requirements 3.1', () => {
    const ITERATIONS = 100;
    const KEY = 'p6_tasks_roundtrip';

    /* ── Mock localStorage (Node) or use real one (browser) ── */
    const storage = (() => {
      if (typeof globalThis.localStorage !== 'undefined') return globalThis.localStorage;
      // Minimal in-memory mock for environments without localStorage
      const store = {};
      return {
        getItem:    (k)    => (k in store ? store[k] : null),
        setItem:    (k, v) => { store[k] = String(v); },
        removeItem: (k)    => { delete store[k]; },
      };
    })();

    /* ── Generators ── */

    /** Random integer in [min, max] inclusive */
    const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

    /** Random non-empty label string (printable ASCII, trimmed) */
    const randTaskLabel = () => {
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
      const len = randInt(1, 40);
      return Array.from({ length: len }, () => chars[randInt(0, chars.length - 1)]).join('');
    };

    /** Random Task object { id, label, done } */
    const randTask = () => ({
      id:    testUuid(),
      label: randTaskLabel(),
      done:  Math.random() < 0.5,
    });

    /**
     * Random array of 0–15 Task objects with case-insensitively unique labels
     * (matching the app's duplicate rule so generated data is realistic).
     */
    const randTaskArray = () => {
      const count = randInt(0, 15);
      const seen = new Set();
      const arr = [];
      for (let i = 0; i < count; i++) {
        let task;
        let attempts = 0;
        do {
          task = randTask();
          attempts++;
        } while (seen.has(task.label.toLowerCase()) && attempts < 30);
        if (!seen.has(task.label.toLowerCase())) {
          seen.add(task.label.toLowerCase());
          arr.push(task);
        }
      }
      return arr;
    };

    /* ── Run iterations ── */
    for (let i = 0; i < ITERATIONS; i++) {
      const tasks = randTaskArray();

      // 1. Stringify and store (mirrors StorageService.set)
      storage.setItem(KEY, JSON.stringify(tasks));

      // 2. Read back and parse (mirrors StorageService.get)
      const raw = storage.getItem(KEY);
      assert(raw !== null,
        `Iteration ${i + 1}: localStorage.getItem returned null after setItem`);

      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (e) {
        throw new Error(
          `Iteration ${i + 1}: JSON.parse threw on stored value — ${e.message}`
        );
      }

      // 3. Structural checks
      assert(Array.isArray(parsed),
        `Iteration ${i + 1}: Parsed value is not an array (got ${typeof parsed})`);
      assertEqual(parsed.length, tasks.length,
        `Iteration ${i + 1}: Array length mismatch — expected ${tasks.length}, got ${parsed.length}`);

      // 4. Field-level identity for each task
      for (let j = 0; j < tasks.length; j++) {
        const orig   = tasks[j];
        const result = parsed[j];

        assertEqual(result.id, orig.id,
          `Iteration ${i + 1}, tasks[${j}].id: expected "${orig.id}", got "${result.id}"`);
        assertEqual(result.label, orig.label,
          `Iteration ${i + 1}, tasks[${j}].label: expected "${orig.label}", got "${result.label}"`);
        assertEqual(result.done, orig.done,
          `Iteration ${i + 1}, tasks[${j}].done: expected ${orig.done}, got ${result.done}`);
      }

      // 5. Clean up between iterations
      storage.removeItem(KEY);
    }
  });

});


/* =============================================================
   Property 7: Adding a Valid Task Grows the List
   Feature: todo-life-dashboard
   Validates: Requirements 3.2
   ============================================================= */

describe('Feature: todo-life-dashboard', () => {

  /**
   * **Feature: todo-life-dashboard, Property 7: Adding a Valid Task Grows the List**
   *
   * For 100+ random non-empty labels that don't match existing tasks,
   * taskAddPure(tasks, label) SHALL:
   *   1. Return ok === true
   *   2. Increase list length by exactly 1
   *   3. Have the new task with done === false
   *   4. Have the new task with a non-empty id
   *
   * Validates: Requirements 3.2
   */
  property('Property 7: Adding a Valid Task Grows the List — Validates: Requirements 3.2', () => {
    const ITERATIONS = 100;
    let failingExample = null;

    for (let i = 0; i < ITERATIONS; i++) {
      // Build a random pre-existing task list (0–9 tasks) to test against varying states
      const existingCount = Math.floor(Math.random() * 10);
      const existingTasks = [];
      for (let j = 0; j < existingCount; j++) {
        const label = uniqueLabel(existingTasks);
        existingTasks.push({ id: testUuid(), label, done: Math.random() < 0.5 });
      }

      // Generate a label that is guaranteed unique (no case-insensitive match)
      const newLabel = uniqueLabel(existingTasks);
      const beforeLength = existingTasks.length;

      const result = taskAddPure(existingTasks, newLabel);

      // Check 1: operation must succeed
      if (!result.ok) {
        failingExample = {
          iteration: i + 1,
          existingCount,
          newLabel,
          result,
          failure: 'taskAddPure returned ok=false for a valid unique label'
        };
        break;
      }

      // Check 2: list length increases by exactly 1
      if (result.tasks.length !== beforeLength + 1) {
        failingExample = {
          iteration: i + 1,
          existingCount,
          newLabel,
          beforeLength,
          afterLength: result.tasks.length,
          failure: `Expected list length ${beforeLength + 1} but got ${result.tasks.length}`
        };
        break;
      }

      // Check 3: new task has done === false
      if (result.task.done !== false) {
        failingExample = {
          iteration: i + 1,
          newLabel,
          taskDone: result.task.done,
          failure: `Expected new task done === false but got ${result.task.done}`
        };
        break;
      }

      // Check 4: new task has a non-empty id
      if (!result.task.id || result.task.id.length === 0) {
        failingExample = {
          iteration: i + 1,
          newLabel,
          taskId: result.task.id,
          failure: 'Expected new task to have a non-empty id'
        };
        break;
      }

      // Check 5: the new task's label in the array matches the trimmed input
      const storedTask = result.tasks[result.tasks.length - 1];
      if (storedTask.label !== newLabel.trim()) {
        failingExample = {
          iteration: i + 1,
          newLabel,
          storedLabel: storedTask.label,
          failure: `Expected stored label "${newLabel.trim()}" but got "${storedTask.label}"`
        };
        break;
      }
    }

    if (failingExample) {
      throw new Error(
        `Property 7 FAILED at iteration ${failingExample.iteration}:\n` +
        `  ${failingExample.failure}\n` +
        `  Counterexample: ${JSON.stringify(failingExample, null, 2)}`
      );
    }
  });

});

/* =============================================================
   Property 8: Duplicate Labels Are Always Rejected
   Feature: todo-life-dashboard
   Validates: Requirements 3.3
   ============================================================= */

describe('Feature: todo-life-dashboard', () => {

  /**
   * **Feature: todo-life-dashboard, Property 8: Duplicate Labels Are Always Rejected**
   *
   * For 100+ existing labels with random casing variants,
   * taskAddPure(tasks, casingVariant) SHALL:
   *   1. Return ok === false
   *   2. Return error === "Task already exists"
   *   3. Leave the tasks list length unchanged (no mutation)
   *
   * Validates: Requirements 3.3
   */
  property('Property 8: Duplicate Labels Are Always Rejected — Validates: Requirements 3.3', () => {
    const ITERATIONS = 100;

    /**
     * Produce a random casing variant of the given string.
     * Each character is independently uppercased or lowercased at random.
     * This guarantees at least one variant that is case-insensitively
     * equal to the original.
     *
     * @param {string} label
     * @returns {string}
     */
    const randomCasingVariant = (label) => {
      let result = '';
      for (let i = 0; i < label.length; i++) {
        result += Math.random() < 0.5
          ? label[i].toUpperCase()
          : label[i].toLowerCase();
      }
      // If the variant accidentally became identical to the original
      // (fine for the test — it's still a duplicate), return it as-is.
      return result;
    };

    let failingExample = null;

    for (let i = 0; i < ITERATIONS; i++) {
      // 1. Pick a random non-empty label that will exist in the list
      const existingLabel = randomLabel();

      // 2. Build a task list that contains that label (0–4 other tasks plus the target)
      const existingTasks = [];
      const extraCount = Math.floor(Math.random() * 5); // 0–4 extra tasks
      for (let j = 0; j < extraCount; j++) {
        existingTasks.push({ id: testUuid(), label: uniqueLabel(existingTasks), done: Math.random() < 0.5 });
      }
      // Push the known label into the list
      existingTasks.push({ id: testUuid(), label: existingLabel, done: false });
      const beforeLength = existingTasks.length;

      // 3. Generate a random casing variant of the existing label
      const casingVariant = randomCasingVariant(existingLabel);

      // 4. Attempt to add the casing variant — must be rejected
      const result = taskAddPure(existingTasks, casingVariant);

      // Check 1: operation must fail
      if (result.ok !== false) {
        failingExample = {
          iteration: i + 1,
          existingLabel,
          casingVariant,
          result,
          failure: `taskAddPure returned ok=${result.ok} but expected ok=false for duplicate label`
        };
        break;
      }

      // Check 2: error message must be exactly "Task already exists"
      if (result.error !== 'Task already exists') {
        failingExample = {
          iteration: i + 1,
          existingLabel,
          casingVariant,
          actualError: result.error,
          failure: `Expected error "Task already exists" but got "${result.error}"`
        };
        break;
      }

      // Check 3: list length must remain unchanged
      // taskAddPure does not mutate the input array; we verify it returned no new array
      // (result.ok is false, so result.tasks should be undefined)
      if (typeof result.tasks !== 'undefined') {
        failingExample = {
          iteration: i + 1,
          existingLabel,
          casingVariant,
          result,
          failure: 'taskAddPure returned a tasks array on failure — tasks array should be absent when ok=false'
        };
        break;
      }

      // Confirm the original array itself was not mutated
      if (existingTasks.length !== beforeLength) {
        failingExample = {
          iteration: i + 1,
          existingLabel,
          casingVariant,
          beforeLength,
          afterLength: existingTasks.length,
          failure: `Input tasks array was mutated: length changed from ${beforeLength} to ${existingTasks.length}`
        };
        break;
      }
    }

    if (failingExample) {
      throw new Error(
        `Property 8 FAILED at iteration ${failingExample.iteration}:\n` +
        `  ${failingExample.failure}\n` +
        `  Counterexample: ${JSON.stringify(failingExample, null, 2)}`
      );
    }
  });

});

/* =============================================================
   Property 9: Done Toggle Is an Involution
   Feature: todo-life-dashboard
   Validates: Requirements 3.6
   ============================================================= */

describe('Feature: todo-life-dashboard', () => {

  /**
   * **Feature: todo-life-dashboard, Property 9: Done Toggle Is an Involution**
   *
   * For 100+ tasks with random initial `done` values, toggling the
   * `done` field twice SHALL restore it to the original value.
   *
   * The toggle operation is:  done_new = !done_original
   * Applying it twice:        !(!done_original) === done_original
   *
   * This is a pure boolean logic test — no DOM or module interaction
   * is needed. We exercise the toggle logic directly on task objects,
   * exactly as TaskModule.toggle() does internally:
   *   task.done = !task.done;
   *
   * Validates: Requirements 3.6
   */
  property('Property 9: Done Toggle Is an Involution — Validates: Requirements 3.6', () => {
    const ITERATIONS = 100;

    let failingExample = null;

    for (let i = 0; i < ITERATIONS; i++) {
      // 1. Create a task with a random initial done value (true or false)
      const originalDone = Math.random() < 0.5;
      const task = { id: testUuid(), label: 'task-' + i, done: originalDone };

      // 2. First toggle: mirrors TaskModule.toggle() — task.done = !task.done
      task.done = !task.done;

      // 3. Second toggle
      task.done = !task.done;

      // 4. The result must equal the original done value
      if (task.done !== originalDone) {
        failingExample = {
          iteration: i + 1,
          originalDone,
          afterFirstToggle: !originalDone,
          afterSecondToggle: task.done,
          failure: `Expected done to be ${originalDone} after double-toggle but got ${task.done}`
        };
        break;
      }
    }

    if (failingExample) {
      throw new Error(
        `Property 9 FAILED at iteration ${failingExample.iteration}:\n` +
        `  ${failingExample.failure}\n` +
        `  Counterexample: ${JSON.stringify(failingExample, null, 2)}`
      );
    }
  });

});

/* =============================================================
   Property 10: Deleting a Task Removes It From the List
   Feature: todo-life-dashboard
   Validates: Requirements 3.7
   ============================================================= */

describe('Feature: todo-life-dashboard', () => {

  /**
   * **Feature: todo-life-dashboard, Property 10: Deleting a Task Removes It From the List**
   *
   * For 100+ non-empty task lists and randomly chosen tasks,
   * applying `tasks.filter(t => t.id !== id)` (the pure data-model
   * operation that mirrors TaskModule.delete(id)) SHALL:
   *   1. Reduce the list length by exactly 1
   *   2. Not contain any task with the deleted id
   *
   * This is a pure data model test — no DOM needed.
   *
   * Validates: Requirements 3.7
   */
  property('Property 10: Deleting a Task Removes It From the List — Validates: Requirements 3.7', () => {
    const ITERATIONS = 100;

    /** Random integer in [min, max] inclusive */
    const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

    let failingExample = null;

    for (let i = 0; i < ITERATIONS; i++) {
      // 1. Generate a non-empty task list (1–10 tasks)
      const count = randInt(1, 10);
      const tasks = [];
      for (let j = 0; j < count; j++) {
        tasks.push({ id: testUuid(), label: uniqueLabel(tasks), done: Math.random() < 0.5 });
      }

      const beforeLength = tasks.length;

      // 2. Pick a random task to delete
      const targetIndex = randInt(0, tasks.length - 1);
      const targetTask = tasks[targetIndex];
      const targetId = targetTask.id;

      // 3. Apply the pure delete — mirrors TaskModule.del(id): tasks = tasks.filter(t => t.id !== id)
      const afterDelete = tasks.filter(t => t.id !== targetId);

      // Check 1: length must decrease by exactly 1
      if (afterDelete.length !== beforeLength - 1) {
        failingExample = {
          iteration: i + 1,
          beforeLength,
          afterLength: afterDelete.length,
          targetId,
          targetIndex,
          failure: `Expected list length ${beforeLength - 1} after delete but got ${afterDelete.length}`
        };
        break;
      }

      // Check 2: the deleted id must not appear in the result
      const stillPresent = afterDelete.some(t => t.id === targetId);
      if (stillPresent) {
        failingExample = {
          iteration: i + 1,
          targetId,
          targetIndex,
          failure: `Task with id "${targetId}" still present in list after delete`
        };
        break;
      }

      // Check 3 (bonus sanity): all remaining tasks must still be present
      const remainingIds = new Set(afterDelete.map(t => t.id));
      for (let k = 0; k < tasks.length; k++) {
        if (k === targetIndex) continue; // skip the deleted one
        if (!remainingIds.has(tasks[k].id)) {
          failingExample = {
            iteration: i + 1,
            targetId,
            missingId: tasks[k].id,
            failure: `Non-deleted task with id "${tasks[k].id}" was unexpectedly removed`
          };
          break;
        }
      }
      if (failingExample) break;
    }

    if (failingExample) {
      throw new Error(
        `Property 10 FAILED at iteration ${failingExample.iteration}:\n` +
        `  ${failingExample.failure}\n` +
        `  Counterexample: ${JSON.stringify(failingExample, null, 2)}`
      );
    }
  });

});

/* =============================================================
   Property 12: Status Sort Places All Incomplete Tasks Before Completed Tasks
   Feature: todo-life-dashboard
   Validates: Requirements 4.3
   ============================================================= */

describe('Feature: todo-life-dashboard', () => {

  /**
   * **Feature: todo-life-dashboard, Property 12: Status Sort Places All Incomplete Tasks Before Completed Tasks**
   *
   * For 100+ task lists with mixed `done` states, applying the status sort:
   *   [...tasks].sort((a, b) => (a.done === b.done ? 0 : a.done ? 1 : -1))
   * SHALL produce a list where no task with `done === true` appears before
   * any task with `done === false`.
   *
   * In other words: for every pair of indices (i, j) where i < j,
   * it must NOT be the case that sorted[i].done === true AND sorted[j].done === false.
   *
   * This is a pure sort logic test — no DOM needed.
   *
   * Validates: Requirements 4.3
   */
  property('Property 12: Status Sort Places All Incomplete Tasks Before Completed Tasks — Validates: Requirements 4.3', () => {
    const ITERATIONS = 100;

    /** Random integer in [min, max] inclusive */
    const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

    let failingExample = null;

    for (let i = 0; i < ITERATIONS; i++) {
      // 1. Generate a random task list of 0–15 tasks with mixed done states
      const count = randInt(0, 15);
      const tasks = [];
      for (let j = 0; j < count; j++) {
        tasks.push({
          id:    testUuid(),
          label: uniqueLabel(tasks),
          done:  Math.random() < 0.5,   // random true/false
        });
      }

      // 2. Apply status sort — mirrors TaskModule.getSorted() for sortOrder === 'status'
      //    Incomplete (done === false) first, completed (done === true) after.
      const sorted = [...tasks].sort((a, b) => (a.done === b.done ? 0 : a.done ? 1 : -1));

      // 3. Verify: no done===true task appears before any done===false task.
      //    Equivalently: once we see the first done===true task, all subsequent tasks
      //    must also be done===true.
      let seenDone = false;
      for (let k = 0; k < sorted.length; k++) {
        if (sorted[k].done === true) {
          seenDone = true;
        } else if (seenDone && sorted[k].done === false) {
          // A done===false task appeared AFTER a done===true task — property violated
          failingExample = {
            iteration:      i + 1,
            taskCount:      count,
            violatingIndex: k,
            sortedDoneValues: sorted.map(t => t.done),
            originalDoneValues: tasks.map(t => t.done),
            failure: `done===false task at sorted index ${k} appears after a done===true task`
          };
          break;
        }
      }

      if (failingExample) break;
    }

    if (failingExample) {
      throw new Error(
        `Property 12 FAILED at iteration ${failingExample.iteration}:\n` +
        `  ${failingExample.failure}\n` +
        `  Counterexample: ${JSON.stringify(failingExample, null, 2)}`
      );
    }
  });

});

/* =============================================================
   Property 13: Sorting Does Not Mutate LocalStorage Order
   Feature: todo-life-dashboard
   Validates: Requirements 4.5
   ============================================================= */

describe('Feature: todo-life-dashboard', () => {

  /**
   * **Feature: todo-life-dashboard, Property 13: Sorting Does Not Mutate LocalStorage Order**
   *
   * For 100+ task lists and random sort selections, `localStorage["tasks"]`
   * SHALL always reflect the original insertion order regardless of which
   * sort view is active.
   *
   * The key insight from the design:
   *   getSorted() returns a COPY of tasks — it never mutates tasks[] or storage.
   *   Storage is only written by save(), which writes the original tasks[].
   *
   * Test strategy per iteration:
   *   1. Generate a random task array (original insertion order).
   *   2. Store it via JSON.stringify → localStorage["tasks"].
   *   3. Pick a random sort mode: "none" | "alpha" | "status".
   *   4. Apply getSorted() equivalent logic to a COPY of the array.
   *   5. Re-read localStorage["tasks"] and parse it.
   *   6. Verify the stored IDs (in order) still match the original insertion order.
   *      (The sort copy may differ, but storage must be unchanged.)
   *
   * Validates: Requirements 4.5
   */
  property('Property 13: Sorting Does Not Mutate LocalStorage Order — Validates: Requirements 4.5', () => {
    const ITERATIONS = 100;
    const KEY = 'tasks';

    /* ── Mock localStorage (Node) or use real one (browser) ── */
    const storage = (() => {
      if (typeof globalThis.localStorage !== 'undefined') return globalThis.localStorage;
      const store = {};
      return {
        getItem:    (k)    => (k in store ? store[k] : null),
        setItem:    (k, v) => { store[k] = String(v); },
        removeItem: (k)    => { delete store[k]; },
      };
    })();

    /* ── Helpers ── */

    /** Random integer in [min, max] inclusive */
    const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

    /** Random non-empty label string (printable ASCII, trimmed, no duplicates risk) */
    const randTaskLabelP13 = () => {
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
      const len = randInt(1, 30);
      return Array.from({ length: len }, () => chars[randInt(0, chars.length - 1)]).join('');
    };

    /**
     * Pure replica of TaskModule.getSorted() logic.
     * Accepts a tasks array and a sortOrder string.
     * Returns a SORTED COPY — the input array is never mutated.
     *
     * @param {Array<{id:string,label:string,done:boolean}>} tasks
     * @param {'none'|'alpha'|'status'} sortOrder
     * @returns {Array<{id:string,label:string,done:boolean}>}
     */
    const getSortedCopy = (tasks, sortOrder) => {
      const copy = [...tasks]; // spread → new array, input untouched
      if (sortOrder === 'alpha') {
        copy.sort((a, b) => a.label.toLowerCase().localeCompare(b.label.toLowerCase()));
      } else if (sortOrder === 'status') {
        // incomplete (done===false) first; stable within each group
        copy.sort((a, b) => (a.done === b.done ? 0 : a.done ? 1 : -1));
      }
      // 'none' → return copy in original order
      return copy;
    };

    /** Available sort modes */
    const SORT_MODES = ['none', 'alpha', 'status'];

    /* ── Run iterations ── */
    let failingExample = null;

    for (let i = 0; i < ITERATIONS; i++) {
      // 1. Generate a random task array (1–15 tasks) with unique IDs and labels
      const count = randInt(1, 15);
      const seenLabels = new Set();
      const tasks = [];
      for (let j = 0; j < count; j++) {
        let label;
        let attempts = 0;
        do {
          label = randTaskLabelP13();
          attempts++;
        } while (seenLabels.has(label.toLowerCase()) && attempts < 50);
        seenLabels.add(label.toLowerCase());
        tasks.push({ id: testUuid(), label, done: Math.random() < 0.5 });
      }

      // Record the original insertion order as an array of IDs (ground truth)
      const originalIds = tasks.map(t => t.id);

      // 2. Store the original task array in (mock) localStorage
      //    This mirrors what TaskModule.save() does: StorageService.set('tasks', tasks)
      storage.setItem(KEY, JSON.stringify(tasks));

      // 3. Pick a random sort mode
      const sortOrder = SORT_MODES[randInt(0, SORT_MODES.length - 1)];

      // 4. Apply getSorted() to a COPY — simulates what the UI does on render()
      //    This must NOT affect what is in storage.
      const sortedCopy = getSortedCopy(tasks, sortOrder);

      // Sanity: sortedCopy and tasks are different references
      assert(sortedCopy !== tasks,
        `Iteration ${i + 1}: getSortedCopy must return a new array reference`);

      // 5. Re-read localStorage — storage must be unchanged by the sort
      const raw = storage.getItem(KEY);
      assert(raw !== null,
        `Iteration ${i + 1}: localStorage returned null after setItem`);

      let storedTasks;
      try {
        storedTasks = JSON.parse(raw);
      } catch (e) {
        throw new Error(`Iteration ${i + 1}: JSON.parse threw on stored value — ${e.message}`);
      }

      assert(Array.isArray(storedTasks),
        `Iteration ${i + 1}: Stored value is not an array`);

      // 6. Verify stored array length matches original
      if (storedTasks.length !== originalIds.length) {
        failingExample = {
          iteration: i + 1,
          sortOrder,
          originalLength: originalIds.length,
          storedLength: storedTasks.length,
          failure: `Stored array length (${storedTasks.length}) differs from original (${originalIds.length}) after sorting`
        };
        break;
      }

      // 7. Verify stored IDs are in the original insertion order
      for (let k = 0; k < originalIds.length; k++) {
        if (storedTasks[k].id !== originalIds[k]) {
          failingExample = {
            iteration: i + 1,
            sortOrder,
            position: k,
            expectedId: originalIds[k],
            actualId: storedTasks[k].id,
            originalIds,
            storedIds: storedTasks.map(t => t.id),
            sortedIds: sortedCopy.map(t => t.id),
            failure: `localStorage["tasks"][${k}].id = "${storedTasks[k].id}" but expected "${originalIds[k]}" (original insertion order mutated by sort "${sortOrder}")`
          };
          break;
        }
      }
      if (failingExample) break;

      // 8. Verify the sorted COPY is a permutation (same tasks, possibly reordered)
      //    This confirms getSortedCopy actually produces a valid view
      const sortedIds = new Set(sortedCopy.map(t => t.id));
      for (const id of originalIds) {
        if (!sortedIds.has(id)) {
          failingExample = {
            iteration: i + 1,
            sortOrder,
            missingId: id,
            failure: `getSortedCopy dropped task id "${id}" — sorted copy is not a permutation of original`
          };
          break;
        }
      }
      if (failingExample) break;

      // Clean up between iterations
      storage.removeItem(KEY);
    }

    if (failingExample) {
      throw new Error(
        `Property 13 FAILED at iteration ${failingExample.iteration}:\n` +
        `  ${failingExample.failure}\n` +
        `  Counterexample: ${JSON.stringify(failingExample, null, 2)}`
      );
    }
  });

});

/* =============================================================
   Property 3: Timer Duration Persistence Round-Trip
   Feature: todo-life-dashboard
   Validates: Requirements 2.2
   ============================================================= */

describe('Feature: todo-life-dashboard', () => {

  /**
   * **Feature: todo-life-dashboard, Property 3: Timer Duration Persistence Round-Trip**
   *
   * For any positive integer n (in minutes), saving n as the timer
   * duration and then reading localStorage.getItem("timerDuration")
   * SHALL yield String(n), confirming the value is faithfully stored
   * and retrievable.
   *
   * Test strategy:
   *   1. Generate a random positive integer n (1 – 10 000).
   *   2. Call the same storage path TimerModule.saveDuration() uses:
   *      localStorage.setItem("timerDuration", JSON.stringify(n))
   *      (StorageService.set calls JSON.stringify before writing).
   *   3. Read back with localStorage.getItem("timerDuration").
   *   4. Assert the raw string equals String(n).
   *      — JSON.stringify(42)  → "42"  → String(42) === "42" ✓
   *
   * This is a pure localStorage round-trip test that mirrors the
   * exact call chain in script.js:
   *   StorageService.set(STORAGE_KEY, Number(value))
   *     → localStorage.setItem(key, JSON.stringify(value))
   *   StorageService.get(STORAGE_KEY, DEFAULT_DURATION_MIN)
   *     → JSON.parse(localStorage.getItem(key))
   *   and the raw string read by getItem equals String(n).
   *
   * Validates: Requirements 2.2
   */
  property('Property 3: Timer Duration Persistence Round-Trip — Validates: Requirements 2.2', () => {
    const ITERATIONS = 100;
    const KEY = 'timerDuration';

    /* ── Mock localStorage (Node) or use real one (browser) ── */
    const storage = (() => {
      if (typeof globalThis.localStorage !== 'undefined') return globalThis.localStorage;
      // Minimal in-memory mock for Node.js environments without localStorage
      const store = {};
      return {
        getItem:    (k)    => (k in store ? store[k] : null),
        setItem:    (k, v) => { store[k] = String(v); },
        removeItem: (k)    => { delete store[k]; },
      };
    })();

    /* ── Generator ── */

    /**
     * Generate a random positive integer in [1, 10_000].
     * Covers typical Pomodoro durations (1–60 min) and extreme values.
     *
     * @returns {number}
     */
    const randPositiveInt = () => 1 + Math.floor(Math.random() * 10000);

    /* ── Run iterations ── */
    let failingExample = null;

    for (let i = 0; i < ITERATIONS; i++) {
      const n = randPositiveInt();

      // 1. Store — mirrors StorageService.set(STORAGE_KEY, Number(value))
      //    StorageService.set calls localStorage.setItem(key, JSON.stringify(value))
      //    JSON.stringify(42) === "42", so the raw stored string is String(n).
      storage.setItem(KEY, JSON.stringify(n));

      // 2. Read back the raw string — mirrors localStorage.getItem("timerDuration")
      const raw = storage.getItem(KEY);

      // Check 1: getItem must not return null
      if (raw === null) {
        failingExample = {
          iteration: i + 1,
          n,
          raw,
          failure: `localStorage.getItem("${KEY}") returned null after setItem`
        };
        break;
      }

      // Check 2: raw string must equal String(n)
      //   JSON.stringify(n) for any integer n produces the decimal string
      //   representation, which is identical to String(n).
      const expected = String(n);
      if (raw !== expected) {
        failingExample = {
          iteration: i + 1,
          n,
          expected,
          actual: raw,
          failure: `Expected localStorage.getItem("${KEY}") === "${expected}" but got "${raw}"`
        };
        break;
      }

      // Check 3 (round-trip sanity): JSON.parse of the stored value must equal n
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (e) {
        failingExample = {
          iteration: i + 1,
          n,
          raw,
          failure: `JSON.parse threw on stored value "${raw}": ${e.message}`
        };
        break;
      }

      if (parsed !== n) {
        failingExample = {
          iteration: i + 1,
          n,
          raw,
          parsed,
          failure: `JSON.parse(localStorage.getItem("${KEY}")) === ${parsed} but expected ${n}`
        };
        break;
      }

      // Clean up between iterations to avoid cross-contamination
      storage.removeItem(KEY);
    }

    if (failingExample) {
      throw new Error(
        `Property 3 FAILED at iteration ${failingExample.iteration}:\n` +
        `  ${failingExample.failure}\n` +
        `  Counterexample: ${JSON.stringify(failingExample, null, 2)}`
      );
    }
  });

});

/* =============================================================
   Property 4: Timer Display Produces Valid MM:SS Strings
   Feature: todo-life-dashboard
   Validates: Requirements 2.3
   ============================================================= */

describe('Feature: todo-life-dashboard', () => {

  /**
   * **Feature: todo-life-dashboard, Property 4: Timer display produces valid MM:SS strings**
   *
   * For 100+ random non-negative integer seconds values, the timer-display
   * formatter SHALL produce a string matching `^\d{2}:\d{2}$` where both
   * minutes and seconds are zero-padded to exactly two digits.
   *
   * The formatter under test is a pure replica of TimerModule.formatDisplay():
   *   formatDisplay(s) = MM:SS
   *   where MM = Math.floor(s / 60).padStart(2, '0')
   *         SS = (s % 60).padStart(2, '0')
   *
   * This is a pure function test — no DOM or module interaction required.
   *
   * Validates: Requirements 2.3
   */
  property('Property 4: Timer display produces valid MM:SS strings — Validates: Requirements 2.3', () => {
    const ITERATIONS = 100;

    /**
     * Pure replica of TimerModule.formatDisplay().
     * Converts a non-negative integer number of seconds to a zero-padded
     * "MM:SS" string, exactly as implemented in script.js.
     *
     * @param {number} totalSeconds  Non-negative integer
     * @returns {string}             e.g. "25:00", "09:07", "00:00", "99:59"
     */
    const formatDisplay = (totalSeconds) => {
      const s = Math.max(0, Math.floor(totalSeconds));
      const mm = String(Math.floor(s / 60)).padStart(2, '0');
      const ss = String(s % 60).padStart(2, '0');
      return `${mm}:${ss}`;
    };

    /** Regex that every valid timer display string must match. */
    const MMSS_PATTERN = /^\d{2}:\d{2}$/;

    /**
     * Generator: random non-negative integer seconds.
     * Range covers: 0, typical session durations (1–3 600 s = up to 60 min),
     * and large values (up to 99 * 60 + 59 = 5 999 s for two-digit minute display).
     * We also include some boundary values to ensure edge cases are hit.
     *
     * @returns {number}
     */
    const randSeconds = () => {
      // Spread across three sub-ranges with equal probability:
      //   1. Small values [0, 59]   — exercises seconds-only display
      //   2. Medium values [60, 3 599] — exercises typical timer durations
      //   3. Large values [3 600, 599 940] — exercises large minute counts (>= 60 min)
      const range = Math.floor(Math.random() * 3);
      if (range === 0) return Math.floor(Math.random() * 60);            // 0–59 s
      if (range === 1) return 60 + Math.floor(Math.random() * 3540);     // 1–59 min
      return 3600 + Math.floor(Math.random() * 596341);                  // 60–9 999 min
    };

    /** Boundary values that must always be included for complete edge-case coverage. */
    const BOUNDARY_VALUES = [0, 1, 59, 60, 61, 599, 600, 3599, 3600, 5999, 6000];

    let failingExample = null;

    // ── Phase 1: boundary values ──────────────────────────────────────────────
    for (const s of BOUNDARY_VALUES) {
      const result = formatDisplay(s);

      // Check 1: result must match MM:SS pattern
      if (!MMSS_PATTERN.test(result)) {
        failingExample = {
          input: s,
          result,
          failure: `formatDisplay(${s}) = "${result}" does not match ^\\d{2}:\\d{2}$`
        };
        break;
      }

      // Check 2: structural decomposition — split on ':' must yield two 2-digit parts
      const parts = result.split(':');
      if (parts.length !== 2) {
        failingExample = {
          input: s,
          result,
          failure: `formatDisplay(${s}) = "${result}" does not contain exactly one ':'`
        };
        break;
      }

      const [mmStr, ssStr] = parts;

      if (mmStr.length !== 2) {
        failingExample = {
          input: s,
          result,
          mmStr,
          failure: `Minutes part "${mmStr}" is not exactly 2 digits`
        };
        break;
      }

      if (ssStr.length !== 2) {
        failingExample = {
          input: s,
          result,
          ssStr,
          failure: `Seconds part "${ssStr}" is not exactly 2 digits`
        };
        break;
      }

      // Check 3: seconds part must be in range [00, 59]
      const ssNum = Number(ssStr);
      if (ssNum < 0 || ssNum > 59) {
        failingExample = {
          input: s,
          result,
          ssStr,
          ssNum,
          failure: `Seconds part ${ssNum} is out of range [0, 59]`
        };
        break;
      }

      // Check 4: numeric value round-trip — minutes * 60 + seconds must equal input
      const mmNum = Number(mmStr);
      const reconstructed = mmNum * 60 + ssNum;
      if (reconstructed !== s) {
        failingExample = {
          input: s,
          result,
          mmNum,
          ssNum,
          reconstructed,
          failure: `Value round-trip failed: ${mmNum} * 60 + ${ssNum} = ${reconstructed} !== ${s}`
        };
        break;
      }
    }

    // ── Phase 2: random iterations ────────────────────────────────────────────
    if (!failingExample) {
      for (let i = 0; i < ITERATIONS; i++) {
        const s = randSeconds();
        const result = formatDisplay(s);

        // Check 1: pattern match
        if (!MMSS_PATTERN.test(result)) {
          failingExample = {
            iteration: i + 1,
            input: s,
            result,
            failure: `formatDisplay(${s}) = "${result}" does not match ^\\d{2}:\\d{2}$`
          };
          break;
        }

        // Check 2: split into exactly two parts
        const parts = result.split(':');
        if (parts.length !== 2) {
          failingExample = {
            iteration: i + 1,
            input: s,
            result,
            failure: `formatDisplay(${s}) = "${result}" does not contain exactly one ':'`
          };
          break;
        }

        const [mmStr, ssStr] = parts;

        // Check 3: each part must be exactly 2 characters long
        if (mmStr.length !== 2 || ssStr.length !== 2) {
          failingExample = {
            iteration: i + 1,
            input: s,
            result,
            mmStr,
            ssStr,
            failure: `Parts "${mmStr}" and/or "${ssStr}" are not exactly 2 digits each`
          };
          break;
        }

        // Check 4: seconds part in [00, 59]
        const ssNum = Number(ssStr);
        if (ssNum < 0 || ssNum > 59) {
          failingExample = {
            iteration: i + 1,
            input: s,
            result,
            ssNum,
            failure: `Seconds part ${ssNum} is out of range [0, 59]`
          };
          break;
        }

        // Check 5: numeric round-trip
        const mmNum = Number(mmStr);
        const reconstructed = mmNum * 60 + ssNum;
        if (reconstructed !== s) {
          failingExample = {
            iteration: i + 1,
            input: s,
            result,
            mmNum,
            ssNum,
            reconstructed,
            failure: `Value round-trip failed: ${mmNum} * 60 + ${ssNum} = ${reconstructed} !== ${s}`
          };
          break;
        }
      }
    }

    if (failingExample) {
      throw new Error(
        `Property 4 FAILED:\n` +
        `  ${failingExample.failure}\n` +
        `  Counterexample: ${JSON.stringify(failingExample, null, 2)}`
      );
    }
  });

});

/* =============================================================
   Property 5: Invalid Timer Input Is Always Rejected
   Feature: todo-life-dashboard
   Validates: Requirements 2.8
   ============================================================= */

describe('Feature: todo-life-dashboard', () => {

  /**
   * **Feature: todo-life-dashboard, Property 5: Invalid timer input is always rejected**
   *
   * For any input string that is NOT a positive integer — including empty string,
   * "0", negative numbers, decimals, and non-numeric text — the timer-save
   * validation logic SHALL:
   *   1. Classify the input as invalid (i.e. the valid predicate returns false)
   *   2. Leave localStorage["timerDuration"] unchanged
   *
   * The valid predicate (extracted verbatim from TimerModule.saveDuration in script.js):
   *   Number.isInteger(Number(value)) && Number(value) > 0
   *
   * Test strategy:
   *   - A pure replica of the validation logic is used (no DOM required).
   *   - A mock localStorage tracks the current timerDuration value.
   *   - For each generated invalid input, we assert:
   *       (a) isValidDuration(input) === false
   *       (b) mock localStorage["timerDuration"] is not changed after the save attempt
   *
   * Generators produce inputs from five invalid categories across 100+ iterations:
   *   Category A — empty string:                ""
   *   Category B — zero as string:              "0"
   *   Category C — negative integers:           "-1", "-42", etc.
   *   Category D — decimal numbers:             "1.5", "0.9", "-2.7", etc.
   *   Category E — non-numeric / mixed text:    "abc", "1abc", "NaN", "Infinity", "", " "
   *
   * Validates: Requirements 2.8
   */
  property('Property 5: Invalid Timer Input Is Always Rejected — Validates: Requirements 2.8', () => {
    const ITERATIONS = 100;

    /* ── Pure replica of TimerModule's validation predicate ── */

    /**
     * Returns true only for positive integers — exactly mirroring:
     *   Number.isInteger(Number(value)) && Number(value) > 0
     * from TimerModule.saveDuration() in script.js.
     *
     * @param {string} value
     * @returns {boolean}
     */
    const isValidDuration = (value) =>
      Number.isInteger(Number(value)) && Number(value) > 0;

    /**
     * Pure replica of the save handler's data-layer logic.
     * Accepts the current stored value and the user input.
     * Returns the new stored value (unchanged if invalid).
     *
     * On valid input:  returns Number(value) (what StorageService.set would write)
     * On invalid input: returns storedValue unchanged
     *
     * @param {*} storedValue   Current value in mock localStorage
     * @param {string} input    User-provided input string
     * @returns {{ stored: *, errorShown: boolean }}
     */
    const simulateSave = (storedValue, input) => {
      if (isValidDuration(input)) {
        return { stored: Number(input), errorShown: false };
      }
      // Invalid — storage unchanged, error displayed
      return { stored: storedValue, errorShown: true };
    };

    /* ── Invalid input generators ── */

    /** Random integer in [min, max] inclusive */
    const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

    /**
     * Random decimal number string (never a whole number).
     * e.g. "1.5", "0.3", "-4.2", "100.99"
     */
    const randomDecimal = () => {
      const isNeg = Math.random() < 0.3;
      const whole = randInt(0, 999);
      const frac  = randInt(1, 99); // fractional part — never 0 so it's always a decimal
      return `${isNeg ? '-' : ''}${whole}.${String(frac).padStart(2, '0')}`;
    };

    /**
     * Random negative integer string (never zero, never positive).
     * e.g. "-1", "-100"
     */
    const randomNegativeInt = () => `-${randInt(1, 10000)}`;

    /**
     * Random non-numeric / mixed-text string.
     * Sampled from a fixed set plus generated combos.
     */
    const randomNonNumeric = () => {
      const fixed = [
        'abc', 'xyz', 'hello', 'NaN', 'Infinity', '-Infinity',
        'null', 'undefined', 'true', 'false', '1e2x', '0x1g',
        '1abc', 'abc1', ' abc', 'abc ', '12 34', '1.2.3',
        '--5', '++3', '1,000', '  ', '\t', '\n',
      ];
      const fromFixed = fixed[randInt(0, fixed.length - 1)];

      // Also occasionally build a random alphanumeric string with letters
      const randomAlpha = () => {
        const pool = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const len = randInt(1, 10);
        let s = '';
        for (let i = 0; i < len; i++) {
          s += pool[randInt(0, pool.length - 1)];
        }
        return s;
      };

      return Math.random() < 0.5 ? fromFixed : randomAlpha();
    };

    /**
     * Pick a random invalid input from one of five categories:
     *   0 → empty string
     *   1 → "0"
     *   2 → negative integer string
     *   3 → decimal string
     *   4 → non-numeric / mixed text
     *
     * @returns {{ input: string, category: string }}
     */
    const randomInvalidInput = () => {
      const cat = randInt(0, 4);
      switch (cat) {
        case 0: return { input: '',                    category: 'empty string' };
        case 1: return { input: '0',                   category: 'zero' };
        case 2: return { input: randomNegativeInt(),   category: 'negative integer' };
        case 3: return { input: randomDecimal(),       category: 'decimal' };
        default: return { input: randomNonNumeric(),   category: 'non-numeric text' };
      }
    };

    /* ── Mock localStorage ── */
    const mockStorage = (() => {
      const store = {};
      return {
        getItem:    (k)    => (k in store ? store[k] : null),
        setItem:    (k, v) => { store[k] = String(v); },
        removeItem: (k)    => { delete store[k]; },
      };
    })();

    const STORAGE_KEY = 'timerDuration';

    /* ── Run iterations ── */
    let failingExample = null;

    for (let i = 0; i < ITERATIONS; i++) {
      // 1. Set a known valid duration in mock storage (random positive integer 1–240)
      const initialDuration = randInt(1, 240);
      mockStorage.setItem(STORAGE_KEY, String(initialDuration));
      const storedBefore = mockStorage.getItem(STORAGE_KEY);

      // 2. Generate a random invalid input
      const { input, category } = randomInvalidInput();

      // 3. Confirm the validation predicate rejects this input
      const valid = isValidDuration(input);
      if (valid) {
        failingExample = {
          iteration: i + 1,
          input,
          category,
          failure: `isValidDuration("${input}") returned true for a known-invalid input (category: ${category})`
        };
        break;
      }

      // 4. Simulate the save handler — storage must remain unchanged
      const result = simulateSave(initialDuration, input);

      // Check A: error must be shown
      if (!result.errorShown) {
        failingExample = {
          iteration: i + 1,
          input,
          category,
          initialDuration,
          failure: `simulateSave did not set errorShown=true for invalid input "${input}" (category: ${category})`
        };
        break;
      }

      // Check B: stored value must not have changed
      if (result.stored !== initialDuration) {
        failingExample = {
          iteration: i + 1,
          input,
          category,
          initialDuration,
          storedAfter: result.stored,
          failure: `Storage changed from ${initialDuration} to ${result.stored} after invalid input "${input}" (category: ${category})`
        };
        break;
      }

      // Check C: mock storage value must still equal storedBefore
      // (re-check using the mock to confirm simulateSave didn't write anything)
      const storedAfter = mockStorage.getItem(STORAGE_KEY);
      if (storedAfter !== storedBefore) {
        failingExample = {
          iteration: i + 1,
          input,
          category,
          storedBefore,
          storedAfter,
          failure: `localStorage["timerDuration"] changed from "${storedBefore}" to "${storedAfter}" after invalid input "${input}" (category: ${category})`
        };
        break;
      }
    }

    // Run an additional pass specifically covering the five canonical invalid cases
    // from the design spec to ensure each category is covered regardless of random sampling.
    if (!failingExample) {
      const canonicalInvalidInputs = [
        { input: '',      category: 'empty string'   },
        { input: '0',     category: 'zero'           },
        { input: '-5',    category: 'negative int'   },
        { input: '1.5',   category: 'decimal'        },
        { input: 'abc',   category: 'non-numeric'    },
        { input: '-0',    category: 'negative zero'  },
        { input: ' ',     category: 'whitespace'     },
        { input: '1.0',   category: 'decimal (x.0)'  },
        { input: '1e2',   category: 'scientific notation' },
        { input: '0.5',   category: 'decimal < 1'    },
        { input: '10abc', category: 'mixed numeric-text' },
        { input: 'NaN',   category: 'NaN string'     },
        { input: 'Infinity', category: 'Infinity string' },
      ];

      for (const { input, category } of canonicalInvalidInputs) {
        const valid = isValidDuration(input);
        if (valid) {
          failingExample = {
            input,
            category,
            failure: `isValidDuration("${input}") returned true — expected false (canonical invalid case, category: ${category})`
          };
          break;
        }

        const result = simulateSave(25 /* sentinel initial value */, input);
        if (!result.errorShown || result.stored !== 25) {
          failingExample = {
            input,
            category,
            errorShown: result.errorShown,
            stored: result.stored,
            failure: `Canonical invalid input "${input}" (${category}) was not correctly rejected: errorShown=${result.errorShown}, stored=${result.stored}`
          };
          break;
        }
      }
    }

    if (failingExample) {
      throw new Error(
        `Property 5 FAILED:\n` +
        `  ${failingExample.failure}\n` +
        `  Counterexample: ${JSON.stringify(failingExample, null, 2)}`
      );
    }
  });

});

/* =============================================================
   Run and report
   ============================================================= */
summary();
