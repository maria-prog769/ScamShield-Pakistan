
from flask import Flask, request, jsonify
from flask_cors import CORS
from pathlib import Path
from PIL import (
    Image,
    ImageOps,
    ImageEnhance,
    UnidentifiedImageError
)
from werkzeug.utils import secure_filename
import pytesseract
from pytesseract import Output
import joblib
import io
import re
import fitz
import shutil

from email_detector import detect_email
BASE_DIR = Path(__file__).resolve().parent.parent

# --------------------------------------------------
# FLASK CONFIGURATION
# --------------------------------------------------

app = Flask(__name__)

CORS(
    app,
    resources={
        r"/api/*": {
            "origins": [
                "https://scam-shield-pakistan.vercel.app",
                "http://localhost:5173"
            ]
        }
    }
)


# --------------------------------------------------
# MODEL PATHS
# --------------------------------------------------

MODEL_PATH = BASE_DIR / "models" / "scam_detector_model.joblib"

ENGLISH_SMS_MODEL_PATH = (
    BASE_DIR / "models" / "english_sms_model.joblib"
)


# --------------------------------------------------
# OCR AND PDF CONFIGURATION
# --------------------------------------------------

tesseract_path = shutil.which("tesseract")

if tesseract_path:
    pytesseract.pytesseract.tesseract_cmd = tesseract_path
elif Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe").exists():
    pytesseract.pytesseract.tesseract_cmd = (
        r"C:\Program Files\Tesseract-OCR\tesseract.exe"
    )

OCR_LANGUAGE = "eng+urd"

MAX_PDF_PAGES = 10
MAX_EXTRACTED_PDF_CHARACTERS = 100000
PDF_TEXT_MINIMUM = 40


# --------------------------------------------------
# LOAD MODELS
# --------------------------------------------------

model = joblib.load(MODEL_PATH)

english_sms_model = joblib.load(
    ENGLISH_SMS_MODEL_PATH
)


# --------------------------------------------------
# ALLOWED IMAGE FORMATS
# --------------------------------------------------

ALLOWED_EXTENSIONS = {
    "png",
    "jpg",
    "jpeg",
    "webp",
    "bmp",
    "tif",
    "tiff"
}


# --------------------------------------------------
# PAKISTAN SMS MODEL
# --------------------------------------------------

def analyze_message(message):

    prediction = int(model.predict([message])[0])

    probabilities = model.predict_proba([message])[0]

    phishing_probability = float(probabilities[1])

    confidence = float(max(probabilities))

    if prediction == 1:

        result = "Likely Scam"

        risk = (
            "High"
            if phishing_probability >= 0.80
            else "Medium"
        )

    else:

        result = "Likely Legitimate"
        risk = "Low"

    return {
        "prediction": prediction,
        "result": result,
        "risk_level": risk,
        "phishing_score": round(
            phishing_probability * 100, 2
        ),
        "model_score": round(
            confidence * 100, 2
        ),
        "model_used": "Pakistan SMS Model"
    }


# --------------------------------------------------
# ENGLISH SMS MODEL
# --------------------------------------------------

def analyze_english_sms(message):

    prediction = int(
        english_sms_model.predict([message])[0]
    )

    probabilities = (
        english_sms_model.predict_proba([message])[0]
    )

    spam_probability = float(probabilities[1])

    confidence = float(max(probabilities))

    if prediction == 1:

        result = "Likely Scam"

        risk = (
            "High"
            if spam_probability >= 0.80
            else "Medium"
        )

    else:

        result = "Likely Legitimate"
        risk = "Low"

    return {
        "prediction": prediction,
        "result": result,
        "risk_level": risk,
        "phishing_score": round(
            spam_probability * 100, 2
        ),
        "model_score": round(
            confidence * 100, 2
        ),
        "model_used": "UCI English SMS Model"
    }


# --------------------------------------------------
# RULE-BASED SUSPICIOUS PATTERN DETECTION
# --------------------------------------------------

