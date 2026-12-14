
from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "project": "ScamShield Pakistan",
        "message": "Backend is running successfully"
    })

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "success",
        "backend": "connected"
    })

if __name__ == "__main__":
    app.run(debug=True, port=5000)
