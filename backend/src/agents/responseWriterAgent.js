import { getLLM } from "../utils/llm.js";
import { responseWriterPrompt } from "../prompts/responseWriterPrompt.js";

/**
 * Response Writer Agent
 * Input: state (userMessage, actionResult, policyDecision, reviewerOutput)
 * Output: { finalResponse }
 */
export async function responseWriterAgent(state) {
  const llm = getLLM({ level: "smart", temperature: 0.4 });

  const order = state.order ?? {};
  const shipment = state.shipment ?? {};
  const decision = state.policyDecision ?? {};
  const actionResultText = state.actionResult
    ? JSON.stringify(state.actionResult, null, 2)
    : "No action was taken.";

  const history = state.conversationHistory ?? [];
  const conversationContext =
    history.length > 0
      ? history
          .map(
            (m) => `${m.role === "assistant" ? "Agent" : "User"}: ${m.content}`,
          )
          .join("\n")
      : "(no prior conversation)";

  const prompt = responseWriterPrompt
    .replace("{conversationContext}", conversationContext)
    .replace("{customerName}", state.user?.name ?? "there")
    .replace("{userMessage}", state.userMessage)
    .replace("{orderId}", order.orderId ?? state.entities?.orderId ?? "N/A")
    .replace("{orderStatus}", order.status ?? "unknown")
    .replace("{paymentStatus}", order.paymentStatus ?? "N/A")
    .replace("{deliveredAt}", order.deliveredAt ?? "not delivered yet")
    .replace("{returnWindowDays}", order.returnWindowDays ?? "N/A")
    .replace("{carrier}", shipment.carrier ?? "N/A")
    .replace("{trackingNumber}", shipment.trackingNumber ?? "N/A")
    .replace("{shipmentStatus}", shipment.status ?? "N/A")
    .replace("{estimatedDelivery}", shipment.estimatedDelivery ?? "N/A")
    .replace("{decision}", decision.decision ?? "N/A")
    .replace("{actionResult}", actionResultText)
    .replace("{issues}", JSON.stringify(state.reviewerOutput?.issues ?? []));

  const response = await llm.invoke(prompt);
  const finalResponse =
    typeof response.content === "string"
      ? response.content.trim()
      : JSON.stringify(response.content);

  return {
    ...state,
    finalResponse,
    events: [
      ...(state.events ?? []),
      { step: "response_writer", result: finalResponse },
    ],
  };
}
