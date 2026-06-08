import "./LobbyPage.css";

export default function LobbyPage({ username, waiting, onPlayBot, onPlayHuman, onCancelWait }) {
  return (
    <div className="lobby-container">
      <div className="lobby-card">
        <div className="lobby-logo">🔴🟡</div>
        <h1 className="lobby-title">Connect 4</h1>
        <p className="lobby-welcome">Hey, <strong>{username}</strong>!</p>

        {waiting ? (
          <div className="lobby-waiting">
            <div className="spinner" />
            <p>Looking for an opponent…</p>
            <button className="lobby-btn cancel" onClick={onCancelWait}>
              Cancel
            </button>
          </div>
        ) : (
          <div className="lobby-buttons">
            <button className="lobby-btn bot" onClick={onPlayBot}>
              🤖 Play vs Bot
            </button>
            <button className="lobby-btn human" onClick={onPlayHuman}>
              👤 Play vs Human
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
