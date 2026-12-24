export type Point = { x: number; y: number };

export type Obstacle = {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: "crate" | "barrier" | "cone";
};

export type Track = {
  id: string;
  spawnX: number;
  finishX: number;
  checkpoints: number[];
  polylines: Point[][];
  obstacles: Obstacle[];
};

/**
 * Longer grey-box course.
 * Pop gaps are wide enough that a fast plain ollie drops into the pit,
 * while a crouch-pop still reaches the far lip.
 */
export const GREY_BOX_TRACK: Track = {
  id: "grey-box-2",
  spawnX: 3,
  finishX: 392,
  checkpoints: [3, 80, 138, 216, 288, 366],
  polylines: [
    [
      { x: 0, y: 4.2 },
      { x: 18, y: 4.2 },
      { x: 30, y: 2.2 },
      { x: 40, y: 3.6 },
      { x: 50, y: 2.0 },
      { x: 62, y: 2.0 },
      { x: 70, y: 5.4 },
    ],
    [
      { x: 76, y: 2.6 },
      { x: 96, y: 2.6 },
      { x: 108, y: 2.6 },
    ],
    [
      { x: 124.9, y: 2.6 },
      { x: 129.6, y: 2.6 },
    ],
    [
      { x: 129.6, y: 2.6 },
      { x: 136, y: 0.6 },
      { x: 176, y: 0.6 },
      { x: 188, y: 2.8 },
      { x: 196, y: 2.8 },
    ],
    [
      { x: 196, y: 2.8 },
      { x: 206, y: 6.2 },
    ],
    [
      { x: 214, y: 4.4 },
      { x: 228, y: 1.4 },
      { x: 254, y: 1.4 },
      { x: 260, y: 3.2 },
      { x: 262, y: 3.2 },
    ],
    [
      { x: 278.5, y: 3.2 },
      { x: 283.8, y: 3.2 },
    ],
    [
      { x: 283.8, y: 3.2 },
      { x: 292, y: 1.0 },
      { x: 334, y: 1.0 },
      { x: 340, y: 3.4 },
      { x: 342, y: 3.4 },
    ],
    [
      { x: 358.5, y: 3.4 },
      { x: 372, y: 3.4 },
      { x: 410, y: 3.4 },
    ],
  ],
  obstacles: [
    { x: 150, y: 0.6, w: 1.3, h: 1.15, kind: "crate" },
    { x: 164.5, y: 0.6, w: 1.1, h: 0.85, kind: "cone" },
    { x: 190.2, y: 2.8, w: 1.6, h: 1.1, kind: "barrier" },
    { x: 248, y: 1.4, w: 1.4, h: 1.1, kind: "crate" },
    { x: 302, y: 1.0, w: 1.2, h: 1.0, kind: "crate" },
    { x: 316, y: 1.0, w: 1.5, h: 1.1, kind: "barrier" },
    { x: 328.5, y: 1.0, w: 1.1, h: 0.85, kind: "cone" },
  ],
};
