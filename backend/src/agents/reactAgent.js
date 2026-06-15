import { getLLM } from "../utils/llm.js";
import { reactAgentPrompt } from "../prompts/reactAgentPrompt.js";
import { getOrderById } from "../tools/orderTools.js";
import { getShipmentByOrderId } from "../tools/shipmentTools.js";
import {
  getSupportHistoryByOrderId,
  createSupportTicket,
} from "../tools/actionTools.js";
import { SupportEvent } from "../db/models/SupportEvent.js";
import { logger } from "../utils/logger.js";

// Returns existing open ticket for orderId+type, or null
async function findOpenTicket(orderId, type) {
  if (!orderId) return null;
  return SupportEvent.findOne({ orderId, type, resolution: null }).lean();
}

const MAX_ITERATIONS = 5;

// ─── Output parser ────────────────────────────────────────────────────────────

function parseReActOutput(text) {
  // Check for Final Answer first
  const finalMatch = text.match(/Final Answer:\s*([\s\S]+)/i);
  if (finalMatch) {
    return { type: "final", answer: finalMatch[1].trim() };
  }

  // Check for Action
  const thoughtMatch = text.match(
    /Thought:\s*([\s\S]+?)(?=\nAction:|\nFinal Answer:|$)/i,
  );
  const actionMatch = text.match(/Action:\s*([a-zA-Z_]+)/i);
  const actionInputMatch = text.match(/Action Input:\s*(\{[\s\S]*?\})/i);

  if (actionMatch) {
    let actionInput = {};
    try {
      actionInput = JSON.parse(actionInputMatch?.[1] ?? "{}");
    } catch {
      actionInput = {};
    }
    return {
      type: "action",
      thought: thoughtMatch?.[1]?.trim() ?? "",
      action: actionMatch[1].trim().toLowerCase(),
      actionInput,
    };
  }

  // Fallback — treat as final answer
  return { type: "final", answer: text.trim() };
}

// ─── Tool executor ────────────────────────────────────────────────────────────

async function executeTool(action, input, state) {
  switch (action) {
    case "get_order":
      return await getOrderById(input.orderId);

    case "get_shipment":
      return await getShipmentByOrderId(input.orderId);

    case "get_support_history":
      return await getSupportHistoryByOrderId(input.orderId);

    case "create_support_ticket": {
      const ticketOrdId =
        input.orderId ?? state.order?.orderId ?? state.entities?.orderId;
      const ticketType = input.type ?? "support_ticket";
      const existingTicket = await findOpenTicket(ticketOrdId, ticketType);
      if (existingTicket) {
        return {
          success: false,
          alreadyExists: true,
          message: `An open ${ticketType} ticket already exists for order ${ticketOrdId} (ticket ${existingTicket.eventId}). No new ticket created.`,
          ticketId: existingTicket.eventId,
        };
      }
      return await createSupportTicket({
        orderId: ticketOrdId,
        userId: input.userId ?? state.user?.userId,
        type: ticketType,
        description:
          input.description ?? "Complex case — requires human review",
      });
    }

    case "escalate_to_human":
      // Escalation writes an urgent ticket then returns
      await createSupportTicket({
        orderId:
          input.orderId ?? state.order?.orderId ?? state.entities?.orderId,
        userId: input.userId ?? state.user?.userId,
        type: "escalation",
        description: `URGENT ESCALATION: ${input.reason ?? "Requires immediate attention"}`,
      });
      return {
        success: true,
        escalated: true,
        reason: input.reason ?? "Escalated to human agent",
      };

    default:
      return { error: `Unknown tool: ${action}` };
  }
}

function formatForPrompt(obj) {
  if (!obj || (Array.isArray(obj) && obj.length === 0)) return "Not available";
  return JSON.stringify(obj, null, 2);
}

// ─── ReAct Agent ─────────────────────────────────────────────────────────────

/**
 * ReAct Agent — handles complex intents via iterative Thought→Action→Observation loop.
 *
 * Triggered for: damaged_order, wrong_item_received, payment_issue
 *
 * Pre-fetched data (order, shipment, supportHistory, user) is injected into the
 * prompt so the agent can reason immediately without calling tools first.
 * Tools are available for taking actions or fetching missing data.
 *
 * @param {object} state — full LangGraph state (order/shipment/user already populated)
 * @returns {object} — updated state with reactResult, policyDecision, actionResult
 */
