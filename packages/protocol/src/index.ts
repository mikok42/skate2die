export const PROTOCOL_VERSION = 2;

export type Input = {
  accel: boolean;
  reverse: boolean;
  brake: boolean;
  jump: boolean;
  jumpPressed: boolean;
  up: boolean;
  upPressed: boolean;
  grab: boolean;
  pop: boolean;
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
  pop: false,
};
