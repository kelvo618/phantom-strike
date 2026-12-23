# PHANTOM STRIKE

Browser-based 3D shooter starter with AI practice and private 1-v-1 multiplayer.

## Fix for GitHub Pages

Upload the files in this repository's **top level** (especially `index.html`, `style.css`, and `game.js`). Do not upload only the `public` folder. The top-level files use relative paths (`./style.css` and `./game.js`), so they work when the GitHub Pages address includes a repository path such as `username.github.io/phantom-strike/`.

GitHub Pages can host the front-end and AI practice mode. It cannot run the Node.js multiplayer server.

## Enable online multiplayer

1. Push this repository to GitHub.
2. Create a Node web service on Render (or another Node.js host) using this same repository.
3. Build command: `npm install`
4. Start command: `npm start`
5. Wait for deployment and copy the service URL, for example `https://your-service.onrender.com`.
6. Open the GitHub Pages game. Select **Online Duel**, paste the server URL into **Multiplayer Server URL**, then create or join a room. Your friend uses the same server URL and the room code.

The server uses `process.env.PORT` and serves the same top-level game files.

## Run locally

Requires Node.js 18+.

```bash
npm install
npm start
```

Open `http://localhost:3000`.

## Controls

Desktop: WASD to move, mouse to aim, left click to fire, R reload, Space jump, C crouch, V switch FPS/TPS.

Mobile: left joystick to move; on-screen FIRE, JUMP, CROUCH and RELOAD buttons.

## Current prototype limitations

This is an early playable prototype, not a finished commercial shooter. It has simple procedural character models, basic AI and lightweight room-based multiplayer. It does not yet include accounts, matchmaking, anti-cheat, persistent stats, advanced animations or lag compensation. Multiplayer is limited to two players per room. AI mode runs in the browser; online mode requires the separately deployed Node server.
