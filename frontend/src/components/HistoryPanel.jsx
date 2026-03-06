import { useEffect, useState } from "react";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

const T = {
  red:      "#C8102E",
  redLight: "#FEE2E2",
  redDark:  "#991B1B",
  border:   "#E5E7EB",
  borderRed:"rgba(200,16,46,0.2)",
  text:     "#111827",
  textSub:  "#6B7280",
  textLight:"#9CA3AF",
  surface:  "#F3F4F6",
  white:    "#FFFFFF",
  shadow:   "0 1px 3px rgba(0,0,0,0.08), 0 4px 16px rgba(0,0,0,0.05)",
  mono:     "'DM Mono', monospace",
  font:     "'Syne', sans-serif",
};

export default function HistoryPanel() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    fetch(`${API_BASE}/history`)
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(data => {
        setSessions(data.sessions || []);
        setLoading(false);
      })
      .catch(e => {
        setError("Could not load history. Make sure the backend is running.");
        setLoading(false);
      });
  }, []);

  const formatDate = (iso) => {
    if (!iso) return "—";
    const d = new Date(iso);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) +
      " " + d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  };

  const getRiskColor = (prediction) => {
    const riskColors = {
      high: "#DC2626",
      moderate: "#D97706",
      low: "#059669",
    };
    return riskColors[prediction?.risk_level] || T.red;
  };

  if (loading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "40vh", gap: 16 }}>
        <div style={{ width: 40, height: 40, border: `3px solid ${T.border}`, borderTopColor: T.red, borderRadius: "50%", animation: "spin 1s linear infinite" }} />
        <div style={{ color: T.textSub, fontSize: 14 }}>Loading history...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: "20px 24px", borderRadius: 12, background: T.redLight, border: `1px solid ${T.borderRed}`, color: T.redDark, fontSize: 14, marginTop: 8 }}>
        ⚠️ {error}
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "40vh", gap: 16, color: T.textSub }}>
        <div style={{ fontSize: 48 }}>🗂️</div>
        <div style={{ fontSize: 18, fontWeight: 700, color: T.text }}>No history yet</div>
        <div style={{ fontSize: 14 }}>Run your first analysis to see results here.</div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: T.text }}>Analysis History</h2>
        <span style={{
          fontSize: 12, padding: "4px 12px", borderRadius: 20,
          background: T.redLight, color: T.red, fontWeight: 600,
          border: `1px solid ${T.borderRed}`,
        }}>
          {sessions.length} session{sessions.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Session list */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {sessions.map((session) => {
          const isOpen = expanded === session.id;
          const symptoms = Array.isArray(session.symptoms) ? session.symptoms : [];
          const topPrediction = session.top_prediction || "Unknown";

          return (
            <div
              key={session.id}
              onClick={() => setExpanded(isOpen ? null : session.id)}
              style={{
                background: T.white,
                border: `1px solid ${isOpen ? T.borderRed : T.border}`,
                borderLeft: `4px solid ${T.red}`,
                borderRadius: 12,
                padding: "18px 20px",
                cursor: "pointer",
                boxShadow: isOpen ? `0 4px 20px rgba(200,16,46,0.08)` : T.shadow,
                transition: "all 0.2s ease",
              }}
            >
              {/* Row 1: top prediction + date */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: T.text, marginBottom: 4 }}>
                    {topPrediction}
                  </div>
                  <div style={{ fontSize: 12, color: T.textSub, fontFamily: T.mono }}>
                    ID: {session.id}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 12, color: T.textLight, fontFamily: T.mono }}>
                    {formatDate(session.created_at)}
                  </div>
                  <div style={{
                    marginTop: 6, fontSize: 11, fontWeight: 600,
                    padding: "2px 10px", borderRadius: 20,
                    background: T.redLight, color: T.red,
                    border: `1px solid ${T.borderRed}`,
                    display: "inline-block",
                  }}>
                    Severity {session.severity}/10
                  </div>
                </div>
              </div>

              {/* Symptom tags */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: isOpen ? 16 : 0 }}>
                {symptoms.slice(0, isOpen ? symptoms.length : 5).map(s => (
                  <span key={s} style={{
                    fontSize: 11, padding: "3px 10px", borderRadius: 20,
                    background: T.surface, color: T.textSub,
                    border: `1px solid ${T.border}`,
                    fontFamily: T.mono,
                  }}>
                    {s.replace(/_/g, " ")}
                  </span>
                ))}
                {!isOpen && symptoms.length > 5 && (
                  <span style={{ fontSize: 11, color: T.textLight, padding: "3px 6px" }}>
                    +{symptoms.length - 5} more
                  </span>
                )}
              </div>

              {/* Expanded: explanation preview */}
              {isOpen && session.explanation && (
                <div style={{
                  padding: 14, borderRadius: 8,
                  background: T.surface,
                  fontSize: 13, color: T.textSub,
                  lineHeight: 1.75,
                  borderTop: `1px solid ${T.border}`,
                  marginTop: 4,
                  maxHeight: 200,
                  overflowY: "auto",
                }}>
                  {session.explanation.slice(0, 600)}{session.explanation.length > 600 ? "..." : ""}
                </div>
              )}

              {/* Expand/collapse hint */}
              <div style={{ fontSize: 11, color: T.textLight, marginTop: 8, display: "flex", alignItems: "center", gap: 4 }}>
                {isOpen ? "▲ Collapse" : "▼ View details"}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}