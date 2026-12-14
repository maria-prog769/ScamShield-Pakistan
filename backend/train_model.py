
import pandas as pd
import joblib
import json

from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.naive_bayes import MultinomialNB
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    classification_report
)

BASE_DIR = Path(__file__).resolve().parent.parent

DATASET_PATH = BASE_DIR / "dataset" / "phishing_dataset_1000 (1).xlsx"
MODEL_DIR = BASE_DIR / "models"
REPORT_DIR = BASE_DIR / "reports"

MODEL_DIR.mkdir(exist_ok=True)
REPORT_DIR.mkdir(exist_ok=True)

print("Loading Pakistan scam dataset...")

df = pd.read_excel(DATASET_PATH)

df = df[["Raw_text", "Labels"]].dropna()

df["Raw_text"] = df["Raw_text"].astype(str).str.strip()
df["Labels"] = pd.to_numeric(df["Labels"], errors="coerce")

df = df.dropna()
df = df[df["Raw_text"] != ""]

X = df["Raw_text"]
y = df["Labels"].astype(int)

if set(y.unique()) != {0, 1}:
    raise ValueError("Dataset must contain both labels: 0 and 1.")

print("\nDataset loaded successfully.")
print("Total messages:", len(df))
print("\nLabel distribution:")
print(y.value_counts())

X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.20,
    random_state=42,
    stratify=y
)

models = {
    "Logistic Regression": Pipeline([
        ("tfidf", TfidfVectorizer(
            analyzer="char_wb",
            ngram_range=(2, 5),
            min_df=2,
            max_features=50000,
            sublinear_tf=True
        )),
        ("classifier", LogisticRegression(
            max_iter=2000,
            class_weight="balanced"
        ))
    ]),

    "Naive Bayes": Pipeline([
        ("tfidf", TfidfVectorizer(
            analyzer="char_wb",
            ngram_range=(2, 5),
            min_df=2,
            max_features=50000,
            sublinear_tf=True
        )),
        ("classifier", MultinomialNB())
    ])
}

results = {}
best_model = None
best_model_name = None
best_f1 = -1

print("\nStarting model training...")

for name, model in models.items():

    print(f"\nTraining {name}...")

    model.fit(X_train, y_train)

    predictions = model.predict(X_test)

    accuracy = accuracy_score(y_test, predictions)
    precision = precision_score(y_test, predictions, zero_division=0)
    recall = recall_score(y_test, predictions, zero_division=0)
    f1 = f1_score(y_test, predictions, zero_division=0)

    results[name] = {
        "accuracy": round(float(accuracy), 4),
        "precision": round(float(precision), 4),
        "recall": round(float(recall), 4),
        "f1_score": round(float(f1), 4),
        "confusion_matrix": confusion_matrix(
            y_test, predictions
        ).tolist(),
        "classification_report": classification_report(
            y_test,
            predictions,
            output_dict=True,
            zero_division=0
        )
    }

    print("Accuracy:", round(accuracy * 100, 2), "%")
    print("Precision:", round(precision * 100, 2), "%")
    print("Recall:", round(recall * 100, 2), "%")
    print("F1 Score:", round(f1 * 100, 2), "%")

    if f1 > best_f1:
        best_f1 = f1
        best_model = model
        best_model_name = name

model_path = MODEL_DIR / "scam_detector_model.joblib"
joblib.dump(best_model, model_path)

report_path = REPORT_DIR / "model_metrics.json"

with open(report_path, "w", encoding="utf-8") as file:
    json.dump({
        "dataset": DATASET_PATH.name,
        "total_messages": len(df),
        "training_messages": len(X_train),
        "testing_messages": len(X_test),
        "best_model": best_model_name,
        "results": results
    }, file, indent=4)

print("\n--------------------------------")
print("MODEL TRAINING COMPLETED")
print("--------------------------------")
print("Best model:", best_model_name)
print("Saved model:", model_path)
print("Saved report:", report_path)
print("--------------------------------")
