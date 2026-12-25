import { f } from "./math.ts";
import type { World } from "./types.ts";

function mix(hash: number, n: number): number {
  const q = f(n);
  const buf = new ArrayBuffer(4);
  new DataView(buf).setFloat32(0, q, true);
  const bytes = new Uint8Array(buf);
  let h = hash;
  for (const b of bytes) {
    h ^= b;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mixInt(hash: number, n: number): number {
  let h = hash;
  let v = n | 0;
  for (let i = 0; i < 4; i++) {
    h ^= v & 255;
    h = Math.imul(h, 16777619);
    v >>>= 8;
  }
  return h >>> 0;
}

function mixStr(hash: number, s: string): number {
  let h = hash;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

type Data = number | boolean | string | null | readonly Data[] | { readonly [key: string]: Data };

function mixData(hash: number, data: Data): number {
  if (typeof data === "number") return mix(hash, data);
  if (typeof data === "boolean") return mixInt(hash, data ? 1 : 0);
  if (typeof data === "string") return mixStr(hash, data);
  if (data === null) return mixInt(hash, 0);
  return Object.values(data).reduce<number>(mixData, hash);
}

export function hashWorld(world: World): string {
  let h = 2166136261;
  const p = world.player;
  h = mixInt(h, world.tick);
  h = mixInt(h, world.seed);
  h = mixInt(h, world.rng);
  h = mix(h, p.x);
  h = mix(h, p.y);
  h = mix(h, p.vx);
  h = mix(h, p.vy);
  h = mix(h, p.speed);
  h = mixInt(h, p.grounded ? 1 : 0);
  h = mixStr(h, p.standsOn);
  h = mixInt(h, p.coyote);
  h = mixInt(h, p.jumpBuffer);
  h = mixInt(h, p.jumping ? 1 : 0);
  h = mixInt(h, p.kickflip);
  h = mixInt(h, p.grabTicks);
  h = mixInt(h, p.grabbing ? 1 : 0);
  h = mix(h, p.grabPose);
  h = mix(h, p.crouch);
  h = mixInt(h, p.popAnim);
  h = mixInt(h, p.squash);
  h = mixInt(h, p.ollieAge);
  h = mixInt(h, p.popped ? 1 : 0);
  h = mixInt(h, p.bail);
  h = mix(h, p.facing);
  h = mix(h, p.boardSpin);
  h = mixStr(h, p.lastTrick);
  h = mixInt(h, p.trickAge);
  h = mixStr(h, p.combo);
  h = mix(h, world.respawnX);
  h = mixInt(h, world.runTicks);
  h = mixInt(h, world.started ? 1 : 0);
  h = mixInt(h, world.finished ? 1 : 0);
  h = mixInt(h, world.finishTicks);
  h = mixInt(h, world.crashTicks);
  h = mixData(h, world.elements);
  h = mixData(h, world.score);
  h = mixData(h, world.rope);
  return h.toString(16).padStart(8, "0");
}
