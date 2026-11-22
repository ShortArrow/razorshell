/**
 * @file keymapstore.ts
 * @brief chrome.storage access for the gui override layer, holding the active
 *        keymap so callers need not know how many layers compose it.
 */

import { defaultKeymap } from "./keymap";
import { Chord, mergeKeymap } from "./keymapmerge";
import { Keymap } from "./operation";
import { createCallbackList, onSyncKeyChange } from "./storagewatch";

const overridesKey = "keymapOverrides";

export type KeymapOverrides = Record<string, Chord>;

let guiOverrides: KeymapOverrides = {};
const listeners = createCallbackList();
let chromeListenerAttached = false;

/**
 * @fn getActiveKeymap
 * @brief Compose the layers currently in force.
 * @return Keymap[] - The defaults before init, the overridden keymap after
 */
export function getActiveKeymap(): Keymap[] {
  return mergeKeymap(defaultKeymap, guiOverrides);
}

/**
 * @fn getKeymapOverrides
 * @brief Read the gui override layer as stored.
 * @return KeymapOverrides - Chords by entry id, empty when nothing is overridden
 */
export function getKeymapOverrides(): KeymapOverrides {
  return guiOverrides;
}

async function loadOverrides(): Promise<void> {
  const data = await chrome.storage.sync.get({ [overridesKey]: {} }) as { keymapOverrides: KeymapOverrides };
  guiOverrides = data.keymapOverrides ?? {};
}

/**
 * @fn onKeymapChange
 * @brief Register a callback invoked whenever the active keymap is replaced.
 * @param listener - Receives no arguments
 * @return () => void - Releases this listener. The chrome listener installed by
 *         initKeymap stays for the page lifetime and fans out to this list.
 */
export function onKeymapChange(listener: () => void): () => void {
  return listeners.add(listener);
}

/**
 * @fn initKeymap
 * @brief Load the stored overrides and keep them in step with storage changes.
 * @return Promise<void>
 */
export async function initKeymap(): Promise<void> {
  await loadOverrides();
  if (chromeListenerAttached) {
    listeners.notify();
    return;
  }
  chromeListenerAttached = true;
  onSyncKeyChange(overridesKey, (newValue) => {
    guiOverrides = (newValue as KeymapOverrides | undefined) ?? {};
    listeners.notify();
  });
}

async function writeOverrides(overrides: KeymapOverrides): Promise<void> {
  await chrome.storage.sync.set({ [overridesKey]: overrides });
  guiOverrides = overrides;
  listeners.notify();
}

/**
 * @fn saveKeymapOverride
 * @brief Bind an entry to a chord in the gui layer.
 * @param string id - The keymap entry id
 * @param Chord chord - The chord replacing the entry's own
 * @return Promise<void>
 */
export async function saveKeymapOverride(id: string, chord: Chord): Promise<void> {
  await writeOverrides({ ...guiOverrides, [id]: chord });
}

/**
 * @fn clearKeymapOverride
 * @brief Drop one entry's gui override, restoring its default chord.
 * @param string id - The keymap entry id
 * @return Promise<void>
 */
export async function clearKeymapOverride(id: string): Promise<void> {
  const remaining = { ...guiOverrides };
  delete remaining[id];
  await writeOverrides(remaining);
}

/**
 * @fn clearAllKeymapOverrides
 * @brief Drop the whole gui layer.
 * @return Promise<void>
 */
export async function clearAllKeymapOverrides(): Promise<void> {
  await writeOverrides({});
}
