import { useState, useEffect } from "react";

function useAnimatedValue(target, duration = 1200) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (target === 0) { setVal(0); return; }
    let start = null, raf;
    const step = (ts) => {
      if (!start) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(ease * target));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return val;
}

function ProbBar({ prob, color, delay = 0 }) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setWidth(prob), delay + 100);
    return () => clearTimeout(t);
  }, [prob, delay]);
  return (
    <div style={{ position: "relative", height: 10, background: "rgba(255,255,255,0.06)", borderRadius: 5, overflow: "hidden" }}>
      <div style={{
        position: "absolute", left: 0, top: 0, height: "100%", borderRadius: 5,
        background: `linear-gradient(90deg, ${color}99, ${color})`,
        width: `${width}%`,
        transition: `width 1.3s cubic-bezier(0.16,1,0.3,1)`,
        boxShadow: `0 0 14px ${color}55`
      }} />
    </div>
  );
}

function RiskBadge({ level }) {
  const cfg = {
    low: { color: "#10b981", bg: "rgba(16,185,129,0.12)", label: "LOW RISK" },
    moderate: { color: "#f59e0b", bg: "rgba(245,158,11,0.12)", label: "MODERATE" },
    high: { color: "#ef4444", bg: "rgba(239,68,68,0.12)", label: "HIGH RISK" }
  };
  const c = cfg[level] || cfg.low;
  return (
    <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", color: c.color, background: c.bg, padding: "3px 9px", borderRadius: 20, border: `1px solid ${c.color}30`, fontFamily: "'DM Mono', monospace" }}>
      {c.label}
    </span>
  );
}

