import {
  ACCEL,
  AIR_DRAG,
  BAIL_TICKS,
  BRAKE,
  COYOTE_TICKS,
  CROUCH_RATE,
  GRAB_MIN_TICKS,
  GRAVITY,
  GREY_BOX_TRACK,
  JUMP_BUFFER_TICKS,
  JUMP_CUT_SCALE,
  JUMP_HOLD_ACCEL,
  JUMP_HOLD_TICKS,
  JUMP_IMPULSE,
  LAND_SQUASH_TICKS,
  OLLIE_POP_TICKS,
  POP_IMPULSE,
  POP_LATE_TICKS,
  KICKFLIP_TICKS,
  LAND_BAIL_SPEED,
  MAX_SPEED,
  RIDE_HEIGHT,
  ROLL_FRICTION,
  SUB_DT,
  SUBSTEPS,
  WALK_OFF_DROP,
  type Track,
} from "@skate2die/content";
import type { Input } from "@skate2die/protocol";
import { clamp, f } from "./math.ts";
import { prngNext } from "./prng.ts";
import { sampleGround } from "./terrain.ts";
import type { PlayerState, World } from "./types.ts";

function quantizePlayer(p: PlayerState): void {
  p.x = f(p.x);
  p.y = f(p.y);
  p.vx = f(p.vx);
  p.vy = f(p.vy);
  p.speed = f(p.speed);
  p.facing = f(p.facing);
  p.boardSpin = f(p.boardSpin);
  p.grabPose = f(p.grabPose);
  p.crouch = f(p.crouch);
}

function setCombo(p: PlayerState): void {
  const parts: string[] = [];
  if (p.jumping || !p.grounded) parts.push("OLLIE");
  if (p.kickflip > 0) parts.push("KICKFLIP");
  if (p.grabbing || p.grabTicks >= GRAB_MIN_TICKS) parts.push("GRAB");
  p.combo = parts.join(" + ");
}

function land(p: PlayerState, groundY: number, tx: number, ty: number): void {
  const impact = p.vy < 0 ? -p.vy : 0;
  const unfinished = p.kickflip > 0 && p.kickflip < KICKFLIP_TICKS;
  const names: string[] = [];
  if (p.jumping || p.combo.includes("OLLIE")) names.push("OLLIE");
  if (p.kickflip >= KICKFLIP_TICKS) names.push("KICKFLIP");
  if (p.grabTicks >= GRAB_MIN_TICKS) names.push("GRAB");

  p.grounded = true;
  p.y = groundY + RIDE_HEIGHT;
  p.speed = p.vx * tx + p.vy * ty;
  p.vx = p.speed * tx;
  p.vy = p.speed * ty;
  p.jumping = false;
  p.jumpHold = 0;
  p.jumpCut = false;
  p.coyote = 0;
  p.squash = LAND_SQUASH_TICKS;
  p.popAnim = 0;
  p.ollieAge = 0;
  p.popped = false;
  p.crouch = 0;

  if (unfinished || impact > LAND_BAIL_SPEED) {
    p.bail = BAIL_TICKS;
    p.speed *= 0.35;
    p.lastTrick = "BAIL";
    p.trickAge = 0;
    p.combo = "";
  } else if (names.length > 0) {
    p.lastTrick = names.join(" + ");
    p.trickAge = 0;
    p.combo = "";
  }

  p.kickflip = 0;
  p.grabTicks = 0;
  p.grabbing = false;
  p.grabPose = 0;
  p.boardSpin = 0;
}

function launch(p: PlayerState): void {
  p.grounded = false;
  p.coyote = COYOTE_TICKS;
}

function tryJump(p: PlayerState, input: Input, ground: { tx: number; ty: number } | null): void {
  if (p.bail > 0) return;
  if (input.jumpPressed) p.jumpBuffer = JUMP_BUFFER_TICKS;
  const canJump = p.grounded || p.coyote > 0;
  if (p.jumpBuffer > 0 && canJump) {
    const tx = ground?.tx ?? (p.speed >= 0 ? 1 : -1);
    const ty = ground?.ty ?? 0;
    p.grounded = false;
    p.coyote = 0;
    p.jumpBuffer = 0;
    p.jumping = true;
    p.jumpCut = false;
    p.jumpHold = JUMP_HOLD_TICKS;
    p.ollieAge = 0;
    p.popAnim = OLLIE_POP_TICKS;
    p.crouch = 0;
    p.squash = 0;
    const along = p.speed;
    const impulse = input.pop ? POP_IMPULSE : JUMP_IMPULSE;
    p.popped = input.pop;
    p.vx = along * tx;
    p.vy = along * ty + impulse;
    p.combo = "OLLIE";
    p.lastTrick = "OLLIE";
    p.trickAge = 0;
  } else if (
    input.pop &&
    p.jumping &&
    !p.grounded &&
    !p.popped &&
    p.ollieAge <= POP_LATE_TICKS
  ) {
    p.vy += POP_IMPULSE - JUMP_IMPULSE;
    p.popped = true;
    p.popAnim = OLLIE_POP_TICKS;
  }
}

function updateCrouch(p: PlayerState, input: Input): void {
  if (!p.grounded || p.bail > 0) {
    if (!p.grounded) p.crouch = 0;
    return;
  }
  if (input.grab) p.crouch = clamp(p.crouch + CROUCH_RATE, 0, 1);
  else p.crouch = clamp(p.crouch - CROUCH_RATE * 1.4, 0, 1);
}

