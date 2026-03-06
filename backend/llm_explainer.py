"""
llm_explainer.py
================
Generates patient-friendly medical explanations using the Anthropic Claude API,
augmented with RAG-retrieved knowledge (Retrieval-Augmented Generation).
"""

import os
import json
from typing import List, Dict, Optional
import anthropic
from dotenv import load_dotenv

load_dotenv()

# ── Anthropic client ───────────────────────────────────────────────────────────
client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))

SYSTEM_PROMPT = """You are Dr. MedAI, a compassionate and highly knowledgeable medical AI assistant.
Your role is to explain complex medical diagnoses in clear, patient-friendly language.

Guidelines:
- Be warm, empathetic, and reassuring while remaining accurate
- Use plain English — avoid medical jargon unless absolutely necessary (and explain it when used)
- Structure your responses clearly with the requested section headers
- Reference provided medical literature naturally to support your explanations
- Always remind patients that AI analysis supplements but does not replace professional medical care
- If symptoms suggest urgency (severity ≥8), emphasize seeking immediate care
- Never provide specific medication dosages or make definitive diagnoses
"""


def build_explanation_prompt(
    symptoms: List[str],
    predictions: List[Dict],
    references: Dict[str, List[Dict]],
    severity: int,
    patient_age: Optional[int] = None,
    patient_notes: Optional[str] = None
) -> str:
    symptom_list = ", ".join(symptoms)
    top_disease = predictions[0]["name"] if predictions else "Unknown"
    pred_summary = "; ".join(
        [f"{p['name']} ({p['probability']}% probability)" for p in predictions]
    )

    ref_text = ""
    for disease, refs in references.items():
        if refs:
            ref_text += f"\n[{disease}]:\n"
            for r in refs[:2]:
                ref_text += f"  - {r['title']} ({r['source']}, {r['year']}): {r['content'][:200]}...\n"

    urgency_note = ""
    if severity >= 8:
        urgency_note = "\n⚠️ HIGH SEVERITY: Patient reports severity 8+/10. Please emphasize urgency of seeking immediate medical care."
    elif severity >= 6:
        urgency_note = "\nMODERATE SEVERITY: Patient reports severity 6-7/10. Encourage prompt medical consultation."

    age_note = f"\nPatient age: {patient_age}" if patient_age else ""
    notes_note = f"\nAdditional patient notes: {patient_notes}" if patient_notes else ""

    return f"""A patient has reported the following health information:

REPORTED SYMPTOMS: {symptom_list}
SYMPTOM SEVERITY: {severity}/10{urgency_note}
{age_note}{notes_note}

AI MODEL PREDICTIONS:
{pred_summary}

RETRIEVED MEDICAL KNOWLEDGE:
{ref_text if ref_text else "Standard medical guidelines apply."}

Please provide a comprehensive explanation with EXACTLY these section headers (include the ** markers):

**DIAGNOSIS OVERVIEW:**
Explain the most likely diagnosis ({top_disease}) in 3-4 sentences using simple, patient-friendly language.

**RISK FACTORS:**
Describe 3-4 key risk factors or potential underlying causes for these symptoms in 2-3 sentences.

**WARNING SIGNS:**
List 3-4 specific warning signs that require IMMEDIATE medical attention. Use bullet points.

**RECOMMENDED NEXT STEPS:**
Provide 3-4 concrete, actionable next steps the patient should take, in order of priority.

**IMPORTANT NOTE:**
A brief, reassuring closing statement reminding the patient about the limitations of AI diagnosis and the importance of professional medical consultation.
"""


class LLMExplainer:
    def __init__(self, model: str = "claude-sonnet-4-6"):   # ← fixed model name
        self.model = model
        self.max_tokens = 1500

    def explain(
        self,
        symptoms: List[str],
        predictions: List[Dict],
        references: Dict[str, List[Dict]],
        severity: int = 5,
        patient_age: Optional[int] = None,
        patient_notes: Optional[str] = None
    ) -> Dict:
        api_key = os.environ.get("ANTHROPIC_API_KEY")
        if not api_key:
            raise ValueError("ANTHROPIC_API_KEY is not set. Please add it to your .env file.")

        prompt = build_explanation_prompt(
            symptoms, predictions, references, severity, patient_age, patient_notes
        )

        message = client.messages.create(
            model=self.model,
            max_tokens=self.max_tokens,
            system=SYSTEM_PROMPT,
            messages=[{"role": "user", "content": prompt}]
        )

        full_text = message.content[0].text
        sections = self._parse_sections(full_text)

        return {
            "explanation": full_text,
            "sections": sections,
            "model": self.model,
            "usage": {
                "input_tokens": message.usage.input_tokens,
                "output_tokens": message.usage.output_tokens
            }
        }

    def explain_stream(
        self,
        symptoms: List[str],
        predictions: List[Dict],
        references: Dict[str, List[Dict]],
        severity: int = 5
    ):
        prompt = build_explanation_prompt(symptoms, predictions, references, severity)
        with client.messages.stream(
            model=self.model,
            max_tokens=self.max_tokens,
            system=SYSTEM_PROMPT,
            messages=[{"role": "user", "content": prompt}]
        ) as stream:
            for text in stream.text_stream:
                yield text

    def _parse_sections(self, text: str) -> Dict[str, str]:
        sections = {}
        section_keys = [
            "DIAGNOSIS OVERVIEW",
            "RISK FACTORS",
            "WARNING SIGNS",
            "RECOMMENDED NEXT STEPS",
            "IMPORTANT NOTE"
        ]
        lines = text.split("\n")
        current_section = None
        current_content = []

        for line in lines:
            matched = False
            for key in section_keys:
                if f"**{key}**" in line or f"**{key}:**" in line:
                    if current_section and current_content:
                        sections[current_section] = "\n".join(current_content).strip()
                    current_section = key
                    current_content = []
                    matched = True
                    break
            if not matched and current_section:
                current_content.append(line)

        if current_section and current_content:
            sections[current_section] = "\n".join(current_content).strip()

        if not sections:
            sections["EXPLANATION"] = text

        return sections

    def generate_test_suggestions(
        self,
        predictions: List[Dict],
        symptoms: List[str]
    ) -> List[Dict]:
        prompt = f"""Based on these predicted conditions: {[p['name'] for p in predictions]}
And symptoms: {', '.join(symptoms[:10])}

List the top 5 most important diagnostic tests to order, in JSON format:
[
  {{"test": "Test Name", "reason": "Why this test", "urgency": "immediate|soon|routine", "disease": "Disease it helps diagnose"}},
  ...
]
Return ONLY valid JSON, no other text."""

        message = client.messages.create(
            model=self.model,
            max_tokens=500,
            messages=[{"role": "user", "content": prompt}]
        )

        try:
            raw = message.content[0].text.strip()
            if raw.startswith("```"):
                raw = raw.split("```")[1]
                if raw.startswith("json"):
                    raw = raw[4:]
            return json.loads(raw.strip())
        except Exception:
            return [{"test": "Complete Blood Count (CBC)", "reason": "General health screen", "urgency": "routine", "disease": "Multiple"}]


# ── Singleton ──────────────────────────────────────────────────────────────────
_explainer_instance: Optional[LLMExplainer] = None


def get_explainer() -> LLMExplainer:
    global _explainer_instance
    if _explainer_instance is None:
        _explainer_instance = LLMExplainer()
    return _explainer_instance