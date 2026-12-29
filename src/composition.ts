/**
 * @file composition.ts
 * @brief Which element an IME composition is in flight in, for the reclaimed
 *        chords, which arrive as commands with no keydown whose `isComposing`
 *        could be read.
 *
 * The state is the element that started composing, not a flag. A field removed
 * from the page mid-composition never delivers `compositionend` to the
 * document, so a flag would stay set and swallow every later chord in the
 * frame. Tied to its element, the state lapses on its own once that element is
 * gone or no longer the field the chord is aimed at.
 */

export interface CompositionTracker {
  /** Records the element a `compositionstart` came from. */
  start(target: EventTarget | null): void;
  /** Records a `compositionend`. */
  end(): void;
  /** Whether a composition is in flight in `field`, still on the page. */
  isComposingIn(field: Element): boolean;
}

export function compositionTracker(): CompositionTracker {
  let composingIn: Element | null = null;
  return {
    start(target) {
      composingIn = target instanceof Element ? target : null;
    },
    end() {
      composingIn = null;
    },
    isComposingIn(field) {
      if (composingIn === null) return false;
      if (!composingIn.isConnected) {
        composingIn = null;
        return false;
      }
      return composingIn === field;
    },
  };
}
