/**
 * @file richword.ts
 * @brief readline's word boundary inside a contenteditable, computed over the
 *        text of the line the caret is in rather than over one text node.
 *
 * A word in rich text is often split across text nodes: by formatting
 * ("ba" + bold "r"), or by an editor that simply left two adjacent nodes. A
 * text-node edge is therefore not a word edge. The line is the run of text
 * nodes around the caret that no block element and no `<br>` interrupts; inline
 * elements such as `<b>` and `<span>` are walked through. The boundary itself
 * is `cursor`'s, the one a text field uses, so both kinds of field land on the
 * same place on every platform (ADR-0021).
 */

import { cursor, isWordCharacter } from "./cursor";

/** A caret position: a text node and an offset into its data. */
export interface TextPoint {
  node: Text;
  offset: number;
}

const blockTags = new Set([
  "ADDRESS", "ARTICLE", "ASIDE", "BLOCKQUOTE", "DD", "DIV", "DL", "DT",
  "FIELDSET", "FIGCAPTION", "FIGURE", "FOOTER", "FORM", "H1", "H2", "H3",
  "H4", "H5", "H6", "HEADER", "HR", "LI", "MAIN", "NAV", "OL", "P", "PRE",
  "SECTION", "TABLE", "TBODY", "TD", "TFOOT", "TH", "THEAD", "TR", "UL",
]);

/** Whether an element ends the line: a block element or a `<br>`. */
function breaksLine(element: Element): boolean {
  return element.tagName === "BR" || blockTags.has(element.tagName);
}

/** The nearest block ancestor of `node`, or `root` when there is none below it. */
function blockOf(node: Node, root: Element): Element {
  for (let current = node.parentElement; current && current !== root; current = current.parentElement) {
    if (blockTags.has(current.tagName)) return current;
  }
  return root;
}

/**
 * The text nodes of the line holding `caret`, in document order: the nodes of
 * its block, cut at every line-breaking element, keeping the stretch that
 * contains the caret's node.
 */
function lineNodes(caret: Text, root: Element): Text[] {
  const block = blockOf(caret, root);
  const lines: Text[][] = [[]];
  const visit = (parent: Node): void => {
    for (const child of Array.from(parent.childNodes)) {
      if (child instanceof Text) {
        lines[lines.length - 1].push(child);
      } else if (child instanceof Element) {
        if (breaksLine(child)) {
          lines.push([]);
          visit(child);
          lines.push([]);
        } else {
          visit(child);
        }
      }
    }
  };
  visit(block);
  return lines.find((line) => line.includes(caret)) ?? [caret];
}

/**
 * Where readline's forward-word (`forward`) or backward-word lands from `caret`
 * inside `root`, or null when no word lies between the caret and the edge of
 * its line, leaving the step across lines to the caller.
 *
 * A target that falls between two text nodes is reported in the node the motion
 * came from, so the caret stays on the side of the boundary it moved through.
 */
export function wordTarget(caret: TextPoint, root: Element, forward: boolean): TextPoint | null {
  const nodes = lineNodes(caret.node, root);
  const starts: number[] = [];
  let text = "";
  for (const node of nodes) {
    starts.push(text.length);
    text += node.data;
  }
  const from = starts[nodes.indexOf(caret.node)] + caret.offset;
  const to = forward ? cursor.getEndOfWord(text, from) : cursor.getTopOfWord(text, from);
  const crossed = forward ? text.slice(from, to) : text.slice(to, from);
  if (![...crossed].some(isWordCharacter)) return null;
  return pointAt(nodes, starts, to, forward);
}

function pointAt(nodes: Text[], starts: number[], index: number, forward: boolean): TextPoint {
  const order = forward ? nodes.map((_, i) => i) : nodes.map((_, i) => nodes.length - 1 - i);
  for (const i of order) {
    const start = starts[i];
    const end = start + nodes[i].data.length;
    if (nodes[i].data.length === 0) continue;
    if (forward ? index > start && index <= end : index >= start && index < end) {
      return { node: nodes[i], offset: index - start };
    }
  }
  const last = forward ? nodes[nodes.length - 1] : nodes[0];
  return { node: last, offset: forward ? last.data.length : 0 };
}
