/**
 * The inspector's toast as built from the page hook's report. The report
 * reaches the content script through a DOM event any page script can also
 * dispatch, so its parsing is pinned for shapes the hook never sends.
 */
import { beforeEach, describe, expect, test, vi } from "vitest";
import { emptyReport, parseReport, reportLines } from "../src/inspectreport";
import { Keymap } from "../src/operation";

const noop = () => {};

const ctrlK: Keymap = { id: "kill", label: "Kill line", operation: noop, ctrl: true, key: "k" };
const altB: Keymap = { id: "back", label: "Back word", operation: noop, alt: true, key: "b" };

beforeEach(() => {
  vi.stubGlobal("chrome", { i18n: { getMessage: (name: string) => `<${name}>` } });
});

describe("parseReport", () => {
  test("a detail that is not a string is the empty report", () => {
    expect(parseReport({ sources: ["x"], observed: [] })).toBe(emptyReport);
  });

  test("an array whose one element is report JSON is still not a report", () => {
    expect(parseReport([JSON.stringify({ sources: ["x"], observed: [] })])).toBe(emptyReport);
  });

  test("text that is not JSON is the empty report", () => {
    expect(parseReport("{")).toBe(emptyReport);
  });

  test("a field that is not an array reads as empty", () => {
    expect(parseReport(JSON.stringify({ sources: "x", observed: {} }))).toEqual(emptyReport);
  });

  test("a source that is not a string is dropped, the rest kept", () => {
    const detail = JSON.stringify({ sources: [1, null, "(e)=>{}"], observed: [] });
    expect(parseReport(detail)).toEqual({ sources: ["(e)=>{}"], observed: [] });
  });

  test("an observed chord that is not an object with a string key is dropped", () => {
    const chord = { key: "k", ctrl: true };
    const detail = JSON.stringify({ sources: [], observed: [null, 5, ["k"], { key: 3 }, chord] });
    expect(parseReport(detail)).toEqual({ sources: [], observed: [chord] });
  });

  test("a report with malformed elements still yields toast lines", () => {
    const detail = JSON.stringify({ sources: [1, "(e)=>{}"], observed: [null] });
    expect(reportLines(parseReport(detail), [ctrlK])).toEqual(["<inspect_unknown_listeners>1"]);
  });

  test("a well-formed report passes through", () => {
    const report = { sources: ["(e) => e.preventDefault()"], observed: [{ key: "k", ctrl: true }] };
    expect(parseReport(JSON.stringify(report))).toEqual(report);
  });
});

describe("reportLines", () => {
  test("nothing observed and no listeners says nothing", () => {
    expect(reportLines(emptyReport, [ctrlK, altB])).toEqual([]);
  });

  test("an observed chord is named under its own title", () => {
    const report = { sources: [], observed: [{ key: "k", ctrl: true, alt: false, shift: false }] };
    expect(reportLines(report, [ctrlK, altB])).toEqual(["<inspect_observed_title>", "Ctrl+k — Kill line"]);
  });

  test("an observed chord matches only with the same modifiers", () => {
    const report = { sources: [], observed: [{ key: "k", ctrl: true, shift: true }] };
    expect(reportLines(report, [ctrlK])).toEqual([]);
  });

  test("a listener source testing a chord is named under the static title", () => {
    const source = `(e)=>{if(e.altKey&&e.key==='b'){e.preventDefault();}}`;
    expect(reportLines({ sources: [source], observed: [] }, [ctrlK, altB])).toEqual([
      "<inspect_static_title>",
      "Alt+b — Back word",
    ]);
  });

  test("listeners matching no chord are counted, not named", () => {
    const report = { sources: ["(e)=>{}", "(e)=>{e.preventDefault()}"], observed: [] };
    expect(reportLines(report, [ctrlK])).toEqual(["<inspect_unknown_listeners>2"]);
  });

  test("observed conflicts come first, then suspected ones, then the count", () => {
    const report = {
      sources: [`(e)=>{if(e.altKey&&e.key==='b')e.preventDefault()}`, "(e)=>{}"],
      observed: [{ key: "k", ctrl: true }],
    };
    expect(reportLines(report, [ctrlK, altB])).toEqual([
      "<inspect_observed_title>",
      "Ctrl+k — Kill line",
      "<inspect_static_title>",
      "Alt+b — Back word",
      "<inspect_unknown_listeners>1",
    ]);
  });
});
