import {
  ACCEL,
  AIR_CONTROL,
  AIR_DRAG,
  BAIL_TICKS,
  BRAKE,
  COYOTE_TICKS,
  CROUCH_RATE,
  FALL_Y,
  GRAB_MIN_TICKS,
  GRAVITY,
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
import { Footing } from "./footing.ts";
import { GREY_BOX_LEVEL } from "./level/grey-box.ts";
import type { Level } from "./level/level.ts";
import type { Deck } from "./level/placed-element.ts";
import { clamp, f } from "./math.ts";
import { prngNext } from "./prng.ts";
import { Rope } from "./rope.ts";
import { Rider } from "./scripting/rider.ts";
import { sampleGround, trackBounds } from "./terrain.ts";
import type { PlayerState, World } from "./types.ts";
import { bank, comboLabel, landCombo, loseCombo, noteHighOllie, notePeak, noteTakeoff, tickAirTricks, tickScore, unfinishedLandingBails } from "./scoring/combo.ts";
import { beginCrash, createRope, respawnAtCheckpoint } from "./world.ts";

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

function setCombo(p: PlayerState, score: World["score"]): void {
  p.combo = comboLabel(score, p.jumping || score.pendingOllie > 0);
}

function land(p: PlayerState, groundY: number, tx: number, ty: number, bailTrick: boolean): void {
  const impact = p.vy < 0 ? -p.vy : 0;
  const names: string[] = [];
  if (p.jumping) names.push(p.popped ? "HIGH OLLIE" : "OLLIE");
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

  if (bailTrick || impact > LAND_BAIL_SPEED) {
    p.bail = BAIL_TICKS;
    p.speed *= 0.35;
    p.lastTrick = "BAIL";
    p.trickAge = 0;
    p.combo = "";
  } else if (p.combo) {
    p.lastTrick = p.combo;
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

function launch(p: PlayerState, deck: Deck | null): void {
  p.grounded = false;
  p.coyote = COYOTE_TICKS;
  leaveDeck(p, deck);
}

/** On a deck speeds are relative to it, in the air they are not. The rider keeps the motion of the deck. */
function leaveDeck(p: PlayerState, deck: Deck | null): void {
  p.standsOn = "";
  if (!deck) return;
  p.vx += deck.vx;
  p.vy += deck.vy;
  p.speed = p.vx;
}

function landOnDeck(p: PlayerState, deck: Deck, bailTrick: boolean): void {
  p.vx -= deck.vx;
  p.vy -= deck.vy;
  land(p, deck.y, 1, 0, bailTrick);
  p.standsOn = deck.id;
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
    p.combo = input.pop ? "HIGH OLLIE" : "OLLIE";
    p.lastTrick = p.combo;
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
    p.combo = "HIGH OLLIE";
    p.lastTrick = "HIGH OLLIE";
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

function applyScorePose(p: PlayerState, score: World["score"]): void {
  if (p.grounded) return;
  p.boardSpin = score.poseFlip * 6.2831855;
  p.grabPose = score.poseGrab;
  p.grabbing = score.channels.hands.id === "grab";
  if (p.grabbing) p.grabTicks = score.channels.hands.tick;
  if (score.channels.roll.id === "kickflip") p.kickflip = Math.max(1, score.channels.roll.tick);
  else if (score.entries.some((entry) => entry.id === "kickflip")) p.kickflip = KICKFLIP_TICKS;
  setCombo(p, score);
}

function startAirTricks(p: PlayerState, score: World["score"]): void {
  if (p.grounded || p.bail > 0) return;
  if (!p.grabbing) p.grabPose = p.grabPose * 0.8;
  setCombo(p, score);
}

function pushForce(input: Input, bail: number, air: boolean): number {
  if (bail > 0) return 0;
  let force = 0;
  const accel = air && (input.left || input.right) ? input.keyAccel : input.accel;
  const reverse = air && (input.left || input.right) ? input.keyReverse : input.reverse;
  if (accel) force += ACCEL;
  if (reverse) force -= ACCEL;
  return force;
}

function applyBrake(speed: number, braking: boolean, strength: number): number {
  if (!braking || speed === 0) return speed;
  const drop = strength * SUB_DT;
  if (Math.abs(speed) <= drop) return 0;
  return speed - Math.sign(speed) * drop;
}

function substepGround(p: PlayerState, input: Input, footing: Footing): void {
  const deck = footing.deckUnder(p);
  const ground = footing.at(p, p.x);
  if (!ground) {
    launch(p, deck);
    return;
  }

  const drive = pushForce(input, p.bail, false);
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
  const next = footing.at(p, nx);
  if (!next && footing.isWall(p, nx)) {
    p.speed *= -0.35;
    return;
  }
  if (!next) {
    p.vx = p.speed * ground.tx;
    p.vy = p.speed * ground.ty;
    p.x = nx;
    p.y = ground.y + RIDE_HEIGHT + p.vy * SUB_DT;
    launch(p, deck);
    return;
  }

  const drop = ground.y - next.y;
  if (drop > WALK_OFF_DROP && Math.abs(p.speed) > 4 && next.ty < ground.ty - 0.15) {
    p.vx = p.speed * ground.tx;
    p.vy = p.speed * ground.ty;
    p.x = nx;
    launch(p, deck);
    return;
  }

  if (next.deck !== ground.deck) stepOver(p, deck, next.deck ?? null);
  p.x = nx;
  p.y = next.y + RIDE_HEIGHT;
  p.vx = p.speed * next.tx;
  p.vy = p.speed * next.ty;
}

/** Rolls from one deck or the ground to another without leaving it. */
function stepOver(p: PlayerState, from: Deck | null, to: Deck | null): void {
  p.speed += (from?.vx ?? 0) - (to?.vx ?? 0);
  p.standsOn = to?.id ?? "";
}

function hitPlatformSide(p: PlayerState, prevX: number): void {
  const dir = p.vx >= 0 ? 1 : -1;
  p.x = prevX;
  p.vx = -dir * Math.min(Math.abs(p.vx) * 0.35, 3.2);
  p.speed = p.vx;
  if (Math.abs(p.vx) > 0.15) p.facing = p.vx > 0 ? 1 : -1;
}

function fly(p: PlayerState, input: Input, rope: Rope): void {
  p.vy -= GRAVITY * SUB_DT;
  p.vx += pushForce(input, p.bail, true) * AIR_CONTROL * SUB_DT;
  p.vx -= AIR_DRAG * p.vx * Math.abs(p.vx) * SUB_DT;
  p.vx = applyBrake(p.vx, input.brake && p.bail === 0, BRAKE * 0.45);
  p.vx = clamp(p.vx, -rope.airSpeedLimit, rope.airSpeedLimit);
  if (p.vx > 0.15) p.facing = 1;
  if (p.vx < -0.15) p.facing = -1;

  p.x += p.vx * SUB_DT;
  p.y += p.vy * SUB_DT;
}

function substepAir(p: PlayerState, input: Input, track: Track, footing: Footing, score: World["score"], rope: Rope): void {
  const prevX = p.x;
  const prevY = p.y;
  if (rope.isTaut) {
    rope.swing(input);
  } else {
    fly(p, input, rope);
    rope.takeUp();
  }

  const deck = footing.landing(p, prevY);
  if (deck) {
    landOnDeck(p, deck, unfinishedLandingBails(score));
    return;
  }

  const ground = sampleGround(track, p.x);
  if (!ground) return;

  const top = ground.y + RIDE_HEIGHT;
  const feet = p.y - RIDE_HEIGHT;
  const prevFeet = prevY - RIDE_HEIGHT;
  const prevGround = sampleGround(track, prevX);
  const enteredFromGap = !prevGround;
  const steepRise = !!prevGround && ground.y - prevGround.y > 0.45;
  const cameDownOntoTop = prevFeet >= ground.y - 0.08 && prevY >= top - 0.12;

  // A swing can also meet a rising slope on its way up.
  const isFalling = p.vy <= 0 || (rope.isCaught && p.vy * ground.tx < p.vx * ground.ty);

  if (isFalling && cameDownOntoTop && p.y <= top) {
    land(p, ground.y, ground.tx, ground.ty, unfinishedLandingBails(score));
    return;
  }

  const hitSide =
    feet < ground.y - 0.04 &&
    prevFeet < ground.y - 0.02 &&
    (enteredFromGap || steepRise);

  if (hitSide) {
    hitPlatformSide(p, prevX);
  }
}

function gapRimY(track: Track, x: number): number | null {
  const { minX, maxX } = trackBounds(track);
  const reach = Math.max(6, maxX - minX + 1);
  for (let d = 0.2; d <= reach; d += 0.2) {
    const back = sampleGround(track, x - d);
    if (back) return back.y;
    const ahead = sampleGround(track, x + d);
    if (ahead) return ahead.y;
  }
  return null;
}

function fellInGap(p: PlayerState, track: Track, footing: Footing): boolean {
  if (p.grounded || sampleGround(track, p.x) || footing.isAboveDeck(p)) return false;
  if (p.y < FALL_Y) return true;
  const rim = gapRimY(track, p.x);
  return rim !== null && p.y < rim - 1.35;
}

function leftLevel(p: PlayerState, track: Track): boolean {
  const ground = sampleGround(track, p.x);
  if (p.y < FALL_Y) return true;
  if (ground && !p.grounded && p.y < ground.y - 0.05) return true;
  const { minX, maxX, minY } = trackBounds(track);
  if (p.x < minX || p.x > maxX) return true;
  return p.y < minY - 1.35;
}

function stepElements(world: World, level: Level): void {
  const surroundings = {
    rider: new Rider(world, level),
    tick: world.tick,
    random: () => nextRandom(world),
  };
  level.elements.forEach((element, i) => element.step(world.elements[i]!, surroundings));
}

/** On the rope the arrows swing, so they start no tricks. After letting go they need a new press. */
function withoutPresses(input: Input): Input {
  return { ...input, jumpPressed: false, upPressed: false, grabPressed: false, leftPressed: false, rightPressed: false };
}

function nextRandom(world: World): number {
  const { state, value } = prngNext(world.rng);
  world.rng = state;
  return value;
}

export function stepWorld(world: World, input: Input, level: Level = GREY_BOX_LEVEL): void {
  if (world.crashTicks > 0) {
    stepElements(world, level);
    world.crashTicks -= 1;
    world.tick += 1;
    if (world.started && !world.finished) world.runTicks += 1;
    if (world.crashTicks === 0) respawnAtCheckpoint(world, level);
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
  const rope = new Rope(world, level);
  const footing = new Footing(level, world.elements);
  const ground = footing.at(p, p.x);

  if (p.trickAge < 1000) p.trickAge += 1;
  if (p.bail > 0) p.bail -= 1;
  if (p.coyote > 0 && !p.grounded) p.coyote -= 1;
  if (p.jumpBuffer > 0) p.jumpBuffer -= 1;
  if (p.popAnim > 0) p.popAnim -= 1;
  if (p.squash > 0) p.squash -= 1;
  if (p.jumping && !p.grounded) p.ollieAge += 1;

  const wasGrounded = p.grounded;
  let tookOff = false;
  tickScore(world.score);
  updateCrouch(p, input);
  tryJump(p, input, ground);
  rope.hold(input.rope);
  if (wasGrounded && !p.grounded) {
    leaveDeck(p, footing.deckUnder(p));
    noteTakeoff(world.score, input, p.jumping, p.y, p.popped);
    tookOff = true;
  }
  if (p.popped) noteHighOllie(world.score);
  if (!p.grounded) tickAirTricks(world.score, rope.isCaught ? withoutPresses(input) : input);
  applyScorePose(p, world.score);
  startAirTricks(p, world.score);

  for (let i = 0; i < SUBSTEPS; i++) {
    if (p.grounded) substepGround(p, input, footing);
    else substepAir(p, input, level, footing, world.score, rope);
  }

  if (p.grounded) {
    const g = footing.at(p, p.x);
    if (g) {
      const deck = g.deck ?? null;
      if ((deck?.id ?? "") !== p.standsOn) stepOver(p, footing.deckUnder(p), deck);
      p.y = g.y + RIDE_HEIGHT;
      p.vx = p.speed * g.tx;
      p.vy = p.speed * g.ty;
    }
  }

  if (!tookOff && wasGrounded && !p.grounded) noteTakeoff(world.score, input, p.jumping, p.y, p.popped);
  if (!p.grounded) {
    notePeak(world.score, p.y);
    setCombo(p, world.score);
  }
  if (!wasGrounded && p.grounded) {
    landCombo(world.score, p.lastTrick === "BAIL" && p.trickAge === 0);
    world.rope = createRope();
  }

  if ((!rope.isCaught && fellInGap(world.player, level, footing)) || leftLevel(world.player, level)) beginCrash(world);
  stepElements(world, level);
  if (world.crashTicks > 0) loseCombo(world.score);
  if (world.finished) bank(world.score);

  nextRandom(world);
  world.tick += 1;
  quantizePlayer(world.player);
}

export function playerSpeed(world: World): number {
  const p = world.player;
  if (p.grounded) return p.speed;
  return p.vx;
}
