"""
model_training.py  —  AI Medical Diagnosis
Trains a Random Forest + XGBoost ensemble on symptoms_dataset.csv
Run from project root:  python -m backend.model_training
"""

import os
import json
import pickle
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier, VotingClassifier
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import classification_report, accuracy_score
import warnings
warnings.filterwarnings("ignore")

try:
    from xgboost import XGBClassifier
    XGBOOST_AVAILABLE = True
except ImportError:
    XGBOOST_AVAILABLE = False
    print("⚠️  XGBoost not found — using Random Forest only")

DATASET_PATH = os.path.join(os.path.dirname(__file__), "../dataset/symptoms_dataset.csv")
MODEL_OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "models")


def load_data():
    df = pd.read_csv(DATASET_PATH)
    print(f"✅ Loaded dataset: {len(df)} samples, {len(df.columns)} columns")
    print(f"   Diseases: {df['disease'].nunique()} unique classes")
    print(f"   Class distribution:\n{df['disease'].value_counts().to_string()}\n")
    X = df.drop(columns=["disease"])
    y = df["disease"]
    le = LabelEncoder()
    y_encoded = le.fit_transform(y)
    return X.values, y_encoded, le, list(X.columns)


def build_model():
    rf = RandomForestClassifier(
        n_estimators=200,
        max_depth=10,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1
    )
    if XGBOOST_AVAILABLE:
        xgb = XGBClassifier(
            n_estimators=150,
            max_depth=6,
            learning_rate=0.1,
            eval_metric="mlogloss",
            random_state=42,
            verbosity=0
        )
        model = VotingClassifier(
            estimators=[("rf", rf), ("xgb", xgb)],
            voting="soft",
            weights=[1, 1.2]
        )
        print("🤖 Using Random Forest + XGBoost Ensemble")
    else:
        model = rf
        print("🤖 Using Random Forest Classifier")
    return model


def train_and_save():
    os.makedirs(MODEL_OUTPUT_DIR, exist_ok=True)
    print("=" * 60)
    print("  AI Medical Diagnosis — Model Training Pipeline")
    print("=" * 60)

    X, y, le, feature_names = load_data()
    n_classes = len(np.unique(y))

    # Use exactly 1 sample per class for test set
    test_size = n_classes / len(X)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=test_size, random_state=42, stratify=y
    )
    print(f"🔀 Train/Test split: {len(X_train)} train / {len(X_test)} test samples\n")

    model = build_model()

    print("🏋️  Training model...")
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    test_acc = accuracy_score(y_test, y_pred)
    print(f"\n✅ Test Set Accuracy: {test_acc * 100:.1f}%")
    print("\n📋 Classification Report:")
    print(classification_report(y_test, y_pred, target_names=le.classes_, zero_division=0))

    # Refit on ALL data for production
    print("🏋️  Refitting on full dataset for production model...")
    model.fit(X, y)

    model_path = os.path.join(MODEL_OUTPUT_DIR, "disease_classifier.pkl")
    encoder_path = os.path.join(MODEL_OUTPUT_DIR, "label_encoder.pkl")
    features_path = os.path.join(MODEL_OUTPUT_DIR, "feature_names.json")

    with open(model_path, "wb") as f:
        pickle.dump(model, f)
    with open(encoder_path, "wb") as f:
        pickle.dump(le, f)
    with open(features_path, "w") as f:
        json.dump(feature_names, f, indent=2)

    print(f"\n💾 Saved to {MODEL_OUTPUT_DIR}/")
    print("   → disease_classifier.pkl")
    print("   → label_encoder.pkl")
    print("   → feature_names.json")
    print("\n✅ Training complete!")


if __name__ == "__main__":
    train_and_save()