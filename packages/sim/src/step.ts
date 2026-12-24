import {
  ACCEL,
  AIR_CONTROL,
  AIR_DRAG,
  BAIL_TICKS,
  BRAKE,
  COYOTE_TICKS,
  CRASH_TICKS,
  CROUCH_RATE,
  FALL_Y,
  GRAB_MIN_TICKS,
  GRAVITY,
  GREY_BOX_TRACK,
  GROUND_DRAG,
  JUMP_BUFFER_TICKS,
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
import { respawnAtCheckpoint } from "./world.ts";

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

function pushForce(input: Input, bail: number): number {
  if (bail > 0) return 0;
  let force = 0;
  if (input.accel) force += ACCEL;
  if (input.reverse) force -= ACCEL;
  return force;
}

function applyBrake(speed: number, braking: boolean, strength: number): number {
  if (!braking || speed === 0) return speed;
  const drop = strength * SUB_DT;
  if (Math.abs(speed) <= drop) return 0;
  return speed - Math.sign(speed) * drop;
}

function substepGround(p: PlayerState, input: Input, track: Track): void {
  const ground = sampleGround(track, p.x);
  if (!ground) {
    launch(p);
    return;
  }

  const drive = pushForce(input, p.bail);
  const slope = -GRAVITY * ground.ty;
  let accel = drive + slope;
  accel -= GROUND_DRAG * p.speed * Math.abs(p.speed);

  const still = Math.abs(p.speed) < 0.04;
  if (still && Math.abs(drive + slope) <= ROLL_FRICTION && !input.brake) {
    p.speed = 0;
  } else {
    if (!still) accel -= ROLL_FRICTION * Math.sign(p.speed);
    p.speed += accel * SUB_DT;
    if (!input.accel && !input.reverse && !input.brake && Math.abs(drive + slope) <= ROLL_FRICTION) {
      if (Math.abs(p.speed) < 0.04) p.speed = 0;
    }
    p.speed = applyBrake(p.speed, input.brake && p.bail === 0, BRAKE);
  }

  p.speed = clamp(p.speed, -MAX_SPEED, MAX_SPEED);
  if (p.speed > 0.15) p.facing = 1;
  if (p.speed < -0.15) p.facing = -1;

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
  if (drop > WALK_OFF_DROP && Math.abs(p.speed) > 4 && next.ty < ground.ty - 0.15) {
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

function hitPlatformSide(p: PlayerState, prevX: number): void {
  const dir = p.vx >= 0 ? 1 : -1;
  p.x = prevX;
  p.vx = -dir * Math.min(Math.abs(p.vx) * 0.35, 3.2);
  p.speed = p.vx;
  if (Math.abs(p.vx) > 0.15) p.facing = p.vx > 0 ? 1 : -1;
}

function substepAir(p: PlayerState, input: Input, track: Track): void {
  const prevX = p.x;
  const prevY = p.y;
  p.vy -= GRAVITY * SUB_DT;
  p.vx += pushForce(input, p.bail) * AIR_CONTROL * SUB_DT;
  p.vx -= AIR_DRAG * p.vx * Math.abs(p.vx) * SUB_DT;
  p.vx = applyBrake(p.vx, input.brake && p.bail === 0, BRAKE * 0.45);
  p.vx = clamp(p.vx, -MAX_SPEED, MAX_SPEED);
  if (p.vx > 0.15) p.facing = 1;
  if (p.vx < -0.15) p.facing = -1;

  p.x += p.vx * SUB_DT;
  p.y += p.vy * SUB_DT;

  const ground = sampleGround(track, p.x);
  if (!ground) return;

  const top = ground.y + RIDE_HEIGHT;
  const feet = p.y - RIDE_HEIGHT;
  const prevFeet = prevY - RIDE_HEIGHT;
  const prevGround = sampleGround(track, prevX);
  const enteredFromGap = !prevGround;
  const steepRise = !!prevGround && ground.y - prevGround.y > 0.45;
  const hitSide = feet < ground.y - 0.04 && prevFeet < ground.y - 0.02 && (enteredFromGap || steepRise || prevFeet < ground.y);

  if (hitSide) {
    hitPlatformSide(p, prevX);
    return;
  }

  const cameDownOntoTop = prevFeet >= ground.y - 0.08 && prevY >= top - 0.12;
  if (p.vy <= 0 && cameDownOntoTop && p.y <= top) {
    land(p, ground.y, ground.tx, ground.ty);
  }
}

function gapRimY(track: Track, x: number): number | null {
  for (let d = 0.2; d <= 6; d += 0.2) {
    const back = sampleGround(track, x - d);
    if (back) return back.y;
  }
  for (let d = 0.2; d <= 6; d += 0.2) {
    const ahead = sampleGround(track, x + d);
    if (ahead) return ahead.y;
  }
  return null;
}

function fellInGap(p: PlayerState, track: Track): boolean {
  if (p.grounded || sampleGround(track, p.x)) return false;
  if (p.y < FALL_Y) return true;
  const rim = gapRimY(track, p.x);
  return rim !== null && p.y < rim - 1.35;
}

function hitsObstacle(p: PlayerState, track: Track): boolean {
  const feet = p.y - RIDE_HEIGHT;
  const left = p.x - 0.38;
  const right = p.x + 0.38;
  for (const o of track.obstacles) {
    if (right < o.x || left > o.x + o.w) continue;
    if (feet < o.y + o.h - 0.08 && p.y > o.y - 0.2) return true;
  }
  return false;
}

function beginCrash(world: World): void {
  if (world.crashTicks > 0 || world.finished) return;
  world.crashTicks = CRASH_TICKS;
  world.player.bail = CRASH_TICKS;
  world.player.lastTrick = "CRASH";
  world.player.trickAge = 0;
  world.player.combo = "";
  world.player.speed = 0;
  world.player.vx = 0;
  world.player.vy = 0;
}

function updateCheckpoints(world: World, track: Track): void {
  const x = world.player.x;
  for (let i = world.checkpoint + 1; i < track.checkpoints.length; i++) {
    if (x >= track.checkpoints[i]!) world.checkpoint = i;
  }
}

export function stepWorld(world: World, input: Input, track: Track = GREY_BOX_TRACK): void {
  if (world.crashTicks > 0) {
    world.crashTicks -= 1;
    world.tick += 1;
    if (world.started && !world.finished) world.runTicks += 1;
    if (world.crashTicks === 0) respawnAtCheckpoint(world, track);
    return;
  }

  if (world.finished) {
    world.tick += 1;
    return;
  }

  if (!world.started && (input.accel || input.reverse || input.jumpPressed || input.brake)) {
    world.started = true;
  }
  if (world.started) world.runTicks += 1;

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

  if (hitsObstacle(world.player, track) || fellInGap(world.player, track)) {
    beginCrash(world);
  } else {
    updateCheckpoints(world, track);
    if (world.player.x >= track.finishX) {
      world.finished = true;
      world.finishTicks = world.runTicks;
    }
  }

  const rng = prngNext(world.rng);
  world.rng = rng.state;
  world.tick += 1;
  quantizePlayer(world.player);
}

export function playerSpeed(world: World): number {
  const p = world.player;
  if (p.grounded) return p.speed;
  return p.vx;
}
