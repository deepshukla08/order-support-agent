const BASE_URL = "/api/support";

/**
 * Run the support agent with a customer message.
 * @param {string} message - The latest user message
 * @param {string} conversationId - Persistent ID for this session
 * @param {Array<{role: string, content: string}>} conversationHistory - Previous turns
 * @returns {Promise<{ success: boolean, finalResponse: string, events: object[], state: object }>}
 */
export async function runSupportAgent(
  message,
  conversationId,
  conversationHistory = [],
  previousEntities = null,
) {
  const res = await fetch(`${BASE_URL}/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      conversationId,
      conversationHistory,
      previousEntities,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `HTTP ${res.status}`);
  }

  return res.json();
}
