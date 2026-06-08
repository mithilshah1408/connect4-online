const { WebSocketServer, WebSocket } = require("ws");

const PORT = process.env.PORT || 8080;
const wss = new WebSocketServer({ port: PORT });

// ─── Game Logic (ported from ConnectFourGame.java) ────────────────────────────

class Board {
  constructor() {
    this.grid = Array.from({ length: 6 }, () => Array(7).fill(null));
  }

  drop(col, token) {
    if (col < 0 || col >= 7) return -1;
    for (let r = 5; r >= 0; r--) {
      if (this.grid[r][col] === null) {
        this.grid[r][col] = token;
        return r;
      }
    }
    return -1; // column full
  }

  checkWin(r, c) {
    const t = this.grid[r][c];
    if (!t) return false;
    const dirs = [[1,0],[0,1],[1,1],[1,-1]];
    for (const [dr, dc] of dirs) {
      let cnt = 1;
      cnt += this.countDir(r, c,  dr,  dc, t);
      cnt += this.countDir(r, c, -dr, -dc, t);
      if (cnt >= 4) return true;
    }
    return false;
  }

  countDir(r, c, dr, dc, t) {
    let cnt = 0;
    let i = r + dr, j = c + dc;
    while (i >= 0 && i < 6 && j >= 0 && j < 7 && this.grid[i][j] === t) {
      cnt++; i += dr; j += dc;
    }
    return cnt;
  }

  isDraw() {
    return this.grid[0].every(cell => cell !== null);
  }

  clone() {
    const b = new Board();
    b.grid = this.grid.map(row => [...row]);
    return b;
  }
}

// ─── Bot (Minimax with Alpha-Beta) ───────────────────────────────────────────

const BOT_TOKEN = "Y";
const HUMAN_TOKEN = "R";
const MAX_DEPTH = 6;

function scoreWindow(window, token) {
  const opp = token === BOT_TOKEN ? HUMAN_TOKEN : BOT_TOKEN;
  const tokenCount = window.filter(c => c === token).length;
  const emptyCount = window.filter(c => c === null).length;
  const oppCount   = window.filter(c => c === opp).length;

  if (tokenCount === 4) return 100;
  if (tokenCount === 3 && emptyCount === 1) return 5;
  if (tokenCount === 2 && emptyCount === 2) return 2;
  if (oppCount === 3 && emptyCount === 1) return -4;
  return 0;
}

function scoreBoard(board, token) {
  let score = 0;
  const g = board.grid;

  // center preference
  const centerCol = g.map(r => r[3]);
  score += centerCol.filter(c => c === token).length * 3;

  // horizontal
  for (let r = 0; r < 6; r++)
    for (let c = 0; c < 4; c++)
      score += scoreWindow([g[r][c], g[r][c+1], g[r][c+2], g[r][c+3]], token);

  // vertical
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 7; c++)
      score += scoreWindow([g[r][c], g[r+1][c], g[r+2][c], g[r+3][c]], token);

  // diagonal \
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++)
      score += scoreWindow([g[r][c], g[r+1][c+1], g[r+2][c+2], g[r+3][c+3]], token);

  // diagonal /
  for (let r = 3; r < 6; r++)
    for (let c = 0; c < 4; c++)
      score += scoreWindow([g[r][c], g[r-1][c+1], g[r-2][c+2], g[r-3][c+3]], token);

  return score;
}

function getValidCols(board) {
  return [0,1,2,3,4,5,6].filter(c => board.grid[0][c] === null);
}

function isTerminal(board) {
  if (board.isDraw()) return true;
  for (let r = 0; r < 6; r++)
    for (let c = 0; c < 7; c++)
      if (board.grid[r][c] && board.checkWin(r, c)) return true;
  return false;
}

function minimax(board, depth, alpha, beta, maximizing) {
  const valid = getValidCols(board);
  const terminal = isTerminal(board);

  if (depth === 0 || terminal) {
    if (terminal) {
      // check who won
      for (let r = 0; r < 6; r++)
        for (let c = 0; c < 7; c++) {
          if (board.grid[r][c] === BOT_TOKEN && board.checkWin(r, c)) return [null, 1000000];
          if (board.grid[r][c] === HUMAN_TOKEN && board.checkWin(r, c)) return [null, -1000000];
        }
      return [null, 0]; // draw
    }
    return [null, scoreBoard(board, BOT_TOKEN)];
  }

  // prefer center columns
  const orderedCols = valid.sort((a, b) => Math.abs(a - 3) - Math.abs(b - 3));

  if (maximizing) {
    let best = -Infinity, bestCol = orderedCols[0];
    for (const col of orderedCols) {
      const b2 = board.clone();
      b2.drop(col, BOT_TOKEN);
      const [, score] = minimax(b2, depth - 1, alpha, beta, false);
      if (score > best) { best = score; bestCol = col; }
      alpha = Math.max(alpha, best);
      if (alpha >= beta) break;
    }
    return [bestCol, best];
  } else {
    let best = Infinity, bestCol = orderedCols[0];
    for (const col of orderedCols) {
      const b2 = board.clone();
      b2.drop(col, HUMAN_TOKEN);
      const [, score] = minimax(b2, depth - 1, alpha, beta, true);
      if (score < best) { best = score; bestCol = col; }
      beta = Math.min(beta, best);
      if (alpha >= beta) break;
    }
    return [bestCol, best];
  }
}

function getBotMove(board) {
  const [col] = minimax(board, MAX_DEPTH, -Infinity, Infinity, true);
  return col;
}

// ─── Server State ─────────────────────────────────────────────────────────────

