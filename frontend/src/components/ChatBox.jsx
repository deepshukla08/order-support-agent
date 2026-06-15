import React from "react";

const EXAMPLE_QUERIES = [
  "Where is my order ORD-102?",
  "Cancel order ORD-102",
  "Refund for ORD-103",
  "Invoice for ORD-104",
];

export default function ChatBox({ onSubmit, loading }) {
  const [message, setMessage] = React.useState("");

  function handleSubmit(e) {
    e.preventDefault();
    if (!message.trim() || loading) return;
    onSubmit(message.trim());
    setMessage("");
  }

  return (
    <div className="chat-input-area">
      <div className="example-chips">
        {EXAMPLE_QUERIES.map((q) => (
          <button
            key={q}
            className="chip"
            onClick={() => !loading && setMessage(q)}
            disabled={loading}
            type="button"
          >
            {q}
          </button>
        ))}
      </div>
      <form className="chat-input-form" onSubmit={handleSubmit}>
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Type a message… (e.g. 'ORD-102' or 'I need a refund')"
          disabled={loading}
          autoFocus
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleSubmit(e);
            }
          }}
        />
        <button type="submit" disabled={loading || !message.trim()}>
          {loading ? "…" : "Send"}
        </button>
      </form>
    </div>
  );
}
