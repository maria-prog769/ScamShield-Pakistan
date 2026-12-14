
import { useState } from "react";
import "./App.css";

function getTone(item) {
  if (
    item.result === "Likely Scam" ||
    item.result === "Likely Phishing"
  ) return "danger";

  if (item.risk_level === "Medium") return "warning";
  return "safe";
}

function toPercent(value) {
  const number = Number(value);
  if (Number.isNaN(number)) return 0;
  return Math.min(100, Math.max(0, number));
}

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [scannerExpanded, setScannerExpanded] = useState(false);

  const [message, setMessage] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [emailText, setEmailText] = useState("");
  const [emailResult, setEmailResult] = useState(null);
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState("");

  const [screenshotFile, setScreenshotFile] = useState(null);
  const [screenshotPreview, setScreenshotPreview] = useState("");
  const [screenshotResult, setScreenshotResult] = useState(null);
  const [screenshotLoading, setScreenshotLoading] = useState(false);
  const [screenshotError, setScreenshotError] = useState("");

  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("scamShieldHistory")) || [];
    } catch {
      return [];
    }
  });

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
      item.result === "Likely Safe"
  ).length;

  function navigateTo(page) {
    setActivePage(page);

    if (
      page === "Scanner Home" ||
      page === "Scam SMS" ||
      page === "Scam Email" ||
      page === "Screenshot Scanner"
    ) {
      setScannerExpanded(true);
    }
  }

  function saveHistory(record) {
    setHistory((previousHistory) => {
      const updatedHistory = [record, ...previousHistory];

      try {
        localStorage.setItem(
          "scamShieldHistory",
          JSON.stringify(updatedHistory)
        );
      } catch {
        console.error("Could not save scan history.");
      }

      return updatedHistory;
    });
  }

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
      const response = await fetch("http://127.0.0.1:5000/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: message.trim() })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to scan this message.");
      }

      setResult(data);

      saveHistory({
        ...data,
        type: "SMS",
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

  async function scanEmail() {
    if (!emailText.trim()) {
      setEmailError("Please enter email content before scanning.");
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
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: emailText.trim() })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to scan this email.");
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

  function selectScreenshot(event) {
    const file = event.target.files?.[0];

    setScreenshotError("");
    setScreenshotResult(null);
    setScreenshotFile(null);

    if (!file) return;

    const allowedExtensions = [
      "png", "jpg", "jpeg", "webp", "bmp", "tif", "tiff"
    ];

    const extension = file.name.split(".").pop().toLowerCase();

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
      setScreenshotError("Image size must not exceed 10 MB.");
      event.target.value = "";
      return;
    }

    setScreenshotFile(file);

    if (screenshotPreview) {
      URL.revokeObjectURL(screenshotPreview);
    }

    setScreenshotPreview(URL.createObjectURL(file));
  }

  async function scanScreenshot() {
    if (!screenshotFile) {
      setScreenshotError("Please select a screenshot first.");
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
        throw new Error(data.error || "Unable to scan this screenshot.");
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

    const input = document.getElementById("screenshotInput");
    if (input) input.value = "";
  }

  function clearHistory() {
    if (window.confirm("Are you sure you want to clear all scan history?")) {
      setHistory([]);
      localStorage.removeItem("scamShieldHistory");
    }
  }

  function renderDashboard() {
    return (
      <>
        <section className="hero">
          <div className="hero-content">
            <span className="hero-label">YOUR DIGITAL SAFETY PARTNER</span>
            <h2>Stay one step ahead of scams.</h2>
            <p>
              Analyze suspicious messages, emails and screenshots
              to identify potential online fraud using Artificial Intelligence.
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
              <button onClick={() => navigateTo("Scanner Home")}>
                <span>🔍</span>
                <div>
                  <strong>Open Scam Scanner</strong>
                  <p>Choose SMS, Email or Screenshot scanning</p>
                </div>
                <b>→</b>
              </button>

              <button onClick={() => navigateTo("Scan History")}>
                <span>📋</span>
                <div>
                  <strong>View Scan History</strong>
                  <p>Review your previous scans</p>
                </div>
                <b>→</b>
              </button>

              <button onClick={() => navigateTo("Model Analytics")}>
                <span>📊</span>
                <div>
                  <strong>Model Analytics</strong>
                  <p>Explore machine learning performance</p>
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
            <p>Analyze SMS and WhatsApp messages for potential scams.</p>
            <span className="scanner-choice-link">Scan a message →</span>
          </button>

          <button
            className="scanner-choice"
            onClick={() => navigateTo("Scam Email")}
          >
            <span className="scanner-choice-icon">📧</span>
            <strong>Scam Email</strong>
            <p>Analyze email content for potential phishing attempts.</p>
            <span className="scanner-choice-link">Scan an email →</span>
          </button>

          <button
            className="scanner-choice"
            onClick={() => navigateTo("Screenshot Scanner")}
          >
            <span className="scanner-choice-icon">🖼️</span>
            <strong>Screenshot Scanner</strong>
            <p>Upload screenshots and extract text for scam analysis.</p>
            <span className="scanner-choice-link">Scan an image →</span>
          </button>
        </div>
      </section>
    );
  }

  function renderResult(data, isEmail = false, isScreenshot = false) {
    if (!data) return null;

    return (
      <div className={`scan-result tone-${getTone(data)}`}>
        <div className="result-top">
          <div>
            <span className="result-kicker">Analysis Result</span>
            <h2 className={
              data.prediction === 1 ? "scam-result" : "legitimate-result"
            }>
              {data.result}
            </h2>
          </div>
          <span className="risk-badge">{data.risk_level} Risk</span>
        </div>

        <div className="score-grid">
          <div className="score-item">
            <div className="score-row">
              <span>Phishing Score</span>
              <strong>{data.phishing_score}%</strong>
            </div>
            <div className="bar">
              <div
                className="bar-fill"
                style={{ width: `${toPercent(data.phishing_score)}%` }}
              />
            </div>
          </div>

          {!isEmail && data.model_score !== undefined && (
            <div className="score-item">
              <div className="score-row">
                <span>Model Score</span>
                <strong>{data.model_score}%</strong>
              </div>
              <div className="bar">
                <div
                  className="bar-fill"
                  style={{ width: `${toPercent(data.model_score)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {isScreenshot ? (
          <>
            <div className="message-box">
              <span>Extracted Text (OCR)</span>
              <p className="extracted-text">{data.extracted_text}</p>
            </div>

            <p className="result-warning">
              ⚠️ Text was extracted using OCR and analyzed by the existing
              SMS model. OCR errors and unsupported language patterns may
              affect the result. This is not a separately trained image model.
            </p>
          </>
        ) : (
          <div className="message-box">
            <span>Analyzed {isEmail ? "email" : "message"}</span>
            <p>{isEmail ? data.email : data.message}</p>
          </div>
        )}

        {isEmail && (
          <p className="result-warning">
            ⚠️ This email model was trained using an international
            English-language dataset. Pakistani-specific email coverage
            has not yet been established.
          </p>
        )}

        {!isEmail && !isScreenshot && (
          <p className="result-warning">
            ⚠️ AI predictions can be incorrect. Do not rely on this result
            alone when deciding whether a message is safe.
          </p>
        )}
      </div>
    );
  }

  function renderSmsScanner() {
    return (
      <section className="content-card scanner-card">
        <div className="scanner-head">
          <div className="scanner-head-icon">💬</div>
          <div>
            <h2>Scam SMS Scanner</h2>
            <p>
              Analyze suspicious SMS messages and WhatsApp text
              using our Pakistan-focused message detection model.
            </p>
          </div>
        </div>

        <label htmlFor="messageInput">Enter your message</label>
        <div className="textarea-wrap">
          <textarea
            id="messageInput"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Example: Mubarak ho! Apka BISP mein 50000 ka inaam nikla hai..."
            rows={7}
          />
          <span className="char-count">{message.length} characters</span>
        </div>

        <div className="scanner-actions">
          <button
            className="primary-button"
            onClick={scanMessage}
            disabled={loading}
          >
            {loading ? "Analyzing..." : "🔍 Analyze Message"}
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

        {error && <div className="error-message">{error}</div>}
        {renderResult(result)}
      </section>
    );
  }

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

        <label htmlFor="emailInput">Enter email content</label>
        <div className="textarea-wrap">
          <textarea
            id="emailInput"
            value={emailText}
            onChange={(e) => setEmailText(e.target.value)}
            placeholder="Paste the email text here..."
            rows={9}
          />
          <span className="char-count">{emailText.length} characters</span>
        </div>

        <div className="scanner-actions">
          <button
            className="primary-button"
            onClick={scanEmail}
            disabled={emailLoading}
          >
            {emailLoading ? "Analyzing..." : "📧 Analyze Email"}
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

        {emailError && <div className="error-message">{emailError}</div>}
        {renderResult(emailResult, true)}
      </section>
    );
  }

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

          <label htmlFor="screenshotInput" className="upload-button">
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
                {(screenshotFile.size / (1024 * 1024)).toFixed(2)} MB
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
          <div className="error-message">{screenshotError}</div>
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

        {renderResult(screenshotResult, false, true)}

        <div className="screenshot-information">
          <h3>How Screenshot Scanning Works</h3>

          <div className="screenshot-info-grid">
            <div>
              <strong>01. Upload</strong>
              <p>Select a screenshot from your device.</p>
            </div>

            <div>
              <strong>02. OCR Extraction</strong>
              <p>Tesseract extracts readable English and Urdu text.</p>
            </div>

            <div>
              <strong>03. AI Analysis</strong>
              <p>The extracted text is analyzed by the existing SMS model.</p>
            </div>

            <div>
              <strong>04. Results</strong>
              <p>Review the prediction, risk level and extracted text.</p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  function renderHistory() {
    return (
      <section className="content-card">
        <div className="history-heading">
          <div>
            <h2>Scan History</h2>
            <p>Your previously analyzed messages, emails and screenshots.</p>
          </div>

          {history.length > 0 && (
            <button className="secondary-button" onClick={clearHistory}>
              Clear History
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="history-empty">
            No scan history yet. Analyze your first message, email or screenshot!
          </div>
        ) : (
          <div className="history-list">
            {history.map((item) => (
              <div
                className={`history-item tone-${getTone(item)}`}
                key={item.id}
              >
                <div className="history-top">
                  <div>
                    <span>{item.type || "SMS"}</span>
                    <h3>{item.result}</h3>
                  </div>
                  <small>{item.date}</small>
                </div>

                <p className="history-message">{item.message}</p>

                <span className="history-risk">
                  Risk: {item.risk_level}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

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

      case "Scan History":
        return renderHistory();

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
    "Screenshot Scanner"
  ].includes(activePage);

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">S</div>

          <div className="brand-text">
            <h2>ScamShield</h2>
            <span>PAKISTAN</span>
            <p className="brand-tagline">AI-Powered Scam Detection</p>
          </div>
        </div>

        <p className="menu-heading">MAIN MENU</p>

        <nav>
          <button
            className={`menu-item ${activePage === "Dashboard" ? "active" : ""}`}
            onClick={() => navigateTo("Dashboard")}
          >
            ◫ &nbsp; Dashboard
          </button>

          <button
            className={`menu-item ${scannerPage ? "active" : ""}`}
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
                className={`submenu-item ${activePage === "Scam SMS" ? "active" : ""}`}
                onClick={() => navigateTo("Scam SMS")}
              >
                💬 &nbsp; Scam SMS
              </button>

              <button
                className={`submenu-item ${activePage === "Scam Email" ? "active" : ""}`}
                onClick={() => navigateTo("Scam Email")}
              >
                📧 &nbsp; Scam Email
              </button>

              <button
                className={`submenu-item ${activePage === "Screenshot Scanner" ? "active" : ""}`}
                onClick={() => navigateTo("Screenshot Scanner")}
              >
                🖼️ &nbsp; Screenshot Scanner
              </button>
            </div>
          )}

          <button
            className={`menu-item ${activePage === "Scan History" ? "active" : ""}`}
            onClick={() => navigateTo("Scan History")}
          >
            ▤ &nbsp; Scan History
          </button>

          <button
            className={`menu-item ${activePage === "Model Analytics" ? "active" : ""}`}
            onClick={() => navigateTo("Model Analytics")}
          >
            ▥ &nbsp; Model Analytics
          </button>

          <button
            className={`menu-item ${activePage === "Settings" ? "active" : ""}`}
            onClick={() => navigateTo("Settings")}
          >
            ⚙ &nbsp; Settings
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="security-card">
            <span>🛡️</span>
            <h3>Stay Protected</h3>
            <p>Think before you click. Stay safe online.</p>
          </div>

          <p className="version">ScamShield Pakistan v1.0</p>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="welcome">WELCOME TO SCAMSHIELD</p>
            <h1>
              {activePage === "Scanner Home"
                ? "Scam Scanner"
                : activePage}
            </h1>
          </div>

          <div className="profile">
            <div className="profile-icon">U</div>
            <div>
              <strong>Guest User</strong>
              <p>Pakistan</p>
            </div>
          </div>
        </header>

        {renderPage()}
      </main>
    </div>
  );
}

export default App;
