import { useState, useMemo } from "react";

const ALL_SYMPTOMS = [
  { id: "fever", label: "Fever", icon: "🌡️", category: "General" },
  { id: "cough", label: "Cough", icon: "😮‍💨", category: "Respiratory" },
  { id: "fatigue", label: "Fatigue / Tiredness", icon: "😴", category: "General" },
  { id: "headache", label: "Headache", icon: "🤕", category: "Neurological" },
  { id: "shortness_of_breath", label: "Shortness of Breath", icon: "😮", category: "Respiratory" },
  { id: "chest_pain", label: "Chest Pain", icon: "💔", category: "Cardiac" },
  { id: "nausea", label: "Nausea", icon: "🤢", category: "Gastrointestinal" },
  { id: "vomiting", label: "Vomiting", icon: "🤮", category: "Gastrointestinal" },
  { id: "diarrhea", label: "Diarrhea", icon: "🚽", category: "Gastrointestinal" },
  { id: "body_aches", label: "Body Aches", icon: "🦴", category: "Musculoskeletal" },
  { id: "sore_throat", label: "Sore Throat", icon: "🗣️", category: "ENT" },
  { id: "runny_nose", label: "Runny Nose", icon: "👃", category: "ENT" },
  { id: "chills", label: "Chills", icon: "🥶", category: "General" },
  { id: "sweating", label: "Excessive Sweating", icon: "💧", category: "General" },
  { id: "dizziness", label: "Dizziness", icon: "😵", category: "Neurological" },
  { id: "blurred_vision", label: "Blurred Vision", icon: "👁️", category: "Neurological" },
  { id: "frequent_urination", label: "Frequent Urination", icon: "🚿", category: "Urological" },
  { id: "excessive_thirst", label: "Excessive Thirst", icon: "💦", category: "General" },
  { id: "weight_loss", label: "Unexplained Weight Loss", icon: "⚖️", category: "General" },
  { id: "weight_gain", label: "Weight Gain", icon: "📈", category: "General" },
  { id: "loss_of_appetite", label: "Loss of Appetite", icon: "🍽️", category: "General" },
  { id: "increased_hunger", label: "Increased Hunger", icon: "🍔", category: "General" },
  { id: "palpitations", label: "Heart Palpitations", icon: "❤️‍🔥", category: "Cardiac" },
  { id: "nosebleeds", label: "Nosebleeds", icon: "🩸", category: "ENT" },
  { id: "loss_of_smell", label: "Loss of Smell", icon: "👃", category: "ENT" },
  { id: "loss_of_taste", label: "Loss of Taste", icon: "👅", category: "ENT" },
  { id: "stomach_pain", label: "Stomach / Abdominal Pain", icon: "🫙", category: "Gastrointestinal" },
  { id: "back_pain", label: "Back Pain", icon: "🦴", category: "Musculoskeletal" },
  { id: "joint_pain", label: "Joint Pain", icon: "🦿", category: "Musculoskeletal" },
  { id: "muscle_weakness", label: "Muscle Weakness", icon: "💪", category: "Musculoskeletal" },
  { id: "numbness_tingling", label: "Numbness / Tingling", icon: "⚡", category: "Neurological" },
  { id: "depression", label: "Low Mood / Depression", icon: "😔", category: "Mental Health" },
  { id: "sleep_disturbance", label: "Sleep Problems", icon: "🌙", category: "Mental Health" },
  { id: "trembling", label: "Trembling / Shaking", icon: "🫨", category: "Neurological" },
  { id: "light_sensitivity", label: "Light Sensitivity", icon: "☀️", category: "Neurological" },
  { id: "sound_sensitivity", label: "Sound Sensitivity", icon: "🔊", category: "Neurological" },
  { id: "dry_skin", label: "Dry Skin", icon: "🧴", category: "Dermatological" },
  { id: "hair_loss", label: "Hair Loss", icon: "💇", category: "Dermatological" },
  { id: "pale_skin", label: "Pale Skin", icon: "🫥", category: "Dermatological" },
  { id: "cold_intolerance", label: "Cold Intolerance", icon: "🥶", category: "General" },
  { id: "burning_urination", label: "Burning Urination", icon: "🔥", category: "Urological" },
  { id: "visual_disturbances", label: "Visual Disturbances", icon: "🌀", category: "Neurological" },
  { id: "sneezing", label: "Sneezing", icon: "🤧", category: "ENT" },
  { id: "itchy_eyes", label: "Itchy Eyes", icon: "👀", category: "ENT" },
  { id: "nasal_congestion", label: "Nasal Congestion", icon: "🤧", category: "ENT" },
  { id: "brittle_nails", label: "Brittle Nails", icon: "💅", category: "Dermatological" },
  { id: "constipation", label: "Constipation", icon: "😣", category: "Gastrointestinal" },
  { id: "slow_healing", label: "Slow Wound Healing", icon: "🩹", category: "General" },
  { id: "slow_heart_rate", label: "Slow Heart Rate", icon: "💓", category: "Cardiac" },
];

