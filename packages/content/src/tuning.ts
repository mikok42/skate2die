export const TICK_HZ = 64;
export const TICK_DT = 1 / TICK_HZ;
export const SUBSTEPS = 2;
export const SUB_DT = TICK_DT / SUBSTEPS;

export const GRAVITY = 26;
export const ACCEL = 8.5;
export const BRAKE = 16;
export const ROLL_FRICTION = 1.15;
export const GROUND_DRAG = 0.022;
export const AIR_DRAG = 0.0016;
export const AIR_CONTROL = 0.22;
export const MAX_SPEED = 18;
export const RIDE_HEIGHT = 0.28;
/** Half the width of the rider's hit box. */
export const RIDER_HALF_WIDTH = 0.38;
/** How far the hit box reaches above the rider's position. */
export const RIDER_HEADROOM = 0.2;
/** How deep the wheels may dip into an element before it counts as a touch. */
export const RIDER_CLEARANCE = 0.08;
export const COYOTE_TICKS = 6;
export const JUMP_BUFFER_TICKS = 6;
export const JUMP_IMPULSE = 8.595;
export const POP_IMPULSE = 11.951;
export const LAND_BAIL_SPEED = 24;
export const KICKFLIP_TICKS = 18;
export const GRAB_MIN_TICKS = 8;
export const BAIL_TICKS = 28;
export const WALK_OFF_DROP = 0.22;
export const POP_WINDOW_MS = 50;
export const POP_LATE_TICKS = 4;
export const OLLIE_POP_TICKS = 8;
export const LAND_SQUASH_TICKS = 10;
export const CROUCH_RATE = 0.22;
export const CRASH_TICKS = 36;
export const FALL_Y = -4;

/** The rope reels in to this length, no further. */
export const ROPE_MIN_LENGTH = 2.5;
/** How fast the rope takes in its slack, in m/s. */
export const ROPE_REEL_SPEED = 16;
/** How hard a rope going taut turns the rider onto the swing, in m/s². Lower is softer and gives more rope. */
export const ROPE_CUSHION = 120;
/** Sideways push of Left and Right on a taut rope, in m/s². */
export const ROPE_PUMP = 7;
/** Pumping adds nothing to a swing that is this fast at its bottom, in m/s. */
export const ROPE_PUMP_TOP_SPEED = 20;
/** How far the rope reaches for terrain and solid elements, in m. A hook uses its own range. */
export const ROPE_RANGE = 9;
