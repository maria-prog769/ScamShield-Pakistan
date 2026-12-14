
import { useState } from "react";
import "./App.css";

function App() {
  const [activePage, setActivePage] = useState("Dashboard");

  const menuItems = [
    "Dashboard",
    "Scam Scanner",
    "Scan History",
    "BFS & DFS Explorer",
    "Model Analytics",
    "Settings"
  ];

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">S</div>
          <div>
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

        {activePage === "Dashboard" ? (
          <>
            <section className="hero">
              <div>
                <span className="hero-label">YOUR DIGITAL SAFETY PARTNER</span>
                <h2>Stay one step ahead of scams.</h2>
                <p>
                  Analyze suspicious messages and identify potential
                  online fraud using Artificial Intelligence.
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
                <h2>0</h2>
                <p>Messages analyzed</p>
              </div>

              <div className="stat-card">
                <span>Likely Scams</span>
                <h2>0</h2>
                <p>Potential threats</p>
              </div>

              <div className="stat-card">
                <span>Suspicious</span>
                <h2>0</h2>
                <p>Need more attention</p>
              </div>

              <div className="stat-card">
                <span>Likely Legitimate</span>
                <h2>0</h2>
                <p>Lower-risk messages</p>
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
                      <p>Check suspicious text messages</p>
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
        ) : (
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
        )}
      </main>
    </div>
  );
}

export default App;
