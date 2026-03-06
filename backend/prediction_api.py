"""
prediction_api.py
=================
FastAPI backend for the AI Medical Diagnosis Assistant.

Endpoints:
  POST /predict       — ML disease prediction
  POST /explain       — LLM + RAG explanation (streaming)
  POST /explain/sync  — LLM + RAG explanation (synchronous)
  GET  /history/{id}  — Patient history
  POST /history       — Save prediction session
  GET  /symptoms      — List all available symptoms
  GET  /health        — Health check

Run:
    uvicorn backend.prediction_api:app --reload --port 8000
"""

import os
import json
import pickle
import sqlite3
import uuid
import numpy as np
from datetime import datetime
from typing import List, Optional, Dict, Any
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

# ── Local imports ─────────────────────────────────────────────────────────────
from backend.rag_retriever import get_retriever
from backend.llm_explainer import get_explainer

# ── Paths ──────────────────────────────────────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "models")
DB_PATH = os.path.join(BASE_DIR, "medical_history.db")

SYMPTOMS_LIST = [
    "fever","cough","fatigue","headache","shortness_of_breath","chest_pain",
    "nausea","vomiting","diarrhea","body_aches","sore_throat","runny_nose",
    "chills","sweating","dizziness","blurred_vision","frequent_urination",
    "excessive_thirst","weight_loss","weight_gain","loss_of_appetite",
    "increased_hunger","palpitations","nosebleeds","loss_of_smell","loss_of_taste",
    "stomach_pain","back_pain","joint_pain","muscle_weakness","numbness_tingling",
    "depression","sleep_disturbance","trembling","light_sensitivity","sound_sensitivity",
    "dry_skin","hair_loss","pale_skin","cold_intolerance","burning_urination",
    "visual_disturbances","sneezing","itchy_eyes","nasal_congestion","brittle_nails",
    "constipation","slow_healing","slow_heart_rate","severity"
]

DISEASE_META = {
    "Influenza": {"icon": "🦠", "color": "#3b82f6", "specialty": "General Medicine", "risk": "moderate"},
    "COVID-19": {"icon": "🔬", "color": "#ef4444", "specialty": "Infectious Disease", "risk": "high"},
    "Type 2 Diabetes": {"icon": "🩸", "color": "#f59e0b", "specialty": "Endocrinology", "risk": "high"},
    "Hypertension": {"icon": "❤️", "color": "#dc2626", "specialty": "Cardiology", "risk": "high"},
    "Migraine": {"icon": "🧠", "color": "#8b5cf6", "specialty": "Neurology", "risk": "low"},
    "Pneumonia": {"icon": "🫁", "color": "#0ea5e9", "specialty": "Pulmonology", "risk": "high"},
    "Gastroenteritis": {"icon": "🫙", "color": "#10b981", "specialty": "Gastroenterology", "risk": "low"},
    "Anxiety Disorder": {"icon": "🧩", "color": "#6366f1", "specialty": "Psychiatry", "risk": "moderate"},
    "Urinary Tract Infection": {"icon": "💧", "color": "#06b6d4", "specialty": "Urology", "risk": "moderate"},
    "Anemia": {"icon": "🩺", "color": "#f43f5e", "specialty": "Hematology", "risk": "moderate"},
    "Hypothyroidism": {"icon": "⚡", "color": "#f97316", "specialty": "Endocrinology", "risk": "moderate"},
    "Allergic Rhinitis": {"icon": "🌸", "color": "#ec4899", "specialty": "Allergy & Immunology", "risk": "low"},
}

