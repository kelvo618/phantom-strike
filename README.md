# PHANTOM STRIKE

A browser-based 3D shooting game starter with:
- AI practice mode (Easy, Normal, Hard, Extreme)
- Online private 1v1 rooms using six-character room codes
- FPS / TPS camera toggle
- Three maps: Abandoned City, Military Training Base, Desert Outpost
- Keyboard/mouse and basic mobile touch controls

## Important: GitHub Pages is not the game server

GitHub stores the source code, but GitHub Pages cannot run the Node.js + Socket.IO multiplayer server. For online play, deploy this project as a **Node web service** (Render, Railway, or another Node host). Both players then open the deployed website URL. The AI mode also runs from that deployed site.

## Run locally

1. Install Node.js 18 or newer.
2. Download/clone this repository.
3. Open a terminal in the project folder.
4. Run:

   ```bash
   npm install
   npm start
   ```

5. Open `http://localhost:3000`.

For testing with a friend on another network, deploy the project to a public Node host.

## Deploy on Render

1. Create a GitHub repository and upload all files in this folder (keep `server.js`, `package.json`, and the `public` folder at the repository root).
2. In Render, create a **New Web Service** and connect the repository.
3. Set **Build Command** to `npm install`.
4. Set **Start Command** to `npm start`.
5. Choose a Node runtime and deploy.
6. Open the Render URL on both devices. One player selects Online Duel and creates a room; the other enters the code and joins.

The server uses `process.env.PORT`, as required by common Node hosting providers.

## Controls

### Desktop
- W / A / S / D: move
- Mouse: aim
- Left click: shoot (click once to lock mouse, then click to fire)
- R: reload
- Space: jump
- C: crouch
- V: switch FPS / TPS
- Exit: leave match

### Mobile
- Left virtual joystick: move
- FIRE: shoot
- JUMP / CROUCH / RELOAD: actions
- FPS / TPS: switch camera

## Current prototype limitations

This is a playable starter, not a finished commercial shooter. It uses simple procedural 3D characters and environments, basic AI, and a lightweight server-authoritative room/health flow. It does not yet include account systems, matchmaking, anti-cheat, persistent statistics, advanced animation, or production-grade lag compensation. The server currently supports two players per room.