def analyze_suspicious_patterns(text):

    normalized = text.lower()
    score = 0
    indicators = []

    def add_indicator(condition, points, description):
        nonlocal score
        if condition:
            score += points
            indicators.append(description)

    has_link = bool(re.search(r"https?://|www\.", normalized))

    # Suspicious links
    add_indicator(
        bool(re.search(
            r"https?://(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|"
            r"is\.gd|cutt\.ly|rb\.gy)/\S+",
            normalized
        )),
        3,
        "Shortened URL detected"
    )

    add_indicator(
        has_link,
        1,
        "Contains an external link"
    )

    # Urgency
    urgency_pattern = (
        r"\b(urgent|immediately|limited time|act now|"
        r"hurry|within 24 hours|jaldi|foran|abhi)\b"
    )

    add_indicator(
        bool(re.search(urgency_pattern, normalized)),
        2,
        "Creates urgency"
    )

    # Account threats
    account_threat = (
        r"\b(account|profile|bank|apple id)\b.{0,70}"
        r"\b(locked|blocked|suspended|disabled|closed|"
        r"terminated|permanently)\b"
        r"|\b(locked|blocked|suspended|disabled|closed)\b"
        r".{0,70}\b(account|profile|bank)\b"
    )

    add_indicator(
        bool(re.search(account_threat, normalized)),
        3,
        "Threatens account suspension or closure"
    )

    # Sensitive information requests
    sensitive_request = (
        r"\b(verify|confirm|submit|provide|share|enter)\b"
        r".{0,60}\b(personal information|personal details|"
        r"banking information|account details|password|"
        r"otp|pin|verification code|card details)\b"
        r"|\b(personal information|banking information|"
        r"account details|password|otp|pin|card details)\b"
        r".{0,60}\b(verify|confirm|submit|provide|share|enter)\b"
    )

    add_indicator(
        bool(re.search(sensitive_request, normalized)),
        3,
        "Requests sensitive personal or banking information"
    )

    # Requests to click a link
    click_pattern = (
        r"\b(click|open|tap|visit|follow)\b.{0,50}"
        r"\b(link|url|website|below|here)\b"
    )

    add_indicator(
        bool(re.search(click_pattern, normalized)) and has_link,
        2,
        "Encourages opening an external link"
    )

    # Rewards and money
    reward_pattern = (
        r"\b(free|prize|reward|cash|winner|won|winning|"
        r"gift|inaam|muft|lottery|bonus)\b"
    )

    has_reward = bool(re.search(reward_pattern, normalized))

    add_indicator(
        has_reward,
        2,
        "Contains a reward or prize claim"
    )

    money_pattern = r"\b(rs\.?|pkr|rupees?)\s*\d[\d,]*(?:\.\d+)?"

    add_indicator(
        bool(re.search(money_pattern, normalized)) and has_reward,
        2,
        "Money amount associated with a reward"
    )

    if score >= 5:
        risk = "High"
    elif score >= 2:
        risk = "Medium"
    else:
        risk = "Low"

    return {
        "score": score,
        "risk_level": risk,
        "indicators": indicators,
        "suspicious": score >= 2
    }


    # Urgent language

    urgency_pattern = (
        r"\b(urgent|immediately|limited time|"
        r"only \d+ minutes?|act now|hurry|"
        r"jaldi|foran|abhi|sirf)\b"
    )

    add_indicator(
        bool(re.search(urgency_pattern, normalized)),
        2,
        "Urgent or time-limited language"
    )

    # Free rewards, cash and prizes

    reward_pattern = (
        r"\b(free|prize|reward|cash|winner|"
        r"won|winning|gift|inaam|muft|"
        r"lottery|bonus)\b"
    )

    has_reward = bool(
        re.search(reward_pattern, normalized)
    )

    add_indicator(
        has_reward,
        2,
        "Free reward, cash or prize claim"
    )

    # Money amount

    money_pattern = (
        r"\b(rs\.?|pkr|rupees?)\s*"
        r"\d[\d,]*(?:\.\d+)?"
    )

    has_money_amount = bool(
        re.search(money_pattern, normalized)
    )

    add_indicator(
        has_money_amount and has_reward,
        2,
        "Money amount associated with a reward"
    )

    # Requests to open or click links

    click_pattern = (
        r"\b(click|open|tap|visit|follow)\b.{0,35}"
        r"\b(link|url|website|below|here|isko)\b"
        r"|\b(link|url)\b.{0,35}"
        r"\b(click|open|tap)\b"
    )

    add_indicator(
        bool(re.search(click_pattern, normalized))
        and has_link,
        2,
        "Request to open an external link"
    )

    # Government benefit names

    government_pattern = (
        r"\b(ehsaas|ehsas|bisp|"
        r"benazir income support)\b"
    )

    add_indicator(
        bool(re.search(government_pattern, normalized))
        and has_link
        and has_reward,
        2,
        "Government benefit name combined with a reward link"
    )

    # Requests for sensitive information

    sensitive_pattern = (
        r"\b(otp|pin|password|"
        r"account number|verification code)\b"
    )

    add_indicator(
        bool(re.search(sensitive_pattern, normalized))
        and has_link,
        2,
        "Sensitive account information mentioned with a link"
    )

    if score >= 5:
        risk = "High"
    elif score >= 2:
        risk = "Medium"
    else:
        risk = "Low"

    return {
        "score": score,
        "risk_level": risk,
        "indicators": indicators,
        "suspicious": score >= 2
    }