export default function PredictionDashboard({ dark, predictions, symptoms, severity }) {
  const sub = dark ? "#8896b0" : "#64748b";
  const card = dark ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.9)";
  const border = dark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)";

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 360px", gap: 24, alignItems: "start" }}>
      {/* Predictions list */}
      <div>
        <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20, marginTop: 0 }}>Diagnostic Predictions</h2>
        {predictions.length === 0 && (
          <div style={{ background: card, border: `1px solid ${border}`, borderRadius: 16, padding: 40, textAlign: "center", color: sub }}>
            No predictions available. Please run analysis first.
          </div>
        )}
        {predictions.map((pred, i) => (
          <PredictionCard key={pred.name} pred={pred} index={i} dark={dark} sub={sub} card={card} border={border} />
        ))}
      </div>

      {/* Right sidebar */}
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        {/* Summary */}
        <div style={{ background: card, border: `1px solid ${border}`, borderRadius: 16, padding: 20 }}>
          <div style={{ fontSize: 11, color: sub, fontFamily: "'DM Mono', monospace", letterSpacing: "0.12em", marginBottom: 14 }}>ANALYSIS SUMMARY</div>
          {[
            { label: "Symptoms analyzed", val: symptoms.length, color: "#3b82f6" },
            { label: "Conditions matched", val: predictions.length, color: "#10b981" },
            { label: "Top match probability", val: `${predictions[0]?.probability || 0}%`, color: predictions[0]?.color || "#3b82f6" },
            { label: "Severity input", val: `${severity}/10`, color: severity >= 7 ? "#ef4444" : "#f59e0b" },
            { label: "Overall risk", val: (predictions[0]?.risk_level || "—").toUpperCase(), color: predictions[0]?.risk_level === "high" ? "#ef4444" : predictions[0]?.risk_level === "moderate" ? "#f59e0b" : "#10b981" },
          ].map(item => (
            <div key={item.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 0", borderBottom: `1px solid ${border}` }}>
              <span style={{ fontSize: 13, color: sub }}>{item.label}</span>
              <span style={{ fontSize: 15, fontWeight: 700, color: item.color, fontFamily: "'DM Mono', monospace" }}>{item.val}</span>
            </div>
          ))}
        </div>

        {/* Quick recommended tests from top prediction */}
        {predictions[0]?.tests?.length > 0 && (
          <div style={{ background: card, border: `1px solid ${border}`, borderRadius: 16, padding: 20 }}>
            <div style={{ fontSize: 11, color: sub, fontFamily: "'DM Mono', monospace", letterSpacing: "0.12em", marginBottom: 14 }}>PRIORITY TESTS</div>
            {predictions[0].tests.map((test, j) => (
              <div key={j} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 0", borderBottom: `1px solid ${border}` }}>
                <span style={{ fontSize: 14, flexShrink: 0 }}>🧪</span>
                <span style={{ fontSize: 13 }}>{test}</span>
              </div>
            ))}
          </div>
        )}

        {/* Disclaimer */}
        <div style={{ background: "rgba(239,68,68,0.05)", border: "1px solid rgba(239,68,68,0.18)", borderRadius: 14, padding: "14px 18px" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#f87171", marginBottom: 6 }}>⚕️ DISCLAIMER</div>
          <p style={{ fontSize: 12, color: sub, margin: 0, lineHeight: 1.65 }}>These predictions are AI-generated estimations. Consult a licensed physician for accurate diagnosis and treatment.</p>
        </div>
      </div>
    </div>
  );
}

function PredictionCard({ pred, index, dark, sub, card, border }) {
  const animPct = useAnimatedValue(pred.probability, 1200 + index * 200);
  const [expanded, setExpanded] = useState(index === 0);

  return (
    <div style={{
      background: card,
      border: `1px solid ${expanded ? pred.color + "50" : border}`,
      borderLeft: `4px solid ${pred.color}`,
      borderRadius: 16, padding: 22, marginBottom: 16,
      position: "relative", overflow: "hidden",
      transition: "border-color 0.2s ease"
    }}>
      {/* Subtle bg glow */}
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, background: `linear-gradient(135deg,${pred.color}07,transparent)`, pointerEvents: "none" }} />
      <div style={{ position: "relative" }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 50, height: 50, borderRadius: 14, background: `${pred.color}20`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26 }}>{pred.icon}</div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                <span style={{ fontSize: 18, fontWeight: 700 }}>{pred.name}</span>
                {index === 0 && <span style={{ fontSize: 10, fontWeight: 700, color: "#f59e0b", background: "rgba(245,158,11,0.15)", padding: "2px 9px", borderRadius: 20, letterSpacing: "0.1em", fontFamily: "'DM Mono', monospace" }}>TOP MATCH</span>}
              </div>
              <div style={{ fontSize: 12, color: sub }}>{pred.specialty}</div>
            </div>
          </div>
          <div style={{ textAlign: "right", flexShrink: 0 }}>
            <div style={{ fontSize: 38, fontWeight: 800, color: pred.color, fontFamily: "'DM Mono', monospace", lineHeight: 1 }}>{animPct}%</div>
            <RiskBadge level={pred.risk_level} />
          </div>
        </div>

        {/* Probability bar */}
        <ProbBar prob={pred.probability} color={pred.color} delay={index * 200} />

        {/* Expand toggle */}
        <button onClick={() => setExpanded(!expanded)} style={{ background: "transparent", border: "none", color: sub, cursor: "pointer", fontSize: 12, marginTop: 12, padding: 0, fontFamily: "'Syne', sans-serif", display: "flex", alignItems: "center", gap: 4 }}>
          {expanded ? "▲ Collapse" : "▼ Show details"}
        </button>

        {expanded && (
          <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 12 }}>
            {/* Next Steps */}
            <div>
              <div style={{ fontSize: 11, color: sub, fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em", marginBottom: 10 }}>RECOMMENDED NEXT STEPS</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {(pred.next_steps || []).map((step, j) => (
                  <div key={j} style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "9px 12px", borderRadius: 10, background: dark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)", fontSize: 12.5, color: dark ? "#cbd5e1" : "#374151" }}>
                    <span style={{ color: pred.color, fontSize: 14, marginTop: 1, flexShrink: 0 }}>→</span>{step}
                  </div>
                ))}
              </div>
            </div>

            {/* Tests */}
            <div>
              <div style={{ fontSize: 11, color: sub, fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em", marginBottom: 8 }}>SUGGESTED DIAGNOSTIC TESTS</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                {(pred.tests || []).map(test => (
                  <span key={test} style={{ fontSize: 11.5, padding: "4px 12px", borderRadius: 20, background: `${pred.color}14`, color: pred.color, border: `1px solid ${pred.color}28`, fontFamily: "'DM Mono', monospace" }}>
                    🧪 {test}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
