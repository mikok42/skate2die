# Skate2Die

Browser skate game. Play alone, or ride the long course with one other player.

## Run

```bash
cd ~/Projects/Skate2Die
npm install
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173) or [http://localhost:5173](http://localhost:5173). Play and the level editor work without a game server.

For two players, start the game and the server together:

```bash
npm start
```

The server listens on `127.0.0.1:2567` unless `HOST` or `PORT` says otherwise. The page joins `http://<the page's host>:2567`, or `VITE_SERVER_URL` when that is set. Both players choose Multiplayer and land in the same room.

To keep the game running after the terminal closes:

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
| Push forward | D or Right |
| Push back, or brake if rolling forward | A or Left |
| Brake | S |
| Ollie | Space |
| Crouch | Hold Arrow Down on the ground |
| Higher ollie | Release Arrow Down and press Space within about 50 ms (either order) |
| Kickflip | Arrow Up while airborne, or Space + Arrow Up |
| Heelflip | Arrow Left while airborne |
| Shove-it | Arrow Right while airborne |
| Grab (hold) | Arrow Down while airborne |
| Steer in the air | A and D |
| Swing on a rope | Hold E in the air near a hook, an edge or anything solid, release to let go |
| Swing harder | Left and Right, or A and D, on the rope |
| Restart | R |
| Scoring model: Variety, Chain, Pairs | 1, 2, 3. Starts a new run |
| Pause, or back to the ride | Esc |

An arrow already held at take-off does nothing in the air until it is pressed again. A grab can run with a kickflip, a heelflip or a shove-it; the game marks that overlap with a star and it scores 1.5 times as much. A kickflip or heelflip cannot run with a shove-it: the second press is ignored until the first finishes. Variety is the default scoring: the tricks of one flight are summed, multiplied by how many different tricks they are, then multiplied by the streak. The streak counts cleanly landed kickflips, heelflips, shove-its and grabs. Its multiplier is 1 + 0.25 × (streak − 1), capped at ×4. A plain ollie adds 10, and a timed crouch jump adds 30 as a high ollie. Both stay outside the multiplier and do not keep the streak alive. The same trick again in the streak is worth half, then a quarter, and so on. The streak ends on a crash, on a trick that is not finished at landing, and after 4 seconds without a trick. A crash or a bail loses the points of that flight, including the jump. Points already banked stay. Any trick that is not finished before landing is a bail: the same 28 ticks, speed to 35%, and BAIL on screen, with no crash. A grab held long enough and still held at touchdown is a good landing. After a jump lands, including a bail, the screen shows the height from take-off to the highest point, in metres with one decimal. A crash and a roll off an edge do not show a height.

The grey-box course has kickers, drops, crouch-pop gaps, narrow landings, and crates, cones, and barriers. Hitting an obstacle or falling into a gap is a short crash, then respawn at the last checkpoint flag. The finish line stops the run timer.

Three hooks hang over the widest gaps as an optional line. In the air the game marks the point the rope would catch: a hook, the lip or side of the ground, or any solid element. The point is above the rider and ahead, with a clear line from the rider, and the one that swings best wins. A hook wins a close call. Holding E catches that point. If nothing is in reach, E only gives a small miss. A catch on something that moves goes with it, and lets go if that thing disappears. When the rope would cross a corner, it wraps around the corner and swings from there, then unwraps when the catch is visible again. The rope keeps the rider's speed: it turns the fall into a swing, and letting go throws the rider along it. On the rope the arrows swing instead of starting tricks. Everything from take-off to touchdown is one flight, and the rope itself gives no points. A crash or a landing lets go of it. The rope is tuned by the `ROPE_` constants in `packages/content/src/tuning.ts`. A hook has its own range; everything else uses `ROPE_RANGE`.

Debug overlay: fps, frame time, tick, speed.

## Menu

The game opens with a menu: Play, Multiplayer, Options and, on the dev server only, Level editor. Esc during a ride pauses it and offers Resume, Restart, Options and Main menu, or Leave during a shared ride. The arrow keys choose, Enter or Space selects, Esc goes back. The mouse works everywhere.

A shared ride never pauses. The other rider keeps going, and so does yours if the menu is open. Riders pass through each other. Points never change the race. A shared ride is always scored by Variety. Each rider has a seat colour and a name; yours is marked `(you)`. The other rider's tricks, bails and rope are drawn from the server. A full room, a different game version, a missing server, a lost connection and a player leaving each show a clear message. A dropped player has 15 seconds to come back to the same seat.

Options hold the music, its volume and the scoring model, and are stored in the browser. The ride starts on Variety, even if an older scoring choice is still saved. Another scoring model chosen during a pause starts a new run. To add one, add a `Setting` to `Settings` in `apps/client/src/settings.ts` and a row to `apps/client/src/menu/options-page.ts`.

## Level editor

The editor runs on the game's dev server. With `npm run dev` running, open [http://127.0.0.1:5173/editor.html](http://127.0.0.1:5173/editor.html).

Only when the game server is not running, `npm run editor` starts a server on port 5174 and opens the editor there. Vite refuses a second dev server for the same folder.

The editor and its save endpoint exist only on the dev server. `npm run build` leaves them out, and a test checks that.

Levels are JSON files in `packages/content/src/levels`. Save writes them there. The game opens with `grey-box-2.json`; to ride another level, open it in the editor and press P.