# --------------------------------------------------
# SCREENSHOT OCR - OPTIMIZED TWO-PASS PROCESSING
# --------------------------------------------------

def extract_screenshot_text(image):

    image = ImageOps.exif_transpose(image)
    image = image.convert("RGB")
    image = ImageOps.grayscale(image)
    image = ImageOps.autocontrast(image)

    if image.width > 1800:

        scale = 1800 / image.width

        image = image.resize(
            (1800, max(1, int(image.height * scale))),
            Image.Resampling.LANCZOS
        )

    elif image.width < 900:

        scale = min(1.5, 900 / image.width)

        image = image.resize(
            (
                max(1, int(image.width * scale)),
                max(1, int(image.height * scale))
            ),
            Image.Resampling.LANCZOS
        )

    def run_ocr(processed_image, page_mode):

        config = f"--oem 3 --psm {page_mode}"

        data = pytesseract.image_to_data(
            processed_image,
            lang=OCR_LANGUAGE,
            config=config,
            output_type=Output.DICT
        )

        words = []
        confidences = []

        for word, confidence in zip(
            data["text"],
            data["conf"]
        ):

            word = word.strip()

            try:
                confidence = float(confidence)
            except (ValueError, TypeError):
                continue

            if word and confidence >= 0:
                words.append(word)
                confidences.append(confidence)

        extracted_text = " ".join(words).strip()

        average_confidence = (
            sum(confidences) / len(confidences)
            if confidences else 0
        )

        return extracted_text, average_confidence

    # First OCR pass

    first_text, first_confidence = run_ocr(image, 6)

    if (
        len(first_text.split()) >= 4
        and first_confidence >= 45
    ):

        return first_text, round(first_confidence, 2)

    # Second OCR pass

    enhanced_image = ImageEnhance.Sharpness(
        image
    ).enhance(1.8)

    enhanced_image = ImageEnhance.Contrast(
        enhanced_image
    ).enhance(1.6)

    second_text, second_confidence = run_ocr(
        enhanced_image,
        11
    )

    first_quality = (
        first_confidence
        + min(len(first_text.split()), 60) * 0.25
    )

    second_quality = (
        second_confidence
        + min(len(second_text.split()), 60) * 0.25
    )

    if second_quality > first_quality:

        return second_text, round(second_confidence, 2)

    return first_text, round(first_confidence, 2)


# --------------------------------------------------
# SCREENSHOT AND PDF TEXT ANALYSIS
# --------------------------------------------------


def analyze_screenshot_text(text):

    pakistan_sms_analysis = analyze_message(text)
    english_sms_analysis = analyze_english_sms(text)
    heuristic_analysis = analyze_suspicious_patterns(text)

    # Also check screenshot text with the Email Model
    email_analysis = None
    email_is_scam = False

    try:
        email_analysis = detect_email(text)

        if isinstance(email_analysis, dict):
            prediction = email_analysis.get("prediction")

            if isinstance(prediction, (int, float)):
                email_is_scam = int(prediction) == 1

            result_text = str(
                email_analysis.get("result", "")
            ).lower()

            label_text = str(
                email_analysis.get("label", "")
            ).lower()

            combined_text = result_text + " " + label_text

            if any(word in combined_text for word in [
                "scam", "phishing", "suspicious"
            ]):
                email_is_scam = True

    except Exception as error:
        print("Email model screenshot analysis:", error)

    pakistan_is_scam = pakistan_sms_analysis["prediction"] == 1
    english_is_scam = english_sms_analysis["prediction"] == 1

    heuristic_score = heuristic_analysis["score"]

    scam_models = sum([
        pakistan_is_scam,
        english_is_scam,
        email_is_scam
    ])

    if scam_models >= 2 or heuristic_score >= 5:

        combined_result = "Likely Scam"
        combined_risk = "High"
        combined_prediction = 1

        explanation = (
            "Multiple detection methods or strong suspicious "
            "patterns identified potentially fraudulent content."
        )

    elif (
        scam_models >= 1
        or heuristic_score >= 2
    ):

        combined_result = "Suspicious - Review Recommended"
        combined_risk = "Medium"
        combined_prediction = 1

        explanation = (
            "At least one detection method identified suspicious "
            "content. Manual review is recommended."
        )

    else:

        combined_result = "No Scam Detected"
        combined_risk = "Low"
        combined_prediction = 0

        explanation = (
            "No strong suspicious patterns were detected. "
            "This does not guarantee that the content is safe."
        )

    return {
        "prediction": combined_prediction,
        "result": combined_result,
        "risk_level": combined_risk,
        "explanation": explanation,
        "pakistan_sms_analysis": pakistan_sms_analysis,
        "english_sms_analysis": english_sms_analysis,
        "email_analysis": email_analysis,
        "heuristic_analysis": heuristic_analysis
    }


