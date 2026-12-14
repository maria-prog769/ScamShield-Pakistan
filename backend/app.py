
from flask import Flask, request, jsonify
from flask_cors import CORS
from pathlib import Path
from PIL import Image, ImageOps, ImageEnhance, UnidentifiedImageError
import pytesseract
import joblib
import io

from email_detector import detect_email

app = Flask(__name__)
CORS(app)

app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024

BASE_DIR = Path(__file__).resolve().parent.parent

MODEL_PATH = BASE_DIR / "models" / "scam_detector_model.joblib"

pytesseract.pytesseract.tesseract_cmd = (
    r"C:\Program Files\Tesseract-OCR\tesseract.exe"
)

model = joblib.load(MODEL_PATH)

ALLOWED_EXTENSIONS = {
    "png", "jpg", "jpeg", "webp", "bmp", "tif", "tiff"
}


def analyze_message(message):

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

    return {
        "prediction": prediction,
        "result": result,
        "risk_level": risk,
        "phishing_score": round(phishing_probability * 100, 2),
        "model_score": round(confidence * 100, 2)
    }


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
        "email_model_loaded": True,
        "screenshot_ocr": True
    })


@app.route("/api/scan", methods=["POST"])
def scan_message():

    data = request.get_json(silent=True) or {}
    message = data.get("message", "")

    if not isinstance(message, str) or not message.strip():
        return jsonify({
            "error": "Please enter a valid message."
        }), 400

    return jsonify({
        "status": "success",
        "message": message,
        **analyze_message(message)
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


@app.route("/api/scan-screenshot", methods=["POST"])
def scan_screenshot():

    if "image" not in request.files:
        return jsonify({
            "error": "Please upload an image."
        }), 400

    uploaded_file = request.files["image"]

    if not uploaded_file.filename:
        return jsonify({
            "error": "No image selected."
        }), 400

    extension = uploaded_file.filename.rsplit(".", 1)[-1].lower()

    if "." not in uploaded_file.filename or extension not in ALLOWED_EXTENSIONS:
        return jsonify({
            "error": "Unsupported image format."
        }), 400

    try:
        image_bytes = uploaded_file.read()

        if not image_bytes:
            return jsonify({
                "error": "The uploaded image is empty."
            }), 400

        image = Image.open(io.BytesIO(image_bytes))
        image.verify()

        image = Image.open(io.BytesIO(image_bytes))
        image = ImageOps.exif_transpose(image)
        image = image.convert("RGB")

        image = ImageOps.grayscale(image)
        image = ImageOps.autocontrast(image)
        image = ImageEnhance.Contrast(image).enhance(1.5)

        if image.width < 1200:
            scale = 1200 / image.width
            image = image.resize(
                (1200, int(image.height * scale))
            )

        extracted_text = pytesseract.image_to_string(
            image,
            lang="eng+urd",
            config="--psm 6"
        ).strip()

        if not extracted_text:
            return jsonify({
                "status": "error",
                "error": "No readable text found. Try a clearer screenshot."
            }), 422

        analysis = analyze_message(extracted_text)

        return jsonify({
            "status": "success",
            "filename": uploaded_file.filename,
            "extracted_text": extracted_text,
            "ocr_language": "English and Urdu",
            **analysis
        })

    except UnidentifiedImageError:
        return jsonify({
            "error": "The uploaded file is not a valid image."
        }), 400

    except pytesseract.TesseractNotFoundError:
        return jsonify({
            "error": "Tesseract OCR was not found. Check its installation path."
        }), 500

    except pytesseract.TesseractError as error:
        return jsonify({
            "error": f"OCR processing failed: {str(error)}"
        }), 500

    except Exception:
        return jsonify({
            "error": "Unable to process this image. Please try another image."
        }), 400


@app.errorhandler(413)
def file_too_large(error):
    return jsonify({
        "error": "Image size exceeds the 10 MB limit."
    }), 413


if __name__ == "__main__":
    app.run(debug=True, port=5000)
