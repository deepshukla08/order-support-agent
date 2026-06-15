import { getLLM } from "../utils/llm.js";
import { reviewerPrompt } from "../prompts/reviewerPrompt.js";
import { validateJson, extractJsonFromText } from "../utils/validateJson.js";
import { z } from "zod";

const ReviewSchema = z.object({
  approved: z.boolean(),
  issues: z.array(z.string()),
  requiredFixes: z.array(z.string()),
});

/**
 * Reviewer Agent
 * Input: state (userMessage, intent, policyDecision, actionResult)
 * Output: { reviewerOutput }
 */
export async function reviewerAgent(state) {
  const llm = getLLM({ level: "fast", temperature: 0 });

  const order = state.order ?? {};
  const decision = state.policyDecision ?? {};
  const actionResultText = state.actionResult
    ? JSON.stringify(state.actionResult, null, 2)
    : "No action was taken.";

  const prompt = reviewerPrompt
    .replace("{userMessage}", state.userMessage)
    .replace(
      "{intentSummary}",
      state.intent?.summary ?? state.intent?.intent ?? "unknown",
    )
    .replace("{orderStatus}", order.status ?? "unknown")
    .replace("{paymentStatus}", order.paymentStatus ?? "N/A")
    .replace("{deliveredAt}", order.deliveredAt ?? "not delivered")
    .replace("{returnWindowDays}", order.returnWindowDays ?? "N/A")
    .replace("{toolUsed}", decision.requiredTool ?? "none")
    .replace("{decision}", decision.decision ?? "N/A")
    .replace("{reason}", decision.reason ?? "N/A")
    .replace("{actionResult}", actionResultText);

  const response = await llm.invoke(prompt);
  const raw =
    typeof response.content === "string"
      ? response.content
      : JSON.stringify(response.content);
  const json = extractJsonFromText(raw);
  const { data, error } = validateJson(json, ReviewSchema);

  if (error || !data) {
    return {
      ...state,
      reviewerOutput: {
        approved: false,
        issues: [error ?? "Parse error"],
        requiredFixes: ["Retry action decider"],
      },
      events: [...(state.events ?? []), { step: "reviewer", error }],
    };
  }

  return {
    ...state,
    reviewerOutput: data,
    events: [...(state.events ?? []), { step: "reviewer", result: data }],
  };
}