const clients = new Map();   // ws -> { username, match }
const waiting = [];          // queue of ws waiting for opponent

function send(ws, type, payload = {}) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type, ...payload }));
  }
}

function broadcast(match, type, payload = {}) {
  send(match.red, type, payload);
  send(match.yellow, type, payload);
}

// ─── Game Session ─────────────────────────────────────────────────────────────

function createMatch(ws1, ws2, isBotMatch = false) {
  const board = new Board();
  const match = { red: ws1, yellow: ws2, board, turn: ws1, isBotMatch };

  clients.get(ws1).match = match;
  if (!isBotMatch) clients.get(ws2).match = match;

  const p1name = clients.get(ws1).username;
  const p2name = isBotMatch ? "Bot" : clients.get(ws2).username;

  send(ws1, "START", { token: "R", opponent: p2name });
  if (!isBotMatch) send(ws2, "START", { token: "Y", opponent: p1name });

  log(`New game: ${p1name} (R) vs ${p2name} (Y)${isBotMatch ? " [BOT]" : ""}`);
  return match;
}

function handleMove(ws, col) {
  const client = clients.get(ws);
  if (!client || !client.match) return;

  const match = client.match;
  if (match.turn !== ws) { send(ws, "INVALID"); return; }

  const token = ws === match.red ? "R" : "Y";
  const row = match.board.drop(col, token);
  if (row === -1) { send(ws, "INVALID"); return; }

  // broadcast move to both (or just player if bot match)
  send(match.red, "MOVE", { col, row, token });
  if (!match.isBotMatch) send(match.yellow, "MOVE", { col, row, token });

  if (match.board.checkWin(row, col)) {
    send(match.red, "WINNER", { token });
    if (!match.isBotMatch) send(match.yellow, "WINNER", { token });
    log(`Game over. Winner: ${token}`);
    client.match = null;
    return;
  }

  if (match.board.isDraw()) {
    send(match.red, "DRAW");
    if (!match.isBotMatch) send(match.yellow, "DRAW");
    client.match = null;
    return;
  }

  // switch turn
  match.turn = match.turn === match.red ? match.yellow : match.red;

  // if bot match and now bot's turn
  if (match.isBotMatch && match.turn === match.yellow) {
    setTimeout(() => botMove(match), 400);
  }
}

function botMove(match) {
  const col = getBotMove(match.board);
  const row = match.board.drop(col, "Y");
  if (row === -1) return;

  send(match.red, "MOVE", { col, row, token: "Y" });

  if (match.board.checkWin(row, col)) {
    send(match.red, "WINNER", { token: "Y" });
    const client = clients.get(match.red);
    if (client) client.match = null;
    return;
  }

  if (match.board.isDraw()) {
    send(match.red, "DRAW");
    const client = clients.get(match.red);
    if (client) client.match = null;
    return;
  }

  match.turn = match.red;
}

// ─── WebSocket Handlers ───────────────────────────────────────────────────────

wss.on("connection", (ws) => {
  clients.set(ws, { username: null, match: null });

  ws.on("message", (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    const { type, ...data } = msg;
    const client = clients.get(ws);

    switch (type) {
      case "LOGIN": {
        const name = (data.username || "").trim();
        if (!name) { send(ws, "LOGIN_ERROR", { reason: "Name required" }); return; }
        const taken = [...clients.values()].some(c => c.username === name);
        if (taken) { send(ws, "LOGIN_ERROR", { reason: "Username taken" }); return; }
        client.username = name;
        send(ws, "LOGIN_SUCCESS");
        log(`${name} logged in`);
        break;
      }

      case "PLAY_BOT": {
        if (!client.username) return;
        createMatch(ws, null, true);
        break;
      }

      case "PLAY_HUMAN": {
        if (!client.username) return;
        // remove if already in queue
        const idx = waiting.indexOf(ws);
        if (idx !== -1) waiting.splice(idx, 1);

        if (waiting.length > 0) {
          const opponent = waiting.shift();
          createMatch(opponent, ws, false);
        } else {
          waiting.push(ws);
          send(ws, "WAITING");
          log(`${client.username} waiting for opponent`);
        }
        break;
      }

      case "CANCEL_WAIT": {
        const idx = waiting.indexOf(ws);
        if (idx !== -1) waiting.splice(idx, 1);
        break;
      }

      case "MOVE": {
        handleMove(ws, parseInt(data.col));
        break;
      }

      case "CHAT": {
        if (!client.match || !client.username) return;
        const match = client.match;
        if (!match.isBotMatch) {
          broadcast(match, "CHAT", { message: `${client.username}: ${data.message}` });
        }
        break;
      }

      case "REMATCH": {
        // put back in queue or restart bot
        if (client.match?.isBotMatch) {
          createMatch(ws, null, true);
        } else {
          waiting.push(ws);
          send(ws, "WAITING");
        }
        break;
      }
    }
  });

  ws.on("close", () => {
    const client = clients.get(ws);
    if (!client) return;

    log(`${client.username || "unknown"} disconnected`);

    // remove from waiting queue
    const idx = waiting.indexOf(ws);
    if (idx !== -1) waiting.splice(idx, 1);

    // notify opponent
    if (client.match && !client.match.isBotMatch) {
      const opp = client.match.red === ws ? client.match.yellow : client.match.red;
      send(opp, "OPPONENT_LEFT");
      const oppClient = clients.get(opp);
      if (oppClient) oppClient.match = null;
    }

    clients.delete(ws);
  });
});

function log(msg) { console.log(`[Server] ${msg}`); }

log(`Connect-4 WebSocket server running on :${PORT}`);
