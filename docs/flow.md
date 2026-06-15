# Agent Flow

```
START
  ↓
Intent Classifier Agent
  (fast model, temperature 0)
  ↓
Entity Extractor Agent
  (fast model, temperature 0)
  ↓
  ├──→ fetch_order_node        ─┐
  ├──→ fetch_shipment_node     ─┤  ← LangGraph parallel super-step
  └──→ fetch_history_node      ─┘    (3 nodes run simultaneously)
  ↓
fetch_user_node
  (fan-in — LangGraph waits for all 3 parallel nodes, then fetches user
   and consolidates all parallel events into main events array)
  ↓
Action Decider Agent
  (smart model, temperature 0.2)
  ↓
Requires action?
    ├── Yes → Tool Action Node
    └── No  → Reviewer Agent
  ↓
Reviewer Agent
  (fast model, temperature 0)
  ↓
Approved?
    ├── No (retry < maxRetries) → Action Decider Agent (retry)
    └── Yes → Response Writer Agent
  ↓
Response Writer Agent
  (smart model, temperature 0.4)
  ↓
Memory Logger Node
  ↓
END
```

## Parallel Fetch Design

LangGraph parallel execution is used for the data fetch phase:

- `entity_extractor` fans out to 3 nodes in the **same super-step**
- Each node returns **only its own delta** (no full-state spread) to avoid merge conflicts
- Each parallel node writes to a dedicated temporary channel (`fetchOrderEvent`, `fetchShipmentEvent`, `fetchHistoryEvent`) instead of the shared `events` array
- `fetch_user` is the **fan-in node** — LangGraph only executes it once all 3 incoming edges are satisfied
- `fetch_user` consolidates the 3 temporary event channels back into the main `events` array and clears them

Why `fetch_user` cannot be parallel with the other 3:

- It needs `order.userId` which only exists after `fetch_order` completes

## Retry Logic

- maxRetries = 2
- If reviewer rejects and retryCount < maxRetries → go back to action_decider_retry
- If maxRetries exceeded → go to response_writer anyway (graceful degradation)