| Action | How |
| --- | --- |
| Play, or back to editing | P |
| Main menu | ← Menu. The browser asks first when there are unsaved changes |
| Back, one step at a time | Esc |
| Select and move | V, then click and drag |
| Draw ground | T, then click. Click the line to add a point. Esc ends the line, and the next click starts a new section |
| Place an element | Click it in the palette, then click in the level. Shift places more |
| Duplicate, delete | Cmd+D, Backspace |
| Nudge | Arrow keys |
| Grid on or off | G. Hold Alt to ignore the grid and the ground |
| Pan | Two-finger scroll, or drag empty space |
| Zoom | Pinch, Cmd+scroll, or + and - |
| Show the whole level | F |
| Undo, redo, save | Cmd+Z, Shift+Cmd+Z, Cmd+S |

On Windows and Linux, use Ctrl instead of Cmd.

### Add an element

1. Create one file in `packages/sim/src/elements`:

```ts
import { Box, type Brush, Element, type HookContext, number } from "../scripting/index.ts";

/** Slows the rider down for as long as they are in it. */
export class Mud extends Element<typeof Mud.fields> {
  static readonly type = "mud";
  static readonly label = "Mud";
  static readonly body = "surface";
  static readonly fields = {
    width: number(3, { min: 1, max: 20, unit: "m" }),
    drag: number(0.02, { min: 0, max: 0.2, step: 0.01 }),
  };

  get shape(): Box {
    return new Box(this.props.width, 0.2);
  }

  override onContact({ rider }: HookContext): void {
    rider.push(-rider.speed * this.props.drag);
  }

  paint(brush: Brush): void {
    brush.rect(-this.props.width / 2, 0, this.props.width, 0.1, 0x5b4030);
  }
}
```

2. Add `Mud` to the list in `packages/sim/src/elements/index.ts`.

The palette button, its picture and the property panel come from the class. `type` is stored in level files, so do not rename it later.

`body` says how the rider meets the element. No kind blocks the rider by itself; the hooks decide what happens.

| Hook | Called | For |
| --- | --- | --- |
| `onTick` | Every tick | All |
| `onContactStart`, `onContact`, `onContactEnd` | First tick, every tick, and after the end of a touch | All |
| `onCollision` | The rider ran into it | `obstacle` |
| `onTriggerEnter`, `onTriggerExit` | The rider entered or left the zone | `trigger` |

An element whose `holdsRope` is true can be caught with the rope from anywhere its shape is touched. Any other solid element can be caught on its outline, unless its class sets `catchesRope` to false. Triggers do that.

`surface` elements lie on the ground and follow its slope. They get the contact hooks.

### Add a behaviour

A behaviour is a script that can be attached to any element in the editor. It has the same fields and hooks, but no body, shape or picture. Create one file in `packages/sim/src/behaviours` and add the class to `packages/sim/src/behaviours/index.ts`:

```ts
import { Behaviour, type HookContext, number } from "../scripting/index.ts";

type State = { touches: number };

/** Crashes the rider on the given touch. */
export class CrashAfter extends Behaviour<typeof CrashAfter.fields, State> {
  static readonly type = "crash-after";
  static readonly label = "Crash after touches";
  static readonly fields = {
    touches: number(3, { min: 1, max: 20, step: 1 }),
  };

  override initialState(): State {
    return { touches: 0 };
  }

  override onContactStart({ rider, state }: HookContext<State>): void {
    state.touches += 1;
    if (state.touches >= this.props.touches) rider.crash();
  }
}
```

### Rules for hooks

- Hooks run inside the simulation, 64 times a second. They must give the same result on every machine: no DOM, Pixi, `Date`, `Math.random` or `Math.sin`. Use `tick` for time and `random()` for chance.
- Anything that changes during a ride goes in `state`, as plain numbers, booleans and texts. Instances are frozen, so a field set on `this` throws.
- `rider` can `push`, `launch`, `crash`, `saveCheckpoint` and `finish`. `self`, the element, can `sleep` and `moveTo`.

## Layout

- `packages/sim` — deterministic simulation, 64 ticks/s, no Pixi, no clock, no `Math.random`
  - `scripting` — base classes for elements and behaviours, their fields, shapes and hooks
  - `elements`, `behaviours` — one file per type
  - `level` — level format, validation and loading
- `packages/content` — level files and tuning
- `packages/protocol` — input shape shared by the client and the server
- `packages/netcode` — prediction, snapshots and the connection interface; no Colyseus
- `apps/client` — Vite, PixiJS drawing, keyboard, HUD
  - `src/menu` — menu pages and their rows
  - `src/music` — music player and track
  - `src/editor` — level editor
  - `src/online` — Colyseus connection and the shared ride
  - `dev` — level file endpoint of the dev server
- `apps/server` — Colyseus room that runs the sim at 64 ticks/s
- `tools/netlab` — two clients over a delayed line, for measuring corrections, bandwidth and tick time

## Credits

Music: [Pure Raceway](https://opengameart.org/content/pure-raceway) by MintoDog, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). `apps/client/src/music/pure-raceway.mp3` is the 160 BPM version as a 128 kbit/s MP3, with 0.1 s of the loop repeated at each end so that it loops cleanly in every browser.
