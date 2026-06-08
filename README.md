# 🎮 Connect 4 — Web Edition

A web-based Connect 4 game with real-time multiplayer and single-player vs bot support. Rebuilt from a Java/JavaFX desktop app into a full-stack web application.

## Features

- **Play vs Bot** — Minimax AI with alpha-beta pruning (depth 6)
- **Play vs Human** — Real-time matchmaking via WebSockets
- **In-game chat** — For human vs human matches
- **Responsive** — Works on desktop and mobile

## Tech Stack

| Layer | Tech |
|---|---|
| Frontend | React + Vite |
| Backend | Node.js + `ws` |
| Protocol | WebSockets (JSON messages) |
| Deployment | Docker + Render |

## Running Locally

```bash
# Clone and start
docker-compose up --build
```

App runs at **http://localhost**
Server runs at **ws://localhost:8080**

## WebSocket Protocol

| Message | Direction | Payload |
|---|---|---|
| `LOGIN` | Client → Server | `{ username }` |
| `LOGIN_SUCCESS` | Server → Client | — |
| `LOGIN_ERROR` | Server → Client | `{ reason }` |
| `PLAY_BOT` | Client → Server | — |
| `PLAY_HUMAN` | Client → Server | — |
| `WAITING` | Server → Client | — |
| `START` | Server → Client | `{ token, opponent }` |
| `MOVE` | Both | `{ col, row, token }` |
| `WINNER` | Server → Client | `{ token }` |
| `DRAW` | Server → Client | — |
| `CHAT` | Both | `{ message }` |
| `OPPONENT_LEFT` | Server → Client | — |

## Deployment

Backend → Render Web Service (Node, Root: `server`)
Frontend → Render Static Site or Web Service (Root: `client`)

Set `VITE_WS_URL` env var on the frontend to point to your deployed backend WebSocket URL.
