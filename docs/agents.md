# Agents

## 1. Intent Classifier Agent

- **File:** `backend/src/agents/intentClassifierAgent.js`
- **Model:** fast (gpt-4o-mini / claude-3-5-haiku)
- **Temperature:** 0
- **Input:** `state.userMessage`
- **Output:** `state.intent`

```json
{
  "intent": "order_status | cancel_order | refund_request | return_request | damaged_order | wrong_item_received | change_address | payment_issue | invoice_request | unknown",
  "requiresAction": true,
  "needsOrderData": true,
  "urgency": "low | medium | high",
  "summary": "..."
}
```

---

## 2. Entity Extractor Agent

- **File:** `backend/src/agents/entityExtractorAgent.js`
- **Model:** fast
- **Temperature:** 0
- **Input:** `state.userMessage`
- **Output:** `state.entities`

```json
{
  "orderId": "ORD-102 or null",
  "email": "email or null",
  "phone": "phone or null",
  "missingFields": []
}
```

---

## 3. Action Decider Agent

- **File:** `backend/src/agents/actionDeciderAgent.js`
- **Model:** smart (gpt-4o / claude-3-5-sonnet)
- **Temperature:** 0.2
- **Input:** intent, entities, user, order, shipment, supportHistory
- **Output:** `state.policyDecision`

```json
{
  "canProceed": true,
  "decision": "...",
  "reason": "...",
  "requiredTool": "cancel_order | create_refund_request | ...",
  "toolInput": {},
  "requiresHumanApproval": false,
  "customerMessagePlan": []
}
```

---

## 4. Reviewer Agent

- **File:** `backend/src/agents/reviewerAgent.js`
- **Model:** fast
- **Temperature:** 0
- **Input:** userMessage, intent, policyDecision, actionResult
- **Output:** `state.reviewerOutput`

```json
{
  "approved": true,
  "issues": [],
  "requiredFixes": []
}
```

---

## 5. Response Writer Agent

- **File:** `backend/src/agents/responseWriterAgent.js`
- **Model:** smart
- **Temperature:** 0.4
- **Input:** userMessage, actionResult, policyDecision, reviewerOutput
- **Output:** `state.finalResponse` (plain text)
