
import { useEffect, useState } from "react";
import "./App.css";

/* ---------- Theme catalogue ---------- */

const lightThemes = [
  { id: "ocean", name: "Ocean Breeze", color: "#0fa897", bg: "#f3f6fa", surface: "#ffffff", ink: "#0b1b2e" },
  { id: "sky", name: "Sky Blue", color: "#3b82f6", bg: "#f2f6fd", surface: "#ffffff", ink: "#0f1f3d" },
  { id: "tea", name: "Green Tea", color: "#5f9e6e", bg: "#f4f8f3", surface: "#ffffff", ink: "#1d3326" },
  { id: "pink", name: "Rose Pink", color: "#e0719b", bg: "#fdf5f8", surface: "#ffffff", ink: "#3a2030" },
  { id: "grey", name: "Light Grey", color: "#64748b", bg: "#f3f4f6", surface: "#ffffff", ink: "#1f2937" },
  { id: "lavender", name: "Lavender Mist", color: "#8b73d1", bg: "#f6f4fc", surface: "#ffffff", ink: "#2a2445" }
];

const darkThemes = [
  { id: "midnight", name: "Midnight Navy", color: "#4f7cf0", bg: "#0e1526", surface: "#172036", ink: "#0a101f" },
  { id: "deepocean", name: "Deep Ocean", color: "#12a595", bg: "#0a1a1f", surface: "#122930", ink: "#071217" },
  { id: "forest", name: "Forest Night", color: "#3f9a5e", bg: "#0e1812", surface: "#16241b", ink: "#09110c" },
  { id: "plum", name: "Plum Velvet", color: "#cc5a8e", bg: "#1b1220", surface: "#271a2e", ink: "#140d18" },
  { id: "graphite", name: "Graphite", color: "#5d6b85", bg: "#121316", surface: "#1c1e23", ink: "#0c0d10" },
  { id: "violet", name: "Violet Dusk", color: "#7c5ce0", bg: "#14111f", surface: "#1e1a2e", ink: "#0e0b17" }
];

const defaultSettings = {
  mode: "light",
  lightTheme: "ocean",
  darkTheme: "midnight",
  hoverEffects: true,
  animations: true,
  fontSize: "medium",
  cardCorners: "rounded",
  compactSidebar: false
};

function loadSettings() {
  try {
    const saved = JSON.parse(
      localStorage.getItem("scamShieldSettings") || "{}"
    );

    const merged = { ...defaultSettings, ...saved };

    if (saved.theme && !saved.mode) {
      if (saved.theme === "midnight") {
        merged.mode = "dark";
      } else {
        const legacy = {
          ocean: "ocean",
          rose: "pink",
          lavender: "lavender",
          sage: "tea"
        };

        merged.lightTheme =
          legacy[saved.theme] || defaultSettings.lightTheme;
      }
    }

    if (!["light", "dark"].includes(merged.mode)) {
      merged.mode = defaultSettings.mode;
    }

    if (!lightThemes.some((t) => t.id === merged.lightTheme)) {
      merged.lightTheme = defaultSettings.lightTheme;
    }

    if (!darkThemes.some((t) => t.id === merged.darkTheme)) {
      merged.darkTheme = defaultSettings.darkTheme;
    }

    return merged;
  } catch {
    return { ...defaultSettings };
  }
}

/* ---------- Presentation helpers ---------- */

function getTone(item) {
  if (
    item.result === "Likely Scam" ||
    item.result === "Likely Phishing"
  ) {
    return "danger";
  }

  if (item.risk_level === "Medium") {
    return "warning";
  }

  return "safe";
}

function toPercent(value) {
  const number = Number(value);

  if (Number.isNaN(number)) return 0;

  return Math.min(100, Math.max(0, number));
}

