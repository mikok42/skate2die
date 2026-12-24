export type Point = { readonly x: number; readonly y: number };

/** The ground: sections from left to right, with gaps between them. */
export type Track = {
  readonly polylines: readonly (readonly Point[])[];
};
