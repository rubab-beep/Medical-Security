"""
rag_retriever.py
================
RAG (Retrieval-Augmented Generation) module for medical knowledge retrieval.
Uses FAISS vector index + SentenceTransformers for semantic similarity search,
with TF-IDF fallback if those packages are not installed.
"""

import os
import json
import numpy as np
from typing import List, Dict, Optional

# ── Paths ──────────────────────────────────────────────────────────────────────
KNOWLEDGE_BASE_PATH = os.path.join(
    os.path.dirname(__file__), "../knowledge_base/medical_articles.json"
)
EMBEDDINGS_PATH = os.path.join(os.path.dirname(__file__), "models/kb_embeddings.npy")

# ── Optional imports (graceful degradation) ────────────────────────────────────
try:
    from sentence_transformers import SentenceTransformer
    SENTENCE_TRANSFORMERS_AVAILABLE = True
except ImportError:
    SENTENCE_TRANSFORMERS_AVAILABLE = False
    print("⚠️  sentence-transformers not installed. Using TF-IDF fallback.")

try:
    import faiss
    FAISS_AVAILABLE = True
except ImportError:
    FAISS_AVAILABLE = False
    print("⚠️  faiss-cpu not installed. Using cosine similarity fallback.")


def cosine_similarity(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    """Pure numpy cosine similarity between vector a and matrix b."""
    a_norm = a / (np.linalg.norm(a) + 1e-9)
    b_norm = b / (np.linalg.norm(b, axis=1, keepdims=True) + 1e-9)
    return (b_norm @ a_norm).flatten()


class TFIDFEmbedder:
    """Lightweight TF-IDF embedder used when sentence-transformers is unavailable."""

    def __init__(self):
        from sklearn.feature_extraction.text import TfidfVectorizer
        self.vectorizer = TfidfVectorizer(
            max_features=512,
            stop_words="english",
            ngram_range=(1, 2)
        )
        self._fitted = False
        self._corpus: List[str] = []

    def fit(self, texts: List[str]):
        self._corpus = texts
        self.vectorizer.fit(texts)
        self._fitted = True

    def encode(self, texts: List[str], **kwargs) -> np.ndarray:
        # If not yet fitted, fit on provided texts (corpus must already be set)
        if not self._fitted:
            self.fit(self._corpus if self._corpus else texts)
        return self.vectorizer.transform(texts).toarray().astype(np.float32)


class RAGRetriever:
    """
    Medical RAG retrieval engine.

    Flow:
      1. Load knowledge base from medical_articles.json
      2. Encode articles with SentenceTransformers (or TF-IDF fallback)
      3. Build FAISS index (or numpy cosine-sim fallback)
      4. Query: encode → search → return top-k with relevance scores
    """

    def __init__(self, model_name: str = "all-MiniLM-L6-v2"):
        self.knowledge_base: List[Dict] = []
        self.embeddings: Optional[np.ndarray] = None
        self.index = None
        self.model_name = model_name
        self._embedder = None
        self._ready = False
        self._load_knowledge_base()

    # ── Knowledge base ─────────────────────────────────────────────────────────
    def _load_knowledge_base(self):
        """Load medical articles from JSON. Fails gracefully if file missing."""
        if not os.path.exists(KNOWLEDGE_BASE_PATH):
            print(f"⚠️  Knowledge base not found at:\n    {KNOWLEDGE_BASE_PATH}")
            print("    Create knowledge_base/medical_articles.json to enable RAG.")
            self.knowledge_base = []
            return

        with open(KNOWLEDGE_BASE_PATH, "r", encoding="utf-8") as f:
            self.knowledge_base = json.load(f)
        print(f"📚 Loaded {len(self.knowledge_base)} articles from knowledge base")

    def _make_document_text(self, article: Dict) -> str:
        """Combine article fields into a single searchable string."""
        return " ".join([
            article.get("title", ""),
            article.get("disease", ""),
            article.get("content", ""),
            " ".join(article.get("keywords", []))
        ])

    # ── Embedder ───────────────────────────────────────────────────────────────
    def _get_embedder(self):
        if self._embedder is None:
            if SENTENCE_TRANSFORMERS_AVAILABLE:
                print(f"🔧 Loading SentenceTransformer: {self.model_name}")
                self._embedder = SentenceTransformer(self.model_name)
            else:
                print("🔧 Using TF-IDF embedder")
                embedder = TFIDFEmbedder()
                # Pre-fit on the full corpus so query encoding works correctly
                texts = [self._make_document_text(a) for a in self.knowledge_base]
                embedder.fit(texts)
                self._embedder = embedder
        return self._embedder

    # ── Index ──────────────────────────────────────────────────────────────────
    def build_index(self, force_rebuild: bool = False):
        """Build or load the vector index."""
        if not self.knowledge_base:
            print("⚠️  Knowledge base is empty — skipping index build.")
            return

        os.makedirs(os.path.dirname(EMBEDDINGS_PATH), exist_ok=True)

        # Load cached embeddings or recompute
        if not force_rebuild and os.path.exists(EMBEDDINGS_PATH):
            try:
                print("📦 Loading cached embeddings...")
                self.embeddings = np.load(EMBEDDINGS_PATH)
                # Validate shape matches current knowledge base
                if self.embeddings.shape[0] != len(self.knowledge_base):
                    print("⚠️  Cache mismatch — rebuilding embeddings...")
                    self.embeddings = None
            except Exception:
                self.embeddings = None

        if self.embeddings is None:
            print("🧮 Encoding knowledge base articles...")
            embedder = self._get_embedder()
            texts = [self._make_document_text(a) for a in self.knowledge_base]

            if SENTENCE_TRANSFORMERS_AVAILABLE:
                self.embeddings = embedder.encode(
                    texts,
                    convert_to_numpy=True,
                    show_progress_bar=True,
                    batch_size=32
                )
            else:
                self.embeddings = embedder.encode(texts)

            np.save(EMBEDDINGS_PATH, self.embeddings)
            print(f"✅ Encoded {len(texts)} articles → shape {self.embeddings.shape}")

        # Build search index
        if FAISS_AVAILABLE:
            dim = self.embeddings.shape[1]
            self.index = faiss.IndexFlatIP(dim)
            normalized = self.embeddings / (
                np.linalg.norm(self.embeddings, axis=1, keepdims=True) + 1e-9
            )
            self.index.add(normalized.astype(np.float32))
            print(f"🗄️  FAISS index ready: {self.index.ntotal} vectors")
        else:
            print("🗄️  Using numpy cosine similarity (no FAISS)")

        self._ready = True

    # ── Retrieval ──────────────────────────────────────────────────────────────
    def retrieve(
        self,
        query: str,
        top_k: int = 3,
        disease_filter: Optional[str] = None,
        min_score: float = 0.0
    ) -> List[Dict]:
        """Retrieve top-k relevant articles for a query."""
        if not self.knowledge_base:
            return []

        if self.embeddings is None:
            self.build_index()

        if self.embeddings is None:
            return []

        # Encode query
        embedder = self._get_embedder()
        if SENTENCE_TRANSFORMERS_AVAILABLE:
            q_emb = embedder.encode([query], convert_to_numpy=True)
        else:
            q_emb = embedder.encode([query])

        q_emb = q_emb.astype(np.float32)
        q_norm = q_emb / (np.linalg.norm(q_emb) + 1e-9)

        # Search
        search_k = min(top_k * 4, len(self.knowledge_base))
        if FAISS_AVAILABLE and self.index is not None:
            scores, indices = self.index.search(q_norm, search_k)
            scores = scores[0].tolist()
            indices = indices[0].tolist()
        else:
            raw_scores = cosine_similarity(q_norm[0], self.embeddings)
            top_indices = np.argsort(raw_scores)[::-1][:search_k]
            scores = raw_scores[top_indices].tolist()
            indices = top_indices.tolist()

        # Assemble results
        results = []
        for score, idx in zip(scores, indices):
            idx = int(idx)
            if idx < 0 or idx >= len(self.knowledge_base):
                continue
            if float(score) < min_score:
                continue
            article = dict(self.knowledge_base[idx])
            article["relevance_score"] = round(float(score), 4)

            if disease_filter:
                if article.get("disease", "").lower() != disease_filter.lower():
                    continue

            results.append(article)
            if len(results) >= top_k:
                break

        return results

    def retrieve_for_diseases(
        self,
        diseases: List[str],
        symptoms_text: str,
        top_k_per_disease: int = 2
    ) -> Dict:
        """Retrieve knowledge for multiple diseases. Returns dict keyed by disease name."""
        if not self.knowledge_base:
            return {disease: [] for disease in diseases}

        results = {}
        for disease in diseases:
            query = f"{disease} symptoms diagnosis treatment {symptoms_text}"
            refs = self.retrieve(query, top_k=top_k_per_disease, disease_filter=disease)
            if not refs:
                # Retry without disease filter
                refs = self.retrieve(query, top_k=top_k_per_disease)
            results[disease] = refs

        return results


# ── Singleton ──────────────────────────────────────────────────────────────────
_retriever_instance: Optional[RAGRetriever] = None


def get_retriever() -> RAGRetriever:
    global _retriever_instance
    if _retriever_instance is None:
        _retriever_instance = RAGRetriever()
        _retriever_instance.build_index()
    return _retriever_instance


if __name__ == "__main__":
    retriever = RAGRetriever()
    retriever.build_index()

    print("\n🔍 Test query: 'fever cough fatigue flu treatment'")
    results = retriever.retrieve("fever cough fatigue flu treatment", top_k=3)
    for r in results:
        print(f"\n  📄 {r['title']}")
        print(f"     Disease : {r['disease']}")
        print(f"     Source  : {r['source']} ({r['year']})")
        print(f"     Score   : {r['relevance_score']:.3f}")
        print(f"     Preview : {r['content'][:100]}...")