/**
 * Initial state factory for the support graph.
 * @param {string} userMessage
 * @param {string} [conversationId]
 * @returns {object}
 */
export function createInitialState(
  userMessage,
  conversationId,
  conversationHistory = [],
  previousEntities = null,
) {
  return {
    conversationId: conversationId ?? `CONV-${Date.now()}`,
    userMessage,
    conversationHistory,
    previousEntities,
    intent: null,
    entities: null,
    user: null,
    order: null,
    shipment: null,
    supportHistory: [],
    policyDecision: null,
    actionResult: null,
    reviewerOutput: null,
    finalResponse: "",
    retryCount: 0,
    maxRetries: 2,
    errors: [],
    events: [],
    scratchpad: "",
    reactResult: null,
  };
}
