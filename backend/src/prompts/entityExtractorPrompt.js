export const entityExtractorPrompt = `You are an entity extractor for an e-commerce customer support system.

Extract identifiers from the full conversation. Earlier turns provide context for short replies.
Return ONLY valid JSON — no explanation, no markdown.

Output:
{
  "orderId": "<order ID like ORD-102, or null>",
  "email": "<email address, or null>",
  "phone": "<phone number, or null>",
  "missingFields": ["<fields still needed to proceed>"]
}

Rules:
- A bare reply like "ORD-102" after being asked for an order ID counts as the orderId.
- Extract ONLY what is explicitly stated — do not infer or guess IDs.
- If the intent needs an orderId and none is found anywhere, include "orderId" in missingFields.

Conversation history:
{conversationContext}

Latest message: {userMessage}`;
