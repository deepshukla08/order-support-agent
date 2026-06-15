/**
 * supportMemory.js
 *
 * In-memory conversation store.
 * TODO: Replace with Redis or a database for production.
 */

const conversationStore = new Map();

export function saveConversation(conversationId, state) {
  conversationStore.set(conversationId, state);
}

export function getConversation(conversationId) {
  return conversationStore.get(conversationId) ?? null;
}

export function listConversations() {
  return Array.from(conversationStore.entries()).map(([id, state]) => ({
    conversationId: id,
    intent: state.intent?.intent,
    finalResponse: state.finalResponse,
  }));
}