const CATEGORIES = ["All", ...new Set(ALL_SYMPTOMS.map(s => s.category))];

export default function SymptomInput({ dark, selected, setSelected, severity, setSeverity, onAnalyze }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const sub = dark ? "#8896b0" : "#64748b";
  const card = dark ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.9)";
  const border = dark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)";
  const text = dark ? "#e8edf5" : "#1a2332";

  const filtered = useMemo(() =>
    ALL_SYMPTOMS.filter(s => {
      const matchSearch = s.label.toLowerCase().includes(search.toLowerCase());
      const matchCat = category === "All" || s.category === category;
      return matchSearch && matchCat;
    }),
    [search, category]
  );

  const toggle = (id) => setSelected(prev =>
    prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
  );

  const severityColor = severity >= 7 ? "#ef4444" : severity >= 4 ? "#f59e0b" : "#10b981";

  return (
    <div>
      {/* Hero */}
      <div style={{ padding: "32px 0 24px", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div>
          <h1 style={{ fontSize: 38, fontWeight: 800, margin: "0 0 10px", letterSpacing: "-0.04em", background: dark ? "linear-gradient(135deg,#f0f4ff,#60a5fa)" : "linear-gradient(135deg,#1a2332,#1d4ed8)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
            Symptom Analysis
          </h1>
          <p style={{ margin: 0, color: sub, fontSize: 15, lineHeight: 1.6, maxWidth: 560 }}>
            Select your symptoms to receive AI-powered diagnostic predictions, RAG-retrieved medical knowledge, and patient-friendly explanations.
          </p>
        </div>
        <div style={{ display: "flex", gap: 24, flexShrink: 0, paddingLeft: 40 }}>
          {[["12+","Conditions"],["48","Symptoms"],["3","AI Layers"]].map(([n,l]) => (
            <div key={l} style={{ textAlign: "center" }}>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#3b82f6", fontFamily: "'DM Mono', monospace" }}>{n}</div>
              <div style={{ fontSize: 11, color: sub, letterSpacing: "0.08em" }}>{l}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: 24, alignItems: "start" }}>
        {/* Symptom selector */}
        <div>
          <div style={{ background: card, border: `1px solid ${border}`, borderRadius: 16, padding: 24 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Select Symptoms</h2>
              <span style={{ fontSize: 12, color: sub, fontFamily: "'DM Mono', monospace", background: dark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)", padding: "4px 12px", borderRadius: 20 }}>{selected.length} selected</span>
            </div>

            {/* Search */}
            <div style={{ position: "relative", marginBottom: 14 }}>
              <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", fontSize: 16, pointerEvents: "none", opacity: 0.5 }}>🔍</span>
              <input
                value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Search symptoms..."
                style={{ width: "100%", padding: "11px 14px 11px 42px", borderRadius: 10, border: `1px solid ${border}`, background: dark ? "rgba(255,255,255,0.04)" : "#fff", color: text, fontFamily: "'Syne', sans-serif", fontSize: 14, outline: "none", boxSizing: "border-box" }}
              />
            </div>

            {/* Category tabs */}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 18 }}>
              {CATEGORIES.map(cat => (
                <button key={cat} onClick={() => setCategory(cat)} style={{
                  padding: "5px 12px", borderRadius: 20, border: `1px solid ${category === cat ? "rgba(59,130,246,0.5)" : border}`,
                  background: category === cat ? "rgba(59,130,246,0.15)" : "transparent",
                  color: category === cat ? "#60a5fa" : sub,
                  cursor: "pointer", fontSize: 11, fontFamily: "'Syne', sans-serif", fontWeight: 600, letterSpacing: "0.02em",
                  transition: "all 0.15s"
                }}>{cat}</button>
              ))}
            </div>

            {/* Symptom grid */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(195px, 1fr))", gap: 8, maxHeight: 440, overflowY: "auto", paddingRight: 4 }}>
              {filtered.map(s => {
                const sel = selected.includes(s.id);
                return (
                  <button key={s.id} onClick={() => toggle(s.id)} style={{
                    display: "flex", alignItems: "center", gap: 10, padding: "10px 13px", borderRadius: 10,
                    border: `1px solid ${sel ? "rgba(59,130,246,0.5)" : border}`,
                    background: sel ? "rgba(59,130,246,0.12)" : "transparent",
                    color: sel ? "#60a5fa" : text, cursor: "pointer", textAlign: "left",
                    transition: "all 0.15s ease", fontFamily: "'Syne', sans-serif",
                    transform: sel ? "scale(1.02)" : "scale(1)"
                  }}>
                    <span style={{ fontSize: 17, flexShrink: 0 }}>{s.icon}</span>
                    <span style={{ fontSize: 12.5, fontWeight: sel ? 600 : 400, lineHeight: 1.3, flex: 1 }}>{s.label}</span>
                    {sel && <span style={{ color: "#3b82f6", fontSize: 14, flexShrink: 0 }}>✓</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected chips */}
          {selected.length > 0 && (
            <div style={{ background: card, border: `1px solid ${border}`, borderRadius: 14, padding: "16px 20px", marginTop: 16 }}>
              <div style={{ fontSize: 11, color: sub, fontFamily: "'DM Mono', monospace", letterSpacing: "0.12em", marginBottom: 12 }}>ACTIVE SYMPTOMS ({selected.length})</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {selected.map(id => {
                  const s = ALL_SYMPTOMS.find(x => x.id === id);
                  return s ? (
                    <span key={id} onClick={() => toggle(id)} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 13px", borderRadius: 20, background: "rgba(59,130,246,0.12)", color: "#60a5fa", border: "1px solid rgba(59,130,246,0.3)", fontSize: 12, cursor: "pointer", fontWeight: 600, transition: "all 0.15s" }}>
                      {s.icon} {s.label} <span style={{ opacity: 0.6, fontSize: 11 }}>×</span>
                    </span>
                  ) : null;
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Controls */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {/* Severity */}
          <div style={{ background: card, border: `1px solid ${border}`, borderRadius: 16, padding: 22 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Symptom Severity</h3>
              <div style={{ fontSize: 36, fontWeight: 800, color: severityColor, fontFamily: "'DM Mono', monospace", lineHeight: 1 }}>{severity}</div>
            </div>
            <input type="range" min={1} max={10} value={severity} onChange={e => setSeverity(+e.target.value)}
              style={{ width: "100%", accentColor: severityColor, cursor: "pointer", marginBottom: 8 }} />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: sub, fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em", marginBottom: 14 }}>
              <span>MILD</span><span>MODERATE</span><span>SEVERE</span>
            </div>
            <div style={{ padding: "10px 14px", borderRadius: 10, background: severity >= 7 ? "rgba(239,68,68,0.08)" : severity >= 4 ? "rgba(245,158,11,0.08)" : "rgba(16,185,129,0.08)", border: `1px solid ${severity >= 7 ? "rgba(239,68,68,0.25)" : severity >= 4 ? "rgba(245,158,11,0.25)" : "rgba(16,185,129,0.25)"}`, fontSize: 13, lineHeight: 1.5 }}>
              {severity >= 8 ? "⚠️ Seek immediate medical attention" : severity >= 6 ? "🟡 Schedule appointment soon" : severity >= 4 ? "🟢 Monitor symptoms closely" : "✅ Mild — continue monitoring"}
            </div>
          </div>

          {/* Stats preview */}
          <div style={{ background: card, border: `1px solid ${border}`, borderRadius: 16, padding: 20 }}>
            <div style={{ fontSize: 11, color: sub, fontFamily: "'DM Mono', monospace", letterSpacing: "0.12em", marginBottom: 14 }}>ANALYSIS PREVIEW</div>
            {[
              { label: "Symptoms selected", val: selected.length, color: "#3b82f6" },
              { label: "Severity score", val: `${severity}/10`, color: severityColor },
              { label: "AI models active", val: "3", color: "#10b981" },
              { label: "Knowledge articles", val: "15", color: "#8b5cf6" },
            ].map(item => (
              <div key={item.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: `1px solid ${border}` }}>
                <span style={{ fontSize: 13, color: sub }}>{item.label}</span>
                <span style={{ fontSize: 16, fontWeight: 700, color: item.color, fontFamily: "'DM Mono', monospace" }}>{item.val}</span>
              </div>
            ))}
          </div>

          {/* Disclaimer */}
          <div style={{ background: "rgba(239,68,68,0.05)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: 14, padding: "14px 18px" }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#f87171", marginBottom: 6 }}>⚕️ MEDICAL DISCLAIMER</div>
            <p style={{ fontSize: 12, color: sub, margin: 0, lineHeight: 1.65 }}>This AI analysis is informational only and is not a substitute for professional medical diagnosis or treatment.</p>
          </div>

          {/* Analyze button */}
          <button onClick={onAnalyze} disabled={selected.length < 2} style={{
            padding: "16px", borderRadius: 12, border: "none",
            background: selected.length >= 2 ? "linear-gradient(135deg,#1d4ed8,#3b82f6)" : "rgba(59,130,246,0.2)",
            color: selected.length >= 2 ? "#fff" : sub,
            cursor: selected.length >= 2 ? "pointer" : "not-allowed",
            fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 16,
            boxShadow: selected.length >= 2 ? "0 4px 28px rgba(59,130,246,0.4)" : "none",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
            transition: "all 0.2s ease", letterSpacing: "0.02em"
          }}>
            <span style={{ fontSize: 20 }}>🔬</span>
            {selected.length >= 2 ? `Analyze ${selected.length} Symptoms` : "Select 2+ symptoms"}
          </button>
        </div>
      </div>
    </div>
  );
}
