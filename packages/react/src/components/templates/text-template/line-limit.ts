/**
 * How many lines of a bot text message are rendered at first, and how many more each "show more" adds
 * (asgard-sdk-pm#145). React inserts sibling nodes at a cost that grows with the square of their count: a
 * replayed 20,000-line message blocked the main thread for 4.7 s, which scales down to well under 1 ms at 200.
 * The value 200 is a product decision (2026-12-15), not a performance limit.
 */
export const LINE_BATCH = 200;

export interface LineLimitResult {
  /** The leading lines that fit the limit, cut at a line break. The whole text when nothing is hidden. */
  text: string;
  /** Lines left out. `0` when the whole text fits. */
  hiddenLines: number;
}

/**
 * Keeps the first `maxLines` lines of `text`. A line is a run of text between `\n` breaks, not a wrapped
 * line on screen. Trailing line breaks are not counted, so a message that ends in a newline does not report
 * an empty hidden line.
 */
export function limitLines(text: string, maxLines: number): LineLimitResult {
  const body = text.replace(/\n+$/, '');

  let cut = -1;
  let breaks = 0;
  let index = body.indexOf('\n');

  while (index !== -1) {
    breaks += 1;

    if (breaks === maxLines) cut = index;

    index = body.indexOf('\n', index + 1);
  }

  const totalLines = breaks + 1;

  if (cut === -1 || totalLines <= maxLines) return { text, hiddenLines: 0 };

  return { text: body.slice(0, cut), hiddenLines: totalLines - maxLines };
}
