import { useState, useRef, useEffect } from "react";
import "./GamePage.css";

const TOKEN_EMOJI = { R: "🔴", Y: "🟡" };
const TOKEN_COLOR = { R: "#ef4444", Y: "#eab308" };

export default function GamePage({
  gameState, username, isOver,
  onMove, onChat, onRematch, onLobby
}) {
  const { board, myToken, opponent, myTurn, winner, draw, chat } = gameState;
  const [chatInput, setChatInput] = useState("");
  const [hoverCol, setHoverCol] = useState(null);
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat]);

  const handleCellClick = (col) => {
    if (!myTurn || isOver) return;
    onMove(col);
  };

  const handleChat = (e) => {
    e.preventDefault();
    if (chatInput.trim()) {
      onChat(chatInput.trim());
      setChatInput("");
    }
  };

  const statusText = () => {
    if (draw) return "It's a draw!";
    if (winner) return winner === myToken ? "🎉 You win!" : "😞 You lose!";
    return myTurn ? "Your turn" : `${opponent}'s turn`;
  };

  const statusColor = () => {
    if (draw) return "#6b7280";
    if (winner) return winner === myToken ? "#22c55e" : "#ef4444";
    return myTurn ? TOKEN_COLOR[myToken] : "#6b7280";
  };

  return (
    <div className="game-container">
      <div className="game-main">

        {/* Header */}
        <div className="game-header">
          <div className="game-players">
            <span className="player-tag" style={{ color: TOKEN_COLOR.R }}>
              🔴 {myToken === "R" ? username : opponent}
            </span>
            <span className="vs">vs</span>
            <span className="player-tag" style={{ color: TOKEN_COLOR.Y }}>
              🟡 {myToken === "Y" ? username : opponent}
            </span>
          </div>
          <div className="game-status" style={{ color: statusColor() }}>
            {statusText()}
          </div>
        </div>

        {/* Board */}
        <div className="board-wrapper">
          {/* Column hover indicators */}
          <div className="col-indicators">
            {Array(7).fill(null).map((_, c) => (
              <div
                key={c}
                className="col-indicator"
                style={{ opacity: hoverCol === c && myTurn && !isOver ? 1 : 0 }}
              >
                {TOKEN_EMOJI[myToken]}
              </div>
            ))}
          </div>

          {/* Grid */}
          <div className="board">
            {board.map((row, r) =>
              row.map((cell, c) => (
                <div
                  key={`${r}-${c}`}
                  className={`cell ${myTurn && !isOver ? "clickable" : ""}`}
                  onClick={() => handleCellClick(c)}
                  onMouseEnter={() => setHoverCol(c)}
                  onMouseLeave={() => setHoverCol(null)}
                >
                  <div
                    className={`token ${cell ? "filled" : ""}`}
                    style={{ background: cell ? TOKEN_COLOR[cell] : "white" }}
                  />
                </div>
              ))
            )}
          </div>
        </div>

        {/* Game Over actions */}
        {isOver && (
          <div className="game-over-actions">
            <button className="action-btn rematch" onClick={onRematch}>
              🔄 Rematch
            </button>
            <button className="action-btn lobby" onClick={onLobby}>
              🏠 Lobby
            </button>
          </div>
        )}
      </div>

      {/* Chat — only show in human vs human */}
      {opponent !== "Bot" && (
        <div className="chat-panel">
          <div className="chat-title">Chat</div>
          <div className="chat-messages">
            {chat.map((m, i) => <div key={i} className="chat-msg">{m}</div>)}
            <div ref={chatEndRef} />
          </div>
          <form className="chat-form" onSubmit={handleChat}>
            <input
              className="chat-input"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Say something…"
              maxLength={200}
            />
            <button className="chat-send" type="submit">Send</button>
          </form>
        </div>
      )}
    </div>
  );
}
