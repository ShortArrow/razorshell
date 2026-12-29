// @vitest-environment jsdom
import { describe, expect, test } from "vitest";
import { stepWord } from "../src/editableoperation";
import { wordTarget } from "../src/richword";

/** Builds a detached root holding `html`. */
function setup(html: string): HTMLElement {
  const root = document.createElement("div");
  root.innerHTML = html;
  return root;
}

function textNodes(root: Node): Text[] {
  const found: Text[] = [];
  const walk = (node: Node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child instanceof Text) found.push(child);
      else walk(child);
    }
  };
  walk(root);
  return found;
}

/** The target as the line's text with "|" at the landing point. */
function landing(root: HTMLElement, node: Text, offset: number, forward: boolean): string | null {
  const target = wordTarget({ node, offset }, root, forward);
  if (target === null) return null;
  return textNodes(root)
    .map((text) => (text === target.node ? text.data.slice(0, target.offset) + "|" + text.data.slice(target.offset) : text.data))
    .join("");
}

describe("wordTarget walks a word split across text nodes", () => {
  test("given 'foo ba' + bold 'r baz', when Alt+F from the start of 'ba', then it lands after 'bar'", () => {
    const root = setup("foo ba<b>r baz</b>");
    const [first] = textNodes(root);
    expect(landing(root, first, 4, true)).toBe("foo bar| baz");
  });

  test("given 'foo ba' + bold 'r baz', when Alt+B from after 'r', then it lands before 'bar'", () => {
    const root = setup("foo ba<b>r baz</b>");
    const [, second] = textNodes(root);
    expect(landing(root, second, 1, false)).toBe("foo |bar baz");
  });

  test("given a word split into two plain adjacent text nodes, when Alt+F and Alt+B, then the split is not a word edge", () => {
    const root = setup("");
    root.append(document.createTextNode("foo ba"), document.createTextNode("r baz"));
    const [first, second] = textNodes(root);
    expect(landing(root, first, 4, true)).toBe("foo bar| baz");
    expect(landing(root, second, 1, false)).toBe("foo |bar baz");
  });

  test("given an empty text node inside the word, when Alt+F, then it is stepped over", () => {
    const root = setup("");
    root.append(document.createTextNode("foo ba"), document.createTextNode(""), document.createTextNode("r baz"));
    const [first] = textNodes(root);
    expect(landing(root, first, 4, true)).toBe("foo bar| baz");
  });

  test("given a caret inside one node, when Alt+F and Alt+B, then it moves as in a text field", () => {
    const root = setup("foo bar baz");
    const [node] = textNodes(root);
    expect(landing(root, node, 7, true)).toBe("foo bar baz|");
    expect(landing(root, node, 4, false)).toBe("|foo bar baz");
  });
});

describe("wordTarget stops at the edge of the line", () => {
  test("given a <br> after the last word, when Alt+F at the line's end, then it leaves the step to the browser", () => {
    const root = setup("foo bar<br>baz");
    const [first] = textNodes(root);
    expect(wordTarget({ node: first, offset: 7 }, root, true)).toBeNull();
  });

  test("given a <br> before the first word, when Alt+B at the line's start, then it leaves the step to the browser", () => {
    const root = setup("foo<br>bar baz");
    const [, second] = textNodes(root);
    expect(wordTarget({ node: second, offset: 0 }, root, false)).toBeNull();
  });

  test("given two paragraphs, when Alt+F from the last word of the first, then it does not reach into the second", () => {
    const root = setup("<p>foo ba</p><p>r baz</p>");
    const [first] = textNodes(root);
    expect(landing(root, first, 4, true)).toBe("foo ba|r baz");
  });

  test("given only spaces up to the line's end, when Alt+F, then it leaves the step to the browser", () => {
    const root = setup("foo   ");
    const [node] = textNodes(root);
    expect(wordTarget({ node, offset: 3 }, root, true)).toBeNull();
  });
});

describe("stepWord measures a rich-text word motion from the edge of a selection", () => {
  test.each([
    ["left to right", false],
    ["right to left", true],
  ])("given 'bar' selected %s in 'foo bar baz', when Alt+B and Alt+F, then the caret lands on 0 and 11", (_name, fromRight) => {
    const root = setup("foo bar baz");
    document.body.append(root);
    const [node] = textNodes(root);
    const selection = window.getSelection()!;
    for (const [forward, expected] of [
      [false, 0],
      [true, 11],
    ] as const) {
      if (fromRight) selection.setBaseAndExtent(node, 7, node, 4);
      else selection.setBaseAndExtent(node, 4, node, 7);
      expect(stepWord(selection, root, forward)).toBe(true);
      expect([selection.focusOffset, selection.isCollapsed]).toEqual([expected, true]);
    }
    root.remove();
  });

  test("given a caret at the end of its line, when Alt+F, then it only reports the step as left to the browser", () => {
    const root = setup("foo<br>bar");
    document.body.append(root);
    const [first] = textNodes(root);
    const selection = window.getSelection()!;
    selection.collapse(first, 3);
    expect(stepWord(selection, root, true)).toBe(false);
    expect([selection.focusNode, selection.focusOffset]).toEqual([first, 3]);
    root.remove();
  });
});
