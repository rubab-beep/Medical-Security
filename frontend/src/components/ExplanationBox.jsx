import { useState, useEffect, useRef } from "react";

const SECTION_CONFIG = {
  "DIAGNOSIS OVERVIEW": { color: "#3b82f6", bg: "rgba(59,130,246,0.08)", border: "rgba(59,130,246,0.2)", icon: "🔍", label: "Diagnosis Overview" },
  "RISK FACTORS": { color: "#f59e0b", bg: "rgba(245,158,11,0.08)", border: "rgba(245,158,11,0.2)", icon: "⚠️", label: "Risk Factors" },
  "WARNING SIGNS": { color: "#ef4444", bg: "rgba(239,68,68,0.08)", border: "rgba(239,68,68,0.2)", icon: "🚨", label: "Warning Signs" },
  "RECOMMENDED NEXT STEPS": { color: "#10b981", bg: "rgba(16,185,129,0.08)", border: "rgba(16,185,129,0.2)", icon: "✅", label: "Recommended Next Steps" },
  "IMPORTANT NOTE": { color: "#8b5cf6", bg: "rgba(139,92,246,0.08)", border: "rgba(139,92,246,0.2)", icon: "💡", label: "Important Note" },
};

export default function ExplanationBox({ dark, explanation, sections, loading, predictions }) {
  const sub = dark ? "#8896b0" : "#64748b";
  const card = dark ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.9)";
  const border = dark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)";
  const text = dark ? "#e8edf5" : "#1a2332";
  const [displayText, setDisplayText] = useState("");
  const [isAnimating, setIsAnimating] = useState(false);
  const prevExp = useRef("");

  // Animate text on new explanation
  useEffect(() => {
    if (!explanation || explanation === prevExp.current) return;
    prevExp.current = explanation;
    if (Object.keys(sections).length > 0) {
      setDisplayText(explanation);
      return;
    }
    // Typewriter effect for raw text
    setDisplayText("");
    setIsAnimating(true);
    let i = 0;
    const interval = setInterval(() => {
      i += 6;
      setDisplayText(explanation.slice(0, i));
      if (i >= explanation.length) {
        clearInterval(interval);
        setDisplayText(explanation);
        setIsAnimating(false);
      }
    }, 16);
    return () => clearInterval(interval);
  }, [explanation, sections]);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: 24, alignItems: "start" }}>
      {/* Main explanation */}
      <div>
        <div style={{ background: card, border: `1px solid ${border}`, borderRadius: 16, padding: 28, minHeight: 320 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: "linear-gradient(135deg,#1d4ed8,#3b82f6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>🧠</div>
            <div>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Claude Medical AI Explanation</h3>
              <div style={{ fontSize: 12, color: sub }}>Powered by Anthropic Claude • RAG-augmented</div>
            </div>
            {loading && (
              <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: sub }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#3b82f6", animation: "pulse 1s infinite" }} />
                Generating...
              </div>
            )}
          </div>

          {loading && Object.keys(sections).length === 0 && !explanation && (
            <LoadingPlaceholder dark={dark} sub={sub} />
          )}

          {/* Structured sections */}
          {Object.keys(sections).length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {Object.entries(sections).map(([key, content]) => {
                const cfg = SECTION_CONFIG[key] || { color: "#3b82f6", bg: "rgba(59,130,246,0.08)", border: "rgba(59,130,246,0.18)", icon: "📋", label: key };
                return (
                  <SectionCard key={key} cfg={cfg} content={content} text={text} sub={sub} />
                );
              })}
            </div>
          )}

          {/* Raw text fallback */}
          {Object.keys(sections).length === 0 && displayText && (
            <div style={{ fontSize: 14, lineHeight: 1.85, color: text, whiteSpace: "pre-wrap" }}>
              {displayText}
              {isAnimating && <span style={{ borderRight: "2px solid #3b82f6", marginLeft: 1, animation: "blink 0.8s infinite" }}> </span>}
            </div>
          )}
        </div>
      </div>

      {/* Right: per-disease info */}
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ fontSize: 11, color: sub, fontFamily: "'DM Mono', monospace", letterSpacing: "0.12em", marginBottom: 4 }}>PREDICTIONS REFERENCED</div>
        {predictions.map(pred => (
          <div key={pred.name} style={{ background: card, border: `1px solid ${pred.color}30`, borderLeft: `3px solid ${pred.color}`, borderRadius: 12, padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
              <span style={{ fontSize: 22 }}>{pred.icon}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{pred.name}</div>
                <div style={{ fontSize: 11, color: sub }}>{pred.specialty}</div>
              </div>
              <span style={{ fontSize: 20, fontWeight: 800, color: pred.color, fontFamily: "'DM Mono', monospace" }}>{pred.probability}%</span>
            </div>
            <div style={{ fontSize: 11, color: sub, marginBottom: 8 }}>Key tests:</div>
            {(pred.tests || []).slice(0, 3).map(t => (
              <div key={t} style={{ fontSize: 12, padding: "5px 0", borderBottom: `1px solid ${border}`, display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 12, color: pred.color }}>•</span> {t}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function SectionCard({ cfg, content, text, sub }) {
  const [open, setOpen] = useState(true);
  return (
    <div style={{ borderRadius: 12, background: cfg.bg, border: `1px solid ${cfg.border}`, overflow: "hidden" }}>
      <button onClick={() => setOpen(!open)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "14px 16px", background: "transparent", border: "none", cursor: "pointer", textAlign: "left" }}>
        <span style={{ fontSize: 18 }}>{cfg.icon}</span>
        <span style={{ fontSize: 13, fontWeight: 700, color: cfg.color, letterSpacing: "0.08em", fontFamily: "'DM Mono', monospace", flex: 1 }}>{cfg.label.toUpperCase()}</span>
        <span style={{ color: cfg.color, fontSize: 12, opacity: 0.7 }}>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div style={{ padding: "0 16px 16px", fontSize: 14, lineHeight: 1.8, color: text, whiteSpace: "pre-wrap" }}>
          {content}
        </div>
      )}
    </div>
  );
}

function LoadingPlaceholder({ dark, sub }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, paddingTop: 8 }}>
      {[0, 1, 2, 3, 4].map(i => (
        <div key={i} style={{ borderRadius: 12, background: dark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.04)", border: `1px solid ${dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)"}`, padding: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <div style={{ width: 24, height: 24, borderRadius: "50%", background: dark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)", animation: "pulse 1.5s infinite" }} />
            <div style={{ height: 12, width: 120, borderRadius: 6, background: dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)", animation: "pulse 1.5s infinite" }} />
          </div>
          {[100, 80, 90].map((w, j) => (
            <div key={j} style={{ height: 10, width: `${w}%`, borderRadius: 5, background: dark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)", marginBottom: 8, animation: "pulse 1.5s infinite" }} />
          ))}
        </div>
      ))}
      <div style={{ textAlign: "center", padding: "10px 0", color: sub, fontSize: 13 }}>
        Claude is generating your medical explanation...
      </div>
    </div>
  );
}
