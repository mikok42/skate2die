import type { ByteReader, ByteWriter } from "./bytes.ts";

/** Plain JSON data, such as a `World`. */
export type Data = null | boolean | number | string | readonly Data[] | { readonly [key: string]: Data };
type Branch = readonly Data[] | { readonly [key: string]: Data };

const TAG = { null: 0, false: 1, true: 2, whole: 3, negative: 4, f32: 5, f64: 6, text: 7, json: 8, end: 15 } as const;
/** The largest number of unchanged values that fits next to a tag. */
const FULL_SKIP = 15;

/**
 * Writes how `value` differs from `base`, which the reader has too. Every number arrives exactly as it was.
 *
 * Both sides walk `base` in the same order, so a change needs no name, only the number of unchanged values
 * before it. A new field in the simulation or in a level script therefore travels without any change here.
 */
export function writeDelta(out: ByteWriter, base: Data, value: Data): void {
  let skipped = 0;

  const head = (tag: number): void => {
    out.u8(tag | (Math.min(skipped, FULL_SKIP) << 4));
    if (skipped >= FULL_SKIP) out.varint(skipped - FULL_SKIP);
    skipped = 0;
  };

  const change = (next: Data): void => {
    if (typeof next === "number") {
      const tag = numberTag(next);
      head(tag);
      if (tag === TAG.whole) out.varint(next);
      else if (tag === TAG.negative) out.varint(-next);
      else if (tag === TAG.f32) out.f32(next);
      else out.f64(next);
    } else if (typeof next === "string") {
      head(TAG.text);
      out.text(next);
    } else if (isBranch(next)) {
      head(TAG.json);
      out.text(JSON.stringify(next));
    } else {
      head(next === null ? TAG.null : next ? TAG.true : TAG.false);
    }
  };

  const visit = (before: Data, after: Data): void => {
    if (isBranch(before) && isBranch(after) && haveSameKeys(before, after)) {
      skipped += 1;
      for (const key of Object.keys(before)) visit(child(before, key), child(after, key));
    } else if (Object.is(before, after)) {
      skipped += 1;
    } else {
      change(after);
    }
  };

  visit(base, value);
  skipped = 0;
  head(TAG.end);
}

/** Returns a new value and leaves `base` alone. */
export function readDelta<T>(input: ByteReader, base: T): T {
  let tag = 0;
  let toSkip = 0;

  const readHead = (): void => {
    const byte = input.u8();
    tag = byte & 15;
    toSkip = byte >> 4;
    if (toSkip === FULL_SKIP) toSkip += input.varint();
    if (tag === TAG.end) toSkip = Number.POSITIVE_INFINITY;
  };

  const readValue = (): Data => {
    switch (tag) {
      case TAG.null: return null;
      case TAG.false: return false;
      case TAG.true: return true;
      case TAG.whole: return input.varint();
      case TAG.negative: return -input.varint();
      case TAG.f32: return input.f32();
      case TAG.f64: return input.f64();
      case TAG.text: return input.text();
      case TAG.json: return JSON.parse(input.text()) as Data;
      default: throw new RangeError(`Unknown tag ${tag} in the packet`);
    }
  };

  const visit = (before: Data): Data => {
    if (toSkip === 0) {
      const value = readValue();
      readHead();
      return value;
    }
    toSkip -= 1;
    if (!isBranch(before)) return before;
    if (isList(before)) return before.map(visit);
    return Object.fromEntries(Object.entries(before).map(([key, value]) => [key, visit(value)]));
  };

  readHead();
  return visit(base as Data) as T;
}

function numberTag(value: number): number {
  if (Number.isInteger(value) && Math.abs(value) < 2 ** 32 && !Object.is(value, -0)) return value < 0 ? TAG.negative : TAG.whole;
  return Object.is(Math.fround(value), value) ? TAG.f32 : TAG.f64;
}

function isBranch(data: Data): data is Branch {
  return typeof data === "object" && data !== null;
}

function isList(branch: Branch): branch is readonly Data[] {
  return Array.isArray(branch);
}

function child(branch: Branch, key: string): Data {
  return (branch as { readonly [key: string]: Data })[key]!;
}

function haveSameKeys(a: Branch, b: Branch): boolean {
  const keys = Object.keys(a);
  return isList(a) === isList(b) && keys.length === Object.keys(b).length && keys.every((key) => key in b);
}