# --------------------------------------------------
# PDF TEXT EXTRACTION AND OCR
# --------------------------------------------------

def extract_pdf_text(pdf_bytes):

    pdf_document = fitz.open(
        stream=pdf_bytes,
        filetype="pdf"
    )

    try:

        total_pages = pdf_document.page_count

        if total_pages == 0:
            raise ValueError("The PDF contains no pages.")

        if total_pages > MAX_PDF_PAGES:

            raise ValueError(
                f"This PDF has {total_pages} pages. "
                f"The current limit is {MAX_PDF_PAGES} pages."
            )

        page_texts = []
        text_pages = 0
        ocr_pages = 0
        extraction_methods = set()

        for page_number in range(total_pages):

            page = pdf_document.load_page(page_number)

            page_text = page.get_text("text").strip()

            # Extract embedded text first

            if len(page_text) >= PDF_TEXT_MINIMUM:

                text_pages += 1
                extraction_methods.add("Embedded PDF text")

            else:

                # OCR scanned PDF pages

                pixmap = page.get_pixmap(
                    matrix=fitz.Matrix(2, 2),
                    alpha=False
                )

                page_image = Image.open(
                    io.BytesIO(pixmap.tobytes("png"))
                )

                page_text, _ = extract_screenshot_text(
                    page_image
                )

                if page_text.strip():

                    ocr_pages += 1
                    extraction_methods.add("OCR")

            if page_text.strip():

                page_texts.append(
                    f"--- Page {page_number + 1} ---\n"
                    f"{page_text.strip()}"
                )

        extracted_text = "\n\n".join(page_texts).strip()

        extracted_text = extracted_text[
            :MAX_EXTRACTED_PDF_CHARACTERS
        ]

        if not extracted_text:

            raise ValueError(
                "No readable text was found in this PDF. "
                "Try a clearer text-based or scanned PDF."
            )

        if extraction_methods == {"Embedded PDF text"}:

            extraction_method = "Embedded PDF text"

        elif extraction_methods == {"OCR"}:

            extraction_method = "OCR"

        else:

            extraction_method = "Embedded text and OCR"

        return {
            "page_count": total_pages,
            "text_pages": text_pages,
            "ocr_pages": ocr_pages,
            "extraction_method": extraction_method,
            "extracted_text": extracted_text
        }

    finally:

        pdf_document.close()


# --------------------------------------------------
# HOME ROUTE
# --------------------------------------------------

@app.route("/", methods=["GET"])
def home():

    return jsonify({
        "project": "ScamShield Pakistan",
        "status": "Backend running"
    })


# --------------------------------------------------
# HEALTH CHECK
# --------------------------------------------------

@app.route("/api/health", methods=["GET"])
def health():

    return jsonify({
        "status": "success",
        "sms_model_loaded": True,
        "english_sms_model_loaded": True,
        "email_model_loaded": True,
        "screenshot_ocr": True,
        "pdf_scanner": True
    })


# --------------------------------------------------
# PAKISTAN SMS SCANNER
# --------------------------------------------------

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


# --------------------------------------------------
# ENGLISH SMS SCANNER
# --------------------------------------------------

@app.route("/api/scan-english-sms", methods=["POST"])
def scan_english_sms():

    data = request.get_json(silent=True) or {}

    message = data.get("message", "")

    if not isinstance(message, str) or not message.strip():

        return jsonify({
            "error": "Please enter a valid message."
        }), 400

    return jsonify({
        "status": "success",
        "message": message,
        **analyze_english_sms(message)
    })


# --------------------------------------------------
# EMAIL SCANNER
# --------------------------------------------------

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


