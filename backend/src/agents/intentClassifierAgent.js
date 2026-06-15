import { getLLM } from "../utils/llm.js";
import { intentClassifierPrompt } from "../prompts/intentClassifierPrompt.js";
import { validateJson, extractJsonFromText } from "../utils/validateJson.js";
import { z } from "zod";

const IntentSchema = z.object({
  intent: z.enum([
    "order_status",
    "cancel_order",
    "refund_request",
    "return_request",
    "damaged_order",
    "wrong_item_received",
    "change_address",
    "payment_issue",
    "invoice_request",
    "unknown",
  ]),
  requiresAction: z.boolean(),
  needsOrderData: z.boolean(),
  urgency: z.enum(["low", "medium", "high"]),
  summary: z.string(),
});

/**
 * Intent Classifier Agent
 * Input: state.userMessage
 * Output: { intent, requiresAction, needsOrderData, urgency, summary }
 */
export async function intentClassifierAgent(state) {
  const llm = getLLM({ level: "fast", temperature: 0 });

  // Build a readable conversation context from history
  const history = state.conversationHistory ?? [];
  const conversationContext =
    history.length > 0
      ? history
          .map(
            (m) => `${m.role === "assistant" ? "Agent" : "User"}: ${m.content}`,
          )
          .join("\n")
      : "(no prior conversation)";

  const prompt = intentClassifierPrompt
    .replace("{conversationContext}", conversationContext)
    .replace("{userMessage}", state.userMessage);

  const response = await llm.invoke(prompt);
  const raw =
    typeof response.content === "string"
      ? response.content
      : JSON.stringify(response.content);
  const json = extractJsonFromText(raw);
  const { data, error } = validateJson(json, IntentSchema);

  if (error || !data) {
    return {
      ...state,
      intent: {
        intent: "unknown",
        requiresAction: false,
        needsOrderData: false,
        urgency: "low",
        summary: state.userMessage,
      },
      events: [...(state.events ?? []), { step: "intent_classifier", error }],
    };
  }

  return {
    ...state,
    intent: data,
    events: [
      ...(state.events ?? []),
      { step: "intent_classifier", result: data },
    ],
  };
}
