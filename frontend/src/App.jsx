import { useState, useEffect } from "react";
import SymptomInput from "./components/SymptomInput";
import PredictionDashboard from "./components/PredictionDashboard";
import ExplanationBox from "./components/ExplanationBox";
import HistoryPanel from "./components/HistoryPanel";
import { ThemeProvider } from "./hooks/useTheme";
import { callPredict, callExplain } from "./utils/api";

// ── Design tokens ───────────────────────────────────────────────────────────
const T = {
  red:        "#C8102E",   // primary medical red
  redLight:   "#FEE2E2",   // soft red tint
  redMid:     "#FCA5A5",
  redDark:    "#991B1B",
  white:      "#FFFFFF",
  offWhite:   "#F9FAFB",
  surface:    "#F3F4F6",
  border:     "#E5E7EB",
  borderRed:  "rgba(200,16,46,0.2)",
  text:       "#111827",
  textSub:    "#6B7280",
  textLight:  "#9CA3AF",
  shadow:     "0 1px 3px rgba(0,0,0,0.08), 0 4px 16px rgba(0,0,0,0.05)",
  shadowRed:  "0 4px 24px rgba(200,16,46,0.12)",
  radius:     "12px",
  radiusLg:   "16px",
  font:       "'Syne', sans-serif",
  mono:       "'DM Mono', monospace",
};

// ── Shared card style ────────────────────────────────────────────────────────
const card = {
  background: T.white,
  border: `1px solid ${T.border}`,
  borderRadius: T.radiusLg,
  boxShadow: T.shadow,
  padding: "24px",
};

