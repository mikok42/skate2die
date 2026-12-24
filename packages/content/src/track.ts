export type Point = { x: number; y: number };

export type Track = {
  id: string;
  spawnX: number;
  polylines: Point[][];
};

/** Grey-box: start flat, downhill, valley, uphill, kicker, gap, landing, rollers, finish. */
export const GREY_BOX_TRACK: Track = {
  id: "grey-box",
  spawnX: 3,
  polylines: [
    [
      { x: 0, y: 5 },
      { x: 16, y: 5 },
      { x: 30, y: 1.6 },
      { x: 44, y: 1.6 },
      { x: 56, y: 4.4 },
      { x: 62, y: 4.4 },
      { x: 68, y: 8.4 },
    ],
    [
      { x: 76, y: 3.4 },
      { x: 86, y: 3.4 },
      { x: 96, y: 1.8 },
      { x: 108, y: 1.8 },
      { x: 118, y: 4.2 },
      { x: 128, y: 2.4 },
      { x: 168, y: 2.4 },
    ],
  ],
};
