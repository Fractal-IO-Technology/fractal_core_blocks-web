/*
 * User-perceived characters (grapheme clusters), the unit the Android and iOS renderers count text
 * lengths in: an emoji with a skin tone, or a letter with a combining accent, is one character.
 */
const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** The user-perceived characters of `text`, in order. */
export function graphemes(text: string): string[] {
  return Array.from(segmenter.segment(text), (part) => part.segment);
}

/** `text` cut to at most `max` user-perceived characters (none when `max` is 0 or less). */
export function truncateToCharacters(text: string, max: number): string {
  const limit = Math.max(0, max);
  // A character takes at least one UTF-16 unit, so a short string cannot exceed the limit.
  if (text.length <= limit) return text;
  return graphemes(text).slice(0, limit).join("");
}