# --------------------------------------------------
# SCREENSHOT SCANNER
# --------------------------------------------------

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

    safe_filename = secure_filename(
        uploaded_file.filename
    )

    extension = (
        safe_filename.rsplit(".", 1)[-1].lower()
    )

    if (
        "." not in safe_filename
        or extension not in ALLOWED_EXTENSIONS
    ):

        return jsonify({
            "error": "Unsupported image format."
        }), 400

    try:

        image_bytes = uploaded_file.read()

        if not image_bytes:

            return jsonify({
                "error": "The uploaded image is empty."
            }), 400

        image = Image.open(
            io.BytesIO(image_bytes)
        )

        image.verify()

        image = Image.open(
            io.BytesIO(image_bytes)
        )

        extracted_text, ocr_confidence = (
            extract_screenshot_text(image)
        )

        if not extracted_text:

            return jsonify({
                "status": "error",
                "error": (
                    "No readable text found. "
                    "Try a clearer screenshot."
                )
            }), 422

        analysis = analyze_screenshot_text(
            extracted_text
        )

        return jsonify({
            "status": "success",
            "filename": safe_filename,
            "extracted_text": extracted_text,
            "ocr_language": OCR_LANGUAGE,
            "ocr_confidence": ocr_confidence,
            **analysis
        })

    except UnidentifiedImageError:

        return jsonify({
            "error": (
                "The uploaded file is not a valid image."
            )
        }), 400

    except pytesseract.TesseractNotFoundError:

        return jsonify({
            "error": (
                "Tesseract OCR was not found. "
                "Check its installation path."
            )
        }), 500

    except pytesseract.TesseractError as error:

        return jsonify({
            "error": f"OCR processing failed: {str(error)}"
        }), 500

    except Exception as error:

        print(
            "Screenshot processing error:",
            error
        )

        return jsonify({
            "error": (
                "Unable to process this image. "
                "Please try another image."
            )
        }), 500


# --------------------------------------------------
# PDF SCANNER
# --------------------------------------------------

@app.route("/api/scan-pdf", methods=["POST"])
def scan_pdf():

    if "pdf" not in request.files:

        return jsonify({
            "error": (
                "Please upload a PDF file using the 'pdf' field."
            )
        }), 400

    uploaded_file = request.files["pdf"]

    if not uploaded_file.filename:

        return jsonify({
            "error": "No PDF file selected."
        }), 400

    safe_filename = secure_filename(
        uploaded_file.filename
    )

    if not safe_filename.lower().endswith(".pdf"):

        return jsonify({
            "error": (
                "Unsupported file format. Please upload a PDF."
            )
        }), 400

    try:

        pdf_bytes = uploaded_file.read()

        if not pdf_bytes:

            return jsonify({
                "error": "The uploaded PDF is empty."
            }), 400

        if not pdf_bytes.startswith(b"%PDF-"):

            return jsonify({
                "error": "The uploaded file is not a valid PDF."
            }), 400

        pdf_data = extract_pdf_text(pdf_bytes)

        extracted_text = pdf_data["extracted_text"]

        analysis = analyze_screenshot_text(
            extracted_text
        )

        return jsonify({
            "status": "success",
            "filename": safe_filename,
            "page_count": pdf_data["page_count"],
            "text_pages": pdf_data["text_pages"],
            "ocr_pages": pdf_data["ocr_pages"],
            "extraction_method": pdf_data["extraction_method"],
            "extracted_text": extracted_text,
            "ocr_language": OCR_LANGUAGE,
            "scanner_note": (
                "PDF text is analyzed using the existing Pakistan SMS "
                "model, UCI English SMS model and rule-based checks. "
                "This is not a separately PDF-trained model."
            ),
            **analysis
        })

    except ValueError as error:

        return jsonify({
            "status": "error",
            "error": str(error)
        }), 400

    except fitz.FileDataError:

        return jsonify({
            "status": "error",
            "error": "The PDF file is damaged or cannot be opened."
        }), 400

    except pytesseract.TesseractNotFoundError:

        return jsonify({
            "status": "error",
            "error": (
                "Tesseract OCR was not found. "
                "Check its installation path."
            )
        }), 500

    except pytesseract.TesseractError as error:

        return jsonify({
            "status": "error",
            "error": f"PDF OCR processing failed: {str(error)}"
        }), 500

    except Exception as error:

        print("PDF processing error:", error)

        return jsonify({
            "status": "error",
            "error": (
                "Unable to process this PDF. "
                "Please try another file."
            )
        }), 500


# --------------------------------------------------
# FILE SIZE ERROR
# --------------------------------------------------

@app.errorhandler(413)
def file_too_large(error):

    return jsonify({
        "error": "File size exceeds the 10 MB limit."
    }), 413


# --------------------------------------------------
# RUN APPLICATION
# --------------------------------------------------

if __name__ == "__main__":

    app.run(
        debug=True,
        port=5000
    )
