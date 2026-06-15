/**
 * supportGraph.js
 *
 * LangGraph-powered support agent pipeline with true parallel data fetching.
 *
 * Flow:
 * START
 *   → Intent Classifier Agent
 *   → Entity Extractor Agent
 *   ├──→ fetch_order_node        ─┐
 *   ├──→ fetch_shipment_node     ─┤  (LangGraph parallel super-step)
 *   └──→ fetch_history_node      ─┘
 *   → fetch_user_node            (fan-in — waits for all three, then fetches user)
 *   → Action Decider Agent
 *   → [conditional] Tool Action Node (if action required)
 *   → Reviewer Agent
 *   → [conditional retry loop] Action Decider Agent (max 2 retries if not approved)
 *   → Response Writer Agent
 *   → Memory Logger Node
 * END
 *
 * Parallel pattern:
 *   Each parallel node returns ONLY its own delta (no full-state spread).
 *   LangGraph merges the deltas via channel reducers.
 *   Each parallel node writes to a dedicated *Event channel so events don't
 *   collide. The fan-in node (fetch_user) consolidates all event channels
 *   back into the main events array.
 */

import { StateGraph, END } from "@langchain/langgraph";
import { createInitialState } from "./state.js";
import { intentClassifierAgent } from "../agents/intentClassifierAgent.js";
import { entityExtractorAgent } from "../agents/entityExtractorAgent.js";
import { actionDeciderAgent } from "../agents/actionDeciderAgent.js";
import { reviewerAgent } from "../agents/reviewerAgent.js";
import { responseWriterAgent } from "../agents/responseWriterAgent.js";
import { reactAgent } from "../agents/reactAgent.js";
import { getOrderById } from "../tools/orderTools.js";
import { getShipmentByOrderId } from "../tools/shipmentTools.js";
import { getUserById } from "../tools/userTools.js";
import {
  getSupportHistoryByOrderId,
  cancelOrder,
  createRefundRequest,
  createReturnRequest,
  updateShippingAddress,
  resendInvoice,
  createSupportTicket,
} from "../tools/actionTools.js";
import { logger } from "../utils/logger.js";

// ─── Parallel Fetch Nodes ─────────────────────────────────────────────────────
//
// These three nodes run in the SAME LangGraph super-step (in parallel).
// Each returns ONLY its own delta — no full-state spread — so LangGraph can
// safely merge all three results via channel reducers without conflicts.
//
// Dedicated *Event channels are used so the main `events` array is not written
// by multiple nodes simultaneously (which would require a merge reducer and
// change every other node in the graph).

// Helper: should we actually hit the DB for this request?
function needsFetch(state) {
  const orderId = state.entities?.orderId;
  const needsOrderData = state.intent?.needsOrderData !== false; // default true if missing
  return !!(orderId && needsOrderData);
}

async function fetchOrderNode(state) {
  const orderId = state.entities?.orderId;
  if (!needsFetch(state)) {
    return {
      order: null,
      fetchOrderEvent: { step: "fetch_order", skipped: true },
    };
  }
  const order = await getOrderById(orderId);
  return {
    order,
    fetchOrderEvent: { step: "fetch_order", orderId, found: !!order },
  };
}

async function fetchShipmentNode(state) {
  const orderId = state.entities?.orderId;
  if (!needsFetch(state)) {
    return {
      shipment: null,
      fetchShipmentEvent: { step: "fetch_shipment", skipped: true },
    };
  }
  const shipment = await getShipmentByOrderId(orderId);
  return {
    shipment,
    fetchShipmentEvent: { step: "fetch_shipment", orderId, found: !!shipment },
  };
}

async function fetchHistoryNode(state) {
  const orderId = state.entities?.orderId;
  if (!needsFetch(state)) {
    return {
      supportHistory: [],
      fetchHistoryEvent: { step: "fetch_history", skipped: true },
    };
  }
  const supportHistory = await getSupportHistoryByOrderId(orderId);
  return {
    supportHistory,
    fetchHistoryEvent: {
      step: "fetch_history",
      orderId,
      count: supportHistory.length,
    },
  };
}

// ─── Fan-in Node: Fetch User ──────────────────────────────────────────────────
//
// LangGraph only runs this node after ALL three parallel nodes above have
// finished (all incoming edges are satisfied). By this point state.order is
// already populated, so we can safely derive order.userId here.
// This node also consolidates the three dedicated event channels back into
// the main events array.

