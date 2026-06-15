import React from "react";
import ChatBox from "./components/ChatBox.jsx";
import MessageList from "./components/MessageList.jsx";
import { runSupportAgent } from "./api/supportApi.js";

export default function App() {
  const conversationId = React.useRef(`CONV-${Date.now()}`).current;
  const [messages, setMessages] = React.useState([]);
  const [history, setHistory] = React.useState([]); // [{role, content}] sent to backend
  const lastEntities = React.useRef(null); // persisted entities across turns
  const [loading, setLoading] = React.useState(false);
  const [events, setEvents] = React.useState([]);

  async function handleSubmit(message) {
    setMessages((prev) => [...prev, { role: "user", text: message }]);
    setLoading(true);
    setEvents([]);

    try {
      const result = await runSupportAgent(
        message,
        conversationId,
        history,
        lastEntities.current,
      );
      const agentText =
        result.finalResponse?.trim() ||
        "Sorry, I couldn't process that request.";
      setEvents(result.events ?? []);
      setMessages((prev) => [
        ...prev,
        { role: "agent", text: agentText, rawState: result.state },
      ]);
      // Persist extracted entities for next turn
      if (result.state?.entities) {
        lastEntities.current = result.state.entities;
      }
      setHistory((prev) => {
        const updated = [
          ...prev,
          { role: "user", content: message },
          { role: "assistant", content: agentText },
        ];
        // Keep last 5 exchanges (10 messages) to manage token budget
        return updated.length > 10
          ? updated.slice(updated.length - 10)
          : updated;
      });
    } catch (err) {
      const errText = `Error: ${err.message}`;
      setMessages((prev) => [
        ...prev,
        { role: "agent", text: errText, isError: true },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="chat-layout">
      <div className="chat-header">
        <h1>Order Support Agent</h1>
        <p className="subtitle">AI-powered customer support</p>
      </div>
      <MessageList messages={messages} loading={loading} events={events} />
      <ChatBox onSubmit={handleSubmit} loading={loading} />
    </div>
  );
}
