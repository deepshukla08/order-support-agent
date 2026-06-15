import { getLLM } from "../utils/llm.js";
import { actionDeciderPrompt } from "../prompts/actionDeciderPrompt.js";
import { validateJson, extractJsonFromText } from "../utils/validateJson.js";
import { z } from "zod";

const DecisionSchema = z.object({
  canProceed: z.boolean(),
  decision: z.string(),
  reason: z.string(),
  requiredTool: z.enum([
    "cancel_order",
    "create_refund_request",
    "create_return_request",
    "update_shipping_address",
    "resend_invoice",
    "create_support_ticket",
    "none",
  ]),
  toolInput: z.record(z.unknown()).optional().default({}),
  requiresHumanApproval: z.boolean(),
  customerMessagePlan: z.array(z.string()),
});

/**
 * Action Decider Agent
 * Input: state (intent, entities, user, order, shipment, supportHistory)
 * Output: { policyDecision }
 */
export async function actionDeciderAgent(state) {
  const llm = getLLM({ level: "smart", temperature: 0.2 });

  const order = state.order ?? {};
  const shipment = state.shipment ?? {};
  const user = state.user ?? {};
  const entities = state.entities ?? {};

  // Build human-readable conversation context
  const history = state.conversationHistory ?? [];
  const conversationContext =
    history.length > 0
      ? history
          .map(
            (m) => `${m.role === "assistant" ? "Agent" : "User"}: ${m.content}`,
          )
          .join("\n")
      : "(no prior conversation)";

  // Format support history as readable text
  const supportHistoryText =
    state.supportHistory?.length > 0
      ? state.supportHistory
          .map(
            (e, i) =>
              `[${i + 1}] Type: ${e.type} | Date: ${e.createdAt} | Desc: ${e.description} | Resolution: ${e.resolution ?? "pending"}`,
          )
          .join("\n")
      : "No prior support events.";

  // Format items
  const itemsText =
    order.items
      ?.map((it) => `${it.name} x${it.qty} @ $${it.price}`)
      .join(", ") ?? "N/A";

  const addr = order.shippingAddress;
  const addressText = addr
    ? `${addr.line1}, ${addr.city}, ${addr.state} ${addr.zip}`
    : "N/A";

  const prompt = actionDeciderPrompt
    .replace("{today}", new Date().toISOString().split("T")[0])
    .replace("{conversationContext}", conversationContext)
    .replace("{userMessage}", state.userMessage)
    .replace("{customerName}", user.name ?? "Unknown")
    .replace("{userId}", user.userId ?? entities.userId ?? "N/A")
    .replace("{email}", user.email ?? entities.email ?? "N/A")
    .replace("{orderId}", order.orderId ?? entities.orderId ?? "not found")
    .replace("{orderStatus}", order.status ?? "not found")
    .replace("{paymentStatus}", order.paymentStatus ?? "N/A")
    .replace("{createdAt}", order.createdAt ?? "N/A")
    .replace("{deliveredAt}", order.deliveredAt ?? "not delivered yet")
    .replace("{returnWindowDays}", order.returnWindowDays ?? "N/A")
    .replace("{items}", itemsText)
    .replace("{shippingAddress}", addressText)
    .replace("{shipmentStatus}", shipment.status ?? "N/A")
    .replace("{carrier}", shipment.carrier ?? "N/A")
    .replace("{trackingNumber}", shipment.trackingNumber ?? "N/A")
    .replace("{estimatedDelivery}", shipment.estimatedDelivery ?? "N/A")
    .replace("{actualDelivery}", shipment.actualDelivery ?? "N/A")
    .replace("{supportHistory}", supportHistoryText);

  const response = await llm.invoke(prompt);
  const raw =
    typeof response.content === "string"
      ? response.content
      : JSON.stringify(response.content);
  const json = extractJsonFromText(raw);
  const { data, error } = validateJson(json, DecisionSchema);

  if (error || !data) {
    return {
      ...state,
      policyDecision: {
        canProceed: false,
        decision: "Unable to determine action",
        reason: error ?? "Unknown error",
        requiredTool: "create_support_ticket",
        toolInput: {},
        requiresHumanApproval: true,
        customerMessagePlan: [],
      },
      events: [...(state.events ?? []), { step: "action_decider", error }],
    };
  }

  // Hard guard: only allow a tool if the customer's intent explicitly maps to it.
  // This prevents the LLM from calling tools the customer never asked for.
  const intent = state.intent?.intent ?? "unknown";
  const INTENT_TOOL_WHITELIST = {
    cancel_order: ["cancel_order"],
    refund_request: ["create_refund_request", "create_support_ticket"],
    return_request: ["create_return_request", "create_support_ticket"],
    damaged_order: ["create_support_ticket"],
    wrong_item_received: ["create_support_ticket"],
    change_address: ["update_shipping_address"],
    invoice_request: ["resend_invoice"],
    payment_issue: ["create_support_ticket"],
    order_status: [], // status checks never call a tool
    unknown: [],
  };
  const allowedTools = INTENT_TOOL_WHITELIST[intent] ?? [];
  if (
    data.requiredTool !== "none" &&
    !allowedTools.includes(data.requiredTool)
  ) {
    data.requiredTool = "none";
    data.toolInput = {};
    data.reason += ` [Tool overridden: '${data.requiredTool}' not allowed for intent '${intent}']`;
  }

  return {
    ...state,
    policyDecision: data,
    events: [...(state.events ?? []), { step: "action_decider", result: data }],
  };
}
