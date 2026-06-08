import { useState, useCallback } from "react";
import { useSocket } from "./hooks/useSocket";
import LoginPage from "./pages/LoginPage";
import LobbyPage from "./pages/LobbyPage";
import GamePage from "./pages/GamePage";
import "./App.css";

const EMPTY_BOARD = () => Array.from({ length: 6 }, () => Array(7).fill(null));

export default function App() {
  const [screen, setScreen] = useState("login"); // login | lobby | waiting | game | over
  const [username, setUsername] = useState("");
  const [gameState, setGameState] = useState({
    board: EMPTY_BOARD(),
    myToken: null,
    opponent: "",
    myTurn: false,
    winner: null,
    draw: false,
    chat: [],
  });

  const handleMessage = useCallback((msg) => {
    switch (msg.type) {
      case "LOGIN_SUCCESS":
        setScreen("lobby");
        break;

      case "LOGIN_ERROR":
        alert(msg.reason || "Login failed");
        break;

      case "WAITING":
        setScreen("waiting");
        break;

      case "START":
        setGameState({
          board: EMPTY_BOARD(),
          myToken: msg.token,
          opponent: msg.opponent,
          myTurn: msg.token === "R",
          winner: null,
          draw: false,
          chat: [],
        });
        setScreen("game");
        break;

      case "MOVE":
        setGameState((prev) => {
          const board = prev.board.map((r) => [...r]);
          board[msg.row][msg.col] = msg.token;
          const nextTurn = msg.token === prev.myToken ? false : true;
          return { ...prev, board, myTurn: nextTurn };
        });
        break;

      case "WINNER":
        setGameState((prev) => ({ ...prev, winner: msg.token, myTurn: false }));
        setScreen("over");
        break;

      case "DRAW":
        setGameState((prev) => ({ ...prev, draw: true, myTurn: false }));
        setScreen("over");
        break;

      case "CHAT":
        setGameState((prev) => ({
          ...prev,
          chat: [...prev.chat, msg.message],
        }));
        break;

      case "OPPONENT_LEFT":
        alert("Your opponent disconnected.");
        setScreen("lobby");
        break;

      case "DISCONNECTED":
        alert("Disconnected from server.");
        setScreen("login");
        break;
    }
  }, []);

  const { send } = useSocket(handleMessage);

  return (
    <div className="app">
      {screen === "login" && (
        <LoginPage
          onLogin={(name) => {
            setUsername(name);
            send("LOGIN", { username: name });
          }}
        />
      )}

      {(screen === "lobby" || screen === "waiting") && (
        <LobbyPage
          username={username}
          waiting={screen === "waiting"}
          onPlayBot={() => send("PLAY_BOT")}
          onPlayHuman={() => send("PLAY_HUMAN")}
          onCancelWait={() => {
            send("CANCEL_WAIT");
            setScreen("lobby");
          }}
        />
      )}

      {(screen === "game" || screen === "over") && (
        <GamePage
          gameState={gameState}
          username={username}
          isOver={screen === "over"}
          onMove={(col) => send("MOVE", { col })}
          onChat={(message) => send("CHAT", { message })}
          onRematch={() => {
            send("REMATCH");
            setScreen("waiting");
          }}
          onLobby={() => setScreen("lobby")}
        />
      )}
    </div>
  );
}
