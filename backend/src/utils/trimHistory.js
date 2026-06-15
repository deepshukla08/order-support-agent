/**
 * Trims conversation history to stay within token budget.
 *
 * Strategy:
 *  1. Keep at most `maxExchanges` user/assistant pairs (most recent).
 *  2. If total char length still exceeds `maxChars`, drop oldest pairs one
 *     at a time until it fits.
 *  3. Always preserves complete pairs so context stays coherent.
 *
 * @param {Array<{role: string, content: string}>} history
 * @param {object} opts
 * @param {number} opts.maxExchanges - Max number of back-and-forth exchanges (default 5)
 * @param {number} opts.maxChars     - Hard char budget (default 4000 ≈ ~1000 tokens)
 * @returns {Array<{role: string, content: string}>}
 */
export function trimHistory(
  history,
  { maxExchanges = 5, maxChars = 4000 } = {},
) {
  if (!Array.isArray(history) || history.length === 0) return [];

  // Ensure we have an even number (complete pairs)
  let trimmed = history.length % 2 === 0 ? history : history.slice(1);

  // Keep only the most recent N exchanges
  const maxMessages = maxExchanges * 2;
  if (trimmed.length > maxMessages) {
    trimmed = trimmed.slice(trimmed.length - maxMessages);
  }

  // Drop oldest pairs until under char budget
  while (trimmed.length > 2) {
    const totalChars = trimmed.reduce(
      (sum, m) => sum + (m.content?.length ?? 0),
      0,
    );
    if (totalChars <= maxChars) break;
    trimmed = trimmed.slice(2); // drop oldest pair
  }

  return trimmed;
}
