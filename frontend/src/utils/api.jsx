/**
 * api.js
 * Frontend API client that connects to the FastAPI backend.
 * Falls back to client-side simulation for /predict only.
 * /explain always requires the backend (API key must never be in frontend).
 */

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

// ── Disease simulation data (used for /predict fallback only) ────────────────
const DISEASE_DB = {
  "Influenza": {
    symptoms: ["fever","cough","fatigue","body_aches","sore_throat","runny_nose","chills","sweating","headache","loss_of_appetite"],
    baseProb: 0.72, riskLevel: "moderate", specialty: "General Medicine", icon: "🦠", color: "#3b82f6",
    nextSteps: ["Rest and hydration","Antiviral medications (oseltamivir)","Monitor temperature","Seek care if breathing difficulty"],
    tests: ["Rapid Influenza Diagnostic Test","CBC","Chest X-ray if severe"]
  },
  "COVID-19": {
    symptoms: ["fever","cough","fatigue","loss_of_smell","loss_of_taste","shortness_of_breath","headache","sore_throat","body_aches","chills","diarrhea"],
    baseProb: 0.68, riskLevel: "high", specialty: "Infectious Disease", icon: "🔬", color: "#ef4444",
    nextSteps: ["Isolate immediately","PCR/Rapid Antigen test","Monitor oxygen saturation","Contact healthcare provider"],
    tests: ["RT-PCR Test","Rapid Antigen Test","Pulse Oximetry","Chest CT Scan"]
  },
  "Type 2 Diabetes": {
    symptoms: ["frequent_urination","excessive_thirst","blurred_vision","fatigue","slow_healing","numbness_tingling","weight_loss","increased_hunger"],
    baseProb: 0.65, riskLevel: "high", specialty: "Endocrinology", icon: "🩸", color: "#f59e0b",
    nextSteps: ["Fasting blood glucose test","HbA1c assessment","Dietary consultation","Lifestyle modification"],
    tests: ["Fasting Plasma Glucose","HbA1c","Oral Glucose Tolerance Test","Lipid Panel"]
  },
  "Hypertension": {
    symptoms: ["headache","dizziness","blurred_vision","chest_pain","shortness_of_breath","nosebleeds","fatigue","palpitations"],
    baseProb: 0.60, riskLevel: "high", specialty: "Cardiology", icon: "❤️", color: "#dc2626",
    nextSteps: ["BP monitoring (twice daily)","Reduce sodium intake","Regular aerobic exercise","Medication if persistent"],
    tests: ["Blood Pressure Monitoring","ECG","Echocardiogram","Kidney Function Tests"]
  },
  "Migraine": {
    symptoms: ["headache","nausea","vomiting","light_sensitivity","sound_sensitivity","visual_disturbances","dizziness","fatigue"],
    baseProb: 0.70, riskLevel: "low", specialty: "Neurology", icon: "🧠", color: "#8b5cf6",
    nextSteps: ["Rest in dark quiet room","Triptans or NSAIDs","Identify triggers","Preventive therapy if frequent"],
    tests: ["Neurological Exam","MRI Brain (if atypical)","CT Scan"]
  },
  "Pneumonia": {
    symptoms: ["cough","fever","shortness_of_breath","chest_pain","fatigue","chills","sweating","loss_of_appetite"],
    baseProb: 0.58, riskLevel: "high", specialty: "Pulmonology", icon: "🫁", color: "#0ea5e9",
    nextSteps: ["Chest X-ray immediately","Antibiotic therapy","Adequate hydration","Hospitalization if severe"],
    tests: ["Chest X-ray","CBC with Differential","Sputum Culture","Blood Culture"]
  },
  "Gastroenteritis": {
    symptoms: ["nausea","vomiting","diarrhea","stomach_pain","fever","loss_of_appetite","fatigue","body_aches"],
    baseProb: 0.75, riskLevel: "low", specialty: "Gastroenterology", icon: "🫙", color: "#10b981",
    nextSteps: ["Oral rehydration therapy","BRAT diet","Avoid dairy & spicy foods","Monitor for dehydration"],
    tests: ["Stool Culture","CBC","Electrolytes","Rotavirus Antigen Test"]
  },
  "Anxiety Disorder": {
    symptoms: ["palpitations","shortness_of_breath","chest_pain","dizziness","sweating","trembling","fatigue","sleep_disturbance","headache"],
    baseProb: 0.62, riskLevel: "moderate", specialty: "Psychiatry", icon: "🧩", color: "#6366f1",
    nextSteps: ["CBT therapy","Mindfulness & relaxation","Limit caffeine","SSRIs if prescribed"],
    tests: ["GAD-7 Assessment","PHQ-9 Screening","Thyroid Function Tests","ECG"]
  },
  "Urinary Tract Infection": {
    symptoms: ["frequent_urination","burning_urination","back_pain","fatigue","fever"],
    baseProb: 0.78, riskLevel: "moderate", specialty: "Urology", icon: "💧", color: "#06b6d4",
    nextSteps: ["Urinalysis urgently","Increase fluid intake","Antibiotics as prescribed","Complete full course"],
    tests: ["Urinalysis","Urine Culture & Sensitivity","CBC","Kidney Function Tests"]
  },
  "Anemia": {
    symptoms: ["fatigue","weakness","shortness_of_breath","dizziness","pale_skin","chest_pain","headache","brittle_nails"],
    baseProb: 0.66, riskLevel: "moderate", specialty: "Hematology", icon: "🩺", color: "#f43f5e",
    nextSteps: ["Complete blood count","Iron supplementation if deficient","Dietary iron increase","Identify underlying cause"],
    tests: ["CBC with Differential","Serum Iron & Ferritin","B12 & Folate","Peripheral Blood Smear"]
  },
  "Hypothyroidism": {
    symptoms: ["fatigue","weight_gain","cold_intolerance","constipation","dry_skin","hair_loss","slow_heart_rate","depression","muscle_weakness"],
    baseProb: 0.61, riskLevel: "moderate", specialty: "Endocrinology", icon: "⚡", color: "#f97316",
    nextSteps: ["TSH blood test","Levothyroxine therapy if confirmed","Regular monitoring","Avoid goitrogens"],
    tests: ["TSH","Free T4","Free T3","Anti-TPO Antibodies","Thyroid Ultrasound"]
  },
  "Allergic Rhinitis": {
    symptoms: ["runny_nose","sneezing","itchy_eyes","nasal_congestion","cough","fatigue","headache"],
    baseProb: 0.80, riskLevel: "low", specialty: "Allergy & Immunology", icon: "🌸", color: "#ec4899",
    nextSteps: ["Antihistamines","Nasal corticosteroid sprays","Identify allergens","Allergen immunotherapy"],
    tests: ["Skin Prick Test","Serum IgE","Nasal Cytology","Allergen-Specific IgE"]
  }
};

