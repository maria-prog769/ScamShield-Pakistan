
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

  const [message, setMessage] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [emailText, setEmailText] = useState("");
  const [emailResult, setEmailResult] = useState(null);
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState("");

  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("scamShieldHistory")) || [];
    } catch {
      return [];
    }
  });

  const menuItems = [
    "Dashboard",
    "Scam Scanner",
    "Email Scanner",
    "Scan History",
    "Model Analytics",
    "Settings"
  ];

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
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ message: message.trim() })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to scan this message.");
      }

      setResult(data);

      saveHistory({
        ...data,
        type: "SMS / Message",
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
          headers: {
            "Content-Type": "application/json"
          },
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
        message: data.email || emailText.trim(),
        type: "Email",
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
              Analyze suspicious messages and emails to identify
              potential online fraud using Artificial Intelligence.
            </p>
            <button
              className="primary-button"
              onClick={() => setActivePage("Scam Scanner")}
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
            <p>Messages and emails analyzed</p>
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
              <button onClick={() => setActivePage("Scam Scanner")}>
                <span>🔍</span>
                <div>
                  <strong>Scan a Message</strong>
                  <p>Check suspicious SMS and WhatsApp text</p>
                </div>
                <b>→</b>
              </button>

              <button onClick={() => setActivePage("Email Scanner")}>
                <span>📧</span>
                <div>
                  <strong>Scan an Email</strong>
                  <p>Check suspicious email content</p>
                </div>
                <b>→</b>
              </button>

              <button onClick={() => setActivePage("Scan History")}>
                <span>📋</span>
                <div>
                  <strong>View Scan History</strong>
                  <p>Review your previous scans</p>
                </div>
                <b>→</b>
              </button>

              <button onClick={() => setActivePage("Model Analytics")}>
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

  function renderScanner() {
    return (
      <section className="content-card scanner-card">
        <div className="scanner-head">
          <div className="scanner-head-icon">🔍</div>
          <div>
            <h2>AI Scam Scanner</h2>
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

        {result && (
          <div className={`scan-result tone-${getTone(result)}`}>
            <div className="result-top">
              <div>
                <span className="result-kicker">Analysis Result</span>
                <h2 className={
                  result.prediction === 1 ? "scam-result" : "legitimate-result"
                }>
                  {result.result}
                </h2>
              </div>
              <span className="risk-badge">{result.risk_level} Risk</span>
            </div>

            <div className="score-grid">
              <div className="score-item">
                <div className="score-row">
                  <span>Phishing Score</span>
                  <strong>{result.phishing_score}%</strong>
                </div>
                <div className="bar">
                  <div
                    className="bar-fill"
                    style={{ width: `${toPercent(result.phishing_score)}%` }}
                  />
                </div>
              </div>

              <div className="score-item">
                <div className="score-row">
                  <span>Model Score</span>
                  <strong>{result.model_score}%</strong>
                </div>
                <div className="bar">
                  <div
                    className="bar-fill"
                    style={{ width: `${toPercent(result.model_score)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="message-box">
              <span>Analyzed message</span>
              <p>{result.message}</p>
            </div>

            <p className="result-warning">
              ⚠️ AI predictions can be incorrect. Do not rely on this
              result alone when deciding whether a message is safe.
            </p>
          </div>
        )}
      </section>
    );
  }

  function renderEmailScanner() {
    return (
      <section className="content-card scanner-card">
        <div className="scanner-head">
          <div className="scanner-head-icon">📧</div>
          <div>
            <h2>AI Email Phishing Scanner</h2>
            <p>
              Paste the content of an email to check whether it
              contains potential phishing patterns.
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

        {emailError && (
          <div className="error-message">{emailError}</div>
        )}

        {emailResult && (
          <div className={`scan-result tone-${getTone(emailResult)}`}>
            <div className="result-top">
              <div>
                <span className="result-kicker">Email Analysis Result</span>
                <h2 className={
                  emailResult.prediction === 1
                    ? "scam-result"
                    : "legitimate-result"
                }>
                  {emailResult.result}
                </h2>
              </div>

              <span className="risk-badge">
                {emailResult.risk_level} Risk
              </span>
            </div>

            <div className="score-grid">
              <div className="score-item">
                <div className="score-row">
                  <span>Phishing Score</span>
                  <strong>{emailResult.phishing_score}%</strong>
                </div>
                <div className="bar">
                  <div
                    className="bar-fill"
                    style={{
                      width: `${toPercent(emailResult.phishing_score)}%`
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="message-box">
              <span>Analyzed email</span>
              <p>{emailResult.email}</p>
            </div>

            <p className="result-warning">
              ⚠️ This email model was trained using an international
              English-language dataset. Pakistani-specific email coverage
              has not yet been established. AI predictions can be incorrect.
            </p>
          </div>
        )}
      </section>
    );
  }

  function renderHistory() {
    return (
      <section className="content-card">
        <div className="history-heading">
          <div>
            <h2>Scan History</h2>
            <p>Your previously analyzed messages and emails.</p>
          </div>

          {history.length > 0 && (
            <button className="secondary-button" onClick={clearHistory}>
              Clear History
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="history-empty">
            No scan history yet. Analyze your first message or email!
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
                    <span>{item.type || "SMS / Message"}</span>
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

      case "Scam Scanner":
        return renderScanner();

      case "Email Scanner":
        return renderEmailScanner();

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
              onClick={() => setActivePage("Dashboard")}
            >
              Back to Dashboard
            </button>
          </section>
        );
    }
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">S</div>
          <div className="brand-text">
            <h2>ScamShield</h2>
            <span>PAKISTAN</span>
          </div>
        </div>

        <p className="menu-heading">MAIN MENU</p>

        <nav>
          {menuItems.map((item) => (
            <button
              key={item}
              className={`menu-item ${activePage === item ? "active" : ""}`}
              onClick={() => setActivePage(item)}
            >
              {item}
            </button>
          ))}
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
            <h1>{activePage}</h1>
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
