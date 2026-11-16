/**
 * @file uninstall.ts
 * @brief The anonymous survey the browser opens after Razorshell is uninstalled (ADR-0015).
 *
 * Imported by the service worker alone. A module shared with the options
 * bundle would be hoisted into a chunk the worker must `import`, and the
 * manifest registers the worker as a classic script, so it would load nothing.
 */

const formUrl =
  "https://docs.google.com/forms/d/e/1FAIpQLSdb9kSA7TuOhYZSPMm46wBy0ANS9tyIpb3AqC9TtNdXhsDLIQ/viewform";

/** The form's "Version" question, as Google Forms names it in a prefilled link. */
const versionEntry = "entry.965640582";

/**
 * @fn uninstallSurveyUrl
 * @brief The survey address, with the version question already answered when one is given.
 * @param string | undefined version - The extension version being uninstalled, or
 *        undefined for the bare form
 * @return string
 */
export function uninstallSurveyUrl(version: string | undefined): string {
  const url = new URL(formUrl);
  if (version === undefined) return url.href;
  url.searchParams.set("usp", "pp_url");
  url.searchParams.set(versionEntry, version);
  return url.href;
}

/** The part of `chrome.runtime` registration needs, so a test can supply its own. */
export interface UninstallRuntime {
  /** Returns a Promise in MV3; the installed type definitions still declare it void. */
  setUninstallURL: (url: string) => Promise<void> | void;
  getManifest: () => { version: string };
}

/**
 * The part of `chrome.permissions` registration needs. Firefox's answer
 * carries a `data_collection` key, Chrome's does not.
 */
export interface UninstallPermissions {
  getAll: () => Promise<object>;
}

/**
 * @fn registerUninstallSurvey
 * @brief Point the browser's uninstall page at the survey for the running version.
 * @details The browser keeps the address across worker restarts, so registering
 *          on every start is harmless and keeps the version current after an
 *          update. Under Firefox's data collection consent the manifest declares
 *          that nothing is collected (ADR-0020), so there the version stays off
 *          the address.
 * @param UninstallRuntime runtime - `chrome.runtime`
 * @param UninstallPermissions permissions - `chrome.permissions`
 * @return Promise<void>
 */
export async function registerUninstallSurvey(
  runtime: UninstallRuntime,
  permissions: UninstallPermissions,
): Promise<void> {
  const underDataConsent = "data_collection" in (await permissions.getAll());
  const version = underDataConsent ? undefined : runtime.getManifest().version;
  await runtime.setUninstallURL(uninstallSurveyUrl(version));
}