function clientSidePredict(symptoms, severity) {
  const scores = {};
  Object.entries(DISEASE_DB).forEach(([disease, data]) => {
    const overlap = symptoms.filter(s => data.symptoms.includes(s));
    if (overlap.length === 0) return;
    const recall = overlap.length / data.symptoms.length;
    const precision = overlap.length / symptoms.length;
    const f1 = (2 * precision * recall) / (precision + recall + 1e-9);
    const sevBoost = severity >= 7 ? 1.15 : severity >= 4 ? 1.0 : 0.85;
    const noise = (Math.random() - 0.5) * 0.05;
    scores[disease] = Math.min(0.97, Math.max(0.08, f1 * data.baseProb * sevBoost + noise));
  });

  return Object.entries(scores)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([name, prob]) => ({
      name,
      probability: Math.round(prob * 100),
      risk_level: DISEASE_DB[name].riskLevel,
      specialty: DISEASE_DB[name].specialty,
      icon: DISEASE_DB[name].icon,
      color: DISEASE_DB[name].color,
      next_steps: DISEASE_DB[name].nextSteps,
      tests: DISEASE_DB[name].tests,
    }));
}

// ── Fetch helper with timeout ─────────────────────────────────────────────────
async function tryFetch(url, options, timeoutMs = 15000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timeout);
    if (!resp.ok) {
      // Try to get the actual error detail from the backend
      let detail = `HTTP ${resp.status}`;
      try {
        const err = await resp.json();
        detail = err.detail || err.message || detail;
      } catch {}
      throw new Error(detail);
    }
    return await resp.json();
  } catch (e) {
    clearTimeout(timeout);
    if (e.name === "AbortError") throw new Error("Request timed out. Backend may be slow or unavailable.");
    throw e;
  }
}

// ── /predict ──────────────────────────────────────────────────────────────────
export async function callPredict(symptoms, severity) {
  try {
    const data = await tryFetch(`${API_BASE}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symptoms, severity })
    });
    return data;
  } catch {
    // Predict can fall back to client-side
    console.warn("Backend offline — using client-side prediction");
    await new Promise(r => setTimeout(r, 1000));
    const predictions = clientSidePredict(symptoms, severity);
    return {
      session_id: Math.random().toString(36).slice(2, 8),
      predictions,
      symptoms_analyzed: symptoms.length,
      severity,
      timestamp: new Date().toISOString()
    };
  }
}

// ── /explain ──────────────────────────────────────────────────────────────────
export async function callExplain(symptoms, predictions, severity, sessionId) {
  try {
    const data = await tryFetch(`${API_BASE}/explain`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symptoms, predictions, severity, session_id: sessionId })
    }, 30000); // 30s timeout — LLM calls take longer
    return data;
  } catch (e) {
    // Surface the real backend error to the user
    const msg = e.message || "Unknown error";

    // Give a helpful hint based on the error
    let hint = "Make sure the backend server is running on port 8000.";
    if (msg.includes("ANTHROPIC_API_KEY") || msg.includes("authentication") || msg.includes("api_key")) {
      hint = "ANTHROPIC_API_KEY is missing or invalid in your backend .env file.";
    } else if (msg.includes("model")) {
      hint = "Invalid model name in llm_explainer.py. Use: claude-sonnet-4-6";
    } else if (msg.includes("timed out")) {
      hint = "The AI request timed out. Try again — Claude may be slow to respond.";
    } else if (msg.includes("Failed to fetch") || msg.includes("NetworkError")) {
      hint = "Cannot reach the backend. Is it running? Check: uvicorn backend.prediction_api:app --reload";
    }

    throw new Error(`${hint}\n\nDetails: ${msg}`);
  }
}

// ── Section parser (used by ExplanationBox if needed) ─────────────────────────
export function parseSections(text) {
  const sections = {};
  const keys = [
    "DIAGNOSIS OVERVIEW",
    "RISK FACTORS",
    "WARNING SIGNS",
    "RECOMMENDED NEXT STEPS",
    "IMPORTANT NOTE"
  ];
  let currentKey = null;
  let buf = [];

  for (const line of text.split("\n")) {
    let matched = false;
    for (const k of keys) {
      if (line.includes(`**${k}**`) || line.includes(`**${k}:`)) {
        if (currentKey) sections[currentKey] = buf.join("\n").trim();
        currentKey = k;
        buf = [];
        matched = true;
        break;
      }
    }
    if (!matched && currentKey) buf.push(line);
  }
  if (currentKey) sections[currentKey] = buf.join("\n").trim();
  return sections;
}