function startAirTricks(p: PlayerState, input: Input): void {
  if (p.grounded || p.bail > 0) return;
  const kickflipChord = input.jump && (input.up || input.upPressed);
  if (kickflipChord && p.kickflip === 0) {
    p.kickflip = 1;
  } else if (p.kickflip > 0 && p.kickflip < KICKFLIP_TICKS) {
    p.kickflip += 1;
  }
  if (p.kickflip > 0) p.boardSpin = (p.kickflip / KICKFLIP_TICKS) * 6.2831855;
  if (input.grab) {
    p.grabbing = true;
    p.grabTicks += 1;
    p.grabPose = 1;
  } else {
    p.grabbing = false;
    p.grabPose = p.grabPose * 0.8;
  }
  setCombo(p);
}

function substepGround(p: PlayerState, input: Input, track: Track): void {
  const ground = sampleGround(track, p.x);
  if (!ground) {
    launch(p);
    return;
  }

  let drive = 0;
  if (p.bail > 0) {
    drive = 0;
  } else if (input.accel) {
    drive += ACCEL;
  } else if (input.brake) {
    drive -= BRAKE * (p.speed >= 0 ? 1 : -1);
  }

  const slope = -GRAVITY * ground.ty;
  let friction = 0;
  if (p.speed > 0.05) friction = ROLL_FRICTION;
  else if (p.speed < -0.05) friction = -ROLL_FRICTION;

  p.speed += (drive + slope - friction) * SUB_DT;
  if (input.brake && !input.accel) {
    if (p.speed > 0 && p.speed < 0.4) p.speed = 0;
    if (p.speed < 0 && p.speed > -0.4) p.speed = 0;
  }
  p.speed = clamp(p.speed, -MAX_SPEED * 0.45, MAX_SPEED);
  if (p.speed > 0.2) p.facing = 1;
  if (p.speed < -0.2) p.facing = -1;

  const nx = p.x + ground.tx * p.speed * SUB_DT;
  const next = sampleGround(track, nx);
  if (!next) {
    p.vx = p.speed * ground.tx;
    p.vy = p.speed * ground.ty;
    p.x = nx;
    p.y = ground.y + RIDE_HEIGHT + p.vy * SUB_DT;
    launch(p);
    return;
  }

  const drop = ground.y - next.y;
  if (drop > WALK_OFF_DROP && p.speed > 4 && next.ty < ground.ty - 0.15) {
    p.vx = p.speed * ground.tx;
    p.vy = p.speed * ground.ty;
    p.x = nx;
    launch(p);
    return;
  }

  p.x = nx;
  p.y = next.y + RIDE_HEIGHT;
  p.vx = p.speed * next.tx;
  p.vy = p.speed * next.ty;
}

function substepAir(p: PlayerState, input: Input, track: Track): void {
  if (p.jumping && p.jumpHold > 0 && input.jump) {
    p.vy += JUMP_HOLD_ACCEL * SUB_DT;
  }

  p.vy -= GRAVITY * SUB_DT;
  if (input.accel) p.vx += ACCEL * 0.25 * SUB_DT;
  if (input.brake) p.vx -= BRAKE * 0.2 * SUB_DT * (p.vx >= 0 ? 1 : -1);
  p.vx *= 1 - AIR_DRAG * SUB_DT;
  p.vx = clamp(p.vx, -MAX_SPEED, MAX_SPEED);

  p.x += p.vx * SUB_DT;
  p.y += p.vy * SUB_DT;

  const ground = sampleGround(track, p.x);
  if (ground && p.vy <= 0 && p.y <= ground.y + RIDE_HEIGHT) {
    land(p, ground.y, ground.tx, ground.ty);
  }
}

export function stepWorld(world: World, input: Input, track: Track = GREY_BOX_TRACK): void {
  const p = world.player;
  const ground = sampleGround(track, p.x);

  if (p.trickAge < 1000) p.trickAge += 1;
  if (p.bail > 0) p.bail -= 1;
  if (p.coyote > 0 && !p.grounded) p.coyote -= 1;
  if (p.jumpBuffer > 0) p.jumpBuffer -= 1;
  if (p.popAnim > 0) p.popAnim -= 1;
  if (p.squash > 0) p.squash -= 1;
  if (p.jumping && !p.grounded) p.ollieAge += 1;

  updateCrouch(p, input);
  tryJump(p, input, ground);
  startAirTricks(p, input);
  if (p.jumping && p.jumpHold > 0 && input.jump) p.jumpHold -= 1;
  else if (!input.jump) p.jumpHold = 0;

  // Instant ollie on press. Release Space while still rising to cut the hop short.
  if (p.jumping && !p.grounded && !input.jump && !p.jumpCut && p.vy > 0) {
    p.vy *= JUMP_CUT_SCALE;
    p.jumpCut = true;
  }

  for (let i = 0; i < SUBSTEPS; i++) {
    if (p.grounded) substepGround(p, input, track);
    else substepAir(p, input, track);
  }

  if (p.grounded) {
    const g = sampleGround(track, p.x);
    if (g) {
      p.y = g.y + RIDE_HEIGHT;
      p.vx = p.speed * g.tx;
      p.vy = p.speed * g.ty;
    }
  }

  const rng = prngNext(world.rng);
  world.rng = rng.state;
  world.tick += 1;
  quantizePlayer(p);
}

export function playerSpeed(world: World): number {
  const p = world.player;
  if (p.grounded) return Math.abs(p.speed);
  return Math.sqrt(p.vx * p.vx + p.vy * p.vy);
}