async function fetchUserNode(state) {
  // Only fetch user if we actually got an order back
  const user = state.order?.userId
    ? await getUserById(state.order.userId)
    : null;
  return {
    user,
    // Flush dedicated parallel event channels into main events array
    events: [
      ...(state.events ?? []),
      state.fetchOrderEvent,
      state.fetchShipmentEvent,
      state.fetchHistoryEvent,
      {
        step: "fetch_user",
        userId: state.order?.userId ?? null,
        found: !!user,
      },
    ].filter(Boolean),
    // Clear the temporary event channels now that they've been consolidated
    fetchOrderEvent: null,
    fetchShipmentEvent: null,
    fetchHistoryEvent: null,
  };
}

// ─── Node: Execute Tool Action ────────────────────────────────────────────────

async function toolActionNode(state) {
  const { policyDecision, entities } = state;
  const tool = policyDecision?.requiredTool;
  const input = policyDecision?.toolInput ?? {};
  const orderId = entities?.orderId ?? input.orderId;

  let actionResult = null;

  switch (tool) {
    case "cancel_order":
      actionResult = await cancelOrder(orderId);
      break;
    case "create_refund_request":
      actionResult = await createRefundRequest(orderId);
      break;
    case "create_return_request":
      actionResult = await createReturnRequest(orderId);
      break;
    case "update_shipping_address":
      actionResult = await updateShippingAddress(orderId, input.address ?? {});
      break;
    case "resend_invoice":
      actionResult = await resendInvoice(orderId);
      break;
    case "create_support_ticket":
      actionResult = await createSupportTicket({
        ...input,
        orderId,
        userId: state.user?.userId,
      });
      break;
    default:
      actionResult = { success: true, message: "No action required." };
  }

  return {
    ...state,
    actionResult,
    events: [
      ...(state.events ?? []),
      { step: "tool_action", tool, result: actionResult },
    ],
  };
}

// ─── Node: Memory Logger ──────────────────────────────────────────────────────

async function memoryLoggerNode(state) {
  // TODO: persist conversation to a memory store (e.g. Redis, DB, file)
  logger.info(
    `[MemoryLogger] Conversation ${state.conversationId} complete. Intent: ${state.intent?.intent}`,
  );
  return {
    ...state,
    events: [
      ...(state.events ?? []),
      { step: "memory_logger", conversationId: state.conversationId },
    ],
  };
}

// ─── Conditional Edges ────────────────────────────────────────────────────────

function shouldExecuteTool(state) {
  const tool = state.policyDecision?.requiredTool;
  return tool && tool !== "none" ? "tool_action" : "reviewer";
}

function shouldRetryOrFinish(state) {
  const { reviewerOutput, retryCount, maxRetries } = state;
  if (reviewerOutput?.approved) return "response_writer";
  if ((retryCount ?? 0) < (maxRetries ?? 2)) return "action_decider_retry";
  // Max retries hit — go to response writer anyway
  return "response_writer";
}

// Route complex intents to ReAct loop, simple intents to fixed pipeline
const COMPLEX_INTENTS = new Set([
  "damaged_order",
  "wrong_item_received",
  "payment_issue",
]);
function routeByComplexity(state) {
  return COMPLEX_INTENTS.has(state.intent?.intent) ? "react" : "simple";
}

// ─── Build Graph ──────────────────────────────────────────────────────────────

