const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));
app.get("/health", (_req, res) => res.json({ ok: true, game: "PHANTOM STRIKE" }));

const rooms = new Map();
const cleanName = value => String(value || "Phantom").replace(/[<>]/g, "").trim().slice(0, 16) || "Phantom";
const cleanRoom = value => String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);

function roomSnapshot(room) {
  return [...room.players.values()].map(p => ({
    id: p.id, name: p.name, x: p.x, y: p.y, z: p.z,
    rot: p.rot, hp: p.hp, alive: p.hp > 0
  }));
}

io.on("connection", socket => {
  socket.on("room:create", ({ name } = {}, reply = () => {}) => {
    let code;
    do { code = Math.random().toString(36).slice(2, 8).toUpperCase(); } while (rooms.has(code));
    rooms.set(code, { players: new Map() });
    joinRoom(socket, code, name, reply);
  });

  socket.on("room:join", ({ code, name } = {}, reply = () => {}) => {
    const roomCode = cleanRoom(code);
    if (!rooms.has(roomCode)) return reply({ ok: false, error: "Room not found. Check the code." });
    if (rooms.get(roomCode).players.size >= 2) return reply({ ok: false, error: "This room is full (maximum 2 players)." });
    joinRoom(socket, roomCode, name, reply);
  });

  function joinRoom(sock, code, name, reply) {
    const room = rooms.get(code);
    if (room.players.has(sock.id)) return;
    sock.join(code);
    sock.data.room = code;
    room.players.set(sock.id, {
      id: sock.id, name: cleanName(name), x: room.players.size ? 4 : -4,
      y: 1, z: 0, rot: 0, hp: 100, lastUpdate: 0
    });
    reply({ ok: true, code, players: roomSnapshot(room), selfId: sock.id });
    io.to(code).emit("room:players", roomSnapshot(room));
    io.to(code).emit("game:notice", `${cleanName(name)} joined the battle.`);
  }

  socket.on("player:update", data => {
    const code = socket.data.room;
    const room = rooms.get(code);
    if (!room) return;
    const p = room.players.get(socket.id);
    if (!p || !data) return;
    const now = Date.now();
    if (now - p.lastUpdate < 25) return;
    p.lastUpdate = now;
    p.x = Math.max(-22, Math.min(22, Number(data.x) || 0));
    p.y = 1;
    p.z = Math.max(-22, Math.min(22, Number(data.z) || 0));
    p.rot = Number(data.rot) || 0;
    socket.to(code).emit("player:moved", { id: socket.id, x: p.x, y: p.y, z: p.z, rot: p.rot });
  });

  socket.on("player:hit", ({ targetId, damage } = {}) => {
    const code = socket.data.room;
    const room = rooms.get(code);
    if (!room || !room.players.has(socket.id) || !room.players.has(targetId)) return;
    const target = room.players.get(targetId);
    const amount = Math.max(0, Math.min(35, Number(damage) || 0));
    target.hp = Math.max(0, target.hp - amount);
    io.to(code).emit("player:health", { id: targetId, hp: target.hp, by: socket.id });
    if (target.hp <= 0) io.to(code).emit("game:notice", `${target.name} has been eliminated.`);
  });

  socket.on("game:respawn", () => {
    const room = rooms.get(socket.data.room);
    const p = room && room.players.get(socket.id);
    if (!p) return;
    p.hp = 100; p.x = Math.random() > .5 ? -4 : 4; p.z = 0;
    io.to(socket.data.room).emit("room:players", roomSnapshot(room));
  });

  socket.on("disconnect", () => {
    const code = socket.data.room;
    const room = rooms.get(code);
    if (!room) return;
    const player = room.players.get(socket.id);
    room.players.delete(socket.id);
    socket.to(code).emit("room:players", roomSnapshot(room));
    if (player) socket.to(code).emit("game:notice", `${player.name} left the battle.`);
    if (!room.players.size) rooms.delete(code);
  });
});

server.listen(PORT, () => console.log(`PHANTOM STRIKE running on port ${PORT}`));
