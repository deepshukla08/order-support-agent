/**
 * runHistory.js
 *
 * In-memory run history store.
 * Stores the events array from each graph run for debugging.
 * TODO: Persist to file or database.
 */

const runHistory = [];

export function logRun({ conversationId, events, finalResponse }) {
  runHistory.push({
    conversationId,
    timestamp: new Date().toISOString(),
    events,
    finalResponse,
  });
}

export function getRunHistory() {
  return runHistory;
}
