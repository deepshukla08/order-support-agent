import { getLLM } from "../utils/llm.js";
import { entityExtractorPrompt } from "../prompts/entityExtractorPrompt.js";
import { validateJson, extractJsonFromText } from "../utils/validateJson.js";
import { z } from "zod";

const EntitySchema = z.object({
  orderId: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  missingFields: z.array(z.string()),
});

/**
 * Entity Extractor Agent
 * Input: state.userMessage
 * Output: { orderId, email, phone, missingFields }
 */
export async function entityExtractorAgent(state) {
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

  const prompt = entityExtractorPrompt
    .replace("{conversationContext}", conversationContext)
    .replace("{userMessage}", state.userMessage);

  const response = await llm.invoke(prompt);
  const raw =
    typeof response.content === "string"
      ? response.content
      : JSON.stringify(response.content);
  const json = extractJsonFromText(raw);
  const { data, error } = validateJson(json, EntitySchema);

  // Merge with previousEntities: newly extracted values take precedence,
  // but fall back to whatever was extracted in a prior turn.
  const prev = state.previousEntities ?? {};

  if (error || !data) {
    const merged = {
      orderId: prev.orderId ?? null,
      email: prev.email ?? null,
      phone: prev.phone ?? null,
      missingFields: prev.orderId ? [] : ["orderId"],
    };
    return {
      ...state,
      entities: merged,
      events: [
        ...(state.events ?? []),
        { step: "entity_extractor", error, usedPrevious: true },
      ],
    };
  }

  const merged = {
    orderId: data.orderId ?? prev.orderId ?? null,
    email: data.email ?? prev.email ?? null,
    phone: data.phone ?? prev.phone ?? null,
    missingFields:
      (data.orderId ?? prev.orderId)
        ? data.missingFields.filter((f) => f !== "orderId")
        : data.missingFields,
  };

  return {
    ...state,
    entities: merged,
    events: [
      ...(state.events ?? []),
      { step: "entity_extractor", result: merged },
    ],
  };
}