export default function App() {
  const [dark] = useState(false); // Always light mode now
  const [step, setStep] = useState("input");
  const [selectedSymptoms, setSelectedSymptoms] = useState([]);
  const [severity, setSeverity] = useState(5);
  const [predictions, setPredictions] = useState([]);
  const [sessionId, setSessionId] = useState(null);
  const [explanation, setExplanation] = useState("");
  const [sections, setSections] = useState({});
  const [references, setReferences] = useState({});
  const [loadingExplan, setLoadingExplan] = useState(false);
  const [activeTab, setActiveTab] = useState("predictions");
  const [error, setError] = useState(null);

  const handleAnalyze = async () => {
    if (selectedSymptoms.length < 2) return;
    setError(null);
    setStep("loading");
    setPredictions([]);
    setExplanation("");
    setSections({});
    setReferences({});

    try {
      const predResult = await callPredict(selectedSymptoms, severity);
      setPredictions(predResult.predictions);
      setSessionId(predResult.session_id);
      setStep("results");
      setActiveTab("predictions");

      setLoadingExplan(true);
      const expResult = await callExplain(
        selectedSymptoms,
        predResult.predictions,
        severity,
        predResult.session_id
      );
      setExplanation(expResult.explanation);
      setSections(expResult.sections);
      setReferences(expResult.references);
    } catch (e) {
      setError(e.message || "Analysis failed. Please check your connection.");
      setStep("input");
    } finally {
      setLoadingExplan(false);
    }
  };

  const handleReset = () => {
    setStep("input");
    setSelectedSymptoms([]);
    setSeverity(5);
    setPredictions([]);
    setExplanation("");
    setSections({});
    setReferences({});
    setActiveTab("predictions");
    setError(null);
  };

  return (
    <ThemeProvider value={{ dark, setDark: () => {} }}>
      <div style={{
        minHeight: "100vh",
        background: T.offWhite,
        color: T.text,
        fontFamily: T.font,
        backgroundImage: "radial-gradient(circle at 20% 0%, rgba(200,16,46,0.04) 0%, transparent 50%), radial-gradient(circle at 80% 100%, rgba(200,16,46,0.03) 0%, transparent 50%)",
      }}>
        {/* Top accent bar */}
        <div style={{ height: 4, background: `linear-gradient(90deg, ${T.red}, ${T.redDark})`, position: "sticky", top: 0, zIndex: 100 }} />

        <div style={{ maxWidth: 1320, margin: "0 auto", padding: "0 28px 80px" }}>
          <Header />

          {error && (
            <div style={{
              margin: "16px 0",
              padding: "14px 20px",
              borderRadius: T.radius,
              background: T.redLight,
              border: `1px solid ${T.redMid}`,
              color: T.redDark,
              fontSize: 14,
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}>
              <span style={{ fontSize: 18 }}>⚠️</span>
              <div>
                <strong>Connection Error</strong>
                <div style={{ marginTop: 2, opacity: 0.85 }}>{error}</div>
                <div style={{ marginTop: 6, fontSize: 12, opacity: 0.7 }}>
                  Ensure backend is running on port 8000 and ANTHROPIC_API_KEY is set in your .env file.
                </div>
              </div>
            </div>
          )}

          {step === "input" && (
            <SymptomInput
              dark={false}
              selected={selectedSymptoms}
              setSelected={setSelectedSymptoms}
              severity={severity}
              setSeverity={setSeverity}
              onAnalyze={handleAnalyze}
            />
          )}

          {step === "loading" && <LoadingScreen />}

          {step === "results" && (
            <ResultsLayout
              dark={false}
              predictions={predictions}
              explanation={explanation}
              sections={sections}
              references={references}
              loadingExplan={loadingExplan}
              symptoms={selectedSymptoms}
              severity={severity}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              onReset={handleReset}
              sessionId={sessionId}
            />
          )}
        </div>
      </div>
    </ThemeProvider>
  );
}

// ── Header ───────────────────────────────────────────────────────────────────
function Header() {
  return (
    <header style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      padding: "24px 0 28px",
      borderBottom: `1px solid ${T.border}`,
      marginBottom: 0,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        {/* Logo mark */}
        <div style={{
          width: 50, height: 50,
          borderRadius: 14,
          background: T.red,
          display: "flex", alignItems: "center", justifyContent: "center",
          boxShadow: T.shadowRed,
          flexShrink: 0,
        }}>
          {/* Cross symbol */}
          <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
            <rect x="10" y="2" width="6" height="22" rx="2" fill="white" />
            <rect x="2" y="10" width="22" height="6" rx="2" fill="white" />
          </svg>
        </div>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, color: T.red, letterSpacing: "-0.03em" }}>
            MedAI Diagnostic
          </div>
          <div style={{ fontSize: 11, color: T.textSub, letterSpacing: "0.14em", textTransform: "uppercase", fontFamily: T.mono, marginTop: 2 }}>
            AI-Powered Clinical Assistant
          </div>
        </div>
      </div>

      {/* Status badges */}
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {[["ML Model","#059669"],["RAG","#2563EB"],["Claude AI","#7C3AED"]].map(([label, color]) => (
          <div key={label} style={{
            display: "flex", alignItems: "center", gap: 6,
            padding: "6px 12px",
            borderRadius: 20,
            background: `${color}10`,
            border: `1px solid ${color}25`,
            fontSize: 12,
            fontFamily: T.mono,
            color,
            fontWeight: 500,
          }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: color }} />
            {label}
          </div>
        ))}
      </div>
    </header>
  );
}

