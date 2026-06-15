import React from "react";

const STEPS = [
  { key: "intent_classifier", label: "Classifying intent" },
  { key: "entity_extractor", label: "Extracting entities" },
  { key: "fetch_data", label: "Fetching order data" },
  { key: "action_decider", label: "Deciding action" },
  { key: "tool_action", label: "Executing tool" },
  { key: "reviewer", label: "Reviewing" },
  { key: "response_writer", label: "Writing response" },
];

/**
 * @param {{ events: object[], loading: boolean }} props
 */
export default function ProgressTimeline({ events, loading }) {
  const completedSteps = new Set((events ?? []).map((e) => e.step));

  const lastDone = (() => {
    for (let i = STEPS.length - 1; i >= 0; i--) {
      if (completedSteps.has(STEPS[i].key)) return STEPS[i].key;
    }
    return null;
  })();

  const activeIndex = loading
    ? STEPS.findIndex((s) => !completedSteps.has(s.key))
    : -1;

  return (
    <div className="progress-timeline">
      <h3>Progress</h3>
      {STEPS.map((step, i) => {
        const done = completedSteps.has(step.key);
        const active = loading && i === activeIndex;
        return (
          <div
            key={step.key}
            className={`timeline-step${done ? " done" : ""}${active ? " active" : ""}`}
          >
            {active ? "⟳ " : done ? "✓ " : "○ "}
            {step.label}
          </div>
        );
      })}
    </div>
  );
}