NEXT_STEPS = {
    "Influenza": ["Rest and increased hydration","Antiviral medications (oseltamivir)","Monitor temperature every 4 hours","Seek care if breathing difficulty develops"],
    "COVID-19": ["Isolate immediately from others","PCR/Rapid Antigen test","Monitor oxygen saturation","Contact healthcare provider if O2 <94%"],
    "Type 2 Diabetes": ["Fasting blood glucose test immediately","HbA1c assessment","Dietary and lifestyle consultation","Monitor blood sugar daily if confirmed"],
    "Hypertension": ["BP monitoring twice daily","Reduce sodium intake <1500mg/day","Aerobic exercise 150 min/week","Medication evaluation if persistent"],
    "Migraine": ["Rest in dark quiet room","Triptans or NSAIDs as directed","Identify and avoid triggers","Preventive therapy if 4+ attacks/month"],
    "Pneumonia": ["Chest X-ray immediately","Antibiotic therapy after culture","Adequate hydration","Hospitalization if CURB-65 ≥2"],
    "Gastroenteritis": ["Oral rehydration therapy (ORS)","BRAT diet for 24-48 hours","Avoid dairy and spicy foods","IV fluids if severe dehydration"],
    "Anxiety Disorder": ["CBT therapy referral","Mindfulness and relaxation techniques","Limit caffeine and alcohol","SSRIs if symptoms persist"],
    "Urinary Tract Infection": ["Urinalysis urgently","Increase fluid intake to 2-3L/day","Antibiotics as prescribed","Complete full antibiotic course"],
    "Anemia": ["CBC with differential test","Iron supplementation if iron-deficient","Dietary iron-rich foods","Identify and treat underlying cause"],
    "Hypothyroidism": ["TSH blood test","Levothyroxine therapy if confirmed","Dietary iodine assessment","Regular TSH monitoring every 6 weeks"],
    "Allergic Rhinitis": ["Antihistamines (cetirizine/loratadine)","Nasal corticosteroid sprays","Allergen skin prick testing","Allergen immunotherapy for long-term relief"],
}

TESTS = {
    "Influenza": ["Rapid Influenza Diagnostic Test","CBC with Differential","Chest X-ray if severe"],
    "COVID-19": ["RT-PCR Test","Rapid Antigen Test","Pulse Oximetry","Chest CT Scan"],
    "Type 2 Diabetes": ["Fasting Plasma Glucose","HbA1c","Oral Glucose Tolerance Test","Lipid Panel"],
    "Hypertension": ["24-hr Ambulatory BP Monitor","ECG","Echocardiogram","Kidney Function Tests"],
    "Migraine": ["Neurological Examination","MRI Brain","CT Scan (rule out secondary)"],
    "Pneumonia": ["Chest X-ray","CBC with Differential","Sputum Culture","Blood Culture"],
    "Gastroenteritis": ["Stool Culture","CBC","Electrolytes Panel","Rotavirus Antigen Test"],
    "Anxiety Disorder": ["GAD-7 Assessment","PHQ-9 Screening","Thyroid Function Tests","ECG"],
    "Urinary Tract Infection": ["Urinalysis","Urine Culture & Sensitivity","CBC","Kidney Function Tests"],
    "Anemia": ["CBC with Differential","Serum Iron & Ferritin","B12 & Folate","Peripheral Blood Smear"],
    "Hypothyroidism": ["TSH","Free T4","Free T3","Anti-TPO Antibodies","Thyroid Ultrasound"],
    "Allergic Rhinitis": ["Skin Prick Test","Serum Total IgE","Nasal Cytology","Allergen-Specific IgE"],
}


# ── Startup/shutdown ───────────────────────────────────────────────────────────
ml_model = None
label_encoder = None
feature_names = None


def load_ml_model():
    global ml_model, label_encoder, feature_names
    model_path = os.path.join(MODELS_DIR, "disease_classifier.pkl")
    encoder_path = os.path.join(MODELS_DIR, "label_encoder.pkl")
    features_path = os.path.join(MODELS_DIR, "feature_names.json")

    if not os.path.exists(model_path):
        print("⚠️  No trained model found. Run backend/model_training.py first.")
        return False

    with open(model_path, "rb") as f:
        ml_model = pickle.load(f)
    with open(encoder_path, "rb") as f:
        label_encoder = pickle.load(f)
    with open(features_path, "r") as f:
        feature_names = json.load(f)
    print("✅ ML model loaded")
    return True


