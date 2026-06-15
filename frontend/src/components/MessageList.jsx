import React from "react";

const STEP_LABELS = {
  intent_classifier: "Classifying intent",
  entity_extractor: "Extracting entities",
  fetch_order: "Fetching order",
  fetch_shipment: "Fetching shipment",
  fetch_history: "Fetching support history",
  fetch_user: "Loading customer profile",
  action_decider: "Deciding action",
  tool_action: "Executing action",
  reviewer: "Reviewing response",
  response_writer: "Writing response",
  memory_logger: "Saving to memory",
};

function AgentMessage({ msg }) {
  const [showDebug, setShowDebug] = React.useState(false);
  return (
    <div className="message agent">
      <span className="msg-label">Agent</span>
      <p>{msg.text}</p>
      {msg.rawState && (
        <>
          <button
            className="debug-toggle"
            onClick={() => setShowDebug((v) => !v)}
          >
            {showDebug ? "Hide debug" : "Show raw state"}
          </button>
          {showDebug && (
            <pre className="debug-box">
              {JSON.stringify(msg.rawState, null, 2)}
            </pre>
          )}
        </>
      )}
    </div>
  );
}

export default function MessageList({ messages, loading, events }) {
  const bottomRef = React.useRef(null);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const lastStep = events?.length > 0 ? events[events.length - 1]?.step : null;

  return (
    <div className="chat-messages">
      {messages.length === 0 && !loading && (
        <div className="chat-empty">
          <p>
            Ask about your order — tracking, cancellations, refunds, returns and
            more.
            <br />
            <span style={{ fontSize: "0.82rem", color: "#bbb" }}>
              Try: "Where is my order?" and follow the conversation.
            </span>
          </p>
        </div>
      )}

      {messages.map((msg, i) =>
        msg.role === "user" ? (
          <div key={i} className="message user">
            <p>{msg.text}</p>
          </div>
        ) : (
          <AgentMessage key={i} msg={msg} />
        ),
      )}

      {loading && (
        <div className="message agent typing">
          <span className="msg-label">Agent</span>
          <div className="typing-indicator">
            <span />
            <span />
            <span />
          </div>
          {lastStep && (
            <p className="step-hint">{STEP_LABELS[lastStep] ?? lastStep}…</p>
          )}
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
