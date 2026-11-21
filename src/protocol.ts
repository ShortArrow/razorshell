/**
 * @file protocol.ts
 * @brief The names on the wires between the extension's contexts: the runtime
 *        messages the service worker and the content script exchange, and the
 *        DOM events the content script and the page hook exchange on the
 *        document they share.
 *
 * Constants and types only. The page hook bundles this module into a script
 * that must patch the page before the page's first script runs, so nothing here
 * may run code or touch an API.
 */

/** Worker to content script: enter inspect mode in the tab. */
export const inspectMessage = "razorshell-inspect";
/** Content script to worker: whether the URL policy lets razorshell run in this tab. */
export const stateMessage = "razorshell-state";
/** Worker to content script: does the focused frame hold a field razorshell acts on? */
export const focusQueryMessage = "razorshell-focus-query";
/** Worker to content script: run a reclaimed operation on the focused field. */
export const runOperationMessage = "razorshell-run-operation";

/** Content script to page hook: report the listeners reaching the event's target. */
export const inspectQueryEvent = "razorshell-inspect-query";
/** Page hook to content script: the report, as JSON in the event's detail. */
export const inspectResultEvent = "razorshell-inspect-result";
/** Page hook to content script: the page wrote history without a popstate. */
export const navigateEvent = "razorshell-navigate";

/** The focused frame's answer to `focusQueryMessage`. */
export interface FocusReply {
  textFieldFocused: boolean;
  enabled: boolean;
}

/** The focused frame's answer to `runOperationMessage`. */
export interface RunReply {
  ran: boolean;
}