def init_db():
    """Initialize SQLite database for patient history."""
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        CREATE TABLE IF NOT EXISTS sessions (
            id TEXT PRIMARY KEY,
            created_at TEXT,
            symptoms TEXT,
            severity INTEGER,
            predictions TEXT,
            explanation TEXT,
            patient_age INTEGER,
            patient_notes TEXT
        )
    """)
    conn.commit()
    conn.close()
    print("✅ Database initialized")


@asynccontextmanager
async def lifespan(app: FastAPI):
    load_ml_model()
    init_db()
    get_retriever()   # Pre-load RAG index
    print("🚀 MedAI API ready")
    yield


# ── App ────────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="MedAI Diagnostic API",
    description="AI-powered medical diagnosis: ML prediction + RAG knowledge + LLM explanation",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Pydantic schemas ───────────────────────────────────────────────────────────
class PredictRequest(BaseModel):
    symptoms: List[str] = Field(..., min_items=1, description="List of symptom IDs")
    severity: int = Field(5, ge=1, le=10, description="Severity 1-10")
    patient_age: Optional[int] = Field(None, ge=0, le=120)
    patient_notes: Optional[str] = None


class PredictionResult(BaseModel):
    name: str
    probability: int
    risk_level: str
    specialty: str
    icon: str
    color: str
    next_steps: List[str]
    tests: List[str]


class PredictResponse(BaseModel):
    session_id: str
    predictions: List[PredictionResult]
    symptoms_analyzed: int
    severity: int
    timestamp: str


class ExplainRequest(BaseModel):
    session_id: Optional[str] = None
    symptoms: List[str]
    predictions: List[Dict[str, Any]]
    severity: int = Field(5, ge=1, le=10)
    patient_age: Optional[int] = None
    patient_notes: Optional[str] = None
    include_tests: bool = False


# ── Helpers ────────────────────────────────────────────────────────────────────
def build_feature_vector(symptoms: List[str], severity: int) -> np.ndarray:
    """Convert selected symptoms to model feature vector."""
    vec = np.zeros(len(SYMPTOMS_LIST), dtype=np.float32)
    for i, feat in enumerate(SYMPTOMS_LIST):
        if feat == "severity":
            vec[i] = severity
        elif feat in symptoms:
            vec[i] = 1.0
    return vec.reshape(1, -1)


def predict_ml(symptoms: List[str], severity: int) -> List[Dict]:
    """Run ML prediction and return top 3 results."""
    if ml_model is None or label_encoder is None:
        # Fallback heuristic if model not trained
        return _heuristic_predict(symptoms, severity)

    vec = build_feature_vector(symptoms, severity)
    proba = ml_model.predict_proba(vec)[0]
    classes = label_encoder.classes_

    top_indices = np.argsort(proba)[::-1][:3]
    results = []
    for idx in top_indices:
        name = classes[idx]
        prob = int(round(proba[idx] * 100))
        if prob < 5:
            continue
        meta = DISEASE_META.get(name, {"icon": "🔬", "color": "#3b82f6", "specialty": "General Medicine", "risk": "moderate"})
        results.append({
            "name": name,
            "probability": prob,
            "risk_level": meta["risk"],
            "specialty": meta["specialty"],
            "icon": meta["icon"],
            "color": meta["color"],
            "next_steps": NEXT_STEPS.get(name, []),
            "tests": TESTS.get(name, []),
        })
    return results


def _heuristic_predict(symptoms: List[str], severity: int) -> List[Dict]:
    """Fallback scoring when ML model not available."""
    disease_symptoms = {
        "Influenza": ["fever","cough","fatigue","headache","body_aches","sore_throat","runny_nose","chills"],
        "COVID-19": ["fever","cough","fatigue","loss_of_smell","loss_of_taste","shortness_of_breath","headache"],
        "Type 2 Diabetes": ["frequent_urination","excessive_thirst","blurred_vision","fatigue","weight_loss","increased_hunger"],
    }
    scores = []
    for disease, dsyms in disease_symptoms.items():
        overlap = len([s for s in symptoms if s in dsyms])
        if overlap == 0:
            continue
        f1 = (2 * overlap / len(dsyms) * overlap / len(symptoms)) / (overlap / len(dsyms) + overlap / len(symptoms) + 1e-9)
        meta = DISEASE_META.get(disease, {"icon":"🔬","color":"#3b82f6","specialty":"General Medicine","risk":"moderate"})
        scores.append({
            "name": disease,
            "probability": min(95, int(f1 * 100)),
            "risk_level": meta["risk"],
            "specialty": meta["specialty"],
            "icon": meta["icon"],
            "color": meta["color"],
            "next_steps": NEXT_STEPS.get(disease, []),
            "tests": TESTS.get(disease, []),
        })
    return sorted(scores, key=lambda x: x["probability"], reverse=True)[:3]


# ── Endpoints ──────────────────────────────────────────────────────────────────
@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "model_loaded": ml_model is not None,
        "rag_ready": True,
        "timestamp": datetime.utcnow().isoformat()
    }


@app.get("/symptoms")
def list_symptoms():
    """Return all available symptoms with metadata."""
    return {
        "symptoms": [
            {"id": s, "label": s.replace("_", " ").title(), "category": "General"}
            for s in SYMPTOMS_LIST if s != "severity"
        ],
        "total": len(SYMPTOMS_LIST) - 1
    }


@app.post("/predict", response_model=PredictResponse)
def predict(request: PredictRequest):
    """Run ML disease prediction from symptoms."""
    results = predict_ml(request.symptoms, request.severity)
    if not results:
        raise HTTPException(400, "No predictions could be generated. Try adding more symptoms.")

    session_id = str(uuid.uuid4())[:8]

    # Save to DB
    try:
        conn = sqlite3.connect(DB_PATH)
        conn.execute(
            "INSERT INTO sessions (id, created_at, symptoms, severity, predictions) VALUES (?,?,?,?,?)",
            (session_id, datetime.utcnow().isoformat(),
             json.dumps(request.symptoms), request.severity,
             json.dumps(results))
        )
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"DB save error: {e}")

    return PredictResponse(
        session_id=session_id,
        predictions=[PredictionResult(**r) for r in results],
        symptoms_analyzed=len(request.symptoms),
        severity=request.severity,
        timestamp=datetime.utcnow().isoformat()
    )


@app.post("/explain")
def explain_sync(request: ExplainRequest):
    """Generate LLM + RAG explanation (synchronous)."""
    # Retrieve RAG knowledge
    retriever = get_retriever()
    disease_names = [p["name"] for p in request.predictions]
    symptom_text = " ".join(request.symptoms[:10])
    references = retriever.retrieve_for_diseases(disease_names, symptom_text)

    # Generate explanation
    explainer = get_explainer()
    result = explainer.explain(
        symptoms=request.symptoms,
        predictions=request.predictions,
        references=references,
        severity=request.severity,
        patient_age=request.patient_age,
        patient_notes=request.patient_notes
    )

    # Optional: generate test suggestions
    tests = []
    if request.include_tests:
        tests = explainer.generate_test_suggestions(request.predictions, request.symptoms)

    # Save explanation to session
    if request.session_id:
        try:
            conn = sqlite3.connect(DB_PATH)
            conn.execute(
                "UPDATE sessions SET explanation=? WHERE id=?",
                (result["explanation"], request.session_id)
            )
            conn.commit()
            conn.close()
        except Exception:
            pass

    return {
        "explanation": result["explanation"],
        "sections": result["sections"],
        "references": references,
        "suggested_tests": tests,
        "model_used": result["model"],
        "tokens_used": result["usage"]
    }


@app.post("/explain/stream")
async def explain_stream(request: ExplainRequest):
    """Stream LLM explanation token by token (SSE)."""
    retriever = get_retriever()
    disease_names = [p["name"] for p in request.predictions]
    references = retriever.retrieve_for_diseases(disease_names, " ".join(request.symptoms))

    explainer = get_explainer()

    def generate():
        for chunk in explainer.explain_stream(
            symptoms=request.symptoms,
            predictions=request.predictions,
            references=references,
            severity=request.severity
        ):
            yield f"data: {json.dumps({'text': chunk})}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")


@app.get("/history/{session_id}")
def get_history(session_id: str):
    """Retrieve a specific session by ID."""
    conn = sqlite3.connect(DB_PATH)
    row = conn.execute(
        "SELECT * FROM sessions WHERE id=?", (session_id,)
    ).fetchone()
    conn.close()

    if not row:
        raise HTTPException(404, f"Session {session_id} not found")

    return {
        "id": row[0],
        "created_at": row[1],
        "symptoms": json.loads(row[2]),
        "severity": row[3],
        "predictions": json.loads(row[4]),
        "explanation": row[5],
    }


@app.get("/history")
def get_all_history(limit: int = 20):
    """Get recent prediction sessions."""
    conn = sqlite3.connect(DB_PATH)
    rows = conn.execute(
        "SELECT id, created_at, symptoms, severity, predictions FROM sessions ORDER BY created_at DESC LIMIT ?",
        (limit,)
    ).fetchall()
    conn.close()

    return {
        "sessions": [
            {
                "id": r[0],
                "created_at": r[1],
                "symptoms": json.loads(r[2]),
                "severity": r[3],
                "top_prediction": json.loads(r[4])[0]["name"] if r[4] else None
            }
            for r in rows
        ],
        "total": len(rows)
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.prediction_api:app", host="0.0.0.0", port=8000, reload=True)
