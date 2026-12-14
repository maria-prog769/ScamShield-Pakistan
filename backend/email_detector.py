
from pathlib import Path
import joblib

BASE_DIR = Path(__file__).resolve().parent.parent

MODEL_PATH = BASE_DIR / "models" / "email_detector_model.joblib"

email_model = joblib.load(MODEL_PATH)


def detect_email(email_text):

    if not isinstance(email_text, str) or not email_text.strip():
        raise ValueError("Please provide valid email text.")

    prediction = int(email_model.predict([email_text])[0])

    probabilities = email_model.predict_proba([email_text])[0]

    phishing_score = float(probabilities[1])

    if prediction == 1:
        result = "Likely Phishing"
        risk_level = "High" if phishing_score >= 0.80 else "Medium"
    else:
        result = "Likely Safe"
        risk_level = "Low"

    return {
        "prediction": prediction,
        "result": result,
        "risk_level": risk_level,
        "phishing_score": round(phishing_score * 100, 2)
    }