function typeIcon(type) {
  if (type === "Email") return "📧";
  if (type === "Screenshot") return "🖼️";
  if (type === "PDF") return "📄";
  return "💬";
}

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [scannerExpanded, setScannerExpanded] = useState(false);

  const [settings, setSettings] = useState(loadSettings);

  useEffect(() => {
    try {
      localStorage.setItem(
        "scamShieldSettings",
        JSON.stringify(settings)
      );
    } catch {
      console.error("Could not save settings.");
    }
  }, [settings]);

  function updateSetting(key, value) {
    setSettings((previous) => ({
      ...previous,
      [key]: value
    }));
  }

  function resetSettings() {
    setSettings({ ...defaultSettings });
  }

  const activeTheme =
    settings.mode === "dark"
      ? settings.darkTheme
      : settings.lightTheme;

  /* ---------- SMS scanner state ---------- */

  const [message, setMessage] = useState("");
  const [smsLanguage, setSmsLanguage] = useState("pakistan");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  /* ---------- Email scanner state ---------- */

  const [emailText, setEmailText] = useState("");
  const [emailResult, setEmailResult] = useState(null);
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState("");

  /* ---------- Screenshot scanner state ---------- */

  const [screenshotFile, setScreenshotFile] = useState(null);
  const [screenshotPreview, setScreenshotPreview] = useState("");
  const [screenshotResult, setScreenshotResult] = useState(null);
  const [screenshotLoading, setScreenshotLoading] = useState(false);
  const [screenshotError, setScreenshotError] = useState("");

  /* ---------- PDF scanner state ---------- */

  const [pdfFile, setPdfFile] = useState(null);
  const [pdfResult, setPdfResult] = useState(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");

  /* ---------- History state ---------- */

  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("scamShieldHistory")
      ) || [];
    } catch {
      return [];
    }
  });

  const [historyFilter, setHistoryFilter] = useState("All");
  const [deleteTarget, setDeleteTarget] = useState(null);

  const totalScans = history.length;

  const scamCount = history.filter(
    (item) =>
      item.result === "Likely Scam" ||
      item.result === "Likely Phishing"
  ).length;

  const suspiciousCount = history.filter(
    (item) => item.risk_level === "Medium"
  ).length;

  const legitimateCount = history.filter(
    (item) =>
      item.result === "Likely Legitimate" ||
      item.result === "Likely Safe" ||
      item.result === "No Scam Detected"
  ).length;

  function navigateTo(page) {
    setActivePage(page);

    if (
      page === "Scanner Home" ||
      page === "Scam SMS" ||
      page === "Scam Email" ||
      page === "Screenshot Scanner" ||
      page === "PDF Scanner"
    ) {
      setScannerExpanded(true);
    }
  }

  function persistHistory(updatedHistory) {
    try {
      localStorage.setItem(
        "scamShieldHistory",
        JSON.stringify(updatedHistory)
      );
    } catch {
      console.error("Could not save scan history.");
    }
  }

  function saveHistory(record) {
    setHistory((previousHistory) => {
      const updatedHistory = [
        record,
        ...previousHistory
      ];

      persistHistory(updatedHistory);

      return updatedHistory;
    });
  }

  /* ---------- SMS scanning ---------- */

  async function scanMessage() {
    if (!message.trim()) {
      setError("Please enter a message before scanning.");
      setResult(null);
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const endpoint =
        smsLanguage === "english"
          ? "http://127.0.0.1:5000/api/scan-english-sms"
          : "http://127.0.0.1:5000/api/scan";

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: message.trim()
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to scan this message."
        );
      }

      setResult(data);

      saveHistory({
        ...data,
        type: "SMS",
        language: smsLanguage,
        message: data.message || message.trim(),
        id: Date.now(),
        date: new Date().toLocaleString()
      });
    } catch (err) {
      setError(
        err.message ||
        "Could not connect to the AI backend. Make sure Flask is running."
      );
    } finally {
      setLoading(false);
    }
  }

  /* ---------- Email scanning ---------- */

  async function scanEmail() {
    if (!emailText.trim()) {
      setEmailError(
        "Please enter email content before scanning."
      );

      setEmailResult(null);
      return;
    }

    setEmailLoading(true);
    setEmailError("");
    setEmailResult(null);

    try {
      const response = await fetch(
        "http://127.0.0.1:5000/api/scan-email",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            email: emailText.trim()
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to scan this email."
        );
      }

      setEmailResult(data);

      saveHistory({
        ...data,
        type: "Email",
        message: data.email || emailText.trim(),
        id: Date.now(),
        date: new Date().toLocaleString()
      });
    } catch (err) {
      setEmailError(
        err.message ||
        "Could not connect to the AI backend. Make sure Flask is running."
      );
    } finally {
      setEmailLoading(false);
    }
  }

  /* ---------- Screenshot scanning ---------- */

  function selectScreenshot(event) {
    const file = event.target.files?.[0];

    setScreenshotError("");
    setScreenshotResult(null);
    setScreenshotFile(null);

    if (!file) return;

    const allowedExtensions = [
      "png",
      "jpg",
      "jpeg",
      "webp",
      "bmp",
      "tif",
      "tiff"
    ];

    const extension = file.name
      .split(".")
      .pop()
      .toLowerCase();

    if (!allowedExtensions.includes(extension)) {
      setScreenshotPreview("");

      setScreenshotError(
        "Unsupported format. Select PNG, JPG, JPEG, WEBP, BMP or TIFF."
      );

      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setScreenshotPreview("");

      setScreenshotError(
        "Image size must not exceed 10 MB."
      );

      event.target.value = "";
      return;
    }

    setScreenshotFile(file);

    if (screenshotPreview) {
      URL.revokeObjectURL(screenshotPreview);
    }

    setScreenshotPreview(
      URL.createObjectURL(file)
    );
  }

  async function scanScreenshot() {
    if (!screenshotFile) {
      setScreenshotError(
        "Please select a screenshot first."
      );

      return;
    }

    setScreenshotLoading(true);
    setScreenshotError("");
    setScreenshotResult(null);

    try {
      const formData = new FormData();

      formData.append("image", screenshotFile);

      const response = await fetch(
        "http://127.0.0.1:5000/api/scan-screenshot",
        {
          method: "POST",
          body: formData
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to scan this screenshot."
        );
      }

      const screenshotData = {
        ...data,
        message: data.extracted_text,
        type: "Screenshot",
        id: Date.now(),
        date: new Date().toLocaleString()
      };

      setScreenshotResult(screenshotData);

      saveHistory(screenshotData);
    } catch (err) {
      setScreenshotError(
        err.message ||
        "Could not connect to the screenshot scanner."
      );
    } finally {
      setScreenshotLoading(false);
    }
  }

  function clearScreenshot() {
    if (screenshotPreview) {
      URL.revokeObjectURL(screenshotPreview);
    }

    setScreenshotFile(null);
    setScreenshotPreview("");
    setScreenshotResult(null);
    setScreenshotError("");

    const input = document.getElementById(
      "screenshotInput"
    );

    if (input) {
      input.value = "";
    }
  }

  /* ---------- PDF scanning ---------- */

  function selectPdf(event) {
    const file = event.target.files?.[0];
    setPdfError("");
    setPdfResult(null);
    setPdfFile(null);
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setPdfError("Unsupported format. Please select a PDF file.");
      event.target.value = "";
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setPdfError("PDF size must not exceed 10 MB.");
      event.target.value = "";
      return;
    }
    setPdfFile(file);
  }

  async function scanPdf() {
    if (!pdfFile) {
      setPdfError("Please select a PDF file first.");
      return;
    }

    setPdfLoading(true);
    setPdfError("");
    setPdfResult(null);

    try {
      const formData = new FormData();
      formData.append("pdf", pdfFile);

      const response = await fetch("http://127.0.0.1:5000/api/scan-pdf", {
        method: "POST",
        body: formData
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to scan this PDF.");
      }

      const pdfData = {
        ...data,
        message: data.extracted_text || "",
        type: "PDF",
        id: Date.now(),
        date: new Date().toLocaleString()
      };
      setPdfResult(pdfData);
      saveHistory(pdfData);
    } catch (err) {
      setPdfError(
        err.message ||
        "Could not connect to the PDF scanner. Make sure Flask is running."
      );
    } finally {
      setPdfLoading(false);
    }
  }

  function clearPdf() {
    setPdfFile(null);
    setPdfResult(null);
    setPdfError("");
    const input = document.getElementById("pdfInput");
    if (input) input.value = "";
  }

  /* ---------- History deletion ---------- */

  function requestDeleteAll() {
    setDeleteTarget({ type: "all" });
  }

  function requestDeleteOne(id) {
    setDeleteTarget({
      type: "one",
      id
    });
  }

  function closeDeleteDialog() {
    setDeleteTarget(null);
  }

  function confirmDelete() {
    if (!deleteTarget) return;

    if (deleteTarget.type === "all") {
      setHistory([]);

      try {
        localStorage.removeItem(
          "scamShieldHistory"
        );
      } catch {
        console.error("Could not clear scan history.");
      }

      setHistoryFilter("All");
    } else {
      const updatedHistory = history.filter(
        (item) => item.id !== deleteTarget.id
      );

      setHistory(updatedHistory);

      persistHistory(updatedHistory);
    }

    setDeleteTarget(null);
  }

  useEffect(() => {
    if (!deleteTarget) return undefined;

    function handleKey(event) {
      if (event.key === "Escape") {
        setDeleteTarget(null);
      }
    }

    window.addEventListener(
      "keydown",
      handleKey
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKey
      );
    };
  }, [deleteTarget]);

  const itemToDelete =
    deleteTarget && deleteTarget.type === "one"
      ? history.find(
          (item) => item.id === deleteTarget.id
        )
      : null;

  /* ---------- Dashboard ---------- */

  function renderDashboard() {
    return (
      <>
        <section className="hero">
          <div className="hero-content">
            <span className="hero-label">
              YOUR DIGITAL SAFETY PARTNER
            </span>

            <h2>Stay one step ahead of scams.</h2>

            <p>
              Analyze suspicious messages, emails, screenshots and PDF documents
              to identify potential online fraud using text-based AI screening.
            </p>

            <button
              className="primary-button"
              onClick={() => navigateTo("Scanner Home")}
            >
              Start Scanning →
            </button>
          </div>

          <div className="hero-shield">🛡️</div>
        </section>

        <section className="stats-grid">
          <div className="stat-card">
            <span>Total Scans</span>
            <h2>{totalScans}</h2>
            <p>Messages, emails and screenshots analyzed</p>
          </div>

          <div className="stat-card">
            <span>Likely Scams</span>
            <h2>{scamCount}</h2>
            <p>Potential threats</p>
          </div>

          <div className="stat-card">
            <span>Suspicious</span>
            <h2>{suspiciousCount}</h2>
            <p>Need more attention</p>
          </div>

          <div className="stat-card">
            <span>Likely Legitimate</span>
            <h2>{legitimateCount}</h2>
            <p>Lower-risk results</p>
          </div>
        </section>

        <section className="dashboard-grid">
          <div className="content-card">
            <h3>Quick Actions</h3>
            <p>Choose what you want to do.</p>

            <div className="action-list">
              <button
                onClick={() => navigateTo("Scanner Home")}
              >
                <span>🔍</span>

                <div>
                  <strong>Open Scam Scanner</strong>
                  <p>Choose SMS, Email or Screenshot scanning</p>
                </div>

                <b>→</b>
              </button>

              <button
                onClick={() => navigateTo("Scan History")}
              >
                <span>📋</span>

                <div>
                  <strong>View Scan History</strong>
                  <p>Review your previous scans</p>
                </div>

                <b>→</b>
              </button>

              <button
                onClick={() => navigateTo("Settings")}
              >
                <span>🎨</span>

                <div>
                  <strong>Appearance &amp; Settings</strong>
                  <p>Switch light or dark mode and pick a theme</p>
                </div>

                <b>→</b>
              </button>
            </div>
          </div>

          <div className="content-card safety-card">
            <h3>Safety Reminder</h3>
            <div className="reminder-icon">🔐</div>

            <h2>Protect your information</h2>

            <p>
              Never share your passwords, PINs or banking
              verification codes with unknown people.
            </p>
          </div>
        </section>
      </>
    );
  }

  /* ---------- Scanner home ---------- */

  function renderScannerHome() {
    return (
      <section className="content-card scanner-home">
        <div className="scanner-head">
          <div className="scanner-head-icon">🔍</div>

          <div>
            <h2>Scam Scanner</h2>

            <p>
              Select the type of content you want ScamShield to analyze.
            </p>
          </div>
        </div>

        <div className="scanner-choice-grid">
          <button
            className="scanner-choice"
            onClick={() => navigateTo("Scam SMS")}
          >
            <span className="scanner-choice-icon">💬</span>

            <strong>Scam SMS</strong>

            <p>
              Analyze SMS and WhatsApp messages for potential scams.
            </p>

            <span className="scanner-choice-link">
              Scan a message →
            </span>
          </button>

          <button
            className="scanner-choice"
            onClick={() => navigateTo("Scam Email")}
          >
            <span className="scanner-choice-icon">📧</span>

            <strong>Scam Email</strong>

            <p>
              Analyze email content for potential phishing attempts.
            </p>

            <span className="scanner-choice-link">
              Scan an email →
            </span>
          </button>

          <button
            className="scanner-choice"
            onClick={() => navigateTo("Screenshot Scanner")}
          >
            <span className="scanner-choice-icon">🖼️</span>

            <strong>Screenshot Scanner</strong>

            <p>
              Upload screenshots and extract text for scam analysis.
            </p>

            <span className="scanner-choice-link">
              Scan an image →
            </span>
          </button>

          <button
            className="scanner-choice"
            onClick={() => navigateTo("PDF Scanner")}
          >
            <span className="scanner-choice-icon">📄</span>
            <strong>PDF Scanner</strong>
            <p>Upload a PDF document and analyze its extracted text for suspicious content.</p>
            <span className="scanner-choice-link">Scan a PDF →</span>
          </button>
        </div>
      </section>
    );
  }

  /* ---------- Result display ---------- */

  function renderResult(
    data,
    isEmail = false,
    isScreenshot = false,
    isPdf = false
  ) {
    if (!data) return null;

    const pakistanAnalysis =
      data.pakistan_sms_analysis;

    const englishAnalysis =
      data.english_sms_analysis;

    function renderModelCard(title, analysis) {
      return (
        <div className="score-item">
          <div className="score-row">
            <span>{title}</span>

            <strong>
              {analysis?.result || "Unavailable"}
            </strong>
          </div>

          <div className="score-row">
            <span>Phishing Score</span>

            <strong>
              {analysis?.phishing_score !== undefined
                ? `${analysis.phishing_score}%`
                : "N/A"}
            </strong>
          </div>

          <div className="bar">
            <div
              className="bar-fill"
              style={{
                width: `${toPercent(
                  analysis?.phishing_score
                )}%`
              }}
            />
          </div>

          <p className="result-warning">
            Risk: {analysis?.risk_level || "Unavailable"}
          </p>

          <p className="result-warning">
            Model Score:{" "}
            {analysis?.model_score !== undefined
              ? `${analysis.model_score}%`
              : "N/A"}
          </p>
        </div>
      );
    }

    return (
      <div className={`scan-result tone-${getTone(data)}`}>
        <div className="result-top">
          <div>
            <span className="result-kicker">
              Analysis Result
            </span>

            <h2
              className={
                data.prediction === 1
                  ? "scam-result"
                  : "legitimate-result"
              }
            >
              {data.result}
            </h2>
          </div>

          <span className="risk-badge">
            {data.risk_level} Risk
          </span>
        </div>

        {(isScreenshot || isPdf) ? (
          <>
            {isPdf && (
              <div className="message-box">
                <span>PDF Processing Details</span>
                <p>
                  Pages: {data.page_count ?? "N/A"} ·
                  Extraction: {data.extraction_method || "N/A"} ·
                  Text pages: {data.text_pages ?? "N/A"} ·
                  OCR pages: {data.ocr_pages ?? "N/A"}
                </p>
              </div>
            )}

            <div className="score-grid screenshot-model-grid">
              {renderModelCard(
                "Pakistan SMS Model",
                pakistanAnalysis
              )}

              {renderModelCard(
                "English SMS Model",
                englishAnalysis
              )}
            </div>

            {data.explanation && (
              <p className="result-warning">
                {data.explanation}
              </p>
            )}

            <div className="message-box">
              <span>{isPdf ? "Extracted PDF Text" : "Extracted Text (OCR)"}</span>

              <p className="extracted-text">
                {data.extracted_text || "No readable text was extracted."}
              </p>
            </div>

            <p className="result-warning">
              ⚠️ {isPdf
                ? "The PDF scanner extracts embedded text and uses OCR on scanned pages. The Pakistan and English SMS models analyze the extracted text; this is not a separately PDF-trained model."
                : "OCR extracts text from the screenshot. It is not a separate image classification model. Both SMS models analyze the extracted text. The English model was trained using the UCI English SMS Spam Collection. Urdu and Roman Urdu performance depends on the Pakistan model's actual training data."}
              {" "}A low-risk result does not guarantee that content is safe.
            </p>
          </>
        ) : (
          <>
            {!isEmail && data.model_used && (
              <p className="result-warning">
                Model Used: {data.model_used}
              </p>
            )}

            <div className="score-grid">
              <div className="score-item">
                <div className="score-row">
                  <span>Phishing Score</span>

                  <strong>
                    {data.phishing_score}%
                  </strong>
                </div>

                <div className="bar">
                  <div
                    className="bar-fill"
                    style={{
                      width: `${toPercent(
                        data.phishing_score
                      )}%`
                    }}
                  />
                </div>
              </div>

              {!isEmail &&
                data.model_score !== undefined && (
                  <div className="score-item">
                    <div className="score-row">
                      <span>Model Score</span>

                      <strong>
                        {data.model_score}%
                      </strong>
                    </div>

                    <div className="bar">
                      <div
                        className="bar-fill"
                        style={{
                          width: `${toPercent(
                            data.model_score
                          )}%`
                        }}
                      />
                    </div>
                  </div>
                )}
            </div>

            <div className="message-box">
              <span>
                Analyzed {isEmail ? "email" : "message"}
              </span>

              <p>
                {isEmail ? data.email : data.message}
              </p>
            </div>
          </>
        )}

        {isEmail && (
          <p className="result-warning">
            ⚠️ This email model was trained using an international
            English-language dataset. Pakistani-specific email
            coverage has not yet been established.
          </p>
        )}

        {!isEmail && !isScreenshot && (
          <p className="result-warning">
            ⚠️ AI predictions can be incorrect. Do not rely on this
            result alone when deciding whether a message is safe.
          </p>
        )}
      </div>
    );
  }

  /* ---------- SMS scanner ---------- */

  function renderSmsScanner() {
    return (
      <section className="content-card scanner-card">
        <div className="scanner-head">
          <div className="scanner-head-icon">💬</div>

          <div>
            <h2>Scam SMS Scanner</h2>

            <p>
              Analyze suspicious SMS messages and WhatsApp text
              using the appropriate message detection model.
            </p>
          </div>
        </div>

        <div className="sms-language-selector">
          <label htmlFor="smsLanguage">
            Select Message Language / Model
          </label>

          <select
            id="smsLanguage"
            value={smsLanguage}
            onChange={(e) => {
              setSmsLanguage(e.target.value);
              setResult(null);
              setError("");
            }}
          >
            <option value="pakistan">
              Pakistan SMS (Urdu / Roman Urdu)
            </option>

            <option value="english">
              English SMS (UCI Dataset)
            </option>
          </select>

          <p>
            {smsLanguage === "pakistan"
              ? "Using the Pakistan-focused SMS detection model. Urdu-script performance depends on its training data."
              : "Using the English SMS model trained on the UCI SMS Spam Collection."}
          </p>
        </div>

        <label htmlFor="messageInput">
          Enter your message
        </label>

        <div className="textarea-wrap">
          <textarea
            id="messageInput"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={
              smsLanguage === "pakistan"
                ? "Example: Mubarak ho! Apka BISP mein 50000 ka inaam nikla hai..."
                : "Example: Congratulations! You have won a free prize. Call now to claim."
            }
            rows={7}
          />

          <span className="char-count">
            {message.length} characters
          </span>
        </div>

        <div className="scanner-actions">
          <button
            className="primary-button"
            onClick={scanMessage}
            disabled={loading}
          >
            {loading
              ? "Analyzing..."
              : "🔍 Analyze Message"}
          </button>

          <button
            className="secondary-button"
            onClick={() => {
              setMessage("");
              setResult(null);
              setError("");
            }}
          >
            Clear
          </button>
        </div>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        {renderResult(result)}
      </section>
    );
  }

  /* ---------- Email scanner ---------- */

  function renderEmailScanner() {
    return (
      <section className="content-card scanner-card">
        <div className="scanner-head">
          <div className="scanner-head-icon">📧</div>

          <div>
            <h2>Scam Email Scanner</h2>

            <p>
              Analyze email content for potential phishing patterns.
            </p>
          </div>
        </div>

        <label htmlFor="emailInput">
          Enter email content
        </label>

        <div className="textarea-wrap">
          <textarea
            id="emailInput"
            value={emailText}
            onChange={(e) => setEmailText(e.target.value)}
            placeholder="Paste the email text here..."
            rows={9}
          />

          <span className="char-count">
            {emailText.length} characters
          </span>
        </div>

        <div className="scanner-actions">
          <button
            className="primary-button"
            onClick={scanEmail}
            disabled={emailLoading}
          >
            {emailLoading
              ? "Analyzing..."
              : "📧 Analyze Email"}
          </button>

          <button
            className="secondary-button"
            onClick={() => {
              setEmailText("");
              setEmailResult(null);
              setEmailError("");
            }}
          >
            Clear
          </button>
        </div>

        {emailError && (
          <div className="error-message">
            {emailError}
          </div>
        )}

        {renderResult(emailResult, true)}
      </section>
    );
  }

  /* ---------- Screenshot scanner ---------- */

  function renderScreenshotScanner() {
    return (
      <section className="content-card scanner-card">
        <div className="scanner-head">
          <div className="scanner-head-icon">🖼️</div>

          <div>
            <h2>Screenshot Scam Scanner</h2>

            <p>
              Upload a screenshot of a suspicious message, payment
              notification, WhatsApp chat or banking alert.
            </p>
          </div>
        </div>

        <div className="screenshot-upload-area">
          <div className="screenshot-upload-icon">📤</div>

          <h3>Upload Your Screenshot</h3>

          <p>
            Select an image from your device for text extraction and analysis.
          </p>

          <label
            htmlFor="screenshotInput"
            className="upload-button"
          >
            Choose Image
          </label>

          <input
            id="screenshotInput"
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.bmp,.tif,.tiff,image/*"
            onChange={selectScreenshot}
            hidden
          />

          <span className="upload-formats">
            PNG, JPG, JPEG, WEBP, BMP, TIFF · Maximum 10 MB
          </span>
        </div>

        {screenshotFile && (
          <div className="screenshot-preview-card">
            <div className="preview-heading">
              <div>
                <h3>Selected Screenshot</h3>
                <p>{screenshotFile.name}</p>
              </div>

              <button
                className="secondary-button"
                onClick={clearScreenshot}
                disabled={screenshotLoading}
              >
                Remove
              </button>
            </div>

            {screenshotPreview && (
              <div className="screenshot-image-preview">
                <img
                  src={screenshotPreview}
                  alt="Selected screenshot preview"
                  onError={(event) => {
                    event.currentTarget.style.display = "none";
                  }}
                />
              </div>
            )}

            <div className="screenshot-file-info">
              <span>File size</span>

              <strong>
                {(
                  screenshotFile.size /
                  (1024 * 1024)
                ).toFixed(2)} MB
              </strong>
            </div>

            <div className="scanner-actions">
              <button
                className="primary-button"
                onClick={scanScreenshot}
                disabled={screenshotLoading}
              >
                {screenshotLoading
                  ? "Extracting Text & Analyzing..."
                  : "🔍 Scan Screenshot"}
              </button>

              <button
                className="secondary-button"
                onClick={clearScreenshot}
                disabled={screenshotLoading}
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {screenshotError && (
          <div className="error-message">
            {screenshotError}
          </div>
        )}

        {screenshotLoading && (
          <div className="screenshot-loading">
            <div className="loading-spinner" />

            <p>
              Extracting text and analyzing the screenshot.
              Please wait...
            </p>
          </div>
        )}

        {renderResult(
          screenshotResult,
          false,
          true
        )}

        <div className="screenshot-information">
          <h3>How Screenshot Scanning Works</h3>

          <div className="screenshot-info-grid">
            <div>
              <strong>01. Upload</strong>
              <p>Select a screenshot from your device.</p>
            </div>

            <div>
              <strong>02. OCR Extraction</strong>
              <p>
                Tesseract extracts readable English and Urdu text.
              </p>
            </div>

            <div>
              <strong>03. AI Analysis</strong>
              <p>
                Both Pakistan SMS and English SMS detection models
                analyze the extracted text.
              </p>
            </div>

            <div>
              <strong>04. Results</strong>
              <p>
                Review both model predictions, risk levels
                and extracted text.
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  /* ---------- PDF scanner ---------- */

  function renderPdfScanner() {
    return (
      <section className="content-card scanner-card">
        <div className="scanner-head">
          <div className="scanner-head-icon">📄</div>
          <div>
            <h2>PDF Scam Scanner</h2>
            <p>
              Upload a PDF message, notice or document. ScamShield extracts its text
              and checks it using both SMS detection models and suspicious-pattern rules.
            </p>
          </div>
        </div>

        <div className="screenshot-upload-area">
          <div className="screenshot-upload-icon">📑</div>
          <h3>Upload Your PDF</h3>
          <p>Select a PDF document from your device for text extraction and analysis.</p>
          <label htmlFor="pdfInput" className="upload-button">Choose PDF</label>
          <input
            id="pdfInput"
            type="file"
            accept=".pdf,application/pdf"
            onChange={selectPdf}
            hidden
          />
          <span className="upload-formats">
            PDF document · Maximum 10 MB · Up to 10 pages are processed
          </span>
        </div>

        {pdfFile && (
          <div className="screenshot-preview-card">
            <div className="preview-heading">
              <div>
                <h3>Selected PDF</h3>
                <p>{pdfFile.name}</p>
              </div>
              <button className="secondary-button" onClick={clearPdf} disabled={pdfLoading}>
                Remove
              </button>
            </div>
            <div className="screenshot-file-info">
              <span>File size</span>
              <strong>{(pdfFile.size / (1024 * 1024)).toFixed(2)} MB</strong>
            </div>
            <div className="scanner-actions">
              <button className="primary-button" onClick={scanPdf} disabled={pdfLoading}>
                {pdfLoading ? "Extracting Text & Analyzing..." : "🔍 Scan PDF"}
              </button>
              <button className="secondary-button" onClick={clearPdf} disabled={pdfLoading}>
                Clear
              </button>
            </div>
          </div>
        )}

        {pdfError && <div className="error-message">{pdfError}</div>}

        {pdfLoading && (
          <div className="screenshot-loading">
            <div className="loading-spinner" />
            <p>Extracting PDF text and analyzing it. Please wait...</p>
          </div>
        )}

        {renderResult(pdfResult, false, false, true)}

        <div className="screenshot-information">
          <h3>How PDF Scanning Works</h3>
          <div className="screenshot-info-grid">
            <div>
              <strong>01. Upload</strong>
              <p>Select a PDF document (maximum 10 MB).</p>
            </div>
            <div>
              <strong>02. Text Extraction</strong>
              <p>Embedded text is extracted; scanned pages use OCR.</p>
            </div>
            <div>
              <strong>03. AI Analysis</strong>
              <p>Both Pakistan SMS and English SMS models analyze the extracted text.</p>
            </div>
            <div>
              <strong>04. Results</strong>
              <p>Review the risk result, model scores and extracted text.</p>
            </div>
          </div>
          <p className="result-warning">
            Note: This feature reuses the SMS text classifiers. It is not a dedicated
            PDF-trained model, and its predictions may be incorrect.
          </p>
        </div>
      </section>
    );
  }

  /* ---------- Scan history ---------- */

  function renderHistory() {
    const filters = [
      "All",
      "SMS",
      "Email",
      "Screenshot",
      "PDF"
    ];

    const countFor = (filter) =>
      filter === "All"
        ? history.length
        : history.filter(
            (item) => (item.type || "SMS") === filter
          ).length;

    const visibleHistory =
      historyFilter === "All"
        ? history
        : history.filter(
            (item) => (item.type || "SMS") === historyFilter
          );

    return (
      <section className="content-card history-card">
        <div className="history-heading">
          <div>
            <h2>Scan History</h2>

            <p>
              Your previously analyzed messages, emails, screenshots and PDFs.
            </p>
          </div>

          {history.length > 0 && (
            <button
              className="danger-outline-button"
              onClick={requestDeleteAll}
            >
              🗑️ Clear All
            </button>
          )}
        </div>

        {history.length > 0 && (
          <div className="history-filters">
            {filters.map((filter) => (
              <button
                key={filter}
                type="button"
                className={`filter-chip ${
                  historyFilter === filter ? "active" : ""
                }`}
                onClick={() => setHistoryFilter(filter)}
              >
                {filter}

                <span>
                  {countFor(filter)}
                </span>
              </button>
            ))}
          </div>
        )}

        {history.length === 0 ? (
          <div className="history-empty">
            <div className="history-empty-icon">📭</div>

            <strong>No scan history yet</strong>

            <p>
              Analyze your first message, email, screenshot or PDF!
            </p>

            <button
              className="primary-button"
              onClick={() => navigateTo("Scanner Home")}
            >
              Start Scanning →
            </button>
          </div>
        ) : visibleHistory.length === 0 ? (
          <div className="history-empty">
            <div className="history-empty-icon">🔎</div>

            <strong>Nothing here</strong>

            <p>
              No {historyFilter} scans in your history.
            </p>
          </div>
        ) : (
          <div className="history-list">
            {visibleHistory.map((item) => {
              const type = item.type || "SMS";

              return (
                <div
                  className={`history-item tone-${getTone(item)}`}
                  key={item.id}
                >
                  <div className="history-top">
                    <div className="history-title">
                      <span className="history-type">
                        {typeIcon(type)} {type}
                      </span>

                      <h3>{item.result}</h3>
                    </div>

                    <div className="history-side">
                      <small>{item.date}</small>

                      <button
                        type="button"
                        className="history-delete"
                        onClick={() => requestDeleteOne(item.id)}
                        aria-label="Delete this scan"
                        title="Delete this scan"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>

                  <p className="history-message">
                    {item.message}
                  </p>

                  <div className="history-chips">
                    <span className="history-risk">
                      Risk: {item.risk_level}
                    </span>

                    {item.phishing_score !== undefined && (
                      <span className="history-risk">
                        Phishing score: {item.phishing_score}%
                      </span>
                    )}

                    {item.language && (
                      <span className="history-risk">
                        Model:{" "}
                        {item.language === "english"
                          ? "English SMS"
                          : "Pakistan SMS"}
                      </span>
                    )}

                    {(type === "Screenshot" || type === "PDF") && (
                      <>
                        {type === "PDF" && item.page_count !== undefined && (
                          <span className="history-risk">Pages: {item.page_count}</span>
                        )}
                        {item.pakistan_sms_analysis && (
                          <span className="history-risk">
                            Pakistan model:{" "}
                            {item.pakistan_sms_analysis.result}
                          </span>
                        )}

                        {item.english_sms_analysis && (
                          <span className="history-risk">
                            English model:{" "}
                            {item.english_sms_analysis.result}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  /* ---------- Settings ---------- */

  function renderSettings() {
    const themeList =
      settings.mode === "dark"
        ? darkThemes
        : lightThemes;

    const themeKey =
      settings.mode === "dark"
        ? "darkTheme"
        : "lightTheme";

    const selectedThemeId =
      settings[themeKey];

    return (
      <section className="settings-page">
        <div className="settings-intro">
          <div className="settings-intro-icon">⚙️</div>

          <div>
            <h2>Personalize Your Experience</h2>

            <p>
              Customize the appearance and behavior of your ScamShield
              dashboard. Your preferences are saved automatically.
            </p>
          </div>
        </div>

        <div className="settings-section">
          <div className="settings-section-heading">
            <div>
              <h3>Appearance Mode</h3>

              <p>
                Choose between a bright or a dark interface.
              </p>
            </div>

            <span className="settings-section-icon">🌗</span>
          </div>

          <div className="mode-switch">
            <button
              type="button"
              className={`mode-option ${
                settings.mode === "light" ? "selected" : ""
              }`}
              onClick={() => updateSetting("mode", "light")}
            >
              <span className="mode-option-icon">☀️</span>

              <span className="mode-option-text">
                <strong>Light Mode</strong>
                <small>
                  Clean and bright for daytime use.
                </small>
              </span>

              <span className="mode-option-check">
                {settings.mode === "light" ? "✓" : ""}
              </span>
            </button>

            <button
              type="button"
              className={`mode-option ${
                settings.mode === "dark" ? "selected" : ""
              }`}
              onClick={() => updateSetting("mode", "dark")}
            >
              <span className="mode-option-icon">🌙</span>

              <span className="mode-option-text">
                <strong>Dark Mode</strong>
                <small>
                  Easy on the eyes in low light.
                </small>
              </span>

              <span className="mode-option-check">
                {settings.mode === "dark" ? "✓" : ""}
              </span>
            </button>
          </div>
        </div>

        <div className="settings-section">
          <div className="settings-section-heading">
            <div>
              <h3>
                {settings.mode === "dark"
                  ? "Dark Themes"
                  : "Light Themes"}
              </h3>

              <p>
                {settings.mode === "dark"
                  ? "Pick the dark color style you like most."
                  : "Pick the light color style you like most."}
              </p>
            </div>

            <span className="settings-section-icon">🎨</span>
          </div>

          <div className="theme-grid">
            {themeList.map((theme) => (
              <button
                type="button"
                key={theme.id}
                className={`theme-card ${
                  selectedThemeId === theme.id ? "selected" : ""
                }`}
                onClick={() =>
                  updateSetting(themeKey, theme.id)
                }
              >
                <div
                  className="theme-preview"
                  style={{
                    "--p-color": theme.color,
                    "--p-bg": theme.bg,
                    "--p-surface": theme.surface,
                    "--p-ink": theme.ink
                  }}
                >
                  <div className="theme-preview-sidebar" />

                  <div className="theme-preview-content">
                    <span />
                    <span />
                    <span />
                  </div>
                </div>

                <div className="theme-card-bottom">
                  <span
                    className="theme-color-dot"
                    style={{
                      background: theme.color
                    }}
                  />

                  <strong>{theme.name}</strong>

                  <span className="theme-check">
                    {selectedThemeId === theme.id ? "✓" : ""}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="settings-section">
          <div className="settings-section-heading">
            <div>
              <h3>Interface Preferences</h3>

              <p>
                Control the way the dashboard responds.
              </p>
            </div>

            <span className="settings-section-icon">✨</span>
          </div>

          <div className="settings-options">
            <div className="setting-option">
              <div className="setting-option-icon">🖱️</div>

              <div className="setting-option-text">
                <strong>Hover Effects</strong>

                <p>
                  Enable interactive effects when hovering over buttons and cards.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings.hoverEffects}
                className={`setting-switch ${
                  settings.hoverEffects ? "on" : ""
                }`}
                onClick={() =>
                  updateSetting(
                    "hoverEffects",
                    !settings.hoverEffects
                  )
                }
              >
                <span />
              </button>
            </div>

            <div className="setting-option">
              <div className="setting-option-icon">🎞️</div>

              <div className="setting-option-text">
                <strong>Animations</strong>

                <p>
                  Enable smooth transitions and interface animations.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings.animations}
                className={`setting-switch ${
                  settings.animations ? "on" : ""
                }`}
                onClick={() =>
                  updateSetting(
                    "animations",
                    !settings.animations
                  )
                }
              >
                <span />
              </button>
            </div>

            <div className="setting-option">
              <div className="setting-option-icon">📐</div>

              <div className="setting-option-text">
                <strong>Compact Sidebar</strong>

                <p>
                  Use a narrower sidebar to give more room to the main content.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings.compactSidebar}
                className={`setting-switch ${
                  settings.compactSidebar ? "on" : ""
                }`}
                onClick={() =>
                  updateSetting(
                    "compactSidebar",
                    !settings.compactSidebar
                  )
                }
              >
                <span />
              </button>
            </div>
          </div>
        </div>

        <div className="settings-section">
          <div className="settings-section-heading">
            <div>
              <h3>Display Settings</h3>

              <p>
                Adjust text size and card appearance.
              </p>
            </div>

            <span className="settings-section-icon">🪄</span>
          </div>

          <div className="settings-select-grid">
            <label className="settings-select-card">
              <span className="settings-select-icon">🔤</span>

              <span>
                <strong>Font Size</strong>
                <small>
                  Choose your preferred text size.
                </small>
              </span>

              <select
                value={settings.fontSize}
                onChange={(event) =>
                  updateSetting(
                    "fontSize",
                    event.target.value
                  )
                }
              >
                <option value="small">Small</option>
                <option value="medium">Medium</option>
                <option value="large">Large</option>
              </select>
            </label>

            <label className="settings-select-card">
              <span className="settings-select-icon">▢</span>

              <span>
                <strong>Card Corners</strong>
                <small>
                  Change the shape of cards and panels.
                </small>
              </span>

              <select
                value={settings.cardCorners}
                onChange={(event) =>
                  updateSetting(
                    "cardCorners",
                    event.target.value
                  )
                }
              >
                <option value="soft">Soft</option>
                <option value="rounded">Rounded</option>
                <option value="sharp">Sharp</option>
              </select>
            </label>
          </div>
        </div>

        <div className="settings-footer">
          <div>
            <strong>Restore Default Settings</strong>

            <p>
              Return the interface to its original appearance.
            </p>
          </div>

          <button
            className="reset-settings-button"
            onClick={resetSettings}
          >
            ↺ Reset Settings
          </button>
        </div>

        <p className="settings-saved-note">
          <span>●</span> Your settings are saved automatically on this device.
        </p>
      </section>
    );
  }

  /* ---------- Page routing ---------- */

  function renderPage() {
    switch (activePage) {
      case "Dashboard":
        return renderDashboard();

      case "Scanner Home":
        return renderScannerHome();

      case "Scam SMS":
        return renderSmsScanner();

      case "Scam Email":
        return renderEmailScanner();

      case "Screenshot Scanner":
        return renderScreenshotScanner();

      case "PDF Scanner":
        return renderPdfScanner();

      case "Scan History":
        return renderHistory();

      case "Settings":
        return renderSettings();

      default:
        return (
          <section className="content-card coming-soon">
            <div className="reminder-icon">🚧</div>

            <h2>{activePage}</h2>

            <p>
              This section will be developed in the next stages
              of ScamShield Pakistan.
            </p>

            <button
              className="primary-button"
              onClick={() => navigateTo("Dashboard")}
            >
              Back to Dashboard
            </button>
          </section>
        );
    }
  }

  const scannerPage = [
    "Scanner Home",
    "Scam SMS",
    "Scam Email",
    "Screenshot Scanner",
    "PDF Scanner"
  ].includes(activePage);

  /* ---------- Main layout ---------- */

  return (
    <div
      className={`app ${
        settings.hoverEffects
          ? "hover-enabled"
          : "hover-disabled"
      } ${
        settings.animations
          ? "animations-enabled"
          : "animations-disabled"
      } ${
        settings.compactSidebar
          ? "compact-sidebar"
          : ""
      }`}
      data-mode={settings.mode}
      data-theme={activeTheme}
      data-font={settings.fontSize}
      data-corners={settings.cardCorners}
    >
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">S</div>

          <div className="brand-text">
            <h2>ScamShield</h2>
            <span>PAKISTAN</span>

            <p className="brand-tagline">
              AI-Powered Scam Detection
            </p>
          </div>
        </div>

        <p className="menu-heading">
          MAIN MENU
        </p>

        <nav>
          <button
            className={`menu-item ${
              activePage === "Dashboard" ? "active" : ""
            }`}
            onClick={() => navigateTo("Dashboard")}
          >
            ◫ &nbsp; Dashboard
          </button>

          <button
            className={`menu-item ${
              scannerPage ? "active" : ""
            }`}
            onClick={() => {
              setScannerExpanded(!scannerExpanded);

              if (!scannerPage) {
                setActivePage("Scanner Home");
              }
            }}
          >
            🔍 &nbsp; Scam Scanner

            <span className="submenu-arrow">
              {scannerExpanded ? "⌄" : "›"}
            </span>
          </button>

          {scannerExpanded && (
            <div className="scanner-submenu">
              <button
                className={`submenu-item ${
                  activePage === "Scam SMS" ? "active" : ""
                }`}
                onClick={() => navigateTo("Scam SMS")}
              >
                💬 &nbsp; Scam SMS
              </button>

              <button
                className={`submenu-item ${
                  activePage === "Scam Email" ? "active" : ""
                }`}
                onClick={() => navigateTo("Scam Email")}
              >
                📧 &nbsp; Scam Email
              </button>

              <button
                className={`submenu-item ${
                  activePage === "Screenshot Scanner"
                    ? "active"
                    : ""
                }`}
                onClick={() =>
                  navigateTo("Screenshot Scanner")
                }
              >
                🖼️ &nbsp; Screenshot Scanner
              </button>

              <button
                className={`submenu-item ${
                  activePage === "PDF Scanner" ? "active" : ""
                }`}
                onClick={() => navigateTo("PDF Scanner")}
              >
                📄 &nbsp; PDF Scanner
              </button>
            </div>
          )}

          <button
            className={`menu-item ${
              activePage === "Scan History" ? "active" : ""
            }`}
            onClick={() => navigateTo("Scan History")}
          >
            ▤ &nbsp; Scan History
          </button>

          <button
            className={`menu-item ${
              activePage === "Settings" ? "active" : ""
            }`}
            onClick={() => navigateTo("Settings")}
          >
            ⚙ &nbsp; Settings
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="security-card">
            <span>🛡️</span>

            <h3>Stay Protected</h3>

            <p>
              Think before you click. Stay safe online.
            </p>
          </div>

          <p className="version">
            ScamShield Pakistan v1.0
          </p>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="welcome">
              WELCOME TO SCAMSHIELD
            </p>

            <h1>
              {activePage === "Scanner Home"
                ? "Scam Scanner"
                : activePage}
            </h1>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="mode-toggle"
              onClick={() =>
                updateSetting(
                  "mode",
                  settings.mode === "dark"
                    ? "light"
                    : "dark"
                )
              }
              aria-label={
                settings.mode === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
              title={
                settings.mode === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
            >
              {settings.mode === "dark" ? "☀️" : "🌙"}
            </button>

            <div className="profile">
              <div className="profile-icon">U</div>

              <div>
                <strong>Guest User</strong>
                <p>Pakistan</p>
              </div>
            </div>
          </div>
        </header>

        {renderPage()}
      </main>

      {deleteTarget && (
        <div
          className="modal-overlay"
          onClick={closeDeleteDialog}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="deleteDialogTitle"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-icon">🗑️</div>

            <h3 id="deleteDialogTitle">
              {deleteTarget.type === "all"
                ? "Clear all scan history?"
                : "Delete this scan?"}
            </h3>

            <p>
              {deleteTarget.type === "all"
                ? `This will permanently remove all ${history.length} saved scan${
                    history.length === 1 ? "" : "s"
                  } from this device. This action cannot be undone.`
                : "This scan will be permanently removed from your history. This action cannot be undone."}
            </p>

            {itemToDelete && (
              <div
                className={`modal-preview tone-${getTone(
                  itemToDelete
                )}`}
              >
                <strong>
                  {typeIcon(itemToDelete.type || "SMS")}{" "}
                  {itemToDelete.result}
                </strong>

                <span>
                  {itemToDelete.message}
                </span>
              </div>
            )}

            <div className="modal-actions">
              <button
                className="secondary-button"
                onClick={closeDeleteDialog}
                autoFocus
              >
                Cancel
              </button>

              <button
                className="danger-button"
                onClick={confirmDelete}
              >
                {deleteTarget.type === "all"
                  ? "Yes, Clear All"
                  : "Yes, Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
