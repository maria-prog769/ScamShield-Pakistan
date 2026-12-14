
import json
import re
from pathlib import Path

import joblib
import pandas as pd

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
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline


BASE_DIR = Path(__file__).resolve().parent.parent

DATASET_PATH = BASE_DIR / "dataset" / "email_phishing_dataset.csv"
MODEL_DIR = BASE_DIR / "models"
REPORT_DIR = BASE_DIR / "reports"

MODEL_DIR.mkdir(exist_ok=True)
REPORT_DIR.mkdir(exist_ok=True)

MODEL_PATH = MODEL_DIR / "email_detector_model.joblib"
REPORT_PATH = REPORT_DIR / "email_model_metrics.json"


print("=" * 55)
print("SCAMSHIELD PAKISTAN - EMAIL MODEL TRAINING")
print("=" * 55)

print("\nLoading email dataset...")

df = pd.read_csv(DATASET_PATH)

required_columns = ["Email Text", "Email Type"]

for column in required_columns:
    if column not in df.columns:
        raise ValueError(f"Missing required column: {column}")

df = df[required_columns].copy()

df["Email Text"] = df["Email Text"].fillna("").astype(str).str.strip()

df = df[df["Email Text"] != ""]

df["Email Type"] = df["Email Type"].str.strip()

df = df[df["Email Type"].isin(["Safe Email", "Phishing Email"])]

df["label"] = df["Email Type"].map({
    "Safe Email": 0,
    "Phishing Email": 1
})

def normalize_text(text):
    text = text.lower()
    text = re.sub(r"\s+", " ", text)
    return text.strip()

df["normalized_text"] = df["Email Text"].apply(normalize_text)

conflicting = (
    df.groupby("normalized_text")["label"].nunique()
)

conflicting_texts = conflicting[conflicting > 1].index

df = df[~df["normalized_text"].isin(conflicting_texts)]

df = df.drop_duplicates(subset="normalized_text")

X = df["Email Text"]
y = df["label"]

print("\nDATASET INFORMATION")
print("-" * 55)

print("Total usable emails:", len(df))
print("\nLabel distribution:")
print(y.map({
    0: "Safe Email",
    1: "Phishing Email"
}).value_counts())

if y.nunique() != 2:
    raise ValueError("Dataset must contain both email classes.")

X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.20,
    random_state=42,
    stratify=y
)

print("\nTraining emails:", len(X_train))
print("Testing emails:", len(X_test))


models = {
    "Logistic Regression": Pipeline([
        (
            "tfidf",
            TfidfVectorizer(
                lowercase=True,
                strip_accents="unicode",
                ngram_range=(1, 2),
                min_df=2,
                max_features=100000,
                sublinear_tf=True
            )
        ),
        (
            "classifier",
            LogisticRegression(
                max_iter=2000,
                class_weight="balanced",
                random_state=42
            )
        )
    ]),

    "Naive Bayes": Pipeline([
        (
            "tfidf",
            TfidfVectorizer(
                lowercase=True,
                strip_accents="unicode",
                ngram_range=(1, 2),
                min_df=2,
                max_features=100000,
                sublinear_tf=True
            )
        ),
        (
            "classifier",
            MultinomialNB(alpha=0.5)
        )
    ])
}


results = {}
best_model = None
best_name = None
best_f1 = -1


for name, model in models.items():

    print("\nTraining:", name)

    model.fit(X_train, y_train)

    predictions = model.predict(X_test)

    accuracy = accuracy_score(y_test, predictions)
    precision = precision_score(
        y_test, predictions, pos_label=1, zero_division=0
    )
    recall = recall_score(
        y_test, predictions, pos_label=1, zero_division=0
    )
    f1 = f1_score(
        y_test, predictions, pos_label=1, zero_division=0
    )

    matrix = confusion_matrix(
        y_test, predictions, labels=[0, 1]
    )

    results[name] = {
        "accuracy": round(float(accuracy), 4),
        "precision_phishing": round(float(precision), 4),
        "recall_phishing": round(float(recall), 4),
        "f1_phishing": round(float(f1), 4),
        "confusion_matrix": matrix.tolist(),
        "classification_report": classification_report(
            y_test,
            predictions,
            labels=[0, 1],
            target_names=["Safe Email", "Phishing Email"],
            output_dict=True,
            zero_division=0
        )
    }

    print("Accuracy:", round(accuracy * 100, 2), "%")
    print("Phishing Precision:", round(precision * 100, 2), "%")
    print("Phishing Recall:", round(recall * 100, 2), "%")
    print("Phishing F1:", round(f1 * 100, 2), "%")

    print("\nConfusion Matrix:")
    print(matrix)

    if f1 > best_f1:
        best_f1 = f1
        best_model = model
        best_name = name


joblib.dump(best_model, MODEL_PATH)

report = {
    "project": "ScamShield Pakistan",
    "model_type": "Email Phishing Detection",
    "dataset": "International Email Phishing Dataset",
    "dataset_language": "English",
    "positive_class": "Phishing Email",
    "negative_class": "Safe Email",
    "total_emails": int(len(df)),
    "training_emails": int(len(X_train)),
    "testing_emails": int(len(X_test)),
    "removed_conflicting_duplicates": int(len(conflicting_texts)),
    "selected_model": best_name,
    "results": results
}

with open(REPORT_PATH, "w", encoding="utf-8") as file:
    json.dump(report, file, indent=4)


print("\n" + "=" * 55)
print("EMAIL MODEL TRAINING COMPLETED")
print("=" * 55)

print("Best model:", best_name)
print("Saved model:", MODEL_PATH)
print("Saved report:", REPORT_PATH)

print("\nRemember: Test-set performance does not guarantee")
print("real-world performance on unseen Pakistani emails.")
