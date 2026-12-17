
import pandas as pd
import joblib

from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.naive_bayes import MultinomialNB
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix
)
from sklearn.pipeline import Pipeline


BASE_DIR = Path(__file__).resolve().parent.parent

DATASET_PATH = BASE_DIR / "dataset" / "uci_english_sms" / "SMSSpamCollection"
MODEL_DIR = BASE_DIR / "models"

MODEL_DIR.mkdir(parents=True, exist_ok=True)

MODEL_PATH = MODEL_DIR / "english_sms_model.joblib"


df = pd.read_csv(
    DATASET_PATH,
    sep="\t",
    header=None,
    names=["label", "message"]
)

df["label"] = df["label"].str.strip().str.lower()
df["message"] = df["message"].astype(str).str.strip()

df = df.dropna()
df = df[df["label"].isin(["ham", "spam"])]
df = df[df["message"] != ""]

df = df.drop_duplicates(subset=["message"])

df["label"] = df["label"].map({
    "ham": 0,
    "spam": 1
})

X = df["message"]
y = df["label"]

print("========== DATASET INFORMATION ==========")
print("Total unique messages:", len(df))
print("Legitimate messages:", (y == 0).sum())
print("Spam messages:", (y == 1).sum())


X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.20,
    random_state=42,
    stratify=y
)


models = {
    "Logistic Regression": LogisticRegression(
        class_weight="balanced",
        max_iter=1000
    ),
    "Multinomial Naive Bayes": MultinomialNB()
}


results = []

best_accuracy = -1
best_model = None
best_model_name = None


for model_name, classifier in models.items():

    pipeline = Pipeline([
        (
            "tfidf",
            TfidfVectorizer(
                analyzer="char_wb",
                ngram_range=(2, 5),
                min_df=2,
                max_features=50000,
                sublinear_tf=True
            )
        ),
        ("classifier", classifier)
    ])

    pipeline.fit(X_train, y_train)

    predictions = pipeline.predict(X_test)

    accuracy = accuracy_score(y_test, predictions)

    print("\n==========", model_name, "==========")
    print("Accuracy:", round(accuracy * 100, 2), "%")
    print("\nClassification Report:")
    print(
        classification_report(
            y_test,
            predictions,
            target_names=["Legitimate", "Spam"],
            zero_division=0
        )
    )

    print("Confusion Matrix:")
    print(confusion_matrix(y_test, predictions))

    results.append({
        "Model": model_name,
        "Accuracy": accuracy
    })

    if accuracy > best_accuracy:
        best_accuracy = accuracy
        best_model = pipeline
        best_model_name = model_name


joblib.dump(best_model, MODEL_PATH)

print("\n========== FINAL RESULTS ==========")
print(pd.DataFrame(results).to_string(index=False))
print("\nBest model:", best_model_name)
print("Best accuracy:", round(best_accuracy * 100, 2), "%")
print("Model saved at:", MODEL_PATH)
