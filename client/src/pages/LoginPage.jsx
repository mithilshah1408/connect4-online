import { useState } from "react";
import "./LoginPage.css";

export default function LoginPage({ onLogin }) {
  const [name, setName] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed) onLogin(trimmed);
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-logo">🔴🟡</div>
        <h1 className="login-title">Connect 4</h1>
        <p className="login-sub">Multiplayer · Play vs Bot</p>

        <form onSubmit={handleSubmit} className="login-form">
          <input
            className="login-input"
            type="text"
            placeholder="Enter your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={20}
            autoFocus
            required
          />
          <button className="login-btn" type="submit">
            Play
          </button>
        </form>
      </div>
    </div>
  );
}
