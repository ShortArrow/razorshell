/**
 * @file pagehook.ts
 * @brief Runs in the page's own world to record which keydown listeners the
 *        page registers and which chords those listeners actually cancel during
 *        real typing, so the inspector reports observation rather than guesswork.
 *        No chrome.* API is available here; imports are bundled into the
 *        script, so only modules that run nothing may be imported.
 *
 * The registry lives as long as the frame, so nothing in it may own a page
 * object. Every element the page ever put a keydown listener on would otherwise
 * stay reachable from this module, with its subtree and whatever its listener
 * captured, for the life of the document and on every page the extension runs
 * on. Targets and listeners are therefore held weakly, and a
 * `FinalizationRegistry` drops the record once the target is collected.
 *
 * The weakness itself has no behavioral test: garbage collection cannot be
 * forced from a test, so no assertion can tell a weak reference from a strong
 * one. Reviewers must check that part by reading it.
 */

import { inspectQueryEvent, inspectResultEvent, navigateEvent } from "./protocol";

/**
 * One keydown listener the page holds on a target, mirroring the platform's
 * own (target, listener, capture) identity so a removal can find it again.
 *
 * Both references are weak. A record whose target or listener has been
 * collected describes a listener that can no longer run, so it is pruned rather
 * than reported.
 */
interface Registration {
  target: WeakRef<EventTarget>;
  listener: WeakRef<object>;
  source: string;
  capture: boolean;
  /** Set from `options.once`: the platform drops this one after it fires. */
  once: boolean;
}

interface ObservedChord {
  key: string;
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
}

const sourceLimit = 5000;

const registrations: Registration[] = [];
const observed = new Map<string, ObservedChord>();

/**
 * Drops a record when its target is collected, so a page that churns through
 * elements does not grow the list without bound. Absent on engines older than
 * the weak references themselves, where the pruning in `collectSources` is the
 * only cleanup and is enough.
 */
const collected: FinalizationRegistry<Registration> | null =
  typeof FinalizationRegistry === "function"
    ? new FinalizationRegistry<Registration>(forget)
    : null;

function forget(registration: Registration): void {
  const index = registrations.indexOf(registration);
  if (index !== -1) registrations.splice(index, 1);
}

/** Removes the record at `index` and stops the collector from chasing it. */
function drop(index: number): void {
  const [registration] = registrations.splice(index, 1);
  if (registration !== undefined) collected?.unregister(registration);
}

function readOnce(options: boolean | AddEventListenerOptions | undefined): boolean {
  if (typeof options === "boolean") return false;
  return options?.once === true;
}

function readCapture(options: boolean | AddEventListenerOptions | undefined): boolean {
  if (typeof options === "boolean") return options;
  return options?.capture === true;
}

function callableOf(listener: EventListenerOrEventListenerObject): unknown {
  if (typeof listener === "function") return listener;
  return listener.handleEvent;
}

function observedKey(chord: ObservedChord): string {
  return `${chord.key}\0${chord.ctrl}\0${chord.alt}\0${chord.shift}`;
}

function recordObserved(event: KeyboardEvent): void {
  const chord: ObservedChord = {
    key: event.key,
    ctrl: event.ctrlKey,
    alt: event.altKey,
    shift: event.shiftKey,
  };
  observed.set(observedKey(chord), chord);
}

function isCandidate(event: Event): event is KeyboardEvent {
  const candidate = event as KeyboardEvent;
  return event.isTrusted && (candidate.ctrlKey === true || candidate.altKey === true);
}

/**
 * Runs the page's listener with event.preventDefault replaced by a probe, so a
 * call is seen even when razorshell has already cancelled the event and
 * defaultPrevented would read true either way.
 */
function watchPreventDefault(event: Event, run: () => void): void {
  if (!isCandidate(event)) {
    run();
    return;
  }
  const original = event.preventDefault;
  let called = false;
  try {
    event.preventDefault = function patched(this: Event, ...args: []): void {
      called = true;
      return original.apply(this, args);
    };
    run();
  } finally {
    event.preventDefault = original;
  }
  if (called) recordObserved(event);
}

const wrappers = new WeakMap<object, EventListener>();

function wrapListener(listener: EventListenerOrEventListenerObject): EventListener {
  const callable = callableOf(listener);
  if (typeof callable !== "function") return listener as EventListener;
  const existing = wrappers.get(listener as object);
  if (existing) return existing;
  const wrapper: EventListener = function wrapped(this: unknown, event: Event): void {
    watchPreventDefault(event, () => {
      (callable as (this: unknown, event: Event) => void).call(
        typeof listener === "function" ? this : listener,
        event,
      );
    });
    forgetOnce(event.currentTarget, listener);
  };
  wrappers.set(listener as object, wrapper);
  return wrapper;
}

/**
 * Drops the records a `{ once: true }` registration has just consumed. The
 * platform removes the wrapper from the target itself; without this the record
 * would keep naming a listener that can never run again. Capture is not part of
 * the match, because both flavours of one listener on one target fire through
 * this single shared wrapper.
 */
function forgetOnce(target: EventTarget | null, listener: EventListenerOrEventListenerObject): void {
  if (target === null) return;
  for (let index = registrations.length - 1; index >= 0; index -= 1) {
    const registration = registrations[index];
    if (
      registration.once &&
      registration.target.deref() === target &&
      registration.listener.deref() === listener
    ) {
      drop(index);
    }
  }
}

