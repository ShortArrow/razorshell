/**
 * @file storagewatch.ts
 * @brief The two halves every settings store uses to follow `chrome.storage.sync`:
 *        a releasable callback list, and a chrome listener filtered to one key.
 *        A store installs its chrome listener once for the page lifetime and fans
 *        out to its list, so subscriber churn adds nothing to chrome.
 */

/** A callback list whose entries can be released one at a time. */
export interface CallbackList<T> {
  /**
   * @fn add
   * @brief Register a callback.
   * @return () => void - Releases this callback and no other; calling it again does nothing
   */
  add(callback: (value: T) => void): () => void;
  /**
   * @fn notify
   * @brief Call every callback registered when the call starts; one added meanwhile waits for the next.
   */
  notify(value: T): void;
}

/**
 * @fn createCallbackList
 * @brief An empty callback list.
 * @return CallbackList<T>
 */
export function createCallbackList<T = void>(): CallbackList<T> {
  const callbacks = new Set<(value: T) => void>();
  return {
    add(callback) {
      callbacks.add(callback);
      return () => {
        callbacks.delete(callback);
      };
    },
    notify(value) {
      for (const callback of [...callbacks]) callback(value);
    },
  };
}

/**
 * @fn onSyncKeyChange
 * @brief Add a `chrome.storage.onChanged` listener that runs only for one key in the sync area.
 * @details Each call adds a listener that is never removed; the caller guards it to once per page.
 * @param string key - The storage key to follow
 * @param handler - Receives the key's new value, undefined when the key was removed
 */
export function onSyncKeyChange(key: string, handler: (newValue: unknown) => void): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    const change = changes[key];
    if (!change) return;
    handler(change.newValue);
  });
}