export async function reactAgent(state) {
  const llm = getLLM({ level: "smart", temperature: 0.2 });

  const history = state.conversationHistory ?? [];
  const conversationContext =
    history.length > 0
      ? history
          .map(
            (m) => `${m.role === "assistant" ? "Agent" : "User"}: ${m.content}`,
          )
          .join("\n")
      : "(no prior conversation)";

  const basePrompt = reactAgentPrompt
    .replace("{today}", new Date().toISOString().split("T")[0])
    .replace("{conversationContext}", conversationContext)
    .replace("{userMessage}", state.userMessage)
    .replace("{intent}", state.intent?.intent ?? "unknown")
    .replace("{orderData}", formatForPrompt(state.order))
    .replace("{shipmentData}", formatForPrompt(state.shipment))
    .replace("{supportHistoryData}", formatForPrompt(state.supportHistory))
    .replace("{customerData}", formatForPrompt(state.user));

  let scratchpad = "";
  const toolCalls = [];
  let reactResult = null;
  let currentState = { ...state };

  logger.info(
    `[ReActAgent] Starting investigation. Intent: ${state.intent?.intent}`,
  );

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const fullPrompt = basePrompt + scratchpad;
    const response = await llm.invoke(fullPrompt);
    const raw =
      typeof response.content === "string"
        ? response.content
        : JSON.stringify(response.content);

    logger.info(
      `[ReActAgent] Iteration ${i + 1} output: ${raw.slice(0, 200)}...`,
    );

    const parsed = parseReActOutput(raw);

    if (parsed.type === "final") {
      reactResult = {
        finalReasoning: parsed.answer,
        toolCalls,
        iterations: i + 1,
      };
      break;
    }

    if (parsed.type === "action") {
      scratchpad += `\nThought: ${parsed.thought}\nAction: ${parsed.action}\nAction Input: ${JSON.stringify(parsed.actionInput)}\n`;

      const observation = await executeTool(
        parsed.action,
        parsed.actionInput,
        currentState,
      );
      const observationText = JSON.stringify(observation, null, 2);
      scratchpad += `Observation: ${observationText}\n`;

      toolCalls.push({
        action: parsed.action,
        input: parsed.actionInput,
        observation,
      });

      // Update local state with newly fetched data so subsequent iterations have it
      if (parsed.action === "get_order" && observation && !observation.error) {
        currentState = { ...currentState, order: observation };
      }
      if (
        parsed.action === "get_shipment" &&
        observation &&
        !observation.error
      ) {
        currentState = { ...currentState, shipment: observation };
      }
    }
  }

  // Fallback if max iterations hit without a Final Answer
  if (!reactResult) {
    reactResult = {
      finalReasoning:
        "Investigation reached maximum steps. A support ticket has been created for human review.",
      toolCalls,
      iterations: MAX_ITERATIONS,
    };
  }

  // ── Safety net: ensure a ticket exists for intents that always require one ──
  // The LLM sometimes jumps to Final Answer without calling the tool.
  // We detect this and create the ticket in code regardless.
  const TICKET_REQUIRED_INTENTS = new Set([
    "damaged_order",
    "wrong_item_received",
  ]);
  const intentStr = state.intent?.intent;
  const ticketCreated = toolCalls.some(
    (t) =>
      t.action === "create_support_ticket" || t.action === "escalate_to_human",
  );
  if (TICKET_REQUIRED_INTENTS.has(intentStr) && !ticketCreated) {
    const ticketType =
      intentStr === "damaged_order" ? "damaged_order" : "wrong_item";
    const autoOrdId = currentState.order?.orderId ?? state.entities?.orderId;
    const existing = await findOpenTicket(autoOrdId, ticketType);
    if (existing) {
      logger.info(
        `[ReActAgent] Open ${ticketType} ticket already exists (${existing.eventId}) — skipping auto-creation`,
      );
      toolCalls.push({
        action: "create_support_ticket",
        input: { type: ticketType },
        observation: {
          success: false,
          alreadyExists: true,
          message: `Open ticket already exists: ${existing.eventId}`,
          ticketId: existing.eventId,
        },
      });
    } else {
      logger.warn(
        `[ReActAgent] LLM skipped ticket creation for ${intentStr} — creating automatically`,
      );
      const autoTicket = await createSupportTicket({
        orderId: autoOrdId,
        userId: currentState.user?.userId,
        type: ticketType,
        description: `Customer reported: ${state.userMessage}`,
      });
      toolCalls.push({
        action: "create_support_ticket",
        input: { type: ticketType },
        observation: autoTicket,
      });
    }
    reactResult = { ...reactResult, toolCalls };
  }

  logger.info(
    `[ReActAgent] Done. Iterations: ${reactResult.iterations}, Tools used: ${toolCalls.map((t) => t.action).join(", ") || "none"}`,
  );

  // Find any action tool call to surface as actionResult
  const actionToolCall = toolCalls.find(
    (t) =>
      t.action === "create_support_ticket" || t.action === "escalate_to_human",
  );

  return {
    ...currentState,
    reactResult,
    scratchpad,
    // policyDecision makes the response_writer work with no changes
    policyDecision: {
      canProceed: true,
      decision: reactResult.finalReasoning,
      reason: `ReAct agent investigated in ${reactResult.iterations} step(s) with ${toolCalls.length} tool call(s)`,
      requiredTool: actionToolCall ? actionToolCall.action : "none",
      toolInput: actionToolCall?.input ?? {},
      requiresHumanApproval: false,
      customerMessagePlan: [],
    },
    actionResult: actionToolCall?.observation ?? null,
    // Mark as already reviewed — skip reviewer for ReAct path
    reviewerOutput: { approved: true, issues: [], requiredFixes: [] },
    events: [
      ...(currentState.events ?? []),
      {
        step: "react_agent",
        intent: state.intent?.intent,
        iterations: reactResult.iterations,
        toolCalls: toolCalls.map((t) => ({ action: t.action, input: t.input })),
      },
    ],
  };
}
