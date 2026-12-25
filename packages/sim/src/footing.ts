import { RIDE_HEIGHT, TICK_DT } from "@skate2die/content";
import type { Level } from "./level/level.ts";
import type { Deck, ElementState } from "./level/placed-element.ts";
import { type GroundHit, sampleGround } from "./terrain.ts";
import type { PlayerState, World } from "./types.ts";

/** Wheels roll over an edge between the ground and a deck when the step is at most this high. */
const STEP = 0.15;
/** How far below a deck falling wheels may already be and still land on it. */
const CATCH = 0.08;

/** The surface under the wheels, and the deck when it belongs to a platform. */
type Support = GroundHit & { readonly deck?: Deck };

/** What can hold the rider up in one tick: the ground of the level and the decks of its platforms. */
export class Footing {
  readonly #level: Level;
  readonly #decks: readonly Deck[];

  constructor(level: Level, states: World["elements"]) {
    this.#level = level;
    this.#decks = level.hasPlatforms ? decksOf(level, states) : [];
  }

  /** The deck under the wheels of a rider who stands on a platform. */
  deckUnder({ standsOn }: PlayerState): Deck | null {
    if (!standsOn) return null;
    return this.#decks.find(({ id }) => id === standsOn) ?? null;
  }

  /** What a rolling rider has under the wheels at `x`: the highest of what they already ride and what is level with it. */
  at(p: PlayerState, x: number): Support | null {
    const ground = sampleGround(this.#level, x);
    if (this.#decks.length === 0) return p.standsOn ? null : ground;

    const wheels = p.y - RIDE_HEIGHT;
    const isInReach = (y: number, id: string): boolean => id === p.standsOn || Math.abs(y - wheels) <= STEP;
    let highest: Support | null = ground && isInReach(ground.y, "") ? ground : null;
    for (const deck of this.#decks) {
      if (!covers(deck, x) || !isInReach(deck.y, deck.id)) continue;
      if (deck.y >= (highest?.y ?? Number.NEGATIVE_INFINITY)) highest = { y: deck.y, tx: 1, ty: 0, deck };
    }
    return highest;
  }

  /** Whether the ground at `x` stands in the way of a rider who rolls off a deck. */
  isWall(p: PlayerState, x: number): boolean {
    const ground = p.standsOn ? sampleGround(this.#level, x) : null;
    return ground !== null && ground.y > p.y - RIDE_HEIGHT + STEP;
  }

  /** The highest deck that the wheels came down on since they were at `previousY`. */
  landing(p: PlayerState, previousY: number): Deck | null {
    const before = previousY - RIDE_HEIGHT;
    const now = p.y - RIDE_HEIGHT;
    let highest: Deck | null = null;
    for (const deck of this.#decks) {
      const rise = Math.max(0, deck.vy) * TICK_DT;
      const isCrossed = p.vy <= deck.vy && before >= deck.y - CATCH - rise && now <= deck.y;
      if (isCrossed && covers(deck, p.x) && deck.y > (highest?.y ?? Number.NEGATIVE_INFINITY)) highest = deck;
    }
    return highest;
  }

  /** Whether a deck will catch the rider further down. */
  isAboveDeck({ x, y }: PlayerState): boolean {
    return this.#decks.some((deck) => covers(deck, x) && deck.y <= y - RIDE_HEIGHT);
  }
}

function decksOf(level: Level, states: readonly ElementState[]): Deck[] {
  return level.elements.flatMap((element, i) => element.deck(states[i]!) ?? []);
}

function covers({ left, right }: Deck, x: number): boolean {
  return x >= left && x <= right;
}