function buildSupportGraph() {
  const graph = new StateGraph({
    channels: {
      conversationId: { value: (a, b) => b ?? a, default: () => "" },
      userMessage: { value: (a, b) => b ?? a, default: () => "" },
      conversationHistory: { value: (a, b) => b ?? a, default: () => [] },
      previousEntities: { value: (a, b) => b ?? a, default: () => null },
      intent: { value: (a, b) => b ?? a, default: () => null },
      entities: { value: (a, b) => b ?? a, default: () => null },
      user: { value: (a, b) => b ?? a, default: () => null },
      order: { value: (a, b) => b ?? a, default: () => null },
      shipment: { value: (a, b) => b ?? a, default: () => null },
      supportHistory: { value: (a, b) => b ?? a, default: () => [] },
      policyDecision: { value: (a, b) => b ?? a, default: () => null },
      actionResult: { value: (a, b) => b ?? a, default: () => null },
      reviewerOutput: { value: (a, b) => b ?? a, default: () => null },
      finalResponse: { value: (a, b) => b ?? a, default: () => "" },
      retryCount: { value: (a, b) => b ?? a, default: () => 0 },
      maxRetries: { value: (a, b) => b ?? a, default: () => 2 },
      errors: { value: (a, b) => b ?? a, default: () => [] },
      events: { value: (a, b) => b ?? a, default: () => [] },
      // Dedicated temporary channels for parallel fetch events.
      fetchOrderEvent: { value: (a, b) => b ?? a, default: () => null },
      fetchShipmentEvent: { value: (a, b) => b ?? a, default: () => null },
      fetchHistoryEvent: { value: (a, b) => b ?? a, default: () => null },
      scratchpad: { value: (a, b) => b ?? a, default: () => "" },
      reactResult: { value: (a, b) => b ?? a, default: () => null },
    },
  });

  // ── Register nodes ──────────────────────────────────────────────────────────
  graph.addNode("intent_classifier", intentClassifierAgent);
  graph.addNode("entity_extractor", entityExtractorAgent);
  // Parallel fetch nodes
  graph.addNode("fetch_order", fetchOrderNode);
  graph.addNode("fetch_shipment", fetchShipmentNode);
  graph.addNode("fetch_history", fetchHistoryNode);
  // Fan-in node (waits for all three parallel nodes to complete)
  graph.addNode("fetch_user", fetchUserNode);
  graph.addNode("action_decider", actionDeciderAgent);
  graph.addNode("tool_action", toolActionNode);
  graph.addNode("reviewer", reviewerAgent);
  graph.addNode("action_decider_retry", async (state) =>
    actionDeciderAgent({ ...state, retryCount: (state.retryCount ?? 0) + 1 }),
  );
  graph.addNode("react_agent", reactAgent);
  graph.addNode("response_writer", responseWriterAgent);
  graph.addNode("memory_logger", memoryLoggerNode);

  // ── Entry point ─────────────────────────────────────────────────────────────
  graph.setEntryPoint("intent_classifier");

  // ── Sequential edges ────────────────────────────────────────────────────────
  graph.addEdge("intent_classifier", "entity_extractor");

  // ── Fan-out: entity_extractor → 3 parallel nodes (same super-step) ─────────
  graph.addEdge("entity_extractor", "fetch_order");
  graph.addEdge("entity_extractor", "fetch_shipment");
  graph.addEdge("entity_extractor", "fetch_history");

  // ── Fan-in: all 3 parallel nodes → fetch_user ───────────────────────────────
  // LangGraph will not execute fetch_user until ALL three incoming edges
  // are satisfied (i.e. all three parallel nodes have completed).
  graph.addEdge("fetch_order", "fetch_user");
  graph.addEdge("fetch_shipment", "fetch_user");
  graph.addEdge("fetch_history", "fetch_user");

  // ── Route after fetch: complex → ReAct loop, simple → fixed pipeline ───────
  graph.addConditionalEdges("fetch_user", routeByComplexity, {
    react: "react_agent",
    simple: "action_decider",
  });

  // ReAct loop goes straight to response_writer (it sets reviewerOutput.approved=true)
  graph.addEdge("react_agent", "response_writer");

  // Conditional: after action_decider — run tool or skip to reviewer
  graph.addConditionalEdges("action_decider", shouldExecuteTool, {
    tool_action: "tool_action",
    reviewer: "reviewer",
  });

  // After tool action → always go to reviewer
  graph.addEdge("tool_action", "reviewer");

  // Conditional: after reviewer — retry or write response
  graph.addConditionalEdges("reviewer", shouldRetryOrFinish, {
    action_decider_retry: "action_decider_retry",
    response_writer: "response_writer",
  });

  // After retry → tool action or reviewer again
  graph.addConditionalEdges("action_decider_retry", shouldExecuteTool, {
    tool_action: "tool_action",
    reviewer: "reviewer",
  });

  // Final edges
  graph.addEdge("response_writer", "memory_logger");
  graph.addEdge("memory_logger", END);

  return graph.compile();
}

const supportGraph = buildSupportGraph();

/**
 * Run the full support graph for a given message.
 * @param {string} userMessage
 * @param {string} [conversationId]
 * @returns {Promise<{ finalResponse: string, events: object[], state: object }>}
 */
export async function runSupportGraph(
  userMessage,
  conversationId,
  conversationHistory = [],
  previousEntities = null,
) {
  const initialState = createInitialState(
    userMessage,
    conversationId,
    conversationHistory,
    previousEntities,
  );
  const finalState = await supportGraph.invoke(initialState);
  return {
    finalResponse: finalState.finalResponse,
    events: finalState.events,
    state: finalState,
  };
}
