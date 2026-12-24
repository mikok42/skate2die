# Skate2Die

Browser skate game. Milestone 1 is local riding only: no networking.

## Run

```bash
cd ~/Projects/Skate2Die
npm install
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173) or [http://localhost:5173](http://localhost:5173).

To keep the server running after the terminal closes:

```bash
cd ~/Projects/Skate2Die
nohup npm run dev > dev-server.log 2>&1 &
```

```bash
npm test
npm run typecheck
```

## Controls

| Action | Keys |
| --- | --- |
| Accelerate | D or Right |
| Brake | A, Left, or S |
| Ollie | Space: jumps immediately. Hold for a higher ollie, tap for a short hop |
| Crouch | Hold Arrow Down on the ground |
| Higher ollie | Release Arrow Down and press Space within about 50 ms (either order) |
| Kickflip | Space + Arrow Up while airborne |
| Grab (hold) | Arrow Down while airborne |
| Restart | R |

Debug overlay: fps, frame time, tick, speed.

## Layout

- `packages/sim` — deterministic simulation, 64 ticks/s, no Pixi, no clock, no `Math.random`
- `packages/content` — track and tuning
- `packages/protocol` — input shape for the later server
- `apps/client` — Vite, PixiJS drawing, keyboard, HUD
- `apps/server` — headless sim smoke check; Colyseus is not started yet
