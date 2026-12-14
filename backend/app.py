
from flask import Flask, request, jsonify
from flask_cors import CORS
from pathlib import Path
import joblib

from email_detector import detect_email

app = Flask(__name__)
CORS(app)

BASE_DIR = Path(__file__).resolve().parent.parent

MODEL_PATH = BASE_DIR / "models" / "scam_detector_model.joblib"

model = joblib.load(MODEL_PATH)


@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "project": "ScamShield Pakistan",
        "status": "Backend running"
    })


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "success",
        "sms_model_loaded": True,
        "email_model_loaded": True
    })


@app.route("/api/scan", methods=["POST"])
def scan_message():

    data = request.get_json(silent=True) or {}

    message = data.get("message", "")

    if not isinstance(message, str) or not message.strip():
        return jsonify({
            "error": "Please enter a valid message."
        }), 400

    prediction = int(model.predict([message])[0])

    probabilities = model.predict_proba([message])[0]

    phishing_probability = float(probabilities[1])
    confidence = float(max(probabilities))

    if prediction == 1:
        result = "Likely Scam"
        risk = "High" if phishing_probability >= 0.80 else "Medium"
    else:
        result = "Likely Legitimate"
        risk = "Low"

    return jsonify({
        "status": "success",
        "message": message,
        "prediction": prediction,
        "result": result,
        "risk_level": risk,
        "phishing_score": round(phishing_probability * 100, 2),
        "model_score": round(confidence * 100, 2)
    })


@app.route("/api/scan-email", methods=["POST"])
def scan_email():

    data = request.get_json(silent=True) or {}

    email_text = data.get("email", "")

    if not isinstance(email_text, str) or not email_text.strip():
        return jsonify({
            "error": "Please enter valid email content."
        }), 400

    try:
        result = detect_email(email_text)

        return jsonify({
            "status": "success",
            "email": email_text,
            **result
        })

    except ValueError as error:
        return jsonify({
            "error": str(error)
        }), 400


if __name__ == "__main__":
    app.run(debug=True, port=5000)
