# 🏥 MedAI Diagnostic — AI Medical Diagnosis Assistant

A research-grade AI medical diagnosis system combining **ML disease prediction**, **RAG knowledge retrieval**, and **LLM explanations** in a modern medical-grade interface.

---

## 🧱 Architecture

```
User Symptoms
      ↓
┌─────────────────────────────────────────────┐
│          FastAPI Backend                    │
│                                             │
│  1. ML Model (Random Forest + XGBoost)      │
│     → Predicts top 3 diseases + probability │
│                                             │
│  2. RAG Retriever (FAISS + SentenceTransf.) │
│     → Retrieves relevant medical articles   │
│                                             │
│  3. LLM Explainer (Anthropic Claude)        │
│     → Generates patient-friendly explanation│
└─────────────────────────────────────────────┘
      ↓
┌─────────────────────────────────────────────┐
│      React Frontend                         │
│  • Symptom selector (48 symptoms, 9 cats)   │
│  • Prediction dashboard with prob. bars     │
│  • AI explanation with section rendering    │
│  • RAG knowledge reference panel            │
│  • Patient history (localStorage + SQLite)  │
└─────────────────────────────────────────────┘
```

---

## 📁 Project Structure

```
ai-medical-rag-assistant/
│
├── backend/
│   ├── model_training.py    ← Train ML model (RF + XGBoost)
│   ├── prediction_api.py    ← FastAPI server (all endpoints)
│   ├── rag_retriever.py     ← FAISS vector search engine
│   ├── llm_explainer.py     ← Anthropic Claude integration
│   ├── requirements.txt     ← Python dependencies
│   └── models/              ← Saved model artifacts (auto-generated)
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx                        ← Root app + routing
│   │   ├── components/
│   │   │   ├── SymptomInput.jsx           ← 48-symptom selector UI
│   │   │   ├── PredictionDashboard.jsx    ← Results + prob bars
│   │   │   ├── ExplanationBox.jsx         ← LLM explanation renderer
│   │   │   └── HistoryPanel.jsx           ← Session history
│   │   ├── hooks/
│   │   │   └── useTheme.js
│   │   └── utils/
│   │       └── api.js                     ← API client + fallback
│   ├── package.json
│   └── vite.config.js
│
├── dataset/
│   └── symptoms_dataset.csv   ← 36 labeled training samples
│
├── knowledge_base/
│   └── medical_articles.json  ← 15 medical reference articles
│
└── README.md
```

---

## ⚡ Quick Start

### Prerequisites
- Python 3.10+
- Node.js 18+
- Anthropic API key

### 1. Clone and setup

```bash
git clone <repo-url>
cd ai-medical-rag-assistant
```

### 2. Backend setup

```bash
# Create virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install -r backend/requirements.txt

# Configure environment
cp .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY
```

### 3. Train the ML model

```bash
python -m backend.model_training
```

This will:
- Load `dataset/symptoms_dataset.csv`
- Train Random Forest + XGBoost ensemble
- Save models to `backend/models/`
- Print accuracy metrics

### 4. Build the RAG index

The RAG index builds automatically on first API startup. To pre-build:

```bash
python -c "from backend.rag_retriever import RAGRetriever; r = RAGRetriever(); r.build_index()"
```

### 5. Start the backend

```bash
uvicorn backend.prediction_api:app --reload --port 8000
```

API docs: http://localhost:8000/docs

### 6. Start the frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open: http://localhost:5173

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/predict` | ML disease prediction |
| `POST` | `/explain` | LLM + RAG explanation |
| `POST` | `/explain/stream` | Streaming explanation (SSE) |
| `GET` | `/history` | List all sessions |
| `GET` | `/history/{id}` | Get session by ID |
| `GET` | `/symptoms` | List all symptoms |
| `GET` | `/health` | Health check |

### Example: /predict

```bash
curl -X POST http://localhost:8000/predict \
  -H "Content-Type: application/json" \
  -d '{
    "symptoms": ["fever", "cough", "fatigue", "body_aches"],
    "severity": 7
  }'
```

```json
{
  "session_id": "a3f9c1",
  "predictions": [
    {
      "name": "Influenza",
      "probability": 82,
      "risk_level": "moderate",
      "specialty": "General Medicine",
      "icon": "🦠",
      "color": "#3b82f6",
      "next_steps": ["Rest and hydration", "Antiviral medications"],
      "tests": ["Rapid Influenza Test", "CBC"]
    }
  ],
  "symptoms_analyzed": 4,
  "severity": 7
}
```

---

## 🤖 AI Components

### A. ML Model (Random Forest + XGBoost)

- **Input**: Binary feature vector (49 symptoms + severity)
- **Output**: Probability distribution over 12 diseases
- **Algorithm**: Soft VotingClassifier (RF weight=1.0, XGB weight=1.2)
- **Training data**: 36 samples across 12 disease classes (expandable)

### B. RAG Knowledge Retrieval

- **Knowledge base**: 15 curated medical articles (WHO, NIH, ADA, etc.)
- **Embedding model**: `all-MiniLM-L6-v2` (SentenceTransformers)
- **Vector index**: FAISS IndexFlatIP (cosine similarity)
- **Query**: Disease name + symptom keywords → top-k articles

### C. LLM Explanation (Claude)

- **Model**: Claude (configurable in `llm_explainer.py`)
- **Augmentation**: RAG-retrieved references injected into prompt
- **Output structure**: 5 sections (Diagnosis, Risk Factors, Warning Signs, Next Steps, Note)
- **Streaming**: Supported via `/explain/stream` SSE endpoint

---

## 🎨 UI Features

- **Dark/Light mode** with smooth transitions
- **48 symptoms** across 9 medical categories
- **Search + category filter** for symptoms
- **Animated probability bars** with eased transitions
- **Severity slider** with health advisory
- **3-tab results**: Predictions / AI Explanation / References
- **Patient history** with session persistence
- **Responsive design** for mobile and desktop
- **Loading skeleton** with step-by-step progress

---

## 🚀 Deployment

### Docker (recommended)

```bash
# Build backend
docker build -f Dockerfile.backend -t medai-backend .

# Build frontend
docker build -f Dockerfile.frontend -t medai-frontend .

# Or with docker-compose
docker-compose up --build
```

### Render / Railway (cloud)

1. Push to GitHub
2. Connect to Render/Railway
3. Set `ANTHROPIC_API_KEY` as environment variable
4. Deploy backend as Web Service (start: `uvicorn backend.prediction_api:app`)
5. Deploy frontend as Static Site (build: `npm run build`)

---

## ⚠️ Disclaimer

This application is for **educational and research purposes only**. The AI-generated predictions and explanations are not medical diagnoses. Always consult a licensed healthcare professional for medical advice, diagnosis, and treatment.

---

## 📄 License

MIT — free to use for education and research.