// ── Loading Screen ───────────────────────────────────────────────────────────
function LoadingScreen() {
  const [dotCount, setDotCount] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const steps = [
    "Analyzing symptom patterns",
    "Running ML prediction model",
    "Retrieving RAG knowledge base",
    "Querying Anthropic Claude API",
    "Generating medical explanation",
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setDotCount(p => (p + 1) % 4);
      setActiveStep(p => Math.min(p + 1, steps.length - 1));
    }, 600);
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", minHeight: "60vh", gap: 40,
    }}>
      {/* Spinner */}
      <div style={{ position: "relative", width: 90, height: 90 }}>
        <div style={{ position: "absolute", inset: 0, border: `3px solid ${T.border}`, borderRadius: "50%" }} />
        <div style={{ position: "absolute", inset: 0, border: "3px solid transparent", borderTopColor: T.red, borderRadius: "50%", animation: "spin 1s linear infinite" }} />
        <div style={{ position: "absolute", inset: 10, border: "2px solid transparent", borderTopColor: T.redMid, borderRadius: "50%", animation: "spin 1.8s linear infinite reverse" }} />
        <div style={{
          position: "absolute", inset: 0,
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <svg width="28" height="28" viewBox="0 0 26 26" fill="none">
            <rect x="10" y="2" width="6" height="22" rx="2" fill={T.red} />
            <rect x="2" y="10" width="22" height="6" rx="2" fill={T.red} />
          </svg>
        </div>
      </div>

      <div style={{ textAlign: "center", maxWidth: 400 }}>
        <div style={{ fontSize: 22, fontWeight: 700, color: T.text, marginBottom: 6 }}>
          Analyzing symptoms{"...".slice(0, dotCount + 1)}
        </div>
        <div style={{ fontSize: 13, color: T.textSub, marginBottom: 28 }}>
          Running full AI pipeline — this may take a moment
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {steps.map((s, i) => (
            <div key={s} style={{
              display: "flex", alignItems: "center", gap: 12,
              padding: "11px 16px",
              borderRadius: 10,
              background: i <= activeStep ? T.redLight : T.white,
              border: `1px solid ${i <= activeStep ? T.borderRed : T.border}`,
              transition: "all 0.4s ease",
              opacity: i <= activeStep ? 1 : 0.45,
            }}>
              <span style={{ fontSize: 15, width: 20, textAlign: "center" }}>
                {i < activeStep ? "✓" : i === activeStep ? "○" : "·"}
              </span>
              <span style={{ fontSize: 13, color: i <= activeStep ? T.redDark : T.textSub, fontWeight: i === activeStep ? 600 : 400 }}>
                {s}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Results Layout ───────────────────────────────────────────────────────────
function ResultsLayout({ predictions, explanation, sections, references, loadingExplan, symptoms, severity, activeTab, setActiveTab, onReset, sessionId }) {
  const TABS = [
    ["predictions", "📊 Predictions"],
    ["explanation", "🧠 AI Explanation"],
    ["knowledge", "📚 References"],
    ["history", "🕒 History"],
  ];

  return (
    <div>
      {/* Toolbar */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        margin: "28px 0 24px",
        flexWrap: "wrap", gap: 12,
      }}>
        <button onClick={onReset} style={{
          padding: "10px 20px", borderRadius: 10,
          border: `1px solid ${T.border}`,
          background: T.white,
          color: T.textSub, cursor: "pointer",
          fontFamily: T.font, fontSize: 14,
          display: "flex", alignItems: "center", gap: 8,
          boxShadow: T.shadow,
          transition: "all 0.2s",
        }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = T.red; e.currentTarget.style.color = T.red; }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = T.border; e.currentTarget.style.color = T.textSub; }}
        >
          ← New Analysis
        </button>

        {/* Tab bar */}
        <div style={{
          display: "flex", gap: 2,
          background: T.surface,
          padding: 4, borderRadius: 14,
          border: `1px solid ${T.border}`,
        }}>
          {TABS.map(([id, label]) => (
            <button key={id} onClick={() => setActiveTab(id)} style={{
              padding: "9px 18px", borderRadius: 10,
              border: `1px solid ${activeTab === id ? T.borderRed : "transparent"}`,
              background: activeTab === id ? T.white : "transparent",
              color: activeTab === id ? T.red : T.textSub,
              cursor: "pointer", fontSize: 13,
              fontFamily: T.font, fontWeight: activeTab === id ? 700 : 400,
              boxShadow: activeTab === id ? T.shadow : "none",
              transition: "all 0.15s ease", position: "relative",
            }}>
              {label}
              {id === "explanation" && loadingExplan && (
                <span style={{
                  position: "absolute", top: 5, right: 5,
                  width: 6, height: 6, borderRadius: "50%",
                  background: T.red, animation: "pulse 1s infinite",
                }} />
              )}
            </button>
          ))}
        </div>

        <div style={{ fontSize: 12, color: T.textLight, fontFamily: T.mono, background: T.surface, padding: "6px 12px", borderRadius: 8, border: `1px solid ${T.border}` }}>
          SESSION: {sessionId}
        </div>
      </div>

      {activeTab === "predictions" && (
        <PredictionDashboard dark={false} predictions={predictions} symptoms={symptoms} severity={severity} />
      )}
      {activeTab === "explanation" && (
        <ExplanationBox dark={false} explanation={explanation} sections={sections} loading={loadingExplan} predictions={predictions} />
      )}
      {activeTab === "knowledge" && (
        <KnowledgeTab references={references} predictions={predictions} />
      )}
      {activeTab === "history" && (
        <HistoryPanel dark={false} />
      )}
    </div>
  );
}

// ── Knowledge Tab ────────────────────────────────────────────────────────────
function KnowledgeTab({ references, predictions }) {
  const [expanded, setExpanded] = useState(null);

  const allRefs = Object.entries(references).flatMap(([disease, refs]) =>
    refs.map(r => ({ ...r, disease }))
  );

  const diseaseColors = ["#C8102E","#2563EB","#059669","#7C3AED","#D97706"];

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: T.text }}>RAG Knowledge Base</h2>
        <span style={{
          fontSize: 12, padding: "4px 12px", borderRadius: 20,
          background: T.redLight, color: T.red, fontWeight: 600,
          border: `1px solid ${T.borderRed}`,
        }}>
          {allRefs.length} references retrieved
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(380px, 1fr))", gap: 16 }}>
        {allRefs.map((ref, i) => {
          const color = diseaseColors[i % diseaseColors.length];
          const key = `ref-${i}`;
          const isOpen = expanded === key;
          return (
            <div key={key} onClick={() => setExpanded(isOpen ? null : key)} style={{
              ...card,
              cursor: "pointer",
              borderColor: isOpen ? `${color}40` : T.border,
              borderLeft: `4px solid ${color}`,
              transition: "all 0.2s ease",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                <div style={{ fontSize: 14, fontWeight: 700, flex: 1, paddingRight: 12, lineHeight: 1.4, color: T.text }}>
                  {ref.title}
                </div>
                <div style={{
                  fontSize: 12, fontWeight: 600, color,
                  background: `${color}12`,
                  padding: "3px 10px", borderRadius: 20,
                  whiteSpace: "nowrap", fontFamily: T.mono,
                  border: `1px solid ${color}25`,
                }}>
                  {ref.relevance_score ? `${Math.round(ref.relevance_score * 100)}%` : "—"} match
                </div>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                <span style={{ fontSize: 12, color: T.textSub }}>{ref.source}</span>
                <span style={{ fontSize: 11, background: T.surface, padding: "2px 8px", borderRadius: 6, color: T.textSub, fontFamily: T.mono, border: `1px solid ${T.border}` }}>
                  {ref.year}
                </span>
                <span style={{ fontSize: 11, background: `${color}10`, color, padding: "2px 8px", borderRadius: 6, border: `1px solid ${color}25` }}>
                  {ref.disease}
                </span>
              </div>
              {isOpen && (
                <div style={{
                  padding: 14, borderRadius: 8,
                  background: T.offWhite,
                  fontSize: 13, color: T.textSub,
                  lineHeight: 1.75,
                  borderTop: `1px solid ${T.border}`,
                  marginTop: 8, marginBottom: 8,
                }}>
                  {ref.content}
                </div>
              )}
              <div style={{ fontSize: 11, color: T.textLight, display: "flex", alignItems: "center", gap: 4 }}>
                📄 {isOpen ? "Collapse" : "Read summary"}
              </div>
            </div>
          );
        })}

        {allRefs.length === 0 && (
          <div style={{
            gridColumn: "1/-1", textAlign: "center",
            padding: "60px 0", color: T.textSub,
          }}>
            No references loaded yet. Run an analysis to retrieve knowledge.
          </div>
        )}
      </div>
    </div>
  );
}