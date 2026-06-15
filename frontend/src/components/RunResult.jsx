import React from "react";

/**
 * @param {{ result: { finalResponse: string, events: object[], state: object } | null, error: string | null }} props
 */
export default function RunResult({ result, error }) {
  const [showRaw, setShowRaw] = React.useState(false);

  if (!result && !error) return null;

  return (
    <div className="run-result">
      <h3>Agent Response</h3>
      {error && <p className="error-text">Error: {error}</p>}
      {result && (
        <>
          <p className="response-text">{result.finalResponse}</p>
          <div style={{ marginTop: 16 }}>
            <button
              onClick={() => setShowRaw((v) => !v)}
              style={{
                background: "none",
                border: "1px solid #d0d0d0",
                borderRadius: 6,
                padding: "4px 12px",
                cursor: "pointer",
                fontSize: "0.8rem",
                color: "#555",
              }}
            >
              {showRaw ? "Hide" : "Show"} raw state
            </button>
            {showRaw && (
              <pre
                style={{
                  marginTop: 12,
                  background: "#f8f8f8",
                  border: "1px solid #e0e0e0",
                  borderRadius: 8,
                  padding: 12,
                  fontSize: "0.75rem",
                  overflowX: "auto",
                  maxHeight: 400,
                }}
              >
                {JSON.stringify(result.state, null, 2)}
              </pre>
            )}
          </div>
        </>
      )}
    </div>
  );
}