const nativeAddEventListener = EventTarget.prototype.addEventListener;

EventTarget.prototype.addEventListener = function patchedAddEventListener(
  this: EventTarget,
  type: string,
  listener: EventListenerOrEventListenerObject | null,
  options?: boolean | AddEventListenerOptions,
): void {
  if (type !== "keydown" || listener === null) {
    return nativeAddEventListener.call(this, type, listener, options);
  }
  const callable = callableOf(listener);
  if (typeof callable !== "function") {
    return nativeAddEventListener.call(this, type, listener, options);
  }
  // The platform goes first: a receiver that is not an EventTarget raises its
  // own TypeError here, before any WeakRef could raise a different one, and a
  // registration is recorded only for a listener the platform accepted.
  nativeAddEventListener.call(this, type, wrapListener(listener), options);
  // WebIDL reads a null or undefined receiver as the global object, so the
  // registration follows the platform there instead of handing WeakRef a null.
  const target: EventTarget = (this as EventTarget | null | undefined) ?? window;
  const capture = readCapture(options);
  if (findRegistration(target, listener, capture) === -1) {
    const registration: Registration = {
      target: new WeakRef(target),
      listener: new WeakRef(listener as object),
      source: sourceOf(callable),
      capture,
      once: readOnce(options),
    };
    registrations.push(registration);
    collected?.register(target, registration, registration);
  }
};

/**
 * The listener's source text for the inspector's static analysis, or an empty
 * string when it cannot be read. `Function.prototype.toString` throws for a
 * Proxy and a page may install a `toString` of its own; neither is a reason for
 * the page's `addEventListener` to throw, and an unreadable listener is
 * reported as one the inspector could not analyze.
 */
function sourceOf(callable: unknown): string {
  try {
    return String(callable).slice(0, sourceLimit);
  } catch {
    return "";
  }
}

const nativeRemoveEventListener = EventTarget.prototype.removeEventListener;

/**
 * The inverse of the patched add. The page hands back the listener it
 * registered, but what sits on the target is the wrapper, so the wrapper is
 * what the platform must be asked to drop; capture matching is left to the
 * platform exactly as it would be for the bare listener. A listener this hook
 * never wrapped is passed through untouched.
 */
EventTarget.prototype.removeEventListener = function patchedRemoveEventListener(
  this: EventTarget,
  type: string,
  listener: EventListenerOrEventListenerObject | null,
  options?: boolean | EventListenerOptions,
): void {
  if (type !== "keydown" || listener === null) {
    return nativeRemoveEventListener.call(this, type, listener, options);
  }
  const wrapper = wrappers.get(listener as object);
  if (wrapper === undefined) {
    return nativeRemoveEventListener.call(this, type, listener, options);
  }
  const index = findRegistration(this, listener, readCapture(options));
  if (index !== -1) drop(index);
  return nativeRemoveEventListener.call(this, type, wrapper, options);
};

function findRegistration(
  target: EventTarget,
  listener: EventListenerOrEventListenerObject,
  capture: boolean,
): number {
  return registrations.findIndex(
    (registration) =>
      registration.target.deref() === target &&
      registration.listener.deref() === listener &&
      registration.capture === capture,
  );
}

function reachesTarget(registration: Registration, target: EventTarget | null): boolean {
  const owner = registration.target.deref();
  if (owner === undefined) return false;
  if (owner === document || owner === window) return true;
  if (target === null) return false;
  if (owner === target) return true;
  if (!(owner instanceof Node) || !(target instanceof Node)) return false;
  return owner.contains(target);
}

/** True while the record still describes a listener that could run. */
function isLive(registration: Registration): boolean {
  return registration.target.deref() !== undefined && registration.listener.deref() !== undefined;
}

/**
 * The sources reaching `target`, pruning as it goes every record whose target or
 * listener has been collected since. The query is the only moment this module
 * walks the whole list, so it is where a dead record is cheapest to notice.
 */
function collectSources(target: EventTarget | null): string[] {
  const sources: string[] = [];
  for (let index = registrations.length - 1; index >= 0; index -= 1) {
    const registration = registrations[index];
    if (!isLive(registration)) {
      drop(index);
      continue;
    }
    if (reachesTarget(registration, target)) sources.unshift(registration.source);
  }
  return sources;
}

function respond(event: Event): void {
  const detail = JSON.stringify({
    sources: collectSources(event.target),
    observed: [...observed.values()],
  });
  document.dispatchEvent(new CustomEvent(inspectResultEvent, { detail }));
}

document.addEventListener(inspectQueryEvent, respond, { capture: true });

type HistoryWrite = (data: unknown, unused: string, url?: string | URL | null) => void;

/**
 * Announces same-document navigation, which fires no popstate and would otherwise
 * leave the isolated world holding a url policy decided for the previous location.
 */
function announceHistoryWrite(native: HistoryWrite): HistoryWrite {
  return function patched(this: History, ...args: Parameters<HistoryWrite>): void {
    native.apply(this, args);
    document.dispatchEvent(new CustomEvent(navigateEvent));
  };
}

history.pushState = announceHistoryWrite(history.pushState);
history.replaceState = announceHistoryWrite(history.replaceState);
