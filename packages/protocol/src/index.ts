export const PROTOCOL_VERSION = 4;

export type Input = {
  accel: boolean;
  reverse: boolean;
  brake: boolean;
  jump: boolean;
  jumpPressed: boolean;
  up: boolean;
  upPressed: boolean;
  grab: boolean;
  grabPressed: boolean;
  left: boolean;
  leftPressed: boolean;
  right: boolean;
  rightPressed: boolean;
  /** A or D, without the arrow keys. In the air only these steer. */
  keyAccel: boolean;
  keyReverse: boolean;
  pop: boolean;
  /** Held to catch a hook or a solid point and swing. */
  rope: boolean;
};

export const EMPTY_INPUT: Input = {
  accel: false,
  reverse: false,
  brake: false,
  jump: false,
  jumpPressed: false,
  up: false,
  upPressed: false,
  grab: false,
  grabPressed: false,
  left: false,
  leftPressed: false,
  right: false,
  rightPressed: false,
  keyAccel: false,
  keyReverse: false,
  pop: false,
  rope: false,
};